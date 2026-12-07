/**
 * Auth View & OAuth/Verification Callback Handler:
 * Supports Email+Password Sign In, Student Registration + Email Verification + Resend,
 * Duplicate Account Prevention / Guidance, Password Reset & Recovery, Continue with Google (PKCE),
 * Guest Practice Entry, & Verified Database Role Redirects (staff -> /admin, learner -> /dashboard).
 */
import { getPublicConfig } from '../../lib/config.js';
import { el } from '../../lib/dom.js';
import { navigate, parseLocation } from '../../lib/router.js';
import { showToast } from '../../components/shell.js';
import {
  completeAuthCallback,
  resendVerificationEmail,
  resolvePostAuthRoute,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  updateUserPassword,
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

function mapAuthErrorMessage(err) {
  const raw = String(err?.message || 'Authentication failed');
  const code = String(err?.code || '');
  if (code === 'PKCE_VERIFIER_MISSING' || /code verifier not found/i.test(raw)) {
    return {
      text: raw.includes('browser storage')
        ? raw
        : 'Sign-in verification could not be completed because the PKCE security verifier was not found in browser storage (for example, login started in another tab/browser or a spent callback link was reloaded).',
      canResend: false,
      retryGoogle: true,
      retryReset: false,
    };
  }
  if (code === 'PKCE_RECOVERY_VERIFIER_MISSING') {
    return {
      text: raw,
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
      text: 'This sign-in or verification link has expired or has already been used. Please sign in again below.',
      canResend: false,
      retryGoogle: true,
      retryReset: err?.flow === 'recovery',
    };
  }
  if (/OAUTH_IN_PROGRESS/i.test(raw)) {
    return {
      text: 'Google sign-in redirect is already in progress. Please wait...',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/email not confirmed/i.test(raw)) {
    return {
      text: 'Email not confirmed yet. Check your inbox (and spam folder) for the verification link, or resend verification below.',
      canResend: true,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/invalid login credentials/i.test(raw)) {
    return {
      text: 'Invalid email or password. If you signed up using Google, click "Continue with Google" below or use "Forgot Password?".',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/user already registered|already exists/i.test(raw)) {
    return {
      text: 'An account with this email already exists. Please Sign In with your password or click "Continue with Google".',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/identity.*already|manual linking|already linked/i.test(raw)) {
    return {
      text: 'This Google account is already associated with another user profile.',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  if (/rate limit|too many requests/i.test(raw)) {
    return {
      text: 'Too many authentication attempts. Please wait a minute and try again.',
      canResend: false,
      retryGoogle: false,
      retryReset: false,
    };
  }
  return { text: raw, canResend: false, retryGoogle: false, retryReset: false };
}

export async function renderAuthCallbackView(ctx) {
  const cfg = getPublicConfig();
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
      return el('div', { className: 'card', text: 'Verified reset link. Opening password reset form...' });
    }

    if (!session) {
      return el('div', { className: 'card stack-md', style: { maxWidth: '520px', margin: '0 auto' } }, [
        el('h1', { text: flow === 'recovery' ? 'Reset Link Processed' : 'Verification Processed' }),
        el('p', {
          className: 'muted',
          text:
            flow === 'recovery'
              ? 'No active recovery session was returned. Open the reset link in the same browser where you requested it, or request a new reset link below.'
              : 'Your email verification link was opened, or no active session cookie was returned. Sign in to continue.',
        }),
        el('div', { className: 'flex-row' }, [
          flow === 'recovery'
            ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Request New Reset Link', onClick: () => navigate('/login?mode=reset', {}, { replace: true }) })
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
      el('h1', { text: 'Sign-In Complete' }),
      el('p', { className: 'muted', text: `Redirecting you to ${dest}...` }),
    ]);
  } catch (err) {
    const mapped = mapAuthErrorMessage(err);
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
                  showToast(mapAuthErrorMessage(gErr).text);
                }
              },
            });
            return btn;
          })()
        : null,
      mapped.retryReset
        ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Request New Reset Link', onClick: () => navigate('/login?mode=reset', {}, { replace: true }) })
        : null,
      el('button', { type: 'button', className: `btn ${mapped.retryGoogle || mapped.retryReset ? '' : 'btn-primary'} btn-sm`, text: 'Back to Sign In', onClick: () => navigate('/login', {}, { replace: true }) }),
      el('button', { type: 'button', className: 'btn btn-sm', text: 'Try Guest Practice', onClick: () => navigate('/test-series') }),
    ].filter(Boolean);

    return el('div', { className: 'card notice-banner danger stack-md', style: { maxWidth: '540px', margin: '0 auto' } }, [
      el('h1', { text: 'Authentication Callback Failed' }),
      el('p', { text: mapped.text }),
      el('div', { className: 'flex-row' }, actions),
    ]);
  }
}

export function renderAuthView(ctx, routeInfo = { query: {} }) {
  const cfg = getPublicConfig();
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
  let pendingVerificationEmail = '';
  const msgEl = el('div', { className: 'notice-banner', style: { display: 'none' } });
  const resendWrap = el('div', { style: { display: 'none' } });
  const root = el('div', { className: 'card stack-md', style: { maxWidth: '500px', margin: '0 auto' } });

  function showNotice(type, text, showResend = false) {
    msgEl.className = `notice-banner ${type}`.trim();
    msgEl.style.display = 'block';
    msgEl.textContent = text;
    if (showResend && pendingVerificationEmail) {
      resendWrap.style.display = 'block';
      const resendBtn = el('button', {
        type: 'button',
        className: 'btn btn-sm',
        text: 'Resend Verification Email',
        onClick: async () => {
          resendBtn.disabled = true;
          resendBtn.textContent = 'Sending...';
          try {
            await resendVerificationEmail(pendingVerificationEmail);
            showNotice('success', `Verification email resent to ${pendingVerificationEmail}. Please check your inbox and spam folder.`, false);
          } catch (rErr) {
            resendBtn.disabled = false;
            resendBtn.textContent = 'Resend Verification Email';
            showNotice('danger', mapAuthErrorMessage(rErr).text, false);
          }
        },
      });
      resendWrap.replaceChildren(resendBtn);
    } else {
      resendWrap.style.display = 'none';
      resendWrap.replaceChildren();
    }
  }

  function renderForm() {
    msgEl.style.display = 'none';
    resendWrap.style.display = 'none';

    const submitLabel =
      mode === 'login'
        ? 'Sign In with Email'
        : mode === 'signup'
          ? 'Create Student Account'
          : mode === 'update_password'
            ? 'Save New Password'
            : 'Send Reset Link';

    const submitBtn = el('button', {
      type: 'submit',
      className: 'btn btn-primary',
      style: { width: '100%' },
      text: submitLabel,
    });

    const form = el('form', {
      className: 'stack-sm',
      onSubmit: async (ev) => {
        ev.preventDefault();
        submitBtn.disabled = true;
        submitBtn.textContent = 'Please wait...';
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
                'An account with this email already exists. Please Sign In with your password, reset your password, or Continue with Google.',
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
                `Account registered! Verification email sent to ${pendingVerificationEmail}. Verify your email to sign in.`,
                true
              );
            }
          } else if (mode === 'update_password') {
            if (password.length < 8 || password !== confirmPassword) {
              throw new Error('Passwords must match and be at least 8 characters long.');
            }
            await updateUserPassword(password);
            ctx.state.passwordRecovery = false;
            showNotice('success', 'Password updated successfully. Redirecting...', false);
            await ctx.refreshAuth();
            const dest = resolvePostAuthRoute(ctx.state.staffRole, requestedNext);
            setTimeout(() => {
              if (parseLocation().route === 'login') {
                navigate(dest, {}, { replace: true });
              }
            }, 600);
          } else {
            await sendPasswordReset(email.trim());
            showNotice('success', 'If an account matches this email, a password reset link has been sent.', false);
          }
        } catch (err) {
          const mapped = mapAuthErrorMessage(err);
          showNotice('danger', mapped.text, mapped.canResend);
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = submitLabel;
        }
      },
    }, [
      mode === 'signup'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-name', text: 'Full Name' }),
            el('input', { id: 'auth-name', type: 'text', required: true, value: displayName, placeholder: 'Your full name', onInput: (e) => { displayName = e.target.value; } }),
          ])
        : null,
      mode !== 'update_password'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-email', text: 'Email Address' }),
            el('input', { id: 'auth-email', type: 'email', required: true, value: email, placeholder: 'you@example.com', onInput: (e) => { email = e.target.value; } }),
          ])
        : null,
      mode !== 'reset'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-pass', text: mode === 'update_password' ? 'New Password' : 'Password' }),
            el('input', {
              id: 'auth-pass',
              type: 'password',
              required: true,
              ...(mode === 'login' ? {} : { minLength: 8 }),
              placeholder: mode === 'login' ? 'Enter your password' : 'Minimum 8 characters',
              onInput: (e) => { password = e.target.value; },
            }),
          ])
        : null,
      mode === 'signup' || mode === 'update_password'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-pass-confirm', text: 'Confirm Password' }),
            el('input', { id: 'auth-pass-confirm', type: 'password', required: true, minLength: 8, placeholder: 'Re-enter password', onInput: (e) => { confirmPassword = e.target.value; } }),
          ])
        : null,
      submitBtn,
    ]);

    const googleBtn = cfg.enableGoogleOAuth && (mode === 'login' || mode === 'signup')
      ? (() => {
          const btn = el('button', {
            id: 'auth-google-btn',
            type: 'button',
            className: 'btn',
            style: { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', fontWeight: '600' },
            onClick: async () => {
              btn.disabled = true;
              const origNodes = [createGoogleLogoSvg(), document.createTextNode('Redirecting to Google...')];
              btn.replaceChildren(...origNodes);
              try {
                await signInWithGoogle({ next: requestedNext });
              } catch (err) {
                btn.disabled = false;
                btn.replaceChildren(createGoogleLogoSvg(), document.createTextNode('Continue with Google'));
                showNotice('danger', mapAuthErrorMessage(err).text, false);
              }
            },
          }, [
            createGoogleLogoSvg(),
            document.createTextNode('Continue with Google'),
          ]);
          return btn;
        })()
      : null;

    root.replaceChildren(
      el('h1', {
        text:
          mode === 'login'
            ? 'Sign In to Mock Setu'
            : mode === 'signup'
              ? 'Create Student Account'
              : mode === 'update_password'
                ? 'Set New Password'
                : 'Reset Password',
      }),
      el('p', {
        className: 'small muted',
        text: 'Access ranked mocks, cross-device progress, bookmarks, and your Mistake Notebook. All new registrations receive learner access.',
      }),
      mode !== 'update_password'
        ? el('div', { className: 'tabs-bar' }, [
            el('button', {
              id: 'tab-login',
              type: 'button',
              className: `btn btn-sm ${mode === 'login' ? 'btn-primary' : ''}`,
              text: 'Sign In',
              onClick: () => { mode = 'login'; renderForm(); },
            }),
            cfg.enablePublicSignup
              ? el('button', {
                  id: 'tab-signup',
                  type: 'button',
                  className: `btn btn-sm ${mode === 'signup' ? 'btn-primary' : ''}`,
                  text: 'Register',
                  onClick: () => { mode = 'signup'; renderForm(); },
                })
              : null,
            el('button', {
              id: 'tab-reset',
              type: 'button',
              className: `btn btn-sm ${mode === 'reset' ? 'btn-primary' : ''}`,
              text: 'Forgot Password',
              onClick: () => { mode = 'reset'; renderForm(); },
            }),
          ])
        : null,
      !cfg.enablePublicSignup && mode === 'login'
        ? el('div', { className: 'notice-banner', text: 'Public email registration is disabled in this environment. Existing accounts and Guest Practice remain active.' })
        : null,
      msgEl,
      resendWrap,
      googleBtn,
      googleBtn ? el('div', { className: 'small muted', style: { textAlign: 'center' }, text: '— OR with email & password —' }) : null,
      form,
      el('div', { className: 'card-pale space-between' }, [
        el('span', { className: 'small muted', text: 'Want to try a mock test without registering?' }),
        el('button', {
          type: 'button',
          className: 'btn btn-sm',
          text: 'Guest Practice',
          onClick: () => navigate('/test-series'),
        }),
      ])
    );
  }

  renderForm();
  return root;
}
