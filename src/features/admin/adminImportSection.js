/**
 * Enterprise Guided Multi-Format Bulk Import Wizard (JSON, CSV, Excel XLSX):
 * Upload -> Target Subject/Topic/Subtopic -> Column Field Mapping -> Validation & Duplicate Detection
 * -> Bilingual Sample Preview -> Chunked Server Import (pending_review) -> Downloadable Import Report.
 */
import readXlsxFile from 'read-excel-file/browser';
import { el } from '../../lib/dom.js';
import {
  ALLOWED_POOLS,
  dryRunImport,
  extractRawCsvTable,
  mapTabularRecordToQuestion,
} from '../../lib/validation.js';
import { showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { arrayToCsv, downloadTextFile, statusBadge } from './adminUtils.js';

const MAP_FIELDS = [
  { key: 'id', label: 'Question ID (optional)' },
  { key: 'question_en', label: 'Question Stem (EN) *' },
  { key: 'question_hi', label: 'Question Stem (HI)' },
  { key: 'opt_en_0', label: 'Option A (EN) *' },
  { key: 'opt_en_1', label: 'Option B (EN) *' },
  { key: 'opt_en_2', label: 'Option C (EN) *' },
  { key: 'opt_en_3', label: 'Option D (EN) *' },
  { key: 'opt_hi_0', label: 'Option A (HI)' },
  { key: 'opt_hi_1', label: 'Option B (HI)' },
  { key: 'opt_hi_2', label: 'Option C (HI)' },
  { key: 'opt_hi_3', label: 'Option D (HI)' },
  { key: 'correctIndex', label: 'Correct Answer Index/Letter *' },
  { key: 'topic', label: 'Topic Slug' },
  { key: 'subtopic', label: 'Subtopic Slug' },
  { key: 'difficulty', label: 'Difficulty (easy/medium/hard)' },
  { key: 'explanation_en', label: 'Explanation (EN)' },
  { key: 'explanation_hi', label: 'Explanation (HI)' },
  { key: 'origin', label: 'Origin' },
  { key: 'sourceTitle', label: 'Source Title' },
  { key: 'tags', label: 'Tags' },
];

export async function renderAdminImportSection(host, adminCtx) {
  const { client, canEdit } = adminCtx;

  let rawFormat = 'json'; // 'json' | 'tabular'
  let rawText = '';
  let tabularHeaders = [];
  let tabularRecords = [];
  let fieldMap = {};
  let defaultPool = 'quant';
  let defaultTopic = 'general';
  let defaultSubtopic = '';
  let oneBasedAnswer = false;
  let lastDryRun = null;
  let importOutcome = null;

  function autoDetectFieldMap(headers) {
    const map = {};
    const lowerMap = new Map(headers.map((h) => [h.toLowerCase().trim(), h]));
    const aliases = {
      id: ['id', 'qid', 'question_id'],
      question_en: ['question_en', 'question', 'stem', 'question_text'],
      question_hi: ['question_hi', 'hindi_question'],
      opt_en_0: ['opt_en_0', 'en_a', 'option_a', 'opt_a', 'a'],
      opt_en_1: ['opt_en_1', 'en_b', 'option_b', 'opt_b', 'b'],
      opt_en_2: ['opt_en_2', 'en_c', 'option_c', 'opt_c', 'c'],
      opt_en_3: ['opt_en_3', 'en_d', 'option_d', 'opt_d', 'd'],
      opt_hi_0: ['opt_hi_0', 'hi_a', 'option_a_hi'],
      opt_hi_1: ['opt_hi_1', 'hi_b', 'option_b_hi'],
      opt_hi_2: ['opt_hi_2', 'hi_c', 'option_c_hi'],
      opt_hi_3: ['opt_hi_3', 'hi_d', 'option_d_hi'],
      correctIndex: ['correctindex', 'correct_index', 'answer', 'correct', 'ans'],
      topic: ['topic', 'topic_slug'],
      subtopic: ['subtopic', 'subtopic_slug'],
      difficulty: ['difficulty', 'level'],
      explanation_en: ['explanation_en', 'explanation', 'solution'],
      explanation_hi: ['explanation_hi', 'solution_hi'],
      origin: ['origin'],
      sourceTitle: ['sourcetitle', 'source_title', 'source'],
      tags: ['tags'],
    };
    Object.entries(aliases).forEach(([key, candidates]) => {
      const match = candidates.find((c) => lowerMap.has(c));
      if (match) map[key] = lowerMap.get(match);
    });
    return map;
  }

  function render() {
    const pasteArea = el('textarea', {
      rows: '6',
      value: rawText,
      placeholder: 'Or paste raw JSON array / CSV text here...',
      onInput: (ev) => {
        rawText = ev.target.value;
      },
    });

    const poolSel = el('select', {}, ALLOWED_POOLS.map((p) => el('option', { value: p, text: p, selected: p === defaultPool })));
    poolSel.addEventListener('change', () => { defaultPool = poolSel.value; });
    const topIn = el('input', { value: defaultTopic, onInput: (e) => { defaultTopic = e.target.value; } });
    const subtopIn = el('input', { value: defaultSubtopic, placeholder: 'Optional default subtopic', onInput: (e) => { defaultSubtopic = e.target.value; } });
    const oneBasedChk = el('input', { type: 'checkbox', checked: oneBasedAnswer, onChange: (e) => { oneBasedAnswer = e.target.checked; } });

    const fileInput = el('input', {
      type: 'file',
      accept: '.json,.csv,.xlsx',
      onChange: async (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        const name = file.name.toLowerCase();
        lastDryRun = null;
        importOutcome = null;
        if (name.endsWith('.xlsx')) {
          try {
            const rows = await readXlsxFile(file);
            if (!rows || rows.length < 2) return showToast('Spreadsheet needs a header row and at least 1 data row.', 'warning');
            tabularHeaders = rows[0].map((c) => String(c ?? '').trim());
            tabularRecords = rows.slice(1).map((vals) => {
              const obj = {};
              tabularHeaders.forEach((h, i) => { obj[h] = vals[i] ?? ''; });
              return obj;
            });
            rawFormat = 'tabular';
            fieldMap = autoDetectFieldMap(tabularHeaders);
            rawText = '';
            showToast(`Parsed ${tabularRecords.length} row(s) from ${file.name}. Verify field mapping below.`);
            render();
          } catch (err) {
            showToast(`XLSX parse error: ${err.message}`, 'danger');
          }
          return;
        }
        const text = await file.text();
        if (name.endsWith('.csv')) {
          const parsed = extractRawCsvTable(text);
          if (!parsed.records.length) return showToast('CSV appears empty or lacks headers.', 'warning');
          tabularHeaders = parsed.headers;
          tabularRecords = parsed.records;
          rawFormat = 'tabular';
          fieldMap = autoDetectFieldMap(tabularHeaders);
          rawText = '';
          showToast(`Parsed ${tabularRecords.length} CSV row(s) from ${file.name}.`);
          render();
          return;
        }
        rawFormat = 'json';
        tabularHeaders = [];
        tabularRecords = [];
        rawText = text;
        showToast(`Loaded JSON (${file.name}). Click Validate & Preview below.`);
        render();
      },
    });

    const step1Card = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('div', {}, [
          el('h1', { text: 'Guided Bulk Question Import Wizard', style: { margin: 0, fontSize: '1.3rem' } }),
          el('p', { className: 'small muted', text: 'Supports JSON, CSV, and Excel (.xlsx). Every imported question enters pending_review and undergoes schema + XSS + duplicate verification.', style: { margin: '2px 0 0' } }),
        ]),
        el('div', { className: 'row' }, [
          el('a', { className: 'btn btn-sm', href: '/content/templates/question_import_template.json', download: 'question_import_template.json' }, [iconBtnLabel('download', 'JSON Template')]),
          el('a', { className: 'btn btn-sm', href: '/content/templates/question_import_template.csv', download: 'question_import_template.csv' }, [iconBtnLabel('download', 'CSV Template')]),
        ]),
      ]),
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: '1. Upload File (.json, .csv, .xlsx)' }), fileInput]),
        el('div', { className: 'field' }, [el('label', { text: 'Default Subject Pool' }), poolSel]),
        el('div', { className: 'field' }, [el('label', { text: 'Default Topic Slug' }), topIn]),
        el('div', { className: 'field' }, [el('label', { text: 'Default Subtopic Slug' }), subtopIn]),
      ]),
      el('div', { className: 'field' }, [el('label', { text: 'Or Paste Raw JSON / CSV Text' }), pasteArea]),
      el('div', { className: 'row-between' }, [
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px' } }, [oneBasedChk, el('span', { className: 'small', text: 'Answer column uses 1-4 numbering instead of 0-3 / A-D' })]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: async () => {
            importOutcome = null;
            let payloadToValidate = rawText;
            if (rawFormat === 'tabular' && tabularRecords.length) {
              payloadToValidate = tabularRecords.map((rec) =>
                mapTabularRecordToQuestion(rec, fieldMap, { defaultPool, defaultTopic, defaultSubtopic, oneBasedAnswer })
              );
            } else if (rawText.trim() && !rawText.trim().startsWith('{') && !rawText.trim().startsWith('[')) {
              const parsed = extractRawCsvTable(rawText);
              if (parsed.records.length) {
                tabularHeaders = parsed.headers;
                tabularRecords = parsed.records;
                rawFormat = 'tabular';
                fieldMap = autoDetectFieldMap(tabularHeaders);
                payloadToValidate = tabularRecords.map((rec) =>
                  mapTabularRecordToQuestion(rec, fieldMap, { defaultPool, defaultTopic, defaultSubtopic, oneBasedAnswer })
                );
              }
            }

            const existingIds = new Set();
            const { data: existingPage } = await client.rpc('list_questions_paginated_cms', { p_limit: 200 });
            (existingPage?.items || []).forEach((x) => existingIds.add(x.id));

            lastDryRun = dryRunImport(payloadToValidate, existingIds, new Set(), { targetPool: defaultPool });
            if (!lastDryRun.ok) {
              showToast(lastDryRun.fatalError || 'Validation failed.', 'danger');
            } else {
              showToast(`Validated ${lastDryRun.totalRows} row(s): ${lastDryRun.valid.length} ready, ${lastDryRun.duplicates.length} duplicate(s), ${lastDryRun.errors.length} error(s).`);
            }
            render();
          },
        }, [iconBtnLabel('check', 'Validate & Preview')]),
      ]),
    ]);

    const mappingCard = rawFormat === 'tabular' && tabularHeaders.length
      ? el('div', { className: 'card stack-sm' }, [
          el('h3', { text: `2. Spreadsheet Column Mapping (${tabularRecords.length} rows detected)`, style: { margin: 0 } }),
          el('div', { className: 'grid-auto' }, MAP_FIELDS.map((mf) => {
            const sel = el('select', {}, [
              el('option', { value: '', text: '-- Unmapped --' }),
              ...tabularHeaders.map((h) => el('option', { value: h, text: h, selected: fieldMap[mf.key] === h })),
            ]);
            sel.addEventListener('change', () => { fieldMap[mf.key] = sel.value; });
            return el('div', { className: 'field' }, [el('label', { text: mf.label }), sel]);
          })),
        ])
      : null;

    const previewCard = lastDryRun?.ok
      ? el('div', { className: 'card stack-md' }, [
          el('div', { className: 'row-between' }, [
            el('h3', { text: '3. Validation & Duplicate Report', style: { margin: 0 } }),
            el('div', { className: 'row' }, [
              lastDryRun.errors.length
                ? el('button', {
                    type: 'button', className: 'btn btn-sm', text: 'Download Error CSV',
                    onClick: () => {
                      const csv = arrayToCsv(['row', 'id', 'reasons'], lastDryRun.errors.map((e) => [e.row, e.id || '', e.reasons.join('; ')]));
                      downloadTextFile('import-errors.csv', csv, 'text/csv;charset=utf-8');
                    },
                  })
                : null,
              canEdit && lastDryRun.valid.length
                ? el('button', {
                    type: 'button',
                    className: 'btn btn-primary btn-sm',
                    onClick: async () => {
                      let inserted = 0;
                      const failures = [];
                      const batchSize = 15;
                      for (let i = 0; i < lastDryRun.valid.length; i += batchSize) {
                        const chunk = lastDryRun.valid.slice(i, i + batchSize);
                        const settled = await Promise.all(
                          chunk.map((q) => client.rpc('upsert_question_cms', { p_payload: q }).then((res) => ({ id: q.id, res })))
                        );
                        settled.forEach(({ id, res }) => {
                          if (res.error) failures.push({ id, reason: res.error.message });
                          else inserted += 1;
                        });
                      }
                      importOutcome = { inserted, failures, totalAttempted: lastDryRun.valid.length };
                      showToast(`Imported ${inserted}/${lastDryRun.valid.length} question(s) into Pending Review.`);
                      render();
                    },
                  }, [iconBtnLabel('upload', `Import ${lastDryRun.valid.length} Valid Question(s)`)])
                : null,
            ]),
          ]),
          el('div', { className: 'admin-kpi-grid' }, [
            el('div', { className: 'admin-kpi-card' }, [el('div', { className: 'admin-kpi-label', text: 'Total Rows' }), el('div', { className: 'admin-kpi-val', text: String(lastDryRun.totalRows) })]),
            el('div', { className: 'admin-kpi-card' }, [el('div', { className: 'admin-kpi-label', text: 'Valid Ready' }), el('div', { className: 'admin-kpi-val', style: { color: '#166534' }, text: String(lastDryRun.valid.length) })]),
            el('div', { className: 'admin-kpi-card' }, [el('div', { className: 'admin-kpi-label', text: 'Duplicates Skipped' }), el('div', { className: 'admin-kpi-val', style: { color: '#92400E' }, text: String(lastDryRun.duplicates.length) })]),
            el('div', { className: 'admin-kpi-card' }, [el('div', { className: 'admin-kpi-label', text: 'Validation Errors' }), el('div', { className: 'admin-kpi-val', style: { color: '#991B1B' }, text: String(lastDryRun.errors.length) })]),
          ]),
          lastDryRun.valid.length
            ? el('div', { className: 'admin-table-wrap' }, [
                el('table', { className: 'admin-table' }, [
                  el('thead', {}, el('tr', {}, [el('th', { text: 'ID' }), el('th', { text: 'Pool / Topic' }), el('th', { text: 'Stem (EN / HI)' }), el('th', { text: 'Status' })])),
                  el('tbody', {}, lastDryRun.valid.slice(0, 8).map((q) =>
                    el('tr', {}, [
                      el('td', { className: 'small', text: q.id }),
                      el('td', { className: 'small', text: `${q.subjectPool} › ${q.topic}${q.subtopic ? ` › ${q.subtopic}` : ''}` }),
                      el('td', { className: 'small', text: `${q.question_en.slice(0, 70)} | ${q.question_hi.slice(0, 50)}` }),
                      el('td', {}, statusBadge('pending_review')),
                    ])
                  )),
                ]),
              ])
            : null,
          lastDryRun.errors.length
            ? el('div', { className: 'notice-banner danger stack-sm' }, [
                el('strong', { text: 'Row Errors (first 10):' }),
                ...lastDryRun.errors.slice(0, 10).map((e) => el('div', { className: 'small', text: `Row ${e.row} (${e.id || 'no-id'}): ${e.reasons.join(', ')}` })),
              ])
            : null,
        ])
      : null;

    const outcomeCard = importOutcome
      ? el('div', { className: 'notice-banner success stack-sm' }, [
          el('strong', { text: `Import Complete: ${importOutcome.inserted} of ${importOutcome.totalAttempted} question(s) persisted cleanly as Pending Review.` }),
          importOutcome.failures.length
            ? el('div', { className: 'small danger', text: `Server failures (${importOutcome.failures.length}): ${importOutcome.failures.map((f) => `${f.id}: ${f.reason}`).join(' | ')}` })
            : el('div', { className: 'small', text: 'Reviewers can now verify and publish these questions in the Review Queue.' }),
        ])
      : null;

    host.replaceChildren(el('div', { className: 'stack-lg' }, [step1Card, mappingCard, previewCard, outcomeCard]));
  }

  render();
  return () => {};
}
