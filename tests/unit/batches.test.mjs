/**
 * Validates the 8 practice test blueprints against starter + expansion canonical IDs cleanly.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STARTER_PATH = path.join(ROOT, 'content/private-imports/question_bank_v2.json');
const BLUEPRINTS_PATH = path.join(ROOT, 'content/private-imports/practice_test_blueprints.json');

test('All 8 practice test blueprints reference existing starter IDs without duplicates', () => {
  const starter = JSON.parse(fs.readFileSync(STARTER_PATH, 'utf8'));
  const validIds = new Set((starter.questions || []).map((q) => q.id));
  assert.equal(validIds.size, 165);

  const bp = JSON.parse(fs.readFileSync(BLUEPRINTS_PATH, 'utf8'));
  assert.equal((bp.tests || []).length, 8);
  for (const tst of bp.tests) {
    const mapped = new Set();
    let totalSectionQuotas = 0;
    for (const sec of tst.sections) {
      totalSectionQuotas += sec.questionIds.length;
      for (const qid of sec.questionIds) {
        assert.ok(validIds.has(qid), `Blueprint ${tst.slug} references missing question ${qid}`);
        assert.equal(mapped.has(qid), false, `Blueprint ${tst.slug} repeats question ${qid}`);
        mapped.add(qid);
      }
    }
    assert.ok(totalSectionQuotas > 0, `Blueprint ${tst.slug} must have >= 1 mapped question`);
  }
});
