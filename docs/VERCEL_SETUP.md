# Vercel deployment guide

## Quick demo
The separate `mock_setu_static_demo.zip` is a lightly branded copy of your current application, not the full V2 implementation. Extract it. The root contains index.html, CSS, JS and logo. Upload the extracted folder using https://vercel.com/drop (if available for your account), or upload to a personal GitHub repository, import at https://vercel.com/new and choose Other, no build/install commands, output directory `.`. The public demo is local-only; anyone can use local question editing and inspect answer keys. No secure admin, sync, full-length mocks or cloud score verification.

## V2 after implementing master prompt
1. Put only the static website in `public/`. Keep the V2 content bank, review-pending questions, original prompt and developer files outside the public directory.
2. Put the included vercel.json and .gitignore at the repository root.
3. Preview with `python -m http.server 8080 --directory public` and test the complete workflow.
4. Push to a personal GitHub repo. Import it on https://vercel.com/new. Choose Hobby (non-commercial personal project only), Other, blank build/install commands, output directory public.
5. Deploy. Open the actual generated vercel.app URL on mobile and desktop. Test refresh, sharing in incognito, exam selection, submission and results.
6. Cloud mode only: create Supabase Free project, configure Auth, apply reviewed migrations, and set only required server environment variables. Test access controls before enabling cloud features.

Do not publish unreviewed questions as official exam questions. The starter content in this kit is original and pending human review. Vercel Hobby has usage caps and is non-commercial only; Supabase Free also has limits and inactive projects may pause.

Official docs: https://vercel.com/docs/plans/hobby | https://vercel.com/docs/builds/configure-a-build | https://supabase.com/pricing
