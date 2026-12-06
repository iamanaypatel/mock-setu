# Security Architecture — Mock Setu 3.0

## 1. Answer-Key & Explanation Isolation
- `public.question_versions` holds **only** stems, options, passages, and media URLs.
- `private_assessment.answer_keys` resides in a separate schema with `REVOKE ALL ON SCHEMA private_assessment FROM PUBLIC, anon, authenticated`.
- Neither `anon` nor `authenticated` learners can query `private_assessment.answer_keys`, `public.questions`, `public.question_versions`, or `public.test_question_mapping` directly.
- `start_attempt` and `get_attempt_questions` RPCs return frozen shuffled stems/options without `correct_index` or explanations.
- `get_review` checks attempt ownership AND `status = 'submitted'` before joining `private_assessment.answer_keys` and remapping `correct_index` through `attempt_items.option_permutation`.
- Production Vite builds disable source maps (`sourcemap: false`) and run `scripts/verify-dist.mjs` to abort the build if any answer keys, private imports, `.sql`, or service-role env strings appear in `dist/`.

## 2. Authorization & Role Separation
- Roles (`owner`, `admin`, `editor`, `reviewer`, `learner`) are stored in `public.user_roles`, never in editable `profiles` or JWT user metadata.
- Only `owner` can assign `owner`. Only `reviewer`, `admin`, or `owner` can transition questions to `approved`/`published`/`archived` or invoke `publish_test`.
- All `SECURITY DEFINER` RPCs pin `SET search_path = public, private_assessment` (or `public`), revoke default `EXECUTE` from `PUBLIC`, and verify `auth.uid()` or cryptographic `guest_token` SHA-256 hash inside the function.

## 3. Scoring & Assessment Integrity
- Scores are computed exclusively server-side inside `finalize_attempt` using exact GCD rational fraction arithmetic (`positive_num/den`, `negative_num/den`).
- `finalize_attempt` acquires a row-level `SELECT ... FOR UPDATE` lock on `attempts` to make concurrent submissions strictly idempotent.
- `save_responses` rejects mutations after `deadline_at`, mutations on submitted attempts, mutations outside locked sections when `sectional_lock = true`, and stale `sync_seq` updates.
- Historical attempts freeze `question_version_id`, `sort_order`, `section_id`, and `option_permutation` in `attempt_items` so later CMS edits never alter past scores or reviews.

## 4. Abuse Controls, XSS & HTTP Headers
- Guest practice uses 24-byte random tokens hashed via SHA-256 into `public.guest_sessions` with daily attempt limits (`15/day`) and IP rate limits (`30/hour`).
- Imported strings reject `<script>`, `<iframe>`, `javascript:`, and inline `on*=` attributes (`src/lib/validation.js` and Edge Function `admin-import`).
- UI renders text using DOM `textContent` and `katex.render(..., { trust: false })` — zero `innerHTML` injection of user/question text.
- `vercel.json` sets `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `X-Robots-Tag: noindex, nofollow` on `/admin`, `/attempt`, `/results`, `/dashboard`, `/profile`.
