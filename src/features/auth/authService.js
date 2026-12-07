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

function resolveAppOrigin() {
  const cfg = getPublicConfig();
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
  const meta = extractUserProfileMeta(user);
  const needsInsert = !currentProfile;
  const needsNameFill = Boolean(currentProfile && ['Learner', 'User'].includes(currentProfile.display_name) && meta.displayName !== 'Learner');
  const needsAvatarSync = Boolean(currentProfile && meta.avatarUrl && currentProfile.avatar_url !== meta.avatarUrl);

  if (!needsInsert && !needsNameFill && !needsAvatarSync) return currentProfile;

  const payload = {
    id: user.id,
    display_name: needsInsert || needsNameFill ? meta.displayName : currentProfile.display_name,
    ...(meta.avatarUrl ? { avatar_url: meta.avatarUrl } : {}),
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
  return res?.data || currentProfile || null;
}

export async function loadAuthSession(providedSession = null) {
  const client = getSupabaseClient();
  if (!client) return { user: null, session: null, role: 'anon', profile: null };

  const session = providedSession ?? (await client.auth.getSession()).data?.session ?? null;
  const user = session?.user || null;
  if (!user) return { user: null, session: null, role: 'anon', profile: null };

  const [roleRes, profileRes] = await Promise.all([
    client.rpc('get_user_role', { p_uid: user.id }).catch(() => ({ data: null })),
    client.from('profiles').select('*').eq('id', user.id).maybeSingle().catch(() => ({ data: null })),
  ]);

  const profile = await syncUserProfileSafe(client, user, profileRes?.data || null).catch(() => profileRes?.data || null);

  return {
    user,
    session,
    role: roleRes?.data || 'learner',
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
    await syncUserProfileSafe(client, { ...data.user, user_metadata: { display_name: displayName || 'Learner' } }, null);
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

export async function completeAuthCallback(loc = globalThis.location) {
  const client = getSupabaseClient();
  if (!client) throw new Error('BACKEND_NOT_CONFIGURED');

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

  let session = (await client.auth.getSession()).data?.session || null;
  if (!session && code) {
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error) {
      session = (await client.auth.getSession()).data?.session || null;
      if (!session) throw error;
    } else {
      session = data?.session || null;
    }
  }

  return { session, isRecovery, flow, nextPath, linked };
}

export async function signOutUser() {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}
