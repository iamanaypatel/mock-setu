-- Mock Setu 3.0 — Incremental Migration 007:
-- Automatic Student Profile + Default Learner Role Trigger, Google Avatar Column, & Safe Backfill.
-- Safe & idempotent for execution on existing production Supabase databases (001-006 applied).
-- SECURITY GUARANTEES:
--   - New accounts ALWAYS default to 'learner' role in public.user_roles.
--   - Existing owner/admin/editor/reviewer roles are NEVER overwritten (ON CONFLICT DO NOTHING).
--   - Metadata role claims from frontend or OAuth providers are strictly ignored.

BEGIN;

-- 1. Add avatar_url to public.profiles (sanitized http/https only)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_avatar_url_http_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_avatar_url_http_check
  CHECK (avatar_url IS NULL OR avatar_url ~* '^https?://');

-- 2. Automatic auth.users trigger to create profile, sync Google name/avatar, and assign 'learner' role safely
CREATE OR REPLACE FUNCTION private_assessment.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, private_assessment, extensions
AS $$
DECLARE
  v_meta jsonb := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
  v_name text;
  v_avatar text;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(v_meta->>'full_name'), ''),
    NULLIF(trim(v_meta->>'name'), ''),
    NULLIF(trim(v_meta->>'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email::text, ''), '@', 1), ''),
    'Learner'
  );

  v_avatar := COALESCE(
    NULLIF(trim(v_meta->>'avatar_url'), ''),
    NULLIF(trim(v_meta->>'picture'), '')
  );
  IF v_avatar IS NOT NULL AND v_avatar !~* '^https?://' THEN
    v_avatar := NULL;
  END IF;

  INSERT INTO public.profiles(id, display_name, avatar_url)
  VALUES (NEW.id, v_name, v_avatar)
  ON CONFLICT (id) DO UPDATE SET
    display_name = CASE
      WHEN public.profiles.display_name IN ('Learner', 'User') AND EXCLUDED.display_name <> '' THEN EXCLUDED.display_name
      ELSE public.profiles.display_name
    END,
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = now();

  -- New users strictly receive learner-level permissions; existing staff/owner roles stay untouched
  INSERT INTO public.user_roles(user_id, role, granted_by)
  VALUES (NEW.id, 'learner', NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_or_updated ON auth.users;
CREATE TRIGGER on_auth_user_created_or_updated
  AFTER INSERT OR UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private_assessment.handle_new_auth_user();

-- 3. Non-destructive backfill for any existing auth.users lacking profile or default role
INSERT INTO public.profiles(id, display_name, avatar_url)
SELECT
  u.id,
  COALESCE(
    NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''),
    NULLIF(trim(u.raw_user_meta_data->>'name'), ''),
    NULLIF(trim(u.raw_user_meta_data->>'display_name'), ''),
    NULLIF(split_part(COALESCE(u.email::text, ''), '@', 1), ''),
    'Learner'
  ),
  CASE
    WHEN COALESCE(NULLIF(trim(u.raw_user_meta_data->>'avatar_url'), ''), NULLIF(trim(u.raw_user_meta_data->>'picture'), '')) ~* '^https?://'
      THEN COALESCE(NULLIF(trim(u.raw_user_meta_data->>'avatar_url'), ''), NULLIF(trim(u.raw_user_meta_data->>'picture'), ''))
    ELSE NULL
  END
FROM auth.users u
ON CONFLICT (id) DO UPDATE SET
  avatar_url = COALESCE(public.profiles.avatar_url, EXCLUDED.avatar_url),
  updated_at = now();

INSERT INTO public.user_roles(user_id, role, granted_by)
SELECT u.id, 'learner', u.id
FROM auth.users u
ON CONFLICT (user_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';

COMMIT;
