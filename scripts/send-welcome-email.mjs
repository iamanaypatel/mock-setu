#!/usr/bin/env node
/**
 * Server-Only Authentication Email Template Verifier & Authorized Welcome Email Sender.
 * Validates all 8 Go/HTML templates under supabase/email-templates/ and sends authorized welcome emails via
 * server-only transactional credentials (RESEND_API_KEY) — never exposes credentials to Vite frontend builds.
 *
 * Usage:
 *   node scripts/send-welcome-email.mjs --verify-all
 *   RESEND_API_KEY=... SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/send-welcome-email.mjs --send --email student@example.com --name "Riya"
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const ROOT = path.resolve(import.meta.dirname, '../');
const TEMPLATES_DIR = path.join(ROOT, 'supabase/email-templates');

export const EMAIL_TEMPLATE_SPECS = Object.freeze([
  { file: 'confirm_signup.html', flow: 'Email Verification', requiresConfirmationUrl: true, requiresToken: false },
  { file: 'reset_password.html', flow: 'Password Reset OTP', requiresConfirmationUrl: false, requiresToken: true, forbidConfirmationUrl: true },
  { file: 'magic_link.html', flow: 'Magic Link Login', requiresConfirmationUrl: true, requiresToken: false },
  { file: 'invite_user.html', flow: 'Account Invitation', requiresConfirmationUrl: true, requiresToken: false },
  { file: 'change_email.html', flow: 'Email Address Change', requiresConfirmationUrl: true, requiresToken: false, requiresNewEmail: true },
  { file: 'reauthentication.html', flow: 'Reauthentication OTP', requiresConfirmationUrl: false, requiresToken: true },
  { file: 'password_changed.html', flow: 'Password Changed Security Notification', requiresConfirmationUrl: false, requiresToken: false },
  { file: 'welcome_email.html', flow: 'Welcome Email (Authorized Backend)', requiresConfirmationUrl: false, requiresToken: false, requiresDisplayName: true },
]);

export function escapeEmailHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Evaluates Go-style conditionals `{{ if .Key }}...{{ else }}...{{ end }}` and variable tokens safely
 * for local rendering tests and backend HTML welcome delivery.
 */
export function renderEmailTemplateHtml(rawHtml, vars = {}) {
  const safeVars = {
    ConfirmationURL: vars.ConfirmationURL ? String(vars.ConfirmationURL) : '',
    Token: escapeEmailHtml(vars.Token ?? ''),
    SiteURL: escapeEmailHtml(String(vars.SiteURL || 'https://mock-setu-jet.vercel.app').replace(/\/+$/, '')),
    Email: escapeEmailHtml(vars.Email ?? ''),
    NewEmail: escapeEmailHtml(vars.NewEmail ?? ''),
    DisplayName: escapeEmailHtml(vars.DisplayName ?? 'Learner'),
  };

  let out = rawHtml;
  const ifElseRe = /\{\{\s*if\s+\.([A-Za-z0-9_]+)\s*\}\}([\s\S]*?)\{\{\s*else\s*\}\}([\s\S]*?)\{\{\s*end\s*\}\}/g;
  out = out.replace(ifElseRe, (_m, key, truthyBlock, falsyBlock) => (safeVars[key] ? truthyBlock : falsyBlock));

  const ifRe = /\{\{\s*if\s+\.([A-Za-z0-9_]+)\s*\}\}([\s\S]*?)\{\{\s*end\s*\}\}/g;
  out = out.replace(ifRe, (_m, key, inner) => (safeVars[key] ? inner : ''));

  out = out.replace(/\{\{\s*\.([A-Za-z0-9_]+)\s*\}\}/g, (_m, key) => (key in safeVars ? safeVars[key] : `{{ .${key} }}`));
  return out;
}

export function verifyEmailTemplateFile(spec) {
  const fullPath = path.join(TEMPLATES_DIR, spec.file);
  assert.ok(fs.existsSync(fullPath), `Missing email template: ${spec.file}`);
  const raw = fs.readFileSync(fullPath, 'utf8');

  assert.match(raw, /#1D4ED8/i, `${spec.file} must use Mock Setu royal blue accent #1D4ED8`);
  assert.match(raw, /#FFFFFF/i, `${spec.file} must use white card surface #FFFFFF`);
  assert.match(raw, /\{\{\s*\.SiteURL\s*\}\}\/assets\/logo\.png/, `${spec.file} must embed Mock Setu PNG logo via SiteURL`);
  assert.match(raw, /@media only screen and \(max-width:\s*600px\)/, `${spec.file} must include responsive mobile styles`);
  assert.equal(/<\s*script\b/i.test(raw), false, `${spec.file} must never contain <script> tags`);
  assert.equal(/SUPABASE_SERVICE_ROLE_KEY|APP_PASSWORD|SMTP_PASS/i.test(raw), false, `${spec.file} must never contain credential names`);

  if (spec.requiresConfirmationUrl) {
    assert.match(raw, /\{\{\s*\.ConfirmationURL\s*\}\}/, `${spec.file} must use Supabase {{ .ConfirmationURL }}`);
  }
  if (spec.forbidConfirmationUrl) {
    assert.equal(/ConfirmationURL/.test(raw), false, `${spec.file} must omit {{ .ConfirmationURL }} so link scanners cannot pre-consume the recovery OTP`);
  }
  if (spec.requiresToken) {
    assert.match(raw, /\{\{\s*\.Token\s*\}\}/, `${spec.file} must use Supabase {{ .Token }}`);
  }
  if (spec.requiresNewEmail) {
    assert.match(raw, /\{\{\s*\.NewEmail\s*\}\}/, `${spec.file} must reference {{ .NewEmail }}`);
  }
  if (spec.requiresDisplayName) {
    assert.match(raw, /\{\{\s*\.DisplayName\s*\}\}/, `${spec.file} must reference {{ .DisplayName }}`);
  }

  const rendered = renderEmailTemplateHtml(raw, {
    ConfirmationURL: 'https://mock-setu-jet.vercel.app/auth/callback?flow=test&code=demo_pkce',
    Token: '482910',
    SiteURL: 'https://mock-setu-jet.vercel.app',
    Email: 'student@example.com',
    NewEmail: 'new.student@example.com',
    DisplayName: 'Riya <Learner>',
  });

  assert.equal(/\{\{.*?\}\}/.test(rendered), false, `${spec.file} left unresolved template variables after render`);
  assert.ok(rendered.includes('https://mock-setu-jet.vercel.app/assets/logo.png'));
  assert.equal(rendered.includes('Riya <Learner>'), false, 'HTML escaping required for interpolated user values');

  return { file: spec.file, flow: spec.flow, bytes: Buffer.byteLength(raw, 'utf8') };
}

export function verifyAllEmailTemplates() {
  return EMAIL_TEMPLATE_SPECS.map(verifyEmailTemplateFile);
}

async function runCli() {
  const args = process.argv.slice(2);
  if (args.includes('--verify-all') || args.includes('--dry-run') || args.length === 0) {
    const results = verifyAllEmailTemplates();
    console.log('Verified all 8 Mock Setu authentication email templates:');
    console.table(results);
    if (!args.includes('--send')) return;
  }

  if (args.includes('--send')) {
    const emailIdx = args.indexOf('--email');
    const nameIdx = args.indexOf('--name');
    const toEmail = emailIdx >= 0 ? args[emailIdx + 1] : '';
    const displayName = nameIdx >= 0 ? args[nameIdx + 1] : 'Learner';
    const resendKey = process.env.RESEND_API_KEY || '';
    const senderFrom = process.env.EMAIL_FROM || 'Mock Setu <no-reply@mocksetu.in>';
    const siteUrl = (process.env.SITE_URL || 'https://mock-setu-jet.vercel.app').replace(/\/+$/, '');

    if (!toEmail || !resendKey) {
      throw new Error('Server usage requires --email <recipient> and RESEND_API_KEY env var.');
    }

    const raw = fs.readFileSync(path.join(TEMPLATES_DIR, 'welcome_email.html'), 'utf8');
    const html = renderEmailTemplateHtml(raw, { SiteURL: siteUrl, Email: toEmail, DisplayName: displayName });

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: senderFrom,
        to: [toEmail],
        subject: 'Welcome to Mock Setu — Start Your Practice',
        html,
      }),
    });

    if (!res.ok) {
      throw new Error(`Transactional email API failed (${res.status}): ${await res.text()}`);
    }
    const payload = await res.json();

    const sbUrl = process.env.SUPABASE_URL || '';
    const sbServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    if (sbUrl && sbServiceKey) {
      const admin = createClient(sbUrl, sbServiceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { error: auditErr } = await admin.from('audit_logs').insert({
        actor_id: null,
        actor_role: 'operator',
        action: 'welcome_email_sent',
        entity_type: 'profiles',
        entity_id: toEmail,
        summary: `Welcome email sent via CLI to ${toEmail}`,
        metadata: { provider_id: payload?.id || null, mode: 'cli' },
      });
      if (auditErr) console.warn('audit_logs warning:', auditErr.message);
    }
    console.log('Welcome email dispatched via authorized server workflow:', payload?.id || 'ok');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
