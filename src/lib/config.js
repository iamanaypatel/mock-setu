/**
 * Runtime public configuration for Mock Setu 3.0.
 * Strictly reads only Vite-prefixed public variables. Never bundles secrets or answer keys.
 */
export function getPublicConfig() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const supabaseUrl = String(env.VITE_SUPABASE_URL || '').trim();
  const supabaseKey = String(env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();
  const siteUrl = String(env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '');
  const enablePublicSignup = String(env.VITE_ENABLE_PUBLIC_SIGNUP || 'false').toLowerCase() === 'true';
  const enableGoogleOAuth = String(env.VITE_ENABLE_GOOGLE_OAUTH || 'false').toLowerCase() === 'true';
  const supportContact = String(env.VITE_SUPPORT_CONTACT || '').trim();
  const parsedOtpLen = Number.parseInt(String(env.VITE_SUPABASE_OTP_LENGTH || '6'), 10);
  const otpLength = Number.isFinite(parsedOtpLen) ? Math.min(8, Math.max(6, parsedOtpLen)) : 6;

  return Object.freeze({
    appVersion: '3.0.0',
    supabaseUrl,
    supabaseKey,
    siteUrl,
    enablePublicSignup,
    enableGoogleOAuth,
    otpLength,
    supportContact,
    isConfigured: Boolean(supabaseUrl && supabaseKey),
  });
}

export const PALETTE_STATES = Object.freeze({
  NOT_VISITED: 'not_visited',
  NOT_ANSWERED: 'not_answered',
  ANSWERED: 'answered',
  MARKED: 'marked',
  ANSWERED_MARKED: 'answered_marked',
});
