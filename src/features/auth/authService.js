/**
 * Production Supabase Auth + Server-Authorized Guest Session Controller.
 * Supports Email+Password, Public Signup + Email Verification, Password Recovery,
 * Google OAuth (PKCE), Identity Linking, Profile/Avatar Sync, & Verified DB Role Routing.
 */
import { getPublicConfig } from '../../lib/config.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';

const GUEST_TOKEN_KEY = 'mock_setu_guest_token_v3';
const STAFF_ROLES = new Set(['owner', 'admin', 'editor', 'reviewer']);
const VALID_ROLES = new Set(['owner', 'admin', 'editor', 'reviewer', 'learner']);
const callbackFlights = new Map();
const completedCallbacks = new Map();

function resolveAppOrigin() {
  const cfg = getPublicConfig();
  if (typeof window !== 'undefined' && window.location?.origin) {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return window.location.origin;
    }
  }
  return cfg.siteUrl || (typeof window !== 'undefined' ? window.location.origin : '');
}

export function getStoredGuestToken() {
  try {
    return sessionStorage.getItem(GUEST_TOKEN_KEY) || localStorage.getItem(GUEST_TOKEN_KEY) || null;
  } catch {
    return null;
  }
}

function storeGuestToken(token) {
  try {
    localStorage.setItem(GUEST_TOKEN_KEY, token);
  } catch {
    // Ignore storage quota errors
  }
}

export function extractUserProfileMeta(user) {
  const meta = user?.user_metadata || {};
  const displayName = String(
    meta.full_name || meta.name || meta.display_name || (user?.email ? user.email.split('@')[0] : '') || 'Learner'
  ).trim();
  const rawAvatar = meta.avatar_url || meta.picture || '';
  const avatarUrl = sanitizeHttpUrl(rawAvatar);
  return { displayName: displayName || 'Learner', avatarUrl };
}

export function resolvePostAuthRoute(verifiedRole, requestedNext = null) {
  const next = typeof requestedNext === 'string' ? requestedNext.trim() : '';
  const isStaff = STAFF_ROLES.has(verifiedRole);
  const safeInternal =
    next.startsWith('/') &&
    !next.startsWith('//') &&
    !next.startsWith('/login') &&
    !next.startsWith('/auth');

  if (safeInternal) {
    if (next.startsWith('/admin') && !isStaff) {
      return '/dashboard';
    }
    return next;
  }
  return isStaff ? '/admin' : '/dashboard';
}

export async function ensureGuestToken() {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

  const existing = getStoredGuestToken();
  const { data, error } = await client.rpc('register_guest_session', {
    p_raw_token: existing,
  });
  if (error) throw new Error(error.message);
  if (data?.guest_token) storeGuestToken(data.guest_token);
  return data.guest_token;
}

async function syncUserProfileSafe(client, user, currentProfile) {
  try {
    const meta = extractUserProfileMeta(user);
    const needsInsert = !currentProfile;
    const needsNameFill = Boolean(
      currentProfile && ['Learner', 'User', ''].includes(String(currentProfile.display_name || '').trim()) && meta.displayName !== 'Learner'
    );
    const supportsAvatarColumn = !currentProfile || Object.prototype.hasOwnProperty.call(currentProfile, 'avatar_url');
    const needsAvatarSync = Boolean(
      currentProfile && supportsAvatarColumn && meta.avatarUrl && currentProfile.avatar_url !== meta.avatarUrl
    );

    if (!needsInsert && !needsNameFill && !needsAvatarSync) return currentProfile;

    const payload = {
      id: user.id,
      display_name: needsInsert || needsNameFill ? meta.displayName : currentProfile.display_name,
      ...(meta.avatarUrl && supportsAvatarColumn ? { avatar_url: meta.avatarUrl } : {}),
    };

    let res = await client.from('profiles').upsert(payload, { onConflict: 'id' }).select('*').maybeSingle();
    // Backward-compatible fallback if avatar_url column from migration 007 is not yet applied
    if (res.error && /avatar_url/i.test(res.error.message || '')) {
      res = await client
        .from('profiles')
        .upsert({ id: user.id, display_name: payload.display_name }, { onConflict: 'id' })
        .select('*')
        .maybeSingle();
    }
    if (res.error) {
      console.warn('[MockSetu Auth] Profile sync failed:', res.error.message);
      return currentProfile || null;
    }
    return res.data || currentProfile || null;
  } catch (err) {
    console.warn('[MockSetu Auth] Unexpected profile sync error:', err?.message || err);
    return currentProfile || null;
  }
}

async function fetchVerifiedUserRole(client, userId) {
  try {
    const { data, error } = await client.rpc('get_user_role', { p_uid: userId });
    if (!error) {
      return VALID_ROLES.has(data) ? data : 'learner';
    }
    console.warn('[MockSetu Auth] get_user_role RPC failed, verifying user_roles row:', error.message);
    const directRes = await client
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();
    if (directRes.error) {
      console.warn('[MockSetu Auth] Fallback role query failed:', directRes.error.message);
      return 'learner';
    }
    return VALID_ROLES.has(directRes.data?.role) ? directRes.data.role : 'learner';
  } catch (err) {
    console.warn('[MockSetu Auth] Unexpected role lookup error:', err?.message || err);
    return 'learner';
  }
}

async function fetchUserProfile(client, userId) {
  try {
    const { data, error } = await client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.warn('[MockSetu Auth] Profile lookup failed:', error.message);
      return null;
    }
    return data || null;
  } catch (err) {
    console.warn('[MockSetu Auth] Unexpected profile lookup error:', err?.message || err);
    return null;
  }
}

export async function loadAuthSession(providedSession = undefined, clientOverride = null) {
  const client = clientOverride || getSupabaseClient();
  if (!client || providedSession === null) {
    return { user: null, session: null, role: 'anon', profile: null };
  }

  let session = providedSession;
  if (session === undefined) {
    const { data, error } = await client.auth.getSession();
    if (error) {
      console.warn('[MockSetu Auth] getSession failed:', error.message);
      return { user: null, session: null, role: 'anon', profile: null };
    }
    session = data?.session || null;
  }

  const user = session?.user || null;
  if (!user) return { user: null, session: null, role: 'anon', profile: null };

  const [role, existingProfile] = await Promise.all([
    fetchVerifiedUserRole(client, user.id),
    fetchUserProfile(client, user.id),
  ]);

  const profile = await syncUserProfileSafe(client, user, existingProfile);

  return {
    user,
    session,
    role,
    profile,
  };
}

export async function signInWithEmail(email, password) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUpWithEmail(email, password, displayName) {
  const cfg = getPublicConfig();
  if (!cfg.enablePublicSignup) {
    throw new Error('Public email registration is disabled in this environment.');
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const origin = resolveAppOrigin();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?flow=signup`,
      data: { display_name: displayName || 'Learner' },
    },
  });
  if (error) throw error;

  // Supabase anti-enumeration response returns empty identities[] if email is already registered via password or OAuth
  const duplicateAccount = Boolean(
    data?.user && !data?.session && Array.isArray(data.user.identities) && data.user.identities.length === 0
  );
  if (duplicateAccount) {
    return { ...data, duplicateAccount: true };
  }

  if (data.user && data.session) {
    await syncUserProfileSafe(
      client,
      { ...data.user, user_metadata: { ...(data.user.user_metadata || {}), display_name: displayName || 'Learner' } },
      null
    );
  }
  return { ...data, duplicateAccount: false };
}

export async function resendVerificationEmail(email) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const origin = resolveAppOrigin();
  const { error } = await client.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: `${origin}/auth/callback?flow=signup` },
  });
  if (error) throw error;
}

export async function sendPasswordReset(email) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const origin = resolveAppOrigin();
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?flow=recovery`,
  });
  if (error) throw error;
}

export async function updateUserPassword(newPassword) {
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const { data, error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw error;
  return data;
}

export async function signInWithGoogle({ next = '' } = {}) {
  const cfg = getPublicConfig();
  if (!cfg.enableGoogleOAuth) {
    throw new Error('Google OAuth is disabled in configuration.');
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const origin = resolveAppOrigin();
  const redirectTo = next ? `${origin}/auth/callback?next=${encodeURIComponent(next)}` : `${origin}/auth/callback`;
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
  return data;
}

export async function linkGoogleIdentity() {
  const cfg = getPublicConfig();
  if (!cfg.enableGoogleOAuth) {
    throw new Error('Google OAuth is disabled in configuration.');
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const origin = resolveAppOrigin();
  const { data, error } = await client.auth.linkIdentity({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback?next=/profile&linked=google`,
    },
  });
  if (error) throw error;
  return data;
}

async function runCallbackExchange(client, loc) {
  const queryParams = new URLSearchParams(loc?.search || '');
  const hashRaw = String(loc?.hash || '').replace(/^#/, '');
  const hashParams = new URLSearchParams(hashRaw);

  const oauthError =
    queryParams.get('error_description') ||
    hashParams.get('error_description') ||
    queryParams.get('error') ||
    hashParams.get('error');
  if (oauthError) {
    throw new Error(oauthError);
  }

  const flow = queryParams.get('flow') || hashParams.get('type') || queryParams.get('type') || '';
  const isRecovery = flow === 'recovery';
  const nextPath = queryParams.get('next') || '';
  const linked = queryParams.get('linked') || '';
  const code = queryParams.get('code');

  const { data: initialSessionData, error: initialSessionError } = await client.auth.getSession();
  if (initialSessionError && !code) {
    throw initialSessionError;
  }

  let session = initialSessionData?.session || null;
  if (!session && code) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error) {
      const { data: retryData, error: retryError } = await client.auth.getSession();
      session = retryData?.session || null;
      if (!session) throw retryError || error;
    } else {
      session = data?.session || null;
    }
  }

  return { session, isRecovery, flow, nextPath, linked };
}

export async function completeAuthCallback(loc = globalThis.location, clientOverride = null) {
  const client = clientOverride || getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

  const callbackKey = `${loc?.search || ''}${loc?.hash || ''}`;
  if (callbackKey && completedCallbacks.has(callbackKey)) {
    return completedCallbacks.get(callbackKey);
  }
  if (callbackKey && callbackFlights.has(callbackKey)) {
    return callbackFlights.get(callbackKey);
  }

  const flight = (async () => {
    const result = await runCallbackExchange(client, loc);
    if (callbackKey) completedCallbacks.set(callbackKey, result);
    return result;
  })();

  if (callbackKey) callbackFlights.set(callbackKey, flight);
  try {
    return await flight;
  } finally {
    if (callbackKey) callbackFlights.delete(callbackKey);
  }
}

export async function signOutUser() {
  completedCallbacks.clear();
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}
