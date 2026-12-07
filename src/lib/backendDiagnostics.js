/**
 * Backend Error & Configuration Classifier for Mock Setu 3.0.
 * Distinguishes missing configuration, invalid keys, permission/RLS denials,
 * missing database migrations, and network failures without leaking secrets.
 */

export const BACKEND_ERROR_KINDS = Object.freeze({
  MISSING_CONFIG: 'missing_config',
  INVALID_KEY: 'invalid_key',
  MISSING_MIGRATION: 'missing_migration',
  DATABASE_PERMISSION: 'database_permission',
  NETWORK_ERROR: 'network_error',
  UNEXPECTED_ERROR: 'unexpected_error',
});

export function classifyBackendError(err, cfg = {}) {
  const code = String(err?.code || err?.error_code || '').trim();
  const status = Number(err?.status || err?.statusCode || 0);
  const message = String(typeof err === 'string' ? err : err?.message || err?.error_description || '').trim();
  const details = String(err?.details || '').trim();
  const combined = `${code} ${status || ''} ${message} ${details}`.trim();

  if (!cfg?.isConfigured || !cfg?.supabaseUrl || !cfg?.supabaseKey || /BACKEND_NOT_CONFIGURED|supabaseUrl is required|supabaseKey is required/i.test(combined)) {
    return {
      kind: BACKEND_ERROR_KINDS.MISSING_CONFIG,
      badge: 'Missing Configuration',
      title: 'Supabase Environment Configuration Missing',
      summary: 'The public Supabase URL or publishable API key is not configured for this environment.',
      remediation: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local (for local builds) or Vercel Project Settings -> Environment Variables, then redeploy.',
      code: code || 'CONFIG_MISSING',
      detail: message || 'VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is empty.',
    };
  }

  if (
    status === 401 ||
    code === 'PGRST301' ||
    /invalid api key|invalid jwt|jwt malformed|no api key found|apikey/i.test(combined)
  ) {
    return {
      kind: BACKEND_ERROR_KINDS.INVALID_KEY,
      badge: 'Invalid API Key',
      title: 'Supabase Publishable Key Rejected (401)',
      summary: 'The backend endpoint responded, but rejected the configured publishable/anon API key or project JWT.',
      remediation: 'Verify VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY belong to the same Supabase project under Project Settings -> API.',
      code: code || '401',
      detail: message || 'API key authentication failed.',
    };
  }

  if (
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === 'PGRST106' ||
    code === '42P01' ||
    code === '42883' ||
    /could not find the table|could not find the function|in the schema cache|relation .* does not exist|function .* does not exist|schema .* does not exist/i.test(combined)
  ) {
    return {
      kind: BACKEND_ERROR_KINDS.MISSING_MIGRATION,
      badge: 'Missing Migration',
      title: 'Supabase Database Schema Not Initialized',
      summary: 'Supabase credentials are valid, but required tables, views, or RPC functions have not been created yet.',
      remediation: 'Run supabase/PENDING_MIGRATIONS.sql (or supabase/migrations/001..010 in order + NOTIFY pgrst, \'reload schema\') in Supabase Dashboard -> SQL Editor, then refresh.',
      code: code || 'SCHEMA_MISSING',
      detail: message || 'Required database relation or RPC not found.',
    };
  }

  if (
    status === 403 ||
    code === '42501' ||
    /permission denied|insufficient_privilege|row-level security|FORBIDDEN|not allowed/i.test(combined)
  ) {
    return {
      kind: BACKEND_ERROR_KINDS.DATABASE_PERMISSION,
      badge: 'Permission / RLS Error',
      title: 'Database Role or RLS Permission Denied (403)',
      summary: 'A required public catalog view, table, or RLS helper function lacks execute/select permission for anon or authenticated roles.',
      remediation: 'Apply supabase/PENDING_MIGRATIONS.sql in Supabase SQL Editor to restore least-privilege SELECT/EXECUTE grants and schema cache without loosening RLS security.',
      code: code || '42501',
      detail: message || 'Insufficient PostgreSQL privileges.',
    };
  }

  if (
    status === 0 && (
      err?.name === 'AbortError' ||
      /failed to fetch|networkerror|load failed|err_name_not_resolved|econnrefused|enotfound|timed out|offline|network request failed/i.test(combined)
    )
  ) {
    return {
      kind: BACKEND_ERROR_KINDS.NETWORK_ERROR,
      badge: 'Network Error',
      title: 'Cannot Reach Supabase Endpoint',
      summary: 'A network or DNS error prevented your browser from contacting the configured Supabase API.',
      remediation: 'Check internet connectivity, verify VITE_SUPABASE_URL resolves cleanly, disable blocking extensions, or confirm the Supabase project is active (not paused).',
      code: code || 'NETWORK_ERROR',
      detail: message || 'Network request failed before receiving a server response.',
    };
  }

  return {
    kind: BACKEND_ERROR_KINDS.UNEXPECTED_ERROR,
    badge: 'Backend Error',
    title: 'Backend Service Error',
    summary: 'Supabase returned an unexpected error while loading this route.',
    remediation: 'Inspect the diagnostic code below and check Supabase Database / API logs.',
    code: code || (status ? `HTTP_${status}` : 'UNKNOWN'),
    detail: message || 'Unexpected backend failure.',
  };
}
