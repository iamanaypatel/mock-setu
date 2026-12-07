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

test('Full Mock (100+), Sectional (200+), and Topic (500+) blueprints reference unique validated IDs without self-duplicates', () => {
  const allValidIds = new Set(JSON.parse(fs.readFileSync(STARTER_PATH, 'utf8')).questions.map((q) => q.id));
  const bDir = path.join(ROOT, 'content/private-imports/batches');
  for (const f of fs.readdirSync(bDir).filter((x) => /^batch-\d+\.json$/.test(x))) {
    const arr = JSON.parse(fs.readFileSync(path.join(bDir, f), 'utf8')).questions || [];
    arr.forEach((q) => allValidIds.add(q.id));
  }
  assert.equal(allValidIds.size, 10165);

  const checks = [
    ['mock_test_blueprints.json', 100],
    ['sectional_test_blueprints.json', 200],
    ['topic_test_blueprints.json', 500],
  ];
  for (const [file, minCount] of checks) {
    const parsed = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/private-imports', file), 'utf8'));
    assert.ok((parsed.tests || []).length >= minCount, `${file} expected >= ${minCount} drafts`);
    for (const tst of parsed.tests) {
      assert.equal(tst.reviewStatus, 'pending_review');
      const seen = new Set();
      for (const sec of tst.sections) {
        assert.equal(sec.questionIds.length, sec.requiredCount);
        for (const qid of sec.questionIds) {
          assert.ok(allValidIds.has(qid), `${tst.slug} references missing ${qid}`);
          assert.equal(seen.has(qid), false, `${tst.slug} repeats ${qid}`);
          seen.add(qid);
        }
      }
    }
  }
});
