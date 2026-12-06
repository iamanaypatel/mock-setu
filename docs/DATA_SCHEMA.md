# Mock Setu 2.0 Data Schema & V1 Migration

## Canonical Question Record (Schema Version 2)

Stored in IndexedDB object store `questions` (keyPath: `id`).

```json
{
  "id": "MS-0001",
  "subjectPool": "quant",
  "topic": "percentage",
  "difficulty": "easy",
  "questionType": "mcq_single",
  "question_en": "Find 15% of 240.",
  "question_hi": "240 का 15% ज्ञात कीजिए।",
  "options_en": ["31", "46", "41", "36"],
  "options_hi": ["31", "46", "41", "36"],
  "correctIndex": 3,
  "explanation_en": "240 × 15/100 = 36.",
  "explanation_hi": "240 × 15/100 = 36।",
  "origin": "original_practice",
  "sourceTitle": null,
  "sourceUrl": null,
  "attachmentUrl": null,
  "currentAffairsExpiresAt": null,
  "factCheckedAt": null,
  "reviewStatus": "pending_review",
  "tags": ["percentage"],
  "version": 1,
  "schemaVersion": 2,
  "editHistory": [],
  "updatedAt": 1765035000000
}
```

### Allowed Enums
- `subjectPool`: `quant`, `reasoning`, `ga`, `english`, `science`, `home_science`
- `difficulty`: `easy`, `medium`, `hard`
- `reviewStatus`: `pending_review`, `in_review`, `published`, `archived`
- `origin`: `original_practice`, `verified_pyq`, `legacy_import`, `local_custom`
- `correctIndex`: strict integer `0..3`

## Attempt Snapshot & Immutability

Stored in IndexedDB object store `attempts` (keyPath: `id`), with active attempt recovery snapshot mirrored in `localStorage` under `mock_setu_active_attempt_snapshot_v2`.

Each attempt embeds:
- `questionOrder`: frozen ordered array of canonical IDs
- `questionSnapshots`: frozen map of `id -> question snapshot` (including `version`, stems, aligned options, `correctIndex`, explanations, and `languagePolicy`)
- `deadlineMs`: absolute UTC epoch ms for timed attempts
- `savedResponses`, `draftResponses`, `markedFlags`, `visitedFlags`, `paletteStates`, `timeSpentMs`
- `result`: computed once upon submission using exact rational arithmetic (`fraction.js`)

## V1 -> V2 Non-Destructive Migration

On boot (`js/data/migration.js`), Mock Setu checks `localStorage.getItem('mock_setu_question_bank_v1')`:
1. Never deletes or overwrites `mock_setu_question_bank_v1`.
2. Saves an untouched raw backup under `mock_setu_question_bank_v1_backup_<timestamp>`.
3. Maps legacy exam/subject keys via `ExamCatalog.resolveSubjectPool()` to canonical `subjectPool`s.
4. Assigns deterministic stable IDs (`V1-<hash>`) when missing, validates records, deduplicates against V2, and records migration checksum in `mock_setu_meta_v2` for idempotency.
