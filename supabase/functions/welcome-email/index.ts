// Mock Setu 3.0 Edge Function: welcome-email
// Separately authorized backend workflow for sending branded welcome emails after signup confirmation.
// Authorization: requires server-only x-welcome-secret header OR verified owner/admin Bearer JWT.
// Never exposes SMTP credentials, provider API keys, or service_role keys to client code.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-welcome-secret',
};

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function buildWelcomeHtml(displayName: string, email: string, siteUrl: string): string {
  const safeName = escapeHtml(displayName || 'Learner');
  const safeEmail = escapeHtml(email);
  const safeSite = escapeHtml(siteUrl.replace(/\/+$/, ''));
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to Mock Setu</title>
</head>
<body style="margin:0;padding:0;background-color:#F8FAFC;font-family:system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:#F8FAFC;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;overflow:hidden;">
          <tr><td style="background-color:#1D4ED8;height:4px;line-height:4px;font-size:4px;">&nbsp;</td></tr>
          <tr>
            <td style="padding:26px 32px 18px 32px;border-bottom:1px solid #F1F5F9;background-color:#FFFFFF;">
              <a href="${safeSite}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-block;">
                <img src="${safeSite}/assets/logo.png" alt="Mock Setu — Bilingual CBT Practice" width="196" style="display:block;width:196px;max-width:100%;height:auto;border:0;font-size:20px;font-weight:700;color:#1D4ED8;" />
              </a>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;background-color:#FFFFFF;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;color:#0F172A;">Welcome to Mock Setu, ${safeName}!</h1>
              <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#334155;">
                Your learner account (${safeEmail}) is ready. Practice bilingual English &amp; Hindi CBT mock tests with server-verified scoring and Mistake Notebook analytics.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
                <tr>
                  <td align="center" style="border-radius:8px;background-color:#1D4ED8;">
                    <a href="${safeSite}/dashboard" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#FFFFFF;background-color:#1D4ED8;border-radius:8px;text-decoration:none;">Open Student Dashboard</a>
                  </td>
                </tr>
              </table>
              <div style="padding:12px 14px;background-color:#F8FAFC;border-left:3px solid #1D4ED8;border-radius:4px;">
                <p style="margin:0;font-size:13px;line-height:1.5;color:#475569;">
                  <strong style="color:#0F172A;">Security Reminder:</strong> Review linked Google sign-in and account controls anytime at <a href="${safeSite}/profile" style="color:#1D4ED8;text-decoration:underline;">Profile Settings</a>.
                </p>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#F8FAFC;border-top:1px solid #E5E7EB;">
              <p style="margin:0 0 6px 0;font-size:12px;color:#64748B;"><strong>Mock Setu</strong> — Bilingual Competitive-Exam CBT Practice Platform</p>
              <p style="margin:0;font-size:12px;color:#64748B;"><a href="${safeSite}" style="color:#1D4ED8;text-decoration:none;">${safeSite}</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const publicKey = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_PUBLISHABLE_KEY') || '';
    const webhookSecret = Deno.env.get('WELCOME_WEBHOOK_SECRET') || '';
    const resendKey = Deno.env.get('RESEND_API_KEY') || '';
    const senderFrom = Deno.env.get('EMAIL_FROM') || 'Mock Setu <no-reply@mocksetu.in>';
    const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://mock-setu-jet.vercel.app').replace(/\/+$/, '');

    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: 'Server Supabase configuration missing' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Authorize caller strictly via server webhook secret OR verified owner/admin Bearer JWT
    const headerSecret = req.headers.get('x-welcome-secret') || '';
    const authHeader = req.headers.get('Authorization') || '';
    let authorizedActorId: string | null = null;
    let isAuthorized = Boolean(webhookSecret && timingSafeEqual(headerSecret, webhookSecret));

    if (!isAuthorized && authHeader.startsWith('Bearer ') && publicKey) {
      const userClient = createClient(supabaseUrl, publicKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: uData } = await userClient.auth.getUser();
      if (uData?.user) {
        const { data: role } = await admin.rpc('get_user_role', { p_uid: uData.user.id });
        if (role === 'owner' || role === 'admin') {
          isAuthorized = true;
          authorizedActorId = uData.user.id;
        }
      }
    }

    if (!isAuthorized) {
      return new Response(JSON.stringify({ error: 'Unauthorized: Valid webhook secret or owner/admin token required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const targetUserId = body?.record?.id || body?.userId || '';
    if (!targetUserId) {
      return new Response(JSON.stringify({ error: 'userId or webhook record.id is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Prevent duplicate welcome emails via immutable audit_logs check
    const { data: existingLog } = await admin
      .from('audit_logs')
      .select('id')
      .eq('action', 'welcome_email_sent')
      .eq('entity_id', targetUserId)
      .limit(1);

    if (Array.isArray(existingLog) && existingLog.length > 0) {
      return new Response(JSON.stringify({ ok: true, skipped: 'already_sent', userId: targetUserId }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: authUserRes, error: authUserErr } = await admin.auth.admin.getUserById(targetUserId);
    if (authUserErr || !authUserRes?.user?.email) {
      return new Response(JSON.stringify({ error: authUserErr?.message || 'Target user email not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const recipientEmail = authUserRes.user.email;
    const isConfirmed = Boolean(authUserRes.user.email_confirmed_at || authUserRes.user.app_metadata?.provider === 'google');
    if (!isConfirmed) {
      return new Response(JSON.stringify({ ok: true, skipped: 'email_not_confirmed_yet', userId: targetUserId }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const displayName =
      body?.record?.display_name ||
      authUserRes.user.user_metadata?.full_name ||
      authUserRes.user.user_metadata?.display_name ||
      recipientEmail.split('@')[0];

    if (!resendKey) {
      return new Response(JSON.stringify({ error: 'RESEND_API_KEY secret missing in Edge Function environment' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const html = buildWelcomeHtml(displayName, recipientEmail, siteUrl);
    const sendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: senderFrom,
        to: [recipientEmail],
        subject: 'Welcome to Mock Setu — Start Your Practice',
        html,
        headers: { 'X-Entity-Ref-ID': `mock-setu-welcome-${targetUserId}` },
      }),
    });

    if (!sendRes.ok) {
      const errBody = await sendRes.text();
      return new Response(JSON.stringify({ error: `Provider error (${sendRes.status}): ${errBody}` }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const providerPayload = await sendRes.json().catch(() => ({}));
    const { error: auditErr } = await admin.from('audit_logs').insert({
      actor_id: authorizedActorId || targetUserId,
      actor_role: authorizedActorId ? 'admin' : 'system',
      action: 'welcome_email_sent',
      entity_type: 'profiles',
      entity_id: targetUserId,
      summary: `Welcome email sent to ${recipientEmail}`,
      metadata: { provider_id: providerPayload?.id || null },
    });
    if (auditErr) {
      console.warn('Welcome email audit_logs insert failed:', auditErr.message);
    }

    return new Response(JSON.stringify({ ok: true, userId: targetUserId, id: providerPayload?.id || null }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error)?.message || 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
