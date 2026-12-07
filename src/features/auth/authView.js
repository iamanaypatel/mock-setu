/**
 * Auth View: Sign In, Verified Sign Up (when enabled), Password Reset & Recovery, Optional Google OAuth.
 */
import { getPublicConfig } from '../../lib/config.js';
import { el } from '../../lib/dom.js';
import { navigate } from '../../lib/router.js';
import {
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  updateUserPassword,
} from './authService.js';

export function renderAuthView(ctx) {
  const cfg = getPublicConfig();
  if (!cfg.isConfigured) {
    return el('div', { className: 'card notice-banner warn' }, [
      el('strong', { text: 'Authentication Unavailable: ' }),
      el('span', { text: 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY first.' }),
    ]);
  }

  const hash = globalThis.location?.hash || '';
  const search = globalThis.location?.search || '';
  const isRecovery = Boolean(ctx.state.passwordRecovery || hash.includes('type=recovery') || search.includes('recovery=1'));

  if (ctx.state.user && !isRecovery) {
    setTimeout(() => navigate('/dashboard', {}, { replace: true }), 0);
    return el('div', { className: 'card', text: 'Signed in. Opening your dashboard...' });
  }

  let mode = isRecovery ? 'update_password' : 'login'; // login | signup | reset | update_password
  let email = '';
  let password = '';
  let confirmPassword = '';
  let displayName = '';
  const msgEl = el('div', { className: 'notice-banner', style: { display: 'none' } });
  const root = el('div', { className: 'card stack-md', style: { maxWidth: '480px', margin: '0 auto' } });

  function renderForm() {
    msgEl.style.display = 'none';
    const submitBtn = el('button', {
      type: 'submit',
      className: 'btn btn-primary',
      style: { width: '100%' },
      text:
        mode === 'login'
          ? 'Sign In'
          : mode === 'signup'
            ? 'Create Account'
            : mode === 'update_password'
              ? 'Save New Password'
              : 'Send Reset Link',
    });

    const form = el('form', {
      className: 'stack-sm',
      onSubmit: async (ev) => {
        ev.preventDefault();
        submitBtn.disabled = true;
        msgEl.style.display = 'none';
        try {
          if (mode === 'login') {
            const data = await signInWithEmail(email.trim(), password);
            await ctx.refreshAuth(data?.session || null);
            navigate('/dashboard');
          } else if (mode === 'signup') {
            const res = await signUpWithEmail(email.trim(), password, displayName.trim());
            msgEl.className = 'notice-banner success';
            msgEl.style.display = 'block';
            msgEl.textContent = res.session
              ? 'Account created and signed in.'
              : 'Verification link sent to your email. Please confirm your email before signing in.';
            if (res.session) {
              await ctx.refreshAuth();
              navigate('/dashboard');
            }
          } else if (mode === 'update_password') {
            if (password.length < 8 || password !== confirmPassword) {
              throw new Error('Passwords must match and be at least 8 characters long.');
            }
            await updateUserPassword(password);
            ctx.state.passwordRecovery = false;
            msgEl.className = 'notice-banner success';
            msgEl.style.display = 'block';
            msgEl.textContent = 'Password updated successfully. Redirecting to dashboard...';
            await ctx.refreshAuth();
            setTimeout(() => navigate('/dashboard', {}, { replace: true }), 800);
          } else {
            await sendPasswordReset(email.trim());
            msgEl.className = 'notice-banner success';
            msgEl.style.display = 'block';
            msgEl.textContent = 'If an account matches this email, a password reset link has been sent.';
          }
        } catch (err) {
          msgEl.className = 'notice-banner danger';
          msgEl.style.display = 'block';
          const rawMsg = String(err?.message || 'Authentication failed');
          if (/email not confirmed/i.test(rawMsg)) {
            msgEl.textContent = 'Email not confirmed yet. Open Supabase Dashboard -> Authentication -> Users -> Confirm user (or verify via email link), then sign in again.';
          } else if (/invalid login credentials/i.test(rawMsg)) {
            msgEl.textContent = 'Invalid email or password. Confirm that this user exists in Supabase Dashboard -> Authentication -> Users and check your password or use Forgot Password.';
          } else {
            msgEl.textContent = rawMsg;
          }
        } finally {
          submitBtn.disabled = false;
        }
      },
    }, [
      mode === 'signup'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-name', text: 'Display Name' }),
            el('input', { id: 'auth-name', type: 'text', required: true, placeholder: 'Your name', onInput: (e) => { displayName = e.target.value; } }),
          ])
        : null,
      mode !== 'update_password'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-email', text: 'Email' }),
            el('input', { id: 'auth-email', type: 'email', required: true, placeholder: 'you@example.com', onInput: (e) => { email = e.target.value; } }),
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
      mode === 'update_password'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-pass-confirm', text: 'Confirm New Password' }),
            el('input', { id: 'auth-pass-confirm', type: 'password', required: true, minLength: 8, placeholder: 'Re-enter new password', onInput: (e) => { confirmPassword = e.target.value; } }),
          ])
        : null,
      submitBtn,
    ]);

    root.replaceChildren(
      el('h1', {
        text:
          mode === 'login'
            ? 'Sign In to Mock Setu'
            : mode === 'signup'
              ? 'Create Account'
              : mode === 'update_password'
                ? 'Set New Password'
                : 'Reset Password',
      }),
      el('p', { className: 'small muted', text: 'Sign in to sync attempts, access ranked fixed mocks, bookmarks, and mistake notebook. Guest practice is also available directly on published tests.' }),
      !cfg.enablePublicSignup && mode === 'login'
        ? el('div', { className: 'notice-banner', text: 'Public email signup is currently disabled pending mail provider setup. Existing accounts and Guest Practice remain active.' })
        : null,
      msgEl,
      form,
      cfg.enableGoogleOAuth && (mode === 'login' || mode === 'signup')
        ? el('button', {
            type: 'button',
            className: 'btn',
            style: { width: '100%' },
            text: 'Continue with Google',
            onClick: async () => {
              try {
                await signInWithGoogle();
              } catch (err) {
                msgEl.className = 'notice-banner danger';
                msgEl.style.display = 'block';
                msgEl.textContent = err.message;
              }
            },
          })
        : null,
      mode !== 'update_password'
        ? el('div', { className: 'flex-row', style: { justifyContent: 'space-between' } }, [
            cfg.enablePublicSignup
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: mode === 'signup' ? 'Already have an account? Sign In' : 'Create New Account',
                  onClick: () => {
                    mode = mode === 'signup' ? 'login' : 'signup';
                    renderForm();
                  },
                })
              : null,
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              text: mode === 'reset' ? 'Back to Sign In' : 'Forgot Password?',
              onClick: () => {
                mode = mode === 'reset' ? 'login' : 'reset';
                renderForm();
              },
            }),
          ])
        : null
    );
  }

  renderForm();
  return root;
}
