/**
 * Auth View & OAuth/OTP Verification Handler:
 * Supports Email+Password Sign In, Student Registration + Email Verification,
 * Duplicate Account Guidance, Supabase Email OTP Password Recovery,
 * Separate Recovery Session Isolation & Post-Reset Sign-Out, Continue with Google (PKCE),
 * Guest Practice Entry, & Verified Database Role Redirects (staff -> /admin, learner -> /dashboard).
 */
import { getPublicConfig } from '../../lib/config.js';
import { el } from '../../lib/dom.js';
import { navigate, parseLocation } from '../../lib/router.js';
import { t } from '../../i18n/strings.js';
import { showToast } from '../../components/shell.js';
import {
  completeAuthCallback,
  evaluatePasswordStrength,
  normalizeOtpToken,
  resendVerificationEmail,
  resolvePostAuthRoute,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  updateUserPassword,
  verifyPasswordRecoveryOtp,
} from './authService.js';

function createGoogleLogoSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const paths = [
    ['#4285F4', 'M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.58-5.15 3.58-8.83z'],
    ['#34A853', 'M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z'],
    ['#FBBC05', 'M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1z'],
    ['#EA4335', 'M12 4.75c1.76 0 3.34.6 4.58 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75z'],
  ];
  for (const [fill, d] of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('fill', fill);
    p.setAttribute('d', d);
    svg.appendChild(p);
  }
  return svg;
}

function createBrandHeader() {
  return el('div', { style: { display: 'flex', alignItems: 'center', marginBottom: '4px' } }, [
    el('img', {
      src: '/assets/logo.webp?v=20261208',
      alt: 'Mock Setu',
      width: 171,
      height: 34,
      style: { height: '34px', width: 'auto', objectFit: 'contain' },
    }),
  ]);
}

function createPasswordInputRow({ id, label, toggleId, placeholder, minLength, lang, value = '', onInput }) {
  let visible = false;
  const input = el('input', {
    id,
    type: 'password',
    required: true,
    value,
    ...(minLength ? { minLength } : {}),
    placeholder,
    onInput: (e) => onInput(e.target.value),
  });
  const toggleBtn = el('button', {
    id: toggleId,
    type: 'button',
    className: 'btn btn-sm password-toggle-btn',
    text: t('authShow', lang),
    'aria-pressed': 'false',
    onClick: () => {
      visible = !visible;
      input.type = visible ? 'text' : 'password';
      toggleBtn.textContent = visible ? t('authHide', lang) : t('authShow', lang);
      toggleBtn.setAttribute('aria-pressed', visible ? 'true' : 'false');
    },
  });
  return {
    input,
    node: el('div', {}, [
      el('label', { className: 'field-label', htmlFor: id, text: label }),
      el('div', { className: 'password-input-wrap' }, [input, toggleBtn]),
    ]),
  };
}

function createStrengthFeedback(lang) {
  const segs = [0, 1, 2, 3].map(() => el('div', { className: 'strength-seg' }));
  const meter = el('div', { id: 'auth-strength-meter', className: 'strength-meter', 'aria-live': 'polite' }, segs);
  const labelEl = el('div', { id: 'auth-strength-label', className: 'small muted', style: { marginTop: '4px' } });

  function update(password) {
    if (!password) {
      segs.forEach((s) => { s.className = 'strength-seg'; });
      labelEl.textContent = '';
      return;
    }
    const { score, level } = evaluatePasswordStrength(password);
    const activeCls = `active-${level}`;
    segs.forEach((s, idx) => {
      s.className = idx < score ? `strength-seg ${activeCls}` : 'strength-seg';
    });
    const textKey =
      level === 'strong'
        ? 'authStrengthStrong'
        : level === 'good'
          ? 'authStrengthGood'
          : level === 'fair'
            ? 'authStrengthFair'
            : 'authStrengthWeak';
    labelEl.textContent = t(textKey, lang);
  }

  return { node: el('div', {}, [meter, labelEl]), update };
}

function createOtpDigitGrid({ length = 6, initialValue = '', lang = 'en', onChange }) {
  const digits = Array.from({ length }, (_, idx) => initialValue[idx] || '');
  const inputs = [];

  function syncValue() {
    onChange(digits.join(''));
  }

  function fillFromString(startIdx, rawText) {
    const clean = normalizeOtpToken(rawText, length);
    if (!clean) return;
    for (let i = 0; i < length; i += 1) {
      if (startIdx === 0 || i >= startIdx) {
        const srcIdx = startIdx === 0 ? i : i - startIdx;
        if (srcIdx < clean.length) {
          digits[i] = clean[srcIdx];
          inputs[i].value = digits[i];
        }
      }
    }
    const focusIdx = Math.min(length - 1, (startIdx === 0 ? 0 : startIdx) + clean.length);
    inputs[focusIdx]?.focus();
    syncValue();
  }

  for (let i = 0; i < length; i += 1) {
    const box = el('input', {
      id: `auth-otp-${i}`,
      type: 'text',
      inputMode: 'numeric',
      pattern: '[0-9]*',
      maxLength: 1,
      autoComplete: i === 0 ? 'one-time-code' : 'off',
      className: 'otp-digit-input',
      value: digits[i],
      'aria-label': lang === 'hi' ? `${length} में से अंक ${i + 1}` : `OTP digit ${i + 1} of ${length}`,
      onInput: (e) => {
        const val = String(e.target.value || '').replace(/\D/g, '');
        if (val.length > 1) {
          fillFromString(i === 0 ? 0 : i, val);
          return;
        }
        digits[i] = val;
        box.value = val;
        syncValue();
        if (val && i < length - 1) {
          inputs[i + 1]?.focus();
        }
      },
      onKeyDown: (e) => {
        if (e.key === 'Backspace' && !box.value && i > 0) {
          digits[i - 1] = '';
          inputs[i - 1].value = '';
          inputs[i - 1].focus();
          syncValue();
        } else if (e.key === 'ArrowLeft' && i > 0) {
          e.preventDefault();
          inputs[i - 1].focus();
        } else if (e.key === 'ArrowRight' && i < length - 1) {
          e.preventDefault();
          inputs[i + 1].focus();
        }
      },
      onPaste: (e) => {
        e.preventDefault();
        const pasted = e.clipboardData?.getData('text') || '';
        fillFromString(0, pasted);
      },
    });
    inputs.push(box);
  }

  return {
    node: el('div', { id: 'auth-otp-grid', className: 'otp-grid', role: 'group', 'aria-label': 'Verification code digits' }, inputs),
    focusFirst: () => inputs[0]?.focus(),
    clear: () => {
      for (let i = 0; i < length; i += 1) {
        digits[i] = '';
        inputs[i].value = '';
      }
      syncValue();
      inputs[0]?.focus();
    },
  };
}

function mapAuthErrorMessage(err, lang = 'en') {
  const raw = String(err?.message || 'Authentication failed');
  const code = String(err?.code || '');
  const hi = lang === 'hi';

  if (code === 'INVALID_EMAIL') {
    return {
      text: hi ? 'कृपया एक मान्य पंजीकृत ईमेल पता दर्ज करें।' : 'Please enter a valid registered email address.',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (code === 'OTP_FORMAT_INVALID') {
    return {
      text: hi ? 'कृपया ईमेल में प्राप्त पूरा संख्यात्मक सत्यापन कोड (OTP) दर्ज करें।' : raw,
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (code === 'OTP_EXPIRED') {
    return {
      text: hi
        ? 'यह रिकवरी कोड समाप्त हो गया है। नया कोड प्राप्त करने के लिए "कोड पुनः भेजें" पर क्लिक करें।'
        : 'This recovery code has expired. Click "Resend Code" to receive a fresh code.',
      canResend: false,
      retryGoogle: false,
      retryReset: true,
    };
  }
  if (code === 'OTP_INVALID') {
    return {
      text: hi
        ? 'अमान्य रिकवरी कोड। कृपया अपने ईमेल में आए कोड के अंक दोबारा जांचें या नया कोड भेजें।'
        : 'Invalid recovery code. Double-check the digits from your email or request a new code.',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (code === 'OTP_VERIFY_IN_PROGRESS' || code === 'OTP_SEND_IN_PROGRESS') {
    return {
      text: hi ? 'अनुरोध प्रक्रिया में है, कृपया प्रतीक्षा करें...' : raw,
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (code === 'RECOVERY_SESSION_MISSING') {
    return {
      text: hi
        ? 'सक्रिय रिकवरी सत्र नहीं मिला। कृपया पहले ईमेल OTP सत्यापित करें।'
        : 'Your recovery session is missing or expired. Please verify your email OTP first.',
      canResend: false,
      retryGoogle: false,
      retryReset: true,
    };
  }
  if (code === 'SAME_PASSWORD') {
    return {
      text: hi
        ? 'नया पासवर्ड आपके पुराने पासवर्ड से अलग होना चाहिए।'
        : 'New password must be different from your previous password.',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (code === 'RATE_LIMITED' || /rate limit|too many requests|for security purposes/i.test(raw)) {
    return {
      text: hi
        ? 'बहुत अधिक प्रयास किए गए हैं। कृपया एक मिनट प्रतीक्षा करें और पुनः प्रयास करें।'
        : 'Too many authentication attempts. Please wait a minute before trying again.',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (code === 'PKCE_VERIFIER_MISSING' || /code verifier not found/i.test(raw)) {
    return {
      text: raw.includes('browser storage')
        ? raw
        : 'Sign-in verification could not be completed because the PKCE security verifier was not found in browser storage.',
      canResend: false,
      retryGoogle: true,
      retryReset: false,
    };
  }
  if (code === 'PKCE_RECOVERY_VERIFIER_MISSING') {
    return {
      text: hi
        ? 'पासवर्ड रिकवरी लिंक काम न करने पर ईमेल में प्राप्त OTP कोड दर्ज करके पासवर्ड रीसेट करें।'
        : 'Use the numeric recovery verification code (OTP) from your email on the Forgot Password screen.',
      canResend: false,
      retryGoogle: false,
      retryReset: true,
    };
  }
  if (code === 'PKCE_SIGNUP_VERIFIER_MISSING') {
    return {
      text: raw,
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (code === 'AUTH_CODE_EXPIRED' || /expired|already.*used|invalid.*grant/i.test(raw)) {
    return {
      text: hi
        ? 'यह लिंक समाप्त हो चुका है या उपयोग किया जा चुका है। कृपया ईमेल OTP से पासवर्ड रीसेट करें या पुनः लॉग इन करें।'
        : 'This sign-in or verification link has expired or has already been used. Request a fresh email OTP reset or sign in again below.',
      canResend: false,
      retryGoogle: err?.flow !== 'recovery',
      retryReset: err?.flow === 'recovery',
    };
  }
  if (/OAUTH_IN_PROGRESS/i.test(raw)) {
    return {
      text: hi ? 'Google लॉग इन जारी है, कृपया प्रतीक्षा करें...' : 'Google sign-in redirect is already in progress. Please wait...',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/email not confirmed/i.test(raw)) {
    return {
      text: hi
        ? 'ईमेल अभी सत्यापित नहीं हुआ है। कृपया इनबॉक्स/स्पैम जांचें या नीचे से पुनः भेजें।'
        : 'Email not confirmed yet. Check your inbox (and spam folder) for the verification link, or resend verification below.',
      canResend: true,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/invalid login credentials/i.test(raw)) {
    return {
      text: hi
        ? 'अमान्य ईमेल या पासवर्ड। यदि आपने Google से खाता बनाया है तो "Continue with Google" या "पासवर्ड भूल गए" उपयोग करें।'
        : 'Invalid email or password. If you signed up using Google, click "Continue with Google" below or use "Forgot Password".',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/user already registered|already exists/i.test(raw)) {
    return {
      text: hi
        ? 'इस ईमेल से खाता पहले से मौजूद है। कृपया लॉग इन करें या "Continue with Google" चुनें।'
        : 'An account with this email already exists. Please Sign In with your password or click "Continue with Google".',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/identity.*already|manual linking|already linked/i.test(raw)) {
    return {
      text: hi
        ? 'यह Google खाता किसी अन्य उपयोगकर्ता प्रोफ़ाइल से पहले से जुड़ा है।'
        : 'This Google account is already associated with another user profile.',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  return { text: raw, canResend: false, retryGoogle: false, retryReset: false };
}

export async function renderAuthCallbackView(ctx) {
  const cfg = getPublicConfig();
  const lang = ctx.state.lang || 'en';
  if (!cfg.isConfigured) {
    return el('div', { className: 'card notice-banner warn' }, [
      el('h1', { text: 'Authentication Unavailable' }),
      el('p', { text: 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY first.' }),
    ]);
  }

  try {
    const { session, isRecovery, flow, nextPath, linked } = await completeAuthCallback(globalThis.location);

    if (isRecovery && session) {
      ctx.state.passwordRecovery = true;
      await ctx.refreshAuth(session);
      setTimeout(() => {
        if (parseLocation().route === 'auth') {
          navigate('/login?recovery=1', {}, { replace: true });
        }
      }, 0);
      return el('div', { className: 'card stack-sm', style: { maxWidth: '500px', margin: '0 auto' } }, [
        createBrandHeader(),
        el('p', { text: lang === 'hi' ? 'रिकवरी सत्र सत्यापित। पासवर्ड रीसेट फ़ॉर्म खुल रहा है...' : 'Verified recovery link. Opening password reset form...' }),
      ]);
    }

    if (!session) {
      return el('div', { className: 'card stack-md', style: { maxWidth: '520px', margin: '0 auto' } }, [
        createBrandHeader(),
        el('h1', { text: flow === 'recovery' ? 'Use Email OTP Recovery' : 'Verification Processed' }),
        el('p', {
          className: 'muted',
          text:
            flow === 'recovery'
              ? 'Request a 6-digit recovery code (OTP) on the Forgot Password screen to reset your password safely without link-prefetch issues.'
              : 'Your email verification link was opened, or no active session cookie was returned. Sign in to continue.',
        }),
        el('div', { className: 'flex-row' }, [
          flow === 'recovery'
            ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Reset Password with OTP', onClick: () => navigate('/login?mode=reset', {}, { replace: true }) })
            : el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Continue to Sign In', onClick: () => navigate('/login', {}, { replace: true }) }),
        ]),
      ]);
    }

    await ctx.refreshAuth(session);
    if (linked === 'google') showToast('Google account linked successfully');
    const dest = resolvePostAuthRoute(ctx.state.staffRole, nextPath);
    setTimeout(() => {
      if (parseLocation().route === 'auth') {
        navigate(dest, {}, { replace: true });
      }
    }, 0);
    return el('div', { className: 'card stack-sm', style: { maxWidth: '480px', margin: '0 auto' } }, [
      createBrandHeader(),
      el('h1', { text: 'Sign-In Complete' }),
      el('p', { className: 'muted', text: `Redirecting you to ${dest}...` }),
    ]);
  } catch (err) {
    const mapped = mapAuthErrorMessage(err, lang);
    const actions = [
      mapped.retryGoogle && cfg.enableGoogleOAuth
        ? (() => {
            const btn = el('button', {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              text: 'Continue with Google Again',
              onClick: async () => {
                btn.disabled = true;
                btn.textContent = 'Redirecting...';
                try {
                  await signInWithGoogle();
                } catch (gErr) {
                  btn.disabled = false;
                  btn.textContent = 'Continue with Google Again';
                  showToast(mapAuthErrorMessage(gErr, lang).text);
                }
              },
            });
            return btn;
          })()
        : null,
      mapped.retryReset
        ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: lang === 'hi' ? 'OTP से पासवर्ड रीसेट करें' : 'Reset with Email OTP', onClick: () => navigate('/login?mode=reset', {}, { replace: true }) })
        : null,
      el('button', { type: 'button', className: `btn ${mapped.retryGoogle || mapped.retryReset ? '' : 'btn-primary'} btn-sm`, text: t('authTabSignIn', lang), onClick: () => navigate('/login', {}, { replace: true }) }),
      el('button', { type: 'button', className: 'btn btn-sm', text: t('authGuestBtn', lang), onClick: () => navigate('/test-series') }),
    ].filter(Boolean);

    return el('div', { className: 'card notice-banner danger stack-md', style: { maxWidth: '540px', margin: '0 auto' } }, [
      createBrandHeader(),
      el('h1', { text: 'Authentication Callback Failed' }),
      el('p', { text: mapped.text }),
      el('div', { className: 'flex-row' }, actions),
    ]);
  }
}

export function renderAuthView(ctx, routeInfo = { query: {} }) {
  const cfg = getPublicConfig();
  const lang = ctx.state.lang || 'en';
  if (!cfg.isConfigured) {
    return el('div', { className: 'card notice-banner warn' }, [
      el('strong', { text: 'Authentication Unavailable: ' }),
      el('span', { text: 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY first.' }),
    ]);
  }

  const hash = globalThis.location?.hash || '';
  const search = globalThis.location?.search || '';
  const query = routeInfo?.query || {};
  const isRecovery = Boolean(ctx.state.passwordRecovery || hash.includes('type=recovery') || search.includes('recovery=1'));
  const requestedNext = query.next || '';

  if (ctx.state.user && !isRecovery) {
    const dest = resolvePostAuthRoute(ctx.state.staffRole, requestedNext);
    setTimeout(() => navigate(dest, {}, { replace: true }), 0);
    return el('div', { className: 'card', style: { maxWidth: '480px', margin: '0 auto' }, text: `Signed in. Redirecting to ${dest}...` });
  }

  let mode = isRecovery
    ? 'update_password'
    : query.mode === 'reset'
      ? 'reset'
      : query.mode === 'signup' && cfg.enablePublicSignup
        ? 'signup'
        : 'login';
  let email = '';
  let password = '';
  let confirmPassword = '';
  let displayName = '';
  let otpValue = '';
  let pendingVerificationEmail = '';
  let resendCountdown = 0;
  let countdownTimer = null;

  const msgEl = el('div', { className: 'notice-banner', style: { display: 'none' } });
  const resendWrap = el('div', { style: { display: 'none' } });
  const root = el('div', { className: 'card auth-card stack-md' });

  function stopCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function showNotice(type, text, showResend = false) {
    msgEl.className = `notice-banner ${type}`.trim();
    msgEl.style.display = 'block';
    msgEl.textContent = text;
    if (showResend && pendingVerificationEmail) {
      resendWrap.style.display = 'block';
      const resendBtn = el('button', {
        type: 'button',
        className: 'btn btn-sm',
        text: lang === 'hi' ? 'सत्यापन ईमेल पुनः भेजें' : 'Resend Verification Email',
        onClick: async () => {
          resendBtn.disabled = true;
          resendBtn.textContent = lang === 'hi' ? 'भेजा जा रहा है...' : 'Sending...';
          try {
            await resendVerificationEmail(pendingVerificationEmail);
            showNotice(
              'success',
              lang === 'hi'
                ? `${pendingVerificationEmail} पर सत्यापन ईमेल पुनः भेज दिया गया है।`
                : `Verification email resent to ${pendingVerificationEmail}. Please check your inbox and spam folder.`,
              false
            );
          } catch (rErr) {
            resendBtn.disabled = false;
            resendBtn.textContent = lang === 'hi' ? 'सत्यापन ईमेल पुनः भेजें' : 'Resend Verification Email';
            showNotice('danger', mapAuthErrorMessage(rErr, lang).text, false);
          }
        },
      });
      resendWrap.replaceChildren(resendBtn);
    } else {
      resendWrap.style.display = 'none';
      resendWrap.replaceChildren();
    }
  }

  function startOtpCooldown(btnEl, seconds = 60) {
    stopCountdown();
    resendCountdown = seconds;
    const updateLabel = () => {
      if (!root.isConnected && countdownTimer) {
        stopCountdown();
        return;
      }
      if (resendCountdown > 0) {
        btnEl.disabled = true;
        btnEl.textContent =
          lang === 'hi'
            ? `${t('authResendIn', lang)}: ${resendCountdown}s`
            : `${t('authResendIn', lang)} ${resendCountdown}s`;
      } else {
        btnEl.disabled = false;
        btnEl.textContent = t('authResendOtp', lang);
        stopCountdown();
      }
    };
    updateLabel();
    countdownTimer = setInterval(() => {
      resendCountdown -= 1;
      updateLabel();
    }, 1000);
  }

  function renderForm({ preserveNotice = false } = {}) {
    stopCountdown();
    if (!preserveNotice) {
      msgEl.style.display = 'none';
      resendWrap.style.display = 'none';
    }

    const submitLabel =
      mode === 'login'
        ? t('authSignInBtn', lang)
        : mode === 'signup'
          ? t('authSignupBtn', lang)
          : mode === 'update_password'
            ? t('authSavePassBtn', lang)
            : mode === 'reset_otp'
              ? t('authVerifyOtpBtn', lang)
              : t('authSendOtpBtn', lang);

    const submitId =
      mode === 'reset'
        ? 'auth-send-otp-btn'
        : mode === 'reset_otp'
          ? 'auth-verify-otp-btn'
          : mode === 'update_password'
            ? 'auth-save-pass-btn'
            : 'auth-submit-btn';

    const submitBtn = el('button', {
      id: submitId,
      type: 'submit',
      className: 'btn btn-primary',
      style: { width: '100%' },
      text: submitLabel,
    });

    const strengthWidget = mode === 'signup' || mode === 'update_password' ? createStrengthFeedback(lang) : null;
    const matchHint = mode === 'signup' || mode === 'update_password'
      ? el('div', { id: 'auth-pass-match', className: 'small', style: { marginTop: '4px', minHeight: '18px' } })
      : null;

    function refreshMatchHint() {
      if (!matchHint) return;
      if (!confirmPassword) {
        matchHint.textContent = '';
        matchHint.style.color = '';
        return;
      }
      const matched = password === confirmPassword;
      matchHint.textContent = matched ? t('authPasswordMatchOk', lang) : t('authPasswordMismatch', lang);
      matchHint.style.color = matched ? 'var(--success)' : 'var(--danger)';
    }

    let otpWidget = null;
    let resendOtpBtn = null;
    if (mode === 'reset_otp') {
      otpWidget = createOtpDigitGrid({
        length: cfg.otpLength,
        initialValue: otpValue,
        lang,
        onChange: (val) => { otpValue = val; },
      });
      resendOtpBtn = el('button', {
        id: 'auth-resend-otp-btn',
        type: 'button',
        className: 'btn btn-sm',
        text: t('authResendOtp', lang),
        onClick: async () => {
          resendOtpBtn.disabled = true;
          resendOtpBtn.textContent = lang === 'hi' ? 'भेजा जा रहा है...' : 'Sending...';
          try {
            await sendPasswordReset(email);
            otpValue = '';
            otpWidget?.clear();
            showNotice(
              'success',
              lang === 'hi'
                ? `${email} पर नया ${cfg.otpLength}-अंकों का रिकवरी कोड भेज दिया गया है।`
                : `A new ${cfg.otpLength}-digit recovery code was sent if ${email} is registered.`,
              false
            );
            startOtpCooldown(resendOtpBtn, 60);
          } catch (rErr) {
            resendOtpBtn.disabled = false;
            resendOtpBtn.textContent = t('authResendOtp', lang);
            showNotice('danger', mapAuthErrorMessage(rErr, lang).text, false);
          }
        },
      });
      if (resendCountdown > 0) {
        startOtpCooldown(resendOtpBtn, resendCountdown);
      }
    }

    const formFields = [];

    if (mode === 'signup') {
      formFields.push(
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'auth-name', text: t('authFullName', lang) }),
          el('input', {
            id: 'auth-name',
            type: 'text',
            required: true,
            value: displayName,
            placeholder: lang === 'hi' ? 'आपका पूरा नाम' : 'Your full name',
            onInput: (e) => { displayName = e.target.value; },
          }),
        ])
      );
    }

    if (mode === 'login' || mode === 'signup' || mode === 'reset') {
      formFields.push(
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'auth-email', text: t('authEmail', lang) }),
          el('input', {
            id: 'auth-email',
            type: 'email',
            required: true,
            value: email,
            placeholder: 'you@example.com',
            onInput: (e) => { email = e.target.value; },
          }),
        ])
      );
    }

    if (mode === 'reset_otp') {
      formFields.push(
        el('div', { className: 'card-pale space-between' }, [
          el('span', { className: 'small', text: email }),
          el('button', {
            id: 'auth-change-email-btn',
            type: 'button',
            className: 'btn btn-sm',
            text: t('authChangeEmail', lang),
            onClick: () => {
              otpValue = '';
              mode = 'reset';
              renderForm();
            },
          }),
        ]),
        el('div', { className: 'stack-sm' }, [
          el('label', {
            className: 'field-label',
            htmlFor: 'auth-otp-0',
            text: lang === 'hi'
              ? `${cfg.otpLength}-अंकों का सत्यापन कोड (OTP) दर्ज करें या पेस्ट करें`
              : `Enter or paste your ${cfg.otpLength}-digit verification code`,
          }),
          otpWidget.node,
        ]),
        el('div', { className: 'space-between' }, [
          resendOtpBtn,
          el('span', {
            className: 'small muted',
            text: lang === 'hi' ? 'स्पैम फ़ोल्डर भी जांचें' : 'Check inbox & spam folder',
          }),
        ])
      );
    }

    if (mode === 'login' || mode === 'signup' || mode === 'update_password') {
      const passField = createPasswordInputRow({
        id: 'auth-pass',
        toggleId: 'toggle-auth-pass',
        label: mode === 'update_password' ? t('authNewPassword', lang) : t('authPassword', lang),
        minLength: mode === 'login' ? undefined : 8,
        placeholder: mode === 'login'
          ? (lang === 'hi' ? 'अपना पासवर्ड दर्ज करें' : 'Enter your password')
          : (lang === 'hi' ? 'कम से कम 8 अक्षर/अंक' : 'Minimum 8 characters'),
        lang,
        onInput: (val) => {
          password = val;
          strengthWidget?.update(val);
          refreshMatchHint();
        },
      });
      formFields.push(
        el('div', {}, [passField.node, strengthWidget ? strengthWidget.node : null].filter(Boolean))
      );
    }

    if (mode === 'signup' || mode === 'update_password') {
      const confirmField = createPasswordInputRow({
        id: 'auth-pass-confirm',
        toggleId: 'toggle-auth-pass-confirm',
        label: t('authConfirmPassword', lang),
        minLength: 8,
        placeholder: lang === 'hi' ? 'पासवर्ड दोबारा दर्ज करें' : 'Re-enter password',
        lang,
        onInput: (val) => {
          confirmPassword = val;
          refreshMatchHint();
        },
      });
      formFields.push(el('div', {}, [confirmField.node, matchHint]));
    }

    formFields.push(submitBtn);

    const form = el('form', {
      className: 'stack-sm',
      onSubmit: async (ev) => {
        ev.preventDefault();
        submitBtn.disabled = true;
        submitBtn.textContent = lang === 'hi' ? 'प्रतीक्षा करें...' : 'Please wait...';
        msgEl.style.display = 'none';
        resendWrap.style.display = 'none';

        try {
          if (mode === 'login') {
            pendingVerificationEmail = email.trim();
            const data = await signInWithEmail(email.trim(), password);
            await ctx.refreshAuth(data?.session ?? undefined);
            const dest = resolvePostAuthRoute(ctx.state.staffRole, requestedNext);
            navigate(dest, {}, { replace: true });
          } else if (mode === 'signup') {
            if (password.length < 8) {
              throw new Error('Password must be at least 8 characters long.');
            }
            if (password !== confirmPassword) {
              throw new Error('Passwords do not match.');
            }
            pendingVerificationEmail = email.trim();
            const res = await signUpWithEmail(email.trim(), password, displayName.trim());
            if (res.duplicateAccount) {
              showNotice(
                'warn',
                lang === 'hi'
                  ? 'इस ईमेल से खाता पहले से मौजूद है। कृपया लॉग इन करें, पासवर्ड रीसेट करें, या Google से जारी रखें।'
                  : 'An account with this email already exists. Please Sign In with your password, reset your password with OTP, or Continue with Google.',
                false
              );
              return;
            }
            if (res.session) {
              await ctx.refreshAuth(res.session);
              navigate(resolvePostAuthRoute(ctx.state.staffRole, requestedNext), {}, { replace: true });
            } else {
              showNotice(
                'success',
                lang === 'hi'
                  ? `खाता पंजीकृत हो गया! ${pendingVerificationEmail} पर सत्यापन ईमेल भेजा गया है।`
                  : `Account registered! Verification email sent to ${pendingVerificationEmail}. Verify your email to sign in.`,
                true
              );
            }
          } else if (mode === 'reset') {
            const targetEmail = email.trim();
            await sendPasswordReset(targetEmail);
            email = targetEmail;
            otpValue = '';
            resendCountdown = 60;
            mode = 'reset_otp';
            renderForm({ preserveNotice: true });
            showNotice(
              'success',
              lang === 'hi'
                ? `यदि ${targetEmail} से खाता पंजीकृत है, तो ${cfg.otpLength}-अंकों का सत्यापन कोड भेज दिया गया है।`
                : `If an account matches ${targetEmail}, a ${cfg.otpLength}-digit verification code has been sent to your email.`,
              false
            );
            return;
          } else if (mode === 'reset_otp') {
            const res = await verifyPasswordRecoveryOtp({
              email,
              token: otpValue,
              expectedLength: cfg.otpLength,
            });
            ctx.state.passwordRecovery = true;
            await ctx.refreshAuth(res.session);
            password = '';
            confirmPassword = '';
            otpValue = '';
            mode = 'update_password';
            if (globalThis.history?.replaceState) {
              globalThis.history.replaceState(null, '', '/login?recovery=1');
            }
            renderForm({ preserveNotice: true });
            showNotice(
              'success',
              lang === 'hi'
                ? 'कोड सत्यापित! कृपया अपना नया पासवर्ड सेट करें।'
                : 'Verification code confirmed. Set a new password below.',
              false
            );
            return;
          } else if (mode === 'update_password') {
            if (password.length < 8 || password !== confirmPassword) {
              throw new Error('Passwords must match and be at least 8 characters long.');
            }
            await updateUserPassword(password);
            ctx.state.passwordRecovery = false;
            if (globalThis.history?.replaceState) {
              globalThis.history.replaceState(null, '', '/login?reset=success');
            }
            await signOutUser();
            await ctx.refreshAuth(null);
            password = '';
            confirmPassword = '';
            mode = 'login';
            renderForm({ preserveNotice: true });
            showNotice(
              'success',
              lang === 'hi'
                ? 'पासवर्ड सफलतापूर्वक बदल दिया गया! कृपया अपने नए पासवर्ड से लॉग इन करें।'
                : 'Password updated successfully! Sign in below using your new password.',
              false
            );
            return;
          }
        } catch (err) {
          const mapped = mapAuthErrorMessage(err, lang);
          showNotice('danger', mapped.text, mapped.canResend);
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = submitLabel;
        }
      },
    }, formFields);

    const googleBtn = cfg.enableGoogleOAuth && (mode === 'login' || mode === 'signup')
      ? (() => {
          const btn = el('button', {
            id: 'auth-google-btn',
            type: 'button',
            className: 'btn',
            style: { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontWeight: '600' },
            onClick: async () => {
              btn.disabled = true;
              btn.replaceChildren(createGoogleLogoSvg(), document.createTextNode(lang === 'hi' ? 'Google पर भेजा जा रहा है...' : 'Redirecting to Google...'));
              try {
                await signInWithGoogle({ next: requestedNext });
              } catch (err) {
                btn.disabled = false;
                btn.replaceChildren(createGoogleLogoSvg(), document.createTextNode('Continue with Google'));
                showNotice('danger', mapAuthErrorMessage(err, lang).text, false);
              }
            },
          }, [
            createGoogleLogoSvg(),
            document.createTextNode('Continue with Google'),
          ]);
          return btn;
        })()
      : null;

    const headingText =
      mode === 'login'
        ? t('authTitleSignIn', lang)
        : mode === 'signup'
          ? t('authTitleSignup', lang)
          : mode === 'reset_otp'
            ? t('authTitleResetOtp', lang)
            : mode === 'update_password'
              ? t('authTitleSetPassword', lang)
              : t('authTitleResetRequest', lang);

    root.replaceChildren(
      createBrandHeader(),
      el('h1', { text: headingText }),
      el('p', { className: 'small muted', text: t('authSubtitle', lang) }),
      mode !== 'update_password'
        ? el('div', { className: 'tabs-bar' }, [
            el('button', {
              id: 'tab-login',
              type: 'button',
              className: `btn btn-sm ${mode === 'login' ? 'btn-primary' : ''}`,
              text: t('authTabSignIn', lang),
              onClick: () => { mode = 'login'; renderForm(); },
            }),
            cfg.enablePublicSignup
              ? el('button', {
                  id: 'tab-signup',
                  type: 'button',
                  className: `btn btn-sm ${mode === 'signup' ? 'btn-primary' : ''}`,
                  text: t('authTabSignup', lang),
                  onClick: () => { mode = 'signup'; renderForm(); },
                })
              : null,
            el('button', {
              id: 'tab-reset',
              type: 'button',
              className: `btn btn-sm ${mode === 'reset' || mode === 'reset_otp' ? 'btn-primary' : ''}`,
              text: t('authTabReset', lang),
              onClick: () => { mode = 'reset'; renderForm(); },
            }),
          ])
        : null,
      !cfg.enablePublicSignup && mode === 'login'
        ? el('div', { className: 'notice-banner', text: 'Public email registration is disabled in this environment. Existing accounts and Guest Practice remain active.' })
        : null,
      mode === 'update_password' && !ctx.state.user
        ? el('div', { className: 'notice-banner warn', text: lang === 'hi' ? 'सक्रिय रिकवरी सत्र आवश्यक है। यदि OTP सत्यापित नहीं है तो "पासवर्ड भूल गए" से नया कोड भेजें।' : 'Active recovery session required. Request and verify an email OTP under Forgot Password if you have not verified yet.' })
        : null,
      msgEl,
      resendWrap,
      googleBtn,
      googleBtn ? el('div', { className: 'small muted', style: { textAlign: 'center' }, text: lang === 'hi' ? '— या ईमेल व पासवर्ड से —' : '— OR with email & password —' }) : null,
      form,
      mode === 'update_password'
        ? el('div', { className: 'flex-row' }, [
            el('button', {
              id: 'auth-back-reset-btn',
              type: 'button',
              className: 'btn btn-sm',
              text: lang === 'hi' ? 'ईमेल OTP द्वारा रीसेट करें' : 'Reset via Email OTP Instead',
              onClick: async () => {
                ctx.state.passwordRecovery = false;
                mode = 'reset';
                if (globalThis.history?.replaceState) {
                  globalThis.history.replaceState(null, '', '/login?mode=reset');
                }
                renderForm();
              },
            }),
          ])
        : null,
      el('div', { className: 'card-pale space-between' }, [
        el('span', { className: 'small muted', text: t('authGuestPrompt', lang) }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: t('authGuestBtn', lang),
          onClick: () => navigate('/test-series'),
        }),
      ])
    );

    if (mode === 'reset_otp') {
      otpWidget?.focusFirst();
    }
  }

  renderForm();
  if (query.reset === 'success' && mode === 'login') {
    showNotice(
      'success',
      lang === 'hi'
        ? 'पासवर्ड सफलतापूर्वक बदल दिया गया! कृपया अपने नए पासवर्ड से लॉग इन करें।'
        : 'Password updated successfully! Sign in below using your new password.',
      false
    );
  }
  return root;
}
