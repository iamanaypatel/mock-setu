-- ============================================================================
-- Mock Setu 3.0 — OWNER_SETUP.sql
-- Authorized Operator SQL to bootstrap the FIRST real Owner account securely.
--
-- Prerequisites:
--   1. Create your real personal user in Supabase Dashboard -> Authentication -> Users
--      (recommended: use a strong password and enable MFA / 2FA on your account).
--   2. Replace '<YOUR_OWNER_EMAIL>' below with your exact email address in auth.users
--      (or replace the lookup with your exact auth.users UUID).
--   3. Run this script ONCE in Supabase Dashboard -> SQL Editor (do NOT commit real emails/IDs).
-- ============================================================================

DO $$
DECLARE
  v_owner_email text := '<YOUR_OWNER_EMAIL>';
  v_owner_id uuid;
BEGIN
  IF v_owner_email = '<YOUR_OWNER_EMAIL>' OR trim(v_owner_email) = '' THEN
    RAISE EXCEPTION 'Replace <YOUR_OWNER_EMAIL> with the exact email registered in auth.users before running OWNER_SETUP.sql.';
  END IF;

  SELECT id INTO v_owner_id
  FROM auth.users
  WHERE lower(email) = lower(trim(v_owner_email))
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'No auth.users account found for %. Create the user in Supabase Dashboard -> Authentication -> Users first.', v_owner_email;
  END IF;

  -- Ensure corresponding public.profiles row exists
  INSERT INTO public.profiles(id, display_name, preferred_lang)
  VALUES (
    v_owner_id,
    COALESCE(NULLIF(split_part(trim(v_owner_email), '@', 1), ''), 'Platform Owner'),
    'en'
  )
  ON CONFLICT (id) DO UPDATE SET
    updated_at = now();

  -- Assign owner role in public.user_roles
  INSERT INTO public.user_roles(user_id, role, granted_by, updated_at)
  VALUES (v_owner_id, 'owner', v_owner_id, now())
  ON CONFLICT (user_id) DO UPDATE SET
    role = 'owner',
    updated_at = now();

  -- Record immutable audit log entry
  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, summary)
  VALUES (
    v_owner_id,
    'owner',
    'bootstrap_owner',
    'user',
    v_owner_id::text,
    'Authorized operator bootstrapped primary owner account'
  );

  RAISE NOTICE 'Owner role verified and assigned cleanly for user_id=%', v_owner_id;
END $$;
