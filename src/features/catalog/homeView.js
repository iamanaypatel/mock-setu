/**
 * Production Homepage: Real DB counts, interactive HTML/CSS CBT illustration,
 * exam search, recently published tests, continue test, value prop, and real FAQ.
 */
import { el } from '../../lib/dom.js';
import { formatMarkingScheme } from '../../lib/fraction.js';
import { navigate } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { getExamsForCategory, getSubjectPoolsForCategory } from '../../lib/examPatterns.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';
import { t } from '../../i18n/strings.js';
import { fetchPublicDiscovery, fetchSubjectPoolCountsSafe } from './catalogApi.js';

function buildOriginalCbtIllustration(lang) {
  let chosen = 2;
  const opts = ['60', '75', '90', '120'];
  const wrap = el('div', {});
  function renderOpts() {
    wrap.replaceChildren(
      ...opts.map((txt, idx) =>
        el('button', {
          type: 'button',
          className: `preview-opt ${chosen === idx ? 'selected' : ''}`,
          onClick: () => {
            chosen = idx;
            renderOpts();
          },
        }, [
          el('span', { className: 'badge', text: String.fromCharCode(65 + idx) }),
          el('span', { text: txt }),
        ])
      )
    );
  }
  renderOpts();

  return el('aside', { className: 'cbt-preview-widget', 'aria-label': 'CBT Interface Preview' }, [
    el('div', { className: 'cbt-preview-topbar' }, [
      el('span', { text: 'CBT Interface • Live Server Timer' }),
      el('span', { className: 'badge badge-blue', text: '00:59:30' }),
    ]),
    el('div', { className: 'cbt-preview-body' }, [
      el('div', { className: 'space-between small muted', style: { marginBottom: '8px' } }, [
        el('span', { text: 'Sample Item • +2 / -1/2' }),
        el('span', { className: 'badge badge-green', text: 'Saved ✓' }),
      ]),
      el('p', {
        className: 'q-stem',
        style: { marginBottom: '10px', fontSize: '0.96rem' },
        text: lang === 'hi' ? '360 का 25% कितना होता है?' : 'What is 25% of 360?',
      }),
      wrap,
      el('p', {
        className: 'small muted',
        style: { marginTop: '10px', marginBottom: 0 },
        text: lang === 'hi' ? 'सर्वर-सत्यापित स्कोरिंग और 5-स्थिति पैलेट।' : 'Server-verified rational scoring & 5-state palette.',
      }),
    ]),
  ]);
}

export async function renderHomeView(ctx) {
  const { lang, user } = ctx.state;
  const client = getSupabaseClient();
  const data = await fetchPublicDiscovery();
  let subjectCounts = {};
  if (data.siteSettings) ctx.state.siteSettings = data.siteSettings;
  const ss = ctx.state.siteSettings || {};
  const flags = ss.feature_flags || {};

  let unfinished = null;
  if (user && client) {
    const { data: active } = await client
      .from('attempts')
      .select('id, title_snapshot, active_question_index, deadline_at')
      .eq('user_id', user.id)
      .eq('status', 'in_progress')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    unfinished = active;
  }

  let searchTerm = '';
  const root = el('div', { className: 'stack-lg' });

  if (ss.maintenance_enabled) {
    const maintMsg = (lang === 'hi' ? ss.maintenance_message_hi : ss.maintenance_message_en)
      || ss.maintenance_message_en
      || 'Scheduled maintenance notice from Mock Setu administration.';
    root.appendChild(el('div', { className: 'card notice-banner warn', text: maintMsg }));
  }

  if (Array.isArray(data.announcements) && data.announcements.length) {
    data.announcements.forEach((ann) => {
      const title = (lang === 'hi' && ann.title_hi) ? ann.title_hi : ann.title_en;
      const body = (lang === 'hi' && ann.body_hi) ? ann.body_hi : ann.body_en;
      const rawLink = ann.link_url || '';
      const isRel = rawLink.startsWith('/');
      const safeExt = !isRel ? sanitizeHttpUrl(rawLink) : null;
      root.appendChild(
        el('div', { className: `card notice-banner ${ann.kind === 'maintenance' ? 'warn' : ''} space-between` }, [
          el('div', {}, [
            el('strong', { text: title }),
            body ? el('div', { className: 'small muted', text: body }) : null,
          ]),
          isRel
            ? el('button', { type: 'button', className: 'btn btn-sm', text: 'View →', onClick: () => navigate(rawLink) })
            : safeExt
              ? el('a', { className: 'btn btn-sm', href: safeExt, target: '_blank', rel: 'noopener noreferrer', text: 'Open ↗' })
              : null,
        ])
      );
    });
  }

  // Continue Test banner (eligible signed-in users)
  if (unfinished) {
    root.appendChild(
      el('div', { className: 'card notice-banner warn space-between' }, [
        el('div', {}, [
          el('strong', { text: `Continue Unfinished Test: ${unfinished.title_snapshot}` }),
          el('div', { className: 'small', text: `Last active question: #${(unfinished.active_question_index || 0) + 1}` }),
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Resume Test',
          onClick: () => navigate(`/attempt/${unfinished.id}`),
        }),
      ])
    );
  }

  const badgeTagline = (lang === 'hi' ? ss.tagline_hi : ss.tagline_en) || t('tagline', lang);
  const heroHeadline = (lang === 'hi' ? ss.hero_headline_hi : ss.hero_headline_en) || t('heroHeadline', lang);
  const heroSubhead = (lang === 'hi' ? ss.hero_subhead_hi : ss.hero_subhead_en) || t('heroSubhead', lang);

  // Hero
  root.appendChild(
    el('section', { className: 'hero-grid', 'aria-labelledby': 'hero-h1' }, [
      el('div', { className: 'stack-md' }, [
        el('span', { className: 'badge badge-blue', text: badgeTagline }),
        el('h1', { id: 'hero-h1', text: heroHeadline }),
        el('p', { className: 'muted', text: heroSubhead }),
        el('div', { className: 'flex-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-primary',
            text: t('ctaPrimary', lang),
            onClick: () => {
              if (data.publishedTests.length > 0) navigate(`/test/${data.publishedTests[0].slug}`);
              else navigate('/test-series');
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn',
            text: t('ctaSecondary', lang),
            onClick: () => navigate('/exams'),
          }),
          flags.showCustomBuilder !== false
            ? el('button', {
                type: 'button',
                className: 'btn',
                text: lang === 'hi' ? 'कस्टम अभ्यास' : 'Custom Practice',
                onClick: () => navigate('/custom-test'),
              })
            : null,
        ]),
      ]),
      buildOriginalCbtIllustration(lang),
    ])
  );

  // Category Search & Discovery
  const catGrid = el('div', { className: 'grid-3' });
  function renderCategories() {
    const q = searchTerm.trim().toLowerCase();
    const filtered = data.categories.filter((c) => !q || `${c.name_en} ${c.name_hi} ${c.description_en}`.toLowerCase().includes(q));
    catGrid.replaceChildren(
      ...filtered.map((c) => {
        const categoryExams = getExamsForCategory(c.id, data.exams);
        const categoryExamIds = new Set(categoryExams.map((e) => e.id));
        const publishedTestsCount = (data.publishedTests || []).filter((tst) => categoryExamIds.has(tst.exam_id)).length;
        const dbPublicExamsCount = data.exams.filter((e) => e.category_id === c.id).length;
        const categoryPools = getSubjectPoolsForCategory(c.id, data.exams);
        const poolQuestionCount = categoryPools.reduce((sum, p) => sum + Number(subjectCounts?.[p] || 0), 0);
        const badgeText = publishedTestsCount > 0
          ? `${publishedTestsCount} Published`
          : dbPublicExamsCount > 0
            ? `${dbPublicExamsCount} Exam Tracks`
            : `${categoryExams.length} Tracks`;

        return el('article', { className: 'card stack-sm' }, [
          el('div', { className: 'space-between' }, [
            el('h3', { text: lang === 'hi' ? c.name_hi : c.name_en }),
            el('span', { className: `badge ${publishedTestsCount > 0 || poolQuestionCount > 0 ? 'badge-green' : ''}`, text: badgeText }),
          ]),
          el('p', { className: 'small muted', text: lang === 'hi' ? c.description_hi : c.description_en }),
          el('div', { className: 'small', style: { fontWeight: 600, color: poolQuestionCount > 0 ? '#15803D' : '#64748B' }, text: poolQuestionCount > 0 ? `${poolQuestionCount} Published Practice Qs Ready` : 'Practice bank pending publish' }),
          el('div', { className: 'row-between' }, [
            el('a', {
              href: `/exams?category=${encodeURIComponent(c.id)}`,
              text: lang === 'hi' ? 'देखें →' : 'Explore Category →',
              onClick: (ev) => {
                ev.preventDefault();
                navigate('/exams', { category: c.id });
              },
            }),
            poolQuestionCount > 0 && categoryPools.length > 0
              ? el('button', {
                  type: 'button',
                  className: 'btn btn-sm',
                  text: lang === 'hi' ? 'अभ्यास शुरू करें →' : 'Practice Qs →',
                  onClick: () => navigate(`/custom-test?pools=${encodeURIComponent(categoryPools.join(','))}`),
                })
              : null,
          ]),
        ]);
      })
    );
  }
  renderCategories();
  void fetchSubjectPoolCountsSafe().then((counts) => {
    subjectCounts = counts || {};
    renderCategories();
  }).catch(() => {});

  root.appendChild(
    el('section', { className: 'stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { text: lang === 'hi' ? 'परीक्षा श्रेणियाँ' : 'Exam Categories' }),
        el('input', {
          type: 'search',
          style: { maxWidth: '300px' },
          placeholder: lang === 'hi' ? 'श्रेणी खोजें...' : 'Search categories...',
          'aria-label': 'Search exam categories',
          onInput: (ev) => {
            searchTerm = ev.target.value;
            renderCategories();
  void fetchSubjectPoolCountsSafe().then((counts) => {
    subjectCounts = counts || {};
    renderCategories();
  }).catch(() => {});
          },
        }),
      ]),
      catGrid,
    ])
  );

  // Recently Published Tests (strictly real published data)
  root.appendChild(
    el('section', { className: 'stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('h2', { text: lang === 'hi' ? 'प्रकाशित मॉक टेस्ट' : 'Published Mock Tests' }),
        el('a', {
          className: 'btn btn-sm',
          href: '/test-series',
          text: 'View Test Series',
          onClick: (ev) => {
            ev.preventDefault();
            navigate('/test-series');
          },
        }),
      ]),
      data.publishedTests.length === 0
        ? el('div', { className: 'card-pale muted', text: t('emptyTests', lang) })
        : el('div', { className: 'grid-2' }, data.publishedTests.slice(0, 4).map((tst) =>
            el('article', { className: 'card stack-sm' }, [
              el('div', { className: 'space-between' }, [
                el('span', { className: 'badge badge-blue', text: tst.mode.replace('_', ' ') }),
                el('span', { className: 'small muted', text: `${tst.duration_min} min` }),
              ]),
              el('h3', { text: lang === 'hi' ? tst.title_hi : tst.title_en }),
              el('p', { className: 'small muted', text: `${tst.total_questions} Qs • ${formatMarkingScheme(tst.positive_num, tst.positive_den, tst.negative_num, tst.negative_den)}` }),
              el('button', {
                type: 'button',
                className: 'btn btn-primary btn-sm',
                text: 'View Instructions & Start',
                onClick: () => navigate(`/test/${tst.slug}`),
              }),
            ])
          )),
    ])
  );

  // Practice Modes
  const modes = [
    { title: 'Full-Length Mocks', desc: 'Quota-verified exam simulations with server timers & cohort ranking.', path: '/test-series' },
    { title: 'Custom Timed Practice', desc: 'Choose published subject pools, difficulty, count, and negative marking.', path: '/custom-test' },
    { title: 'PYQ Library', desc: 'Authorized, attributed previous-year sets when verified and published.', path: '/pyqs' },
    { title: 'Mistake & Revision', desc: 'Reattempt wrong answers and review weak topics from your dashboard.', path: '/mistakes' },
  ];

  root.appendChild(
    el('section', { className: 'stack-md' }, [
      el('h2', { text: 'Structured Practice Modes' }),
      el('div', { className: 'grid-4' }, modes.map((m) =>
        el('article', { className: 'card-pale stack-sm' }, [
          el('h3', { text: m.title }),
          el('p', { className: 'small muted', text: m.desc }),
          el('a', {
            href: m.path,
            text: 'Open →',
            onClick: (ev) => {
              ev.preventDefault();
              navigate(m.path);
            },
          }),
        ])
      )),
    ])
  );

  // FAQ Section
  const faqs = [
    {
      q: 'Are answer keys hidden during an active timed mock?',
      a: 'Yes. Answer keys and explanations live in a restricted database schema and are released by the server only after you submit or your server deadline expires.',
    },
    {
      q: 'How is negative marking calculated (e.g., 1/3 penalty)?',
      a: 'Scoring runs on the PostgreSQL server using exact GCD rational fraction arithmetic so 3 wrong answers at -1/3 deduct exactly -1 mark.',
    },
    {
      q: 'Can guests practice without creating an account?',
      a: 'Yes. Server-authorized guest sessions let guests attempt published tests securely within rate limits. Guest attempts are excluded from ranked leaderboards.',
    },
    {
      q: 'Is Mock Setu affiliated with SSC, IBPS, RRB, or state boards?',
      a: 'No. Mock Setu is an independent preparation platform. Always verify official recruitment rules, dates, and cutoffs on the respective authority website.',
    },
  ];

  root.appendChild(
    el('section', { className: 'card stack-md' }, [
      el('h2', { text: 'Frequently Asked Questions' }),
      el('div', { className: 'stack-sm' }, faqs.map((f) =>
        el('details', { className: 'card-pale' }, [
          el('summary', { style: { fontWeight: 700, cursor: 'pointer' }, text: f.q }),
          el('p', { className: 'small muted', style: { marginTop: '8px', marginBottom: 0 }, text: f.a }),
        ])
      )),
    ])
  );

  return root;
}
