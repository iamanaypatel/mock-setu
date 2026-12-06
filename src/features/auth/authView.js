/**
 * Auth View: Sign In, Verified Sign Up (when enabled), Password Reset, Optional Google OAuth.
 */
import { getPublicConfig } from '../../lib/config.js';
import { el } from '../../lib/dom.js';
import { navigate } from '../../lib/router.js';
import { sendPasswordReset, signInWithEmail, signInWithGoogle, signUpWithEmail } from './authService.js';

export function renderAuthView(ctx) {
  const cfg = getPublicConfig();
  if (!cfg.isConfigured) {
    return el('div', { className: 'card notice-banner warn' }, [
      el('strong', { text: 'Authentication Unavailable: ' }),
      el('span', { text: 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY first.' }),
    ]);
  }

  if (ctx.state.user) {
    navigate('/dashboard', {}, { replace: true });
    return el('div', {});
  }

  let mode = 'login'; // login | signup | reset
  let email = '';
  let password = '';
  let displayName = '';
  const msgEl = el('div', { className: 'notice-banner', style: { display: 'none' } });
  const root = el('div', { className: 'card stack-md', style: { maxWidth: '480px', margin: '0 auto' } });

  function renderForm() {
    msgEl.style.display = 'none';
    const submitBtn = el('button', {
      type: 'submit',
      className: 'btn btn-primary',
      style: { width: '100%' },
      text: mode === 'login' ? 'Sign In' : mode === 'signup' ? 'Create Account' : 'Send Reset Link',
    });

    const form = el('form', {
      className: 'stack-sm',
      onSubmit: async (ev) => {
        ev.preventDefault();
        submitBtn.disabled = true;
        msgEl.style.display = 'none';
        try {
          if (mode === 'login') {
            await signInWithEmail(email.trim(), password);
            await ctx.refreshAuth();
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
          } else {
            await sendPasswordReset(email.trim());
            msgEl.className = 'notice-banner success';
            msgEl.style.display = 'block';
            msgEl.textContent = 'If an account matches this email, a password reset link has been sent.';
          }
        } catch (err) {
          msgEl.className = 'notice-banner danger';
          msgEl.style.display = 'block';
          msgEl.textContent = err.message || 'Authentication failed';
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
      el('div', {}, [
        el('label', { className: 'field-label', htmlFor: 'auth-email', text: 'Email' }),
        el('input', { id: 'auth-email', type: 'email', required: true, placeholder: 'you@example.com', onInput: (e) => { email = e.target.value; } }),
      ]),
      mode !== 'reset'
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'auth-pass', text: 'Password' }),
            el('input', { id: 'auth-pass', type: 'password', required: true, minLength: 8, placeholder: 'Minimum 8 characters', onInput: (e) => { password = e.target.value; } }),
          ])
        : null,
      submitBtn,
    ]);

    root.replaceChildren(
      el('h1', { text: mode === 'login' ? 'Sign In to Mock Setu' : mode === 'signup' ? 'Create Account' : 'Reset Password' }),
      el('p', { className: 'small muted', text: 'Sign in to sync attempts, access ranked fixed mocks, bookmarks, and mistake notebook. Guest practice is also available directly on published tests.' }),
      !cfg.enablePublicSignup && mode === 'login'
        ? el('div', { className: 'notice-banner', text: 'Public email signup is currently disabled pending mail provider setup. Existing accounts and Guest Practice remain active.' })
        : null,
      msgEl,
      form,
      cfg.enableGoogleOAuth && mode !== 'reset'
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
      el('div', { className: 'flex-row', style: { justifyContent: 'space-between' } }, [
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
    );
  }

  renderForm();
  return root;
}
