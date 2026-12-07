/**
 * Production Supabase Auth + Server-Authorized Guest Session Controller.
 * Supports Email+Password, Public Signup + Email Verification, Password Recovery,
 * Google OAuth (PKCE), Identity Linking, Profile/Avatar Sync, & Verified DB Role Routing.
 */
import { getPublicConfig } from '../../lib/config.js';
import { ensureAuthInitialized, getSupabaseClient } from '../../lib/supabase.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';

const GUEST_TOKEN_KEY = 'mock_setu_guest_token_v3';
const STAFF_ROLES = new Set(['owner', 'admin', 'editor', 'reviewer']);
const VALID_ROLES = new Set(['owner', 'admin', 'editor', 'reviewer', 'learner']);
const callbackFlights = new Map();
const completedCallbacks = new Map();
let oauthRedirectInFlight = false;
let oauthLockTimer = null;
let otpSendInFlight = false;
let otpVerifyInFlight = false;

export function normalizeOtpToken(raw, expectedLength = 6) {
  return String(raw || '').replace(/\D/g, '').slice(0, Math.min(8, Math.max(6, Number(expectedLength) || 6)));
}

export function evaluatePasswordStrength(password) {
  const pwd = String(password || '');
  const meetsMinimum = pwd.length >= 8;
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd) && /[^A-Za-z0-9]/.test(pwd)) score += 1;
  const level = score <= 1 ? 'weak' : score === 2 ? 'fair' : score === 3 ? 'good' : 'strong';
  return { score, level, meetsMinimum };
}

export function resolveAppOrigin(loc = globalThis.location) {
  const cfg = getPublicConfig();
  // Always keep OAuth initiation and callback on the exact same browser origin so localStorage PKCE verifiers match
  if (loc?.origin && /^https?:\/\//i.test(loc.origin)) {
    return String(loc.origin).replace(/\/+$/, '');
  }
  return cfg.siteUrl || '';
}

function acquireOAuthLock() {
  if (oauthRedirectInFlight) {
    return false;
  }
  oauthRedirectInFlight = true;
  clearTimeout(oauthLockTimer);
  oauthLockTimer = setTimeout(() => {
    oauthRedirectInFlight = false;
  }, 15000);
  return true;
}

function releaseOAuthLock() {
  clearTimeout(oauthLockTimer);
  oauthLockTimer = null;
  oauthRedirectInFlight = false;
}

export function resetAuthServiceLocksForTests() {
  completedCallbacks.clear();
  callbackFlights.clear();
  releaseOAuthLock();
  otpSendInFlight = false;
  otpVerifyInFlight = false;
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
    const initRes = await ensureAuthInitialized(client);
    if (initRes.error) {
      console.warn('[MockSetu Auth] Initialization error before session load:', initRes.error.message);
    }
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

export async function sendPasswordReset(email, clientOverride = null) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw createTypedAuthError('INVALID_EMAIL', 'Enter a valid registered email address.');
  }
  const client = clientOverride || getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  if (otpSendInFlight) {
    throw createTypedAuthError('OTP_SEND_IN_PROGRESS', 'Sending recovery code. Please wait...');
  }

  otpSendInFlight = true;
  try {
    const { error } = await client.auth.resetPasswordForEmail(cleanEmail);
    if (error) {
      const msg = String(error.message || '');
      const status = Number(error.status || 0);
      if (status === 429 || /rate limit|too many|over_email_send_rate_limit|for security purposes/i.test(msg)) {
        throw createTypedAuthError('RATE_LIMITED', msg, 'recovery');
      }
      // Never reveal whether an account exists for the requested email
      if (/user.*not.*found|no user/i.test(msg)) {
        return { requested: true };
      }
      throw error;
    }
    return { requested: true };
  } finally {
    otpSendInFlight = false;
  }
}

export async function verifyPasswordRecoveryOtp({ email, token, expectedLength } = {}, clientOverride = null) {
  const cfg = getPublicConfig();
  const targetLen = expectedLength || cfg.otpLength || 6;
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = normalizeOtpToken(token, targetLen);

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw createTypedAuthError('INVALID_EMAIL', 'Enter your registered email address.');
  }
  if (cleanOtp.length < targetLen) {
    throw createTypedAuthError('OTP_FORMAT_INVALID', `Enter the full ${targetLen}-digit verification code sent to your email.`);
  }

  const client = clientOverride || getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  if (otpVerifyInFlight) {
    throw createTypedAuthError('OTP_VERIFY_IN_PROGRESS', 'Verifying code. Please wait...');
  }

  otpVerifyInFlight = true;
  try {
    const { data, error } = await client.auth.verifyOtp({
      email: cleanEmail,
      token: cleanOtp,
      type: 'recovery',
    });

    if (error) {
      const msg = String(error.message || '');
      const code = String(error.code || '').toLowerCase();
      const status = Number(error.status || 0);
      if (status === 429 || /rate limit|too many/i.test(msg)) {
        throw createTypedAuthError('RATE_LIMITED', msg, 'recovery');
      }
      if (code === 'otp_expired' || /expired/i.test(msg)) {
        throw createTypedAuthError('OTP_EXPIRED', msg, 'recovery');
      }
      if (
        code === 'otp_disabled' ||
        /invalid|token.*not.*found|unable to verify/i.test(msg) ||
        [400, 401, 403, 422].includes(status)
      ) {
        throw createTypedAuthError('OTP_INVALID', msg, 'recovery');
      }
      throw error;
    }

    if (!data?.session?.access_token || !data?.user) {
      throw createTypedAuthError(
        'RECOVERY_SESSION_MISSING',
        'Recovery verification did not establish a valid recovery session. Please request a fresh code.'
      );
    }

    return { user: data.user, session: data.session };
  } finally {
    otpVerifyInFlight = false;
  }
}

export async function updateUserPassword(newPassword, clientOverride = null) {
  const client = clientOverride || getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');

  const { data: sessData, error: sessErr } = await client.auth.getSession();
  if (sessErr || !sessData?.session?.user) {
    throw createTypedAuthError(
      'RECOVERY_SESSION_MISSING',
      'Your recovery session is missing or expired. Verify a fresh recovery code before setting a new password.'
    );
  }

  const { data, error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    const msg = String(error.message || '');
    if (/different from the old password|same.*password/i.test(msg)) {
      throw createTypedAuthError('SAME_PASSWORD', msg);
    }
    throw error;
  }
  return data;
}

export async function signInWithGoogle({ next = '' } = {}, clientOverride = null) {
  const cfg = getPublicConfig();
  if (!cfg.enableGoogleOAuth) {
    throw new Error('Google OAuth is disabled in configuration.');
  }
  const client = clientOverride || getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  if (!acquireOAuthLock()) {
    throw new Error('OAUTH_IN_PROGRESS: Google sign-in is already redirecting. Please wait.');
  }

  try {
    const origin = resolveAppOrigin();
    const safeNext = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : '';
    const redirectTo = safeNext ? `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}` : `${origin}/auth/callback`;
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) throw error;
    return data;
  } catch (err) {
    releaseOAuthLock();
    throw err;
  }
}

export async function linkGoogleIdentity(clientOverride = null) {
  const cfg = getPublicConfig();
  if (!cfg.enableGoogleOAuth) {
    throw new Error('Google OAuth is disabled in configuration.');
  }
  const client = clientOverride || getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  if (!acquireOAuthLock()) {
    throw new Error('OAUTH_IN_PROGRESS: Google account linking is already redirecting. Please wait.');
  }

  try {
    const origin = resolveAppOrigin();
    const { data, error } = await client.auth.linkIdentity({
      provider: 'google',
      options: {
        redirectTo: `${origin}/auth/callback?next=/profile&linked=google`,
      },
    });
    if (error) throw error;
    return data;
  } catch (err) {
    releaseOAuthLock();
    throw err;
  }
}

function createTypedAuthError(code, message, flow = '') {
  const err = new Error(message);
  err.code = code;
  err.flow = flow;
  return err;
}

function classifyCallbackFailure(rawError, flow = '') {
  const msg = String(rawError?.message || rawError || 'Authentication callback failed');
  const errCode = String(rawError?.code || '').toLowerCase();

  if (/code verifier not found|pkce.*verifier/i.test(msg)) {
    if (flow === 'recovery') {
      return createTypedAuthError(
        'PKCE_RECOVERY_VERIFIER_MISSING',
        'Password reset link could not be verified in this browser because its security verifier is missing. Open the link in the same browser where you requested it, or request a fresh password reset link.',
        flow
      );
    }
    if (flow === 'signup') {
      return createTypedAuthError(
        'PKCE_SIGNUP_VERIFIER_MISSING',
        'Email verification links opened in a different browser or app cannot auto-sign in without the original browser verifier. Try signing in directly or resend the confirmation email.',
        flow
      );
    }
    return createTypedAuthError(
      'PKCE_VERIFIER_MISSING',
      'Sign-in verification could not be completed because the PKCE security verifier was not found in browser storage (for example, login started in another tab/browser, private mode cleared storage, or a spent callback link was reloaded).',
      flow
    );
  }

  if (
    /expired|already.*used|invalid.*grant|otp_expired|invalid.*code|validation_failed/i.test(msg) ||
    ['otp_expired', 'flow_state_expired', 'flow_state_not_found'].includes(errCode)
  ) {
    return createTypedAuthError(
      'AUTH_CODE_EXPIRED',
      'This authorization or verification link has expired or has already been used. Start a fresh sign-in below.',
      flow
    );
  }

  if (rawError instanceof Error) {
    if (!rawError.code && errCode) rawError.code = errCode;
    return rawError;
  }
  return createTypedAuthError(errCode || 'AUTH_CALLBACK_FAILED', msg, flow);
}

export function cleanSpentCallbackUrl(loc = globalThis.location) {
  if (typeof globalThis.window === 'undefined' || !globalThis.history?.replaceState || !loc?.href) {
    return;
  }
  try {
    const url = new URL(loc.href);
    let dirty = false;
    for (const key of ['code', 'sb_flow_id', 'state', 'error', 'error_code', 'error_description']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        dirty = true;
      }
    }
    if (url.hash && /access_token=|refresh_token=|error=/i.test(url.hash)) {
      url.hash = '';
      dirty = true;
    }
    if (dirty) {
      globalThis.history.replaceState(globalThis.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // Ignore invalid synthetic URLs
  }
}

async function runAutomaticCallbackResolution(client, loc) {
  const queryParams = new URLSearchParams(loc?.search || '');
  const hashRaw = String(loc?.hash || '').replace(/^#/, '');
  const hashParams = new URLSearchParams(hashRaw);

  const flow = queryParams.get('flow') || hashParams.get('type') || queryParams.get('type') || '';
  const isRecovery = flow === 'recovery';
  const nextPath = queryParams.get('next') || '';
  const linked = queryParams.get('linked') || '';
  const hadCode = Boolean(queryParams.get('code'));

  const oauthError =
    queryParams.get('error_description') ||
    hashParams.get('error_description') ||
    queryParams.get('error') ||
    hashParams.get('error');
  const oauthErrorCode = queryParams.get('error_code') || hashParams.get('error_code') || '';

  if (oauthError) {
    cleanSpentCallbackUrl(loc);
    throw classifyCallbackFailure({ message: oauthError, code: oauthErrorCode }, flow);
  }

  // Single callback strategy: wait exclusively for automatic detectSessionInUrl initialization.
  // NEVER call manual exchangeCodeForSession() here to prevent double-exchange / verifier-missing races.
  const initRes = await ensureAuthInitialized(client);
  if (initRes.error) {
    cleanSpentCallbackUrl(loc);
    throw classifyCallbackFailure(initRes.error, flow);
  }

  const { data: sessionData, error: sessionErr } = await client.auth.getSession();
  if (sessionErr) {
    cleanSpentCallbackUrl(loc);
    throw classifyCallbackFailure(sessionErr, flow);
  }

  const session = sessionData?.session || null;
  const codeStillUnconsumedInBrowser =
    typeof window !== 'undefined' &&
    loc === window.location &&
    new URLSearchParams(window.location.search || '').has('code');

  if (hadCode && (!session || codeStillUnconsumedInBrowser)) {
    cleanSpentCallbackUrl(loc);
    throw classifyCallbackFailure(
      new Error('PKCE code verifier not found in storage.'),
      flow
    );
  }

  cleanSpentCallbackUrl(loc);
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
    const result = await runAutomaticCallbackResolution(client, loc);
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

export async function signOutUser(clientOverride = null) {
  completedCallbacks.clear();
  callbackFlights.clear();
  releaseOAuthLock();
  otpSendInFlight = false;
  otpVerifyInFlight = false;
  const client = clientOverride || getSupabaseClient();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}
