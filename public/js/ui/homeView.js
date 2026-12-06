/**
 * Homepage view: Bilingual Hero + interactive HTML/CSS CBT Preview,
 * Continue Unfinished Test, Fixed Practice Papers, Exam Categories, and Feature cards.
 */
import { el } from '../utils/dom.js';
import { t } from '../utils/i18n.js';
import { formatMarkingScheme } from '../utils/fraction.js';
import { buildHash, navigate } from '../utils/router.js';
import { filterEligibleQuestions } from '../engine/testBuilder.js';
import { createCopyLinkButton } from './shell.js';

function buildInteractiveCbtPreview(lang) {
  let selectedIdx = 3;
  let previewLang = lang;

  const sample = {
    question_en: 'Find 15% of 240.',
    question_hi: '240 का 15% ज्ञात कीजिए।',
    options: ['31', '46', '41', '36'],
  };

  const stemEl = el('p', { className: 'q-stem', style: { marginBottom: '10px', fontSize: '0.96rem' }, text: previewLang === 'hi' ? sample.question_hi : sample.question_en });
  const optWrap = el('div', {});
  const langBtn = el('button', {
    type: 'button',
    className: 'btn btn-sm',
    style: { minHeight: '36px', padding: '4px 10px', fontSize: '0.8rem' },
    text: previewLang === 'hi' ? 'View EN' : 'हिं देखें',
    onClick: () => {
      previewLang = previewLang === 'hi' ? 'en' : 'hi';
      langBtn.textContent = previewLang === 'hi' ? 'View EN' : 'हिं देखें';
      stemEl.textContent = previewLang === 'hi' ? sample.question_hi : sample.question_en;
    },
  });

  function renderOpts() {
    optWrap.replaceChildren(
      ...sample.options.map((opt, idx) =>
        el(
          'button',
          {
            type: 'button',
            className: `preview-opt ${selectedIdx === idx ? 'selected' : ''}`,
            onClick: () => {
              selectedIdx = idx;
              renderOpts();
            },
          },
          [
            el('span', { className: 'badge', text: String.fromCharCode(65 + idx) }),
            el('span', { text: opt }),
          ]
        )
      )
    );
  }
  renderOpts();

  return el('div', { className: 'cbt-preview-widget', 'aria-label': 'Interactive CBT interface preview' }, [
    el('div', { className: 'cbt-preview-topbar' }, [
      el('span', { text: 'CBT Preview • Quantitative Aptitude' }),
      el('div', { className: 'flex-row', style: { gap: '6px' } }, [
        langBtn,
        el('span', { className: 'badge badge-blue', text: '00:59:42' }),
      ]),
    ]),
    el('div', { className: 'cbt-preview-body' }, [
      el('div', { className: 'space-between small muted', style: { marginBottom: '8px' } }, [
        el('span', { text: 'Q1 / 100 • +2 / -1/2' }),
        el('span', { className: 'badge badge-green', text: 'Answered ✓' }),
      ]),
      stemEl,
      optWrap,
      el('div', { className: 'flex-row small muted', style: { marginTop: '12px', justifyContent: 'space-between' } }, [
        el('span', { text: '● 1 Answered  ● 1 Marked  ● 98 Pending' }),
        el('a', { href: buildHash('/test/ssc-style-practice-01'), text: lang === 'hi' ? 'टेस्ट खोलें →' : 'Open Test →' }),
      ]),
    ]),
  ]);
}

export async function renderHomeView(ctx) {
  const { lang, includePendingReviewStarter } = ctx.state;
  const allQuestions = await ctx.repo.getAllQuestions();
  const eligible = filterEligibleQuestions(allQuestions, { includePendingReview: includePendingReviewStarter });
  const blueprints = await ctx.repo.getAllBlueprints();
  const attempts = await ctx.repo.getAllAttempts();
  const unfinished = attempts.find((a) => a.status === 'in_progress') || null;
  const categories = ctx.catalog.getCategories();

  const root = el('div', { className: 'stack-lg' });

  // Local demo status notice
  root.appendChild(
    el('div', { className: 'notice-banner', role: 'note' }, [
      el('strong', { text: lang === 'hi' ? 'स्टेज A लोकल डेमो: ' : 'Stage A Local Demo: ' }),
      el('span', { text: t('localDemoBanner', lang) }),
    ])
  );

  // Continue unfinished attempt banner
  if (unfinished) {
    root.appendChild(
      el('div', { className: 'card notice-banner warn', role: 'region', 'aria-label': t('continueLastTest', lang) }, [
        el('div', { className: 'space-between' }, [
          el('div', { className: 'stack-sm' }, [
            el('strong', { text: `${t('continueLastTest', lang)}: ${lang === 'hi' ? unfinished.title_hi : unfinished.title_en}` }),
            el('span', { className: 'small', text: `${unfinished.questionOrder.length} Qs • Current Q${(unfinished.currentIndex || 0) + 1}` }),
          ]),
          el('div', { className: 'flex-row' }, [
            el('a', { className: 'btn btn-primary btn-sm', href: buildHash(`/attempt/${unfinished.id}`), text: t('resumeTest', lang) }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              text: t('discardAttempt', lang),
              onClick: async () => {
                await ctx.repo.deleteAttempt(unfinished.id);
                ctx.refresh();
              },
            }),
          ]),
        ]),
      ])
    );
  }

  // Hero Section
  root.appendChild(
    el('section', { className: 'hero-grid', 'aria-labelledby': 'hero-heading' }, [
      el('div', { className: 'stack-md' }, [
        el('div', { className: 'flex-row' }, [
          el('span', { className: 'badge badge-blue', text: `${eligible.length} ${lang === 'hi' ? 'द्विभाषी प्रश्न उपलब्ध' : 'Bilingual Questions Ready'}` }),
          el('span', { className: 'badge badge-warn', text: lang === 'hi' ? 'मौलिक अभ्यास • समीक्षा लंबित' : 'Original Practice • Pending Review' }),
        ]),
        el('h1', { id: 'hero-heading', text: t('heroTitle', lang) }),
        el('p', { className: 'muted', text: t('heroSubtitle', lang) }),
        el('div', { className: 'flex-row' }, [
          el('a', {
            className: 'btn btn-primary',
            href: blueprints[0] ? buildHash(`/test/${blueprints[0].slug}`) : buildHash('/mocks'),
            text: t('heroPrimaryCta', lang),
          }),
          el('a', {
            className: 'btn',
            href: buildHash('/exams'),
            text: t('heroSecondaryCta', lang),
          }),
        ]),
      ]),
      buildInteractiveCbtPreview(lang),
    ])
  );

  // Fixed Practice Blueprints
  root.appendChild(
    el('section', { className: 'stack-md', 'aria-labelledby': 'recent-mocks-heading' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('h2', { id: 'recent-mocks-heading', text: lang === 'hi' ? 'उपलब्ध प्रैक्टिस मॉक सेट' : 'Available Fixed Practice Mocks' }),
          el('p', { className: 'muted small', text: lang === 'hi' ? 'साझा करने योग्य स्थिर अभ्यास प्रश्नपत्र (आधिकारिक PYQ नहीं)।' : 'Shareable fixed original practice sets (not official recruitment papers).' }),
        ]),
        el('a', { className: 'btn btn-sm', href: buildHash('/mocks'), text: lang === 'hi' ? 'सभी मोड देखें' : 'All Modes & Custom Builder' }),
      ]),
      blueprints.length === 0
        ? el('div', { className: 'card-pale', text: t('emptyNoTest', lang) })
        : el('div', { className: 'grid-2' }, blueprints.map((bp) => {
            const shareHash = buildHash(`/test/${bp.slug}`);
            return el('article', { className: 'card stack-sm' }, [
              el('div', { className: 'space-between' }, [
                el('span', { className: 'badge badge-warn', text: bp.reviewStatus === 'pending_review' ? 'Original Practice • Pending Review' : 'Published Practice' }),
                el('span', { className: 'small muted', text: `${bp.durationMin} min` }),
              ]),
              el('h3', { text: bp.title }),
              el('p', { className: 'muted small', text: `${bp.totalQuestions} Questions • ${formatMarkingScheme(bp.positiveMarks, bp.negativeMarks)} • ${bp.sections.length} Section(s)` }),
              el('div', { className: 'flex-row' }, [
                el('a', { className: 'btn btn-primary btn-sm', href: shareHash, text: lang === 'hi' ? 'निर्देश व प्रारंभ' : 'Instructions & Start' }),
                createCopyLinkButton(shareHash, lang),
              ]),
            ]);
          })),
    ])
  );

  // Exam Categories with real counts
  root.appendChild(
    el('section', { className: 'stack-md', 'aria-labelledby': 'categories-heading' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { id: 'categories-heading', text: lang === 'hi' ? 'परीक्षा श्रेणियाँ' : 'Exam Categories' }),
        el('a', { className: 'btn btn-sm', href: buildHash('/exams'), text: lang === 'hi' ? 'सभी परीक्षाएँ' : 'Browse Catalog' }),
      ]),
      el('div', { className: 'grid-3' }, categories.map((cat) => {
        const examsInCat = ctx.catalog.getExams({ categoryId: cat.id });
        const readyFullCount = examsInCat.filter((ex) => ctx.catalog.getExamQuotaReport(ex, eligible).canStartFullMock).length;
        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('h3', { text: lang === 'hi' ? cat.name_hi : cat.name_en }),
            el('span', { className: 'badge', text: `${examsInCat.length} ${lang === 'hi' ? 'परीक्षा' : 'Configs'}` }),
          ]),
          el('p', { className: 'muted small', text: lang === 'hi' ? cat.description_hi : cat.description_en }),
          el('div', { className: 'space-between small' }, [
            el('span', { className: 'muted', text: `${readyFullCount} full-quota ready` }),
            el('a', {
              href: buildHash('/exams', { category: cat.id }),
              text: lang === 'hi' ? 'देखें →' : 'Explore →',
              onClick: (ev) => {
                ev.preventDefault();
                navigate('/exams', { category: cat.id });
              },
            }),
          ]),
        ]);
      })),
    ])
  );

  // Features Section (exact copy from website_content.md)
  const features = [
    { title: t('feature1Title', lang), desc: t('feature1Desc', lang) },
    { title: t('feature2Title', lang), desc: t('feature2Desc', lang) },
    { title: t('feature3Title', lang), desc: t('feature3Desc', lang) },
    { title: t('feature4Title', lang), desc: t('feature4Desc', lang) },
  ];

  root.appendChild(
    el('section', { className: 'stack-md', 'aria-labelledby': 'features-heading' }, [
      el('h2', { id: 'features-heading', text: t('featuresTitle', lang) }),
      el('div', { className: 'grid-4' }, features.map((f) =>
        el('div', { className: 'card-pale stack-sm' }, [
          el('h3', { text: f.title }),
          el('p', { className: 'muted small', text: f.desc }),
        ])
      )),
    ])
  );

  return root;
}
