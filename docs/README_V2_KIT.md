# Mock Setu V2 upgrade kit

## How to use
1. Back up your current website and browser question bank before editing. Keep the seven supplied original files (`index.html`, `styles.css`, `data.js`, `app.js`, `prompt.txt`, `logo.webp`, `ui.webp`) in your coding workspace.
2. Extract this kit alongside them. Attach all files to your coding assistant and paste `MASTER_PROMPT.md`. Ask it to implement Stage A first, test it, then implement Stage B if you want a public multi-user platform.
3. Use `question_bank_v2.json` for the enhanced importer (165 original English/Hindi MCQs with explanations, topics and IDs). Use `practice_test_blueprints.json` to create fixed original practice papers. Neither file can be imported directly with your old subject-array importer.
4. For the existing website, open Admin Panel, select a category, exam and subject, and upload the corresponding individual file from `legacy_imports/`. The old importer appends and strips explanations/metadata; do not upload the same file twice. It uses all available questions, so uploaded pools will not automatically create exact full-length papers. Home Science has no current catalog entry; add it through V2 first. English/Hindi GD should get separately reviewed language-specific content, not the English file indiscriminately.

## Legacy import mapping
- `quant.json` → Quantitative Aptitude / Mathematics / Numerical Ability
- `reasoning.json` → General Intelligence & Reasoning / Reasoning Ability / General Intelligence
- `ga.json` → General Awareness / General Knowledge
- `english.json` → English Language / English Comprehension
- `science.json` → General Science (RRB Group D)
- `home_science.json` → future Teaching → Home Science

## Starter content and limits
30 quantitative, 30 reasoning, 25 English, 40 general awareness, 20 science, 20 Home Science questions. These are new original practice items; some math/reasoning items use different values of the same concept. Most are foundation-level, not a representative difficulty-calibrated exam. All remain pending human review; no official PYQs, current affairs or officially verified pattern data are included. English-language items retain English options for grammar and vocabulary. The fixed practice blueprints reuse canonical IDs across tests but do not duplicate questions within a test. Their timings and marks are practice settings, not a claim about the latest notification. Structural checks passed for JSON, option counts, unique option strings, answer-index range, distinct question/option combinations and blueprint references; subject experts must review answer accuracy and bilingual wording before public release. The existing application has not been modified or browser-tested as part of this kit.

## Recommended rollout
First fix question quota, deadline timer, five palette states, retake duration, responsive layout and imports. Then add explanations, test history, bookmarks and shareable fixed papers. For public production use a secure backend, authentication, authorization and server scoring. Verify exam-specific rules against official notifications for the relevant year and stage, and only reproduce PYQs when authorized. Expand the bank in reviewed batches rather than publishing bulk unverified AI content.
