#!/usr/bin/env python3
"""Validate content/ starter assets and build public/data/starter_manifest.json for Stage A local demo."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content"
OUT = ROOT / "public" / "data" / "starter_manifest.json"
OUT.parent.mkdir(parents=True, exist_ok=True)

qb = json.loads((CONTENT / "question_bank_v2.json").read_text(encoding="utf-8"))
bp = json.loads((CONTENT / "practice_test_blueprints.json").read_text(encoding="utf-8"))

questions = qb.get("questions", [])
q_by_id = {}
for q in questions:
    qid = q["id"]
    assert qid not in q_by_id, f"Duplicate ID {qid}"
    assert len(q["options_en"]) == 4 and len(q["options_hi"]) == 4, f"Bad options on {qid}"
    assert isinstance(q["correctIndex"], int) and 0 <= q["correctIndex"] <= 3, f"Bad answer on {qid}"
    q_by_id[qid] = q

tests = bp.get("tests", [])
for t in tests:
    seen_in_test = set()
    total = 0
    for sec in t["sections"]:
        assert len(sec["questionIds"]) == sec["requiredCount"], f"Count mismatch in {t['slug']}"
        for qid in sec["questionIds"]:
            assert qid in q_by_id, f"Missing question {qid} in {t['slug']}"
            assert qid not in seen_in_test, f"Duplicate {qid} in {t['slug']}"
            seen_in_test.add(qid)
            total += 1
    assert total == t["totalQuestions"], f"Total mismatch in {t['slug']}"

manifest = {
    "schemaVersion": 2,
    "bundleType": "stage_a_local_demo_starter",
    "notice_en": "Local Demo Starter Bundle: Original practice questions and practice blueprints, pending human review. Not official PYQs or recruitment authority papers.",
    "notice_hi": "लोकल डेमो स्टार्टर बंडल: मौलिक अभ्यास प्रश्न एवं अभ्यास ब्लूप्रिंट, मानव समीक्षा हेतु लंबित। ये आधिकारिक प्रश्नपत्र या PYQ नहीं हैं।",
    "questions": questions,
    "blueprints": tests,
}

OUT.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Built {OUT.relative_to(ROOT)} with {len(questions)} questions and {len(tests)} blueprints.")
