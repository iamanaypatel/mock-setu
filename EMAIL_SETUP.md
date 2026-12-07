# Authentication Email Branding & SMTP Setup Guide — Mock Setu 3.0

This guide configures Mock Setu's branded HTML authentication emails, custom sender name (`Mock Setu`), anti-tracking protection for PKCE links, and the separately authorized welcome email workflow on Supabase Free + Vercel Hobby.

---

## 1. Branded Email Templates (`supabase/email-templates/`)

All 8 templates share Mock Setu's original horizontal PNG logo (`{{ .SiteURL }}/assets/logo.png`), royal blue accent (`#1D4ED8`), crisp white card layout (`#FFFFFF` on `#F8FAFC`), inline CSS for Gmail/Outlook compatibility, responsive `@media` padding, single-use security notices, and explicit footer links.

Paste each template HTML verbatim into **Supabase Dashboard (`dsikcfkynxwfngaflpzy`) → Authentication → Email Templates** (or **Notifications**):

| Auth Flow | Template File | Supabase Dashboard Slot | Recommended Subject | Key Variables Used |
| --- | --- | --- | --- | --- |
| 1. Email Verification | [`confirm_signup.html`](supabase/email-templates/confirm_signup.html) | **Email Templates → Confirm signup** | `Verify your Mock Setu email` | `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .Email }}`, `{{ .SiteURL }}` |
| 2. Password Reset OTP | [`reset_password.html`](supabase/email-templates/reset_password.html) | **Email Templates → Reset password** | `Your Mock Setu password recovery code` | `{{ .Token }}`, `{{ .Email }}`, `{{ .SiteURL }}` *(omit `ConfirmationURL` to prevent link-prefetch expiry)* |
| 3. Magic Link Login | [`magic_link.html`](supabase/email-templates/magic_link.html) | **Email Templates → Magic link** | `Your Mock Setu sign-in link` | `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .Email }}`, `{{ .SiteURL }}` |
| 4. Account Invitation | [`invite_user.html`](supabase/email-templates/invite_user.html) | **Email Templates → Invite user** | `You are invited to Mock Setu` | `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .SiteURL }}` |
| 5. Email Address Change | [`change_email.html`](supabase/email-templates/change_email.html) | **Email Templates → Change email address** | `Confirm your new Mock Setu email address` | `{{ .ConfirmationURL }}`, `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .Token }}`, `{{ .SiteURL }}` |
| 6. Reauthentication OTP | [`reauthentication.html`](supabase/email-templates/reauthentication.html) | **Email Templates → Reauthentication** | `Mock Setu verification code: {{ .Token }}` | `{{ .Token }}`, `{{ .Email }}`, `{{ .SiteURL }}` |
| 7. Password Changed Alert | [`password_changed.html`](supabase/email-templates/password_changed.html) | **Notifications → Password changed** | `Security alert: Your Mock Setu password was changed` | `{{ .Email }}`, `{{ .SiteURL }}` |
| 8. Welcome Email | [`welcome_email.html`](supabase/email-templates/welcome_email.html) | **Authorized Backend Workflow** (`welcome-email` Edge Function) | `Welcome to Mock Setu — Start Your Practice` | `{{ .DisplayName }}`, `{{ .Email }}`, `{{ .SiteURL }}` |

> **Critical PKCE & Anti-Prefetch Rules:**  
> 1. Never modify or append tracking query strings onto `{{ .ConfirmationURL }}` in Signup/Magic-Link/Invite/Email-Change templates. Keep **Site URL** set to `https://mock-setu-jet.vercel.app` and `https://mock-setu-jet.vercel.app/auth/callback` in **Authentication → URL Configuration → Redirect URLs**.  
> 2. **Password Reset OTP Immunity:** [`reset_password.html`](supabase/email-templates/reset_password.html) intentionally renders **`{{ .Token }}`** only (NO clickable `ConfirmationURL`). Gmail App / Chrome / antivirus HTTP scanners pre-fetch clickable `ConfirmationURL` links and burn single-use tokens before you click them; verifying the 6-digit OTP via `supabase.auth.verifyOtp({ email, token, type: 'recovery' })` prevents link prefetching and cross-browser PKCE failures completely. Confirm OTP length (`6` digits default; if customized `6`–`8`, set `VITE_SUPABASE_OTP_LENGTH` to match) under **Authentication → Providers → Email**.

---

## 2. Custom SMTP Configuration (Sender Name: `Mock Setu`)

Supabase's built-in emailer limits emails heavily (~2–4/hour on Free tier) and does not allow custom brand sender names in production. Configure **Authentication → SMTP Settings** in **Supabase Dashboard** using one of the two options below.

> **Security Rule:** Store SMTP usernames, Google App Passwords, and provider API keys **strictly** inside **Supabase Dashboard → Authentication → SMTP Settings** or Supabase Edge Function secrets. **NEVER** place them in `.env.local`, `VITE_*` variables, or Git repositories.

### Option A — Low-Volume Testing Only: Gmail SMTP

Suitable strictly for private owner/tester validation (subject to Google ~500 emails/day limit and personal inbox branding policies):

1. Open your Google Account → **Security** → enable **2-Step Verification**.
2. Create a 16-character **App Password** under **App passwords** (`Supabase Mock Setu SMTP`).
3. In **Supabase Dashboard → Authentication → SMTP Settings**, enable **Custom SMTP** with:
   - **Sender email:** `mocksetuofficial@gmail.com` *(or your exact Gmail address)*
   - **Sender name:** `Mock Setu`
   - **Host:** `smtp.gmail.com`
   - **Port:** `465` *(SSL/TLS)* — or `587` *(STARTTLS)*
   - **Username:** your exact Gmail address
   - **Password:** your 16-character Google App Password (no spaces)
   - **Minimum interval per user:** `60` seconds

### Option B — Recommended for Public Launch: Dedicated Transactional SMTP (Free Tier)

For public student registration, use a dedicated domain transactional provider (**Brevo Free**: 300 emails/day, or **Resend Free**: 100 emails/day / 3,000/month) authenticated via **SPF + DKIM + DMARC** on your domain (`mocksetu.in`):

#### Example: Resend Free Tier
- **Sender email:** `no-reply@mocksetu.in` *(verified domain required for external recipients)*
- **Sender name:** `Mock Setu`
- **Host:** `smtp.resend.com`
- **Port:** `465`
- **Username:** `resend`
- **Password:** `<YOUR_RESEND_API_KEY>`

#### Example: Brevo Free Tier
- **Sender email:** `no-reply@mocksetu.in`
- **Sender name:** `Mock Setu`
- **Host:** `smtp-relay.brevo.com`
- **Port:** `587`
- **Username:** `<YOUR_BREVO_SMTP_LOGIN>`
- **Password:** `<YOUR_BREVO_SMTP_KEY>`

---

## 3. Disable Email Link Tracking (Mandatory for PKCE & Recovery)

Email providers that rewrite URLs for click tracking (`track-click.example.com/...`) often pre-fetch links or corrupt Supabase query parameters (`code`, `sb_flow_id`, `token_hash`), breaking single-use email verification, password reset, and magic links.

- **Resend Dashboard:** Go to **Domains → Your Domain → Click Tracking** and **Open Tracking** → set both **OFF**.
- **Brevo Dashboard:** Go to **Transactional → Settings → Configuration** → disable link click tracking for transactional auth emails, or avoid tracking flags on SMTP relays.
- **Postmark / Mailgun / SendGrid:** Disable Click Tracking & Open Tracking across your transactional auth stream.

---

## 4. Authorized Welcome Email Backend Workflow

Welcome emails are **never** sent directly from browser JavaScript or with client-accessible credentials. Instead, use the protected server workflow:

### Files
- Edge Function: [`supabase/functions/welcome-email/index.ts`](supabase/functions/welcome-email/index.ts)
- Server CLI Utility & Template Validator: [`scripts/send-welcome-email.mjs`](scripts/send-welcome-email.mjs)

### Setup & Authorization
1. Deploy the Edge Function (`supabase functions deploy welcome-email --no-verify-jwt` only if invoked by a Database Webhook carrying the shared secret header—notice the function itself strictly rejects any caller without a valid constant-time `x-welcome-secret` header OR verified `owner`/`admin` Bearer JWT!).
2. Configure server-only secrets inside **Supabase Dashboard → Edge Functions → Secrets**:
   - `WELCOME_WEBHOOK_SECRET`: random 32+ byte secret (`openssl rand -hex 32`)
   - `RESEND_API_KEY`: server-only transactional email API key
   - `EMAIL_FROM`: `Mock Setu <no-reply@mocksetu.in>`
   - `PUBLIC_SITE_URL`: `https://mock-setu-jet.vercel.app`
3. Connect **Supabase Database → Webhooks → Create webhook**:
   - **Table:** `public.profiles` (`INSERT`) or `auth.users` (`UPDATE` when `email_confirmed_at` transitions from `NULL`)
   - **HTTP Header:** `x-welcome-secret: <YOUR_WELCOME_WEBHOOK_SECRET>`
   - The Edge Function validates `email_confirmed_at` (or Google provider verification), deduplicates via `public.audit_logs` (`action = 'welcome_email_sent'`), sends cleanly, and records an immutable audit log.

---

## 5. Automated Template & Live Delivery Testing Checklist

Run template structure, variable interpolation, HTML XSS escaping, and bundle leak checks locally anytime:

```bash
node scripts/send-welcome-email.mjs --verify-all
npm test
npm run build
```

After saving the 8 templates and your Custom SMTP credentials in **Supabase Dashboard**, verify each flow live against a real inbox:
- [ ] **Signup Verification:** Register a test student email at `https://mock-setu-jet.vercel.app/login` → confirm branded `Mock Setu` email arrives with intact `https://mock-setu-jet.vercel.app/auth/callback?...` button → click in same browser → redirects cleanly to `/dashboard`.
- [ ] **Password Reset (Email OTP):** Open **Forgot Password** at `https://mock-setu-jet.vercel.app/login` → request code → confirm branded Gmail/SMTP email renders 6-digit `{{ .Token }}` OTP → enter/paste OTP in recovery screen → confirm OTP verification opens `Set New Password` with strength meter + show/hide toggles → save new password → verify automatic recovery sign-out redirects to `/login?reset=success` → sign in with the new password!
- [ ] **Magic Link:** Trigger Admin Dashboard / API magic link → confirm branded OTP + button email signs in cleanly.
- [ ] **Account Invitation:** Use Supabase Dashboard → **Authentication → Users → Invite user** → confirm branded invitation arrives.
- [ ] **Email Address Change:** Update user email cleanly → confirm transition email arrives showing old and new email addresses.
- [ ] **Reauthentication OTP:** Trigger sensitive action reauth → confirm centered high-contrast 6-digit OTP arrives.
- [ ] **Password Changed Notification:** Enable Notifications -> Password changed -> confirm security alert email arrives on password change.
- [ ] **Welcome Email Workflow:** Trigger `welcome-email` via Database Webhook or authorized operator CLI (`RESEND_API_KEY=... node scripts/send-welcome-email.mjs --send --email ...`) and verify delivery + `audit_logs` entry.
