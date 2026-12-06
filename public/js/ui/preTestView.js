/**
 * Pre-test instructions & quota gate view for #/test/<slug> and #/test/exam:<examId>.
 */
import { el } from '../utils/dom.js';
import { t } from '../utils/i18n.js';
import { formatMarkingScheme } from '../utils/fraction.js';
import { buildHash, navigate } from '../utils/router.js';
import { buildExamMockAttempt, buildFixedBlueprintAttempt, filterEligibleQuestions } from '../engine/testBuilder.js';
import { createCopyLinkButton } from './shell.js';

export async function renderPreTestView(ctx, routeInfo) {
  const { lang, includePendingReviewStarter, candidateName } = ctx.state;
  const slug = routeInfo.param || '';
  const allQuestions = await ctx.repo.getAllQuestions();
  const eligible = filterEligibleQuestions(allQuestions, { includePendingReview: includePendingReviewStarter });

  const isExamRoute = slug.startsWith('exam:');
  const exam = isExamRoute ? ctx.catalog.getExam(slug.slice(5)) : null;
  const blueprint = !isExamRoute ? await ctx.repo.getBlueprint(slug) : null;

  if (!exam && !blueprint) {
    return el('div', { className: 'card stack-md' }, [
      el('h1', { text: lang === 'hi' ? 'टेस्ट नहीं मिला' : 'Test Not Found' }),
      el('p', { className: 'muted', text: t('emptyNoTest', lang) }),
      el('a', { className: 'btn btn-primary btn-sm', href: buildHash('/mocks'), text: t('navMocks', lang) }),
    ]);
  }

  let consentChecked = false;
  let randomizeOptions = false;
  let customDurationInput = blueprint ? blueprint.durationMin : exam.durationMin;
  let localCandidateName = candidateName || 'Guest Learner';
  const errorBox = el('div', { className: 'notice-banner danger', style: { display: 'none' } });

  if (blueprint) {
    const startBtn = el('button', {
      type: 'button',
      className: 'btn btn-primary',
      disabled: true,
      text: lang === 'hi' ? 'टेस्ट शुरू करें' : 'Begin Practice Test',
      onClick: async () => {
        const res = buildFixedBlueprintAttempt({
          blueprint,
          allQuestions,
          catalog: ctx.catalog,
          candidateName: localCandidateName.trim() || 'Guest Learner',
          randomizeOptions,
          customDurationMin: customDurationInput,
        });
        if (!res.ok) {
          errorBox.style.display = 'block';
          errorBox.textContent = `Cannot start blueprint: missing question ID(s): ${(res.missingIds || []).join(', ')}`;
          return;
        }
        ctx.setCandidateName(localCandidateName.trim() || 'Guest Learner');
        await ctx.repo.saveAttempt(res.attempt);
        navigate(`/attempt/${res.attempt.id}`);
      },
    });

    return el('div', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', { className: 'flex-row' }, [
          el('span', { className: 'badge badge-blue', text: 'Fixed Original Practice Paper' }),
          el('span', { className: 'badge badge-warn', text: blueprint.reviewStatus === 'pending_review' ? 'Pending Human Review' : 'Published' }),
        ]),
        createCopyLinkButton(buildHash(`/test/${blueprint.slug}`), lang),
      ]),
      el('h1', { text: blueprint.title }),
      el('div', { className: 'grid-4' }, [
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Questions' }), el('strong', { text: String(blueprint.totalQuestions) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Duration' }), el('strong', { text: `${blueprint.durationMin} min` })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Marking' }), el('strong', { text: formatMarkingScheme(blueprint.positiveMarks, blueprint.negativeMarks) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Answered + Marked' }), el('strong', { text: 'Counts as attempted' })]),
      ]),
      el('div', { className: 'table-wrap' }, [
        el('table', {}, [
          el('thead', {}, el('tr', {}, [el('th', { text: 'Section Pool' }), el('th', { text: 'Questions' }), el('th', { text: 'Language Policy' })])),
          el('tbody', {}, blueprint.sections.map((s) => {
            const meta = ctx.catalog.getSubjectPoolMeta(s.subjectPool);
            return el('tr', {}, [
              el('td', { text: lang === 'hi' ? meta.name_hi : meta.name_en }),
              el('td', { text: String(s.requiredCount) }),
              el('td', { text: s.subjectPool === 'english' ? 'English only' : 'Bilingual (EN / HI)' }),
            ]);
          })),
        ]),
      ]),
      el('div', { className: 'card-pale stack-sm' }, [
        el('h2', { text: lang === 'hi' ? 'परीक्षा निर्देश' : 'Test Instructions' }),
        el('p', { text: t('instructionsTemplate', lang) }),
        el('p', { className: 'small muted', text: 'Draft-vs-saved rule: Selecting an option saves it as a draft while navigating or switching language; click "Save & Next" or "Mark for Review & Next" to lock it into saved responses.' }),
        el('p', { className: 'small muted', text: t('disclaimerText', lang) }),
      ]),
      el('div', { className: 'form-grid' }, [
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'cand-name', text: 'Candidate / Guest Label' }),
          el('input', { id: 'cand-name', type: 'text', value: localCandidateName, onInput: (ev) => { localCandidateName = ev.target.value; } }),
        ]),
        el('div', {}, [
          el('label', { className: 'field-label', htmlFor: 'bp-dur', text: 'Timer Override (minutes)' }),
          el('input', { id: 'bp-dur', type: 'number', min: 1, max: 300, value: customDurationInput, onInput: (ev) => { customDurationInput = Number(ev.target.value) || blueprint.durationMin; } }),
        ]),
      ]),
      el('label', { className: 'checkbox-row small' }, [
        el('input', { type: 'checkbox', onChange: (ev) => { randomizeOptions = ev.target.checked; } }),
        el('span', { text: 'Shuffle option order cleanly (preserves EN/HI alignment & answer mapping)' }),
      ]),
      el('label', { className: 'checkbox-row' }, [
        el('input', {
          type: 'checkbox',
          id: 'pretest-consent',
          onChange: (ev) => {
            consentChecked = ev.target.checked;
            startBtn.disabled = !consentChecked;
          },
        }),
        el('strong', { text: lang === 'hi' ? 'मैंने सभी निर्देश पढ़ लिए हैं और अभ्यास टेस्ट शुरू करने के लिए सहमत हूँ।' : 'I have read the instructions and understand this is an independent practice test.' }),
      ]),
      errorBox,
      el('div', { className: 'flex-row' }, [
        startBtn,
        el('a', { className: 'btn', href: buildHash('/mocks'), text: lang === 'hi' ? 'वापस जाएँ' : 'Back' }),
      ]),
    ]);
  }

  // Exam route with strict quota verification
  const quotaReport = ctx.catalog.getExamQuotaReport(exam, eligible);

  const fullMockBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary',
    disabled: true,
    text: quotaReport.canStartFullMock
      ? `Start Full Mock (${quotaReport.totalRequired} Qs)`
      : `Full Mock Unavailable (Need ${quotaReport.totalRequired}, Have ${quotaReport.totalAvailableForSections})`,
    onClick: async () => {
      const res = buildExamMockAttempt({
        exam,
        allQuestions,
        catalog: ctx.catalog,
        includePendingReview: includePendingReviewStarter,
        allowShorterPractice: false,
        randomizeOptions,
        customDurationMin: customDurationInput,
        candidateName: localCandidateName.trim() || 'Guest Learner',
      });
      if (!res.ok) {
        errorBox.style.display = 'block';
        errorBox.textContent = t('emptyQuotaShort', lang);
        return;
      }
      ctx.setCandidateName(localCandidateName.trim() || 'Guest Learner');
      await ctx.repo.saveAttempt(res.attempt);
      navigate(`/attempt/${res.attempt.id}`);
    },
  });

  const shorterBtn = !quotaReport.canStartFullMock && quotaReport.canStartShorterPractice
    ? el('button', {
        type: 'button',
        className: 'btn btn-primary',
        disabled: true,
        text: `Start Shorter Practice Test (${quotaReport.totalAvailableForSections} Qs)`,
        onClick: async () => {
          const res = buildExamMockAttempt({
            exam,
            allQuestions,
            catalog: ctx.catalog,
            includePendingReview: includePendingReviewStarter,
            allowShorterPractice: true,
            randomizeOptions,
            candidateName: localCandidateName.trim() || 'Guest Learner',
          });
          if (!res.ok) {
            errorBox.style.display = 'block';
            errorBox.textContent = t('emptyNoTest', lang);
            return;
          }
          ctx.setCandidateName(localCandidateName.trim() || 'Guest Learner');
          await ctx.repo.saveAttempt(res.attempt);
          navigate(`/attempt/${res.attempt.id}`);
        },
      })
    : null;

  return el('div', { className: 'card stack-md' }, [
    el('div', { className: 'space-between' }, [
      el('div', { className: 'flex-row' }, [
        el('span', { className: 'badge badge-blue', text: exam.verificationStatus === 'verified' ? 'Verified Config' : 'Practice Config (Unverified Official Pattern)' }),
        exam.sectionalLock ? el('span', { className: 'badge badge-purple', text: 'Sectional Lock + Timers' }) : null,
      ]),
      createCopyLinkButton(buildHash(`/test/exam:${exam.id}`), lang),
    ]),
    el('h1', { text: lang === 'hi' ? exam.title_hi : exam.title_en }),
    el('p', { className: 'muted', text: lang === 'hi' ? exam.notes_hi : exam.notes_en }),
    !quotaReport.canStartFullMock
      ? el('div', { className: 'notice-banner warn', text: `${t('emptyQuotaShort', lang)} (${quotaReport.totalAvailableForSections} / ${quotaReport.totalRequired} eligible questions currently in bank.)` })
      : null,
    el('div', { className: 'grid-4' }, [
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Required / Available' }), el('strong', { text: `${quotaReport.totalRequired} / ${quotaReport.totalAvailableForSections}` })]),
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Configured Duration' }), el('strong', { text: `${exam.durationMin} min` })]),
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Marking' }), el('strong', { text: formatMarkingScheme(exam.positiveMarks, exam.negativeMarks) })]),
      el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: 'Answered + Marked' }), el('strong', { text: exam.answeredMarkedCountsAsAttempted ? 'Counts as attempted' : 'Does not count' })]),
    ]),
    el('div', { className: 'table-wrap' }, [
      el('table', {}, [
        el('thead', {}, el('tr', {}, [el('th', { text: 'Section' }), el('th', { text: 'Available / Required' }), el('th', { text: 'Quota Status' }), el('th', { text: 'Language Policy' })])),
        el('tbody', {}, quotaReport.sections.map((s) =>
          el('tr', {}, [
            el('td', { text: lang === 'hi' ? s.title_hi : s.title_en }),
            el('td', { text: `${s.availableCount} / ${s.requiredCount}` }),
            el('td', {}, el('span', { className: s.met ? 'badge badge-green' : 'badge badge-danger', text: s.met ? 'Met ✓' : `Short by ${s.shortfall}` })),
            el('td', { text: s.languagePolicy === 'english_only' ? 'English Only' : 'Bilingual (EN / HI)' }),
          ])
        )),
      ]),
    ]),
    el('div', { className: 'card-pale stack-sm' }, [
      el('h2', { text: lang === 'hi' ? 'परीक्षा निर्देश' : 'Pre-Test Instructions' }),
      el('p', { text: t('instructionsTemplate', lang) }),
      el('p', { className: 'small muted', text: t('disclaimerText', lang) }),
    ]),
    el('div', { className: 'form-grid' }, [
      el('div', {}, [
        el('label', { className: 'field-label', htmlFor: 'exam-cand-name', text: 'Candidate / Guest Label' }),
        el('input', { id: 'exam-cand-name', type: 'text', value: localCandidateName, onInput: (ev) => { localCandidateName = ev.target.value; } }),
      ]),
      quotaReport.canStartFullMock
        ? el('div', {}, [
            el('label', { className: 'field-label', htmlFor: 'exam-dur-override', text: 'Timer Override (minutes)' }),
            el('input', { id: 'exam-dur-override', type: 'number', min: 1, max: 300, value: customDurationInput, onInput: (ev) => { customDurationInput = Number(ev.target.value) || exam.durationMin; } }),
          ])
        : null,
    ]),
    el('label', { className: 'checkbox-row small' }, [
      el('input', { type: 'checkbox', onChange: (ev) => { randomizeOptions = ev.target.checked; } }),
      el('span', { text: 'Shuffle option order cleanly (preserves EN/HI alignment & answer mapping)' }),
    ]),
    el('label', { className: 'checkbox-row' }, [
      el('input', {
        type: 'checkbox',
        id: 'exam-consent',
        onChange: (ev) => {
          consentChecked = ev.target.checked;
          if (quotaReport.canStartFullMock) fullMockBtn.disabled = !consentChecked;
          if (shorterBtn) shorterBtn.disabled = !consentChecked;
        },
      }),
      el('strong', { text: lang === 'hi' ? 'मैंने निर्देश और कोटा स्थिति पढ़ ली है।' : 'I have read the instructions and quota notice above.' }),
    ]),
    errorBox,
    el('div', { className: 'flex-row' }, [
      quotaReport.canStartFullMock ? fullMockBtn : null,
      shorterBtn,
      !quotaReport.canStartFullMock ? el('span', { className: 'small muted', text: 'Full mock blocked until required section quotas are met.' }) : null,
      el('a', { className: 'btn', href: buildHash('/exams'), text: 'Back to Exams' }),
    ]),
  ]);
}
