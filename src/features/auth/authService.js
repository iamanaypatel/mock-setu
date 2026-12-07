/**
 * Real Supabase Auth + Server-Authorized Guest Session Controller.
 */
import { getPublicConfig } from '../../lib/config.js';
import { getSupabaseClient } from '../../lib/supabase.js';

const GUEST_TOKEN_KEY = 'mock_setu_guest_token_v3';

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

  let profile = profileRes?.data || null;
  if (!profile) {
    const fallbackName = user.user_metadata?.display_name || (user.email ? user.email.split('@')[0] : 'Learner');
    const inserted = await client
      .from('profiles')
      .upsert({ id: user.id, display_name: fallbackName }, { onConflict: 'id' })
      .select('*')
      .maybeSingle()
      .catch(() => ({ data: null }));
    profile = inserted?.data || null;
  }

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
    throw new Error('Public email signup is disabled until production transactional email delivery is configured.');
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${cfg.siteUrl}/dashboard`,
      data: { display_name: displayName || 'Learner' },
    },
  });
  if (error) throw error;
  if (data.user && data.session) {
    await client.from('profiles').upsert({
      id: data.user.id,
      display_name: displayName || 'Learner',
    });
  }
  return data;
}

export async function sendPasswordReset(email) {
  const cfg = getPublicConfig();
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${cfg.siteUrl}/login?recovery=1`,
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

export async function signInWithGoogle() {
  const cfg = getPublicConfig();
  if (!cfg.enableGoogleOAuth) {
    throw new Error('Google OAuth is disabled in configuration.');
  }
  const client = getSupabaseClient();
  if (!client) throw new Error('Backend unavailable');
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${cfg.siteUrl}/dashboard` },
  });
  if (error) throw error;
}

export async function signOutUser() {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}
