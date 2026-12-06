/**
 * Authentic CBT Test Engine UI:
 * - 72/28 desktop split + mobile collapsible palette drawer
 * - 5 mutually exclusive palette states with live totals
 * - Draft-vs-saved indicators, section lock enforcement, deadline countdown,
 *   keyboard navigation, text size controls, fullscreen fallback, and auto-submit on expiry.
 */
import { PALETTE_STATES } from '../config.js';
import { CbtSession, getPaletteSummary } from '../engine/cbtSession.js';
import { el, formatClock } from '../utils/dom.js';
import { formatMarkingScheme } from '../utils/fraction.js';
import { pickLocalized, pickLocalizedOptions, resolveEffectiveLanguage, t } from '../utils/i18n.js';
import { navigate } from '../utils/router.js';
import { announceSr, closeActiveModal, showModal } from './shell.js';

export async function renderCbtView(ctx, routeInfo) {
  const attemptId = routeInfo.param;
  const attempt = await ctx.repo.getAttempt(attemptId);

  if (!attempt) {
    return {
      cbtFocusMode: false,
      node: el('div', { className: 'card stack-md' }, [
        el('h1', { text: 'Attempt Not Found' }),
        el('a', { className: 'btn btn-primary btn-sm', href: '#/mocks', text: 'Browse Mock Tests' }),
      ]),
    };
  }

  if (attempt.status === 'submitted') {
    navigate(`/results/${attempt.id}`, {}, { replace: true });
    return { cbtFocusMode: false, node: el('div', {}) };
  }

  let paletteDrawerOpen = false;
  let atEndNotice = false;
  let conflictWarning = false;
  let textSize = ctx.state.textSize || 'md';
  const bookmarks = new Set((await ctx.repo.getBookmarks()).map((b) => b.questionId));

  const root = el('div', { className: `cbt-shell text-scale-${textSize}` });
  const timerEl = el('div', { className: 'cbt-timer', id: 'cbt-timer-display', 'aria-live': 'off' });
  const secTimerEl = el('span', { className: 'badge badge-purple', style: { display: 'none' } });
  const conflictEl = el('div', { className: 'notice-banner warn', style: { display: 'none', margin: '8px 16px 0' } });

  const session = new CbtSession(attempt, {
    repo: ctx.repo,
    onChange: () => renderBody(),
    onConflict: () => {
      conflictWarning = true;
      conflictEl.style.display = 'block';
      conflictEl.textContent =
        'Warning: This attempt is open in another browser tab. Progress syncs per action, and submitting in one tab locks the attempt.';
    },
    onSubmitted: (submittedAttempt) => {
      cleanup();
      closeActiveModal();
      navigate(`/results/${submittedAttempt.id}`, {}, { replace: true });
    },
  });

  // Check if deadline already expired while browser was closed or refreshed!
  if (session.attempt.isTimed) {
    const expiredResult = await session.checkExpiration(Date.now());
    if (expiredResult) {
      session.destroy();
      navigate(`/results/${expiredResult.id}`, {}, { replace: true });
      return { cbtFocusMode: false, node: el('div', {}) };
    }
  }

  const headerArea = el('div', { className: 'cbt-header' });
  const sectionsArea = el('div', { className: 'cbt-sections-bar' });
  const workspaceArea = el('div', { className: 'cbt-workspace' });
  const backdrop = el('div', {
    className: 'palette-backdrop',
    onClick: () => {
      paletteDrawerOpen = false;
      renderBody();
    },
  });

  root.appendChild(headerArea);
  root.appendChild(sectionsArea);
  root.appendChild(conflictEl);
  root.appendChild(workspaceArea);
  root.appendChild(backdrop);

  function updateClockDisplay() {
    if (!session.attempt.isTimed) {
      timerEl.textContent = ctx.state.lang === 'hi' ? 'असीमित समय' : 'Untimed';
      timerEl.classList.remove('low');
      return;
    }
    const rem = session.getRemainingSeconds(Date.now());
    timerEl.textContent = formatClock(rem);
    if (rem <= 300) timerEl.classList.add('low');
    else timerEl.classList.remove('low');

    const secRem = session.getSectionRemainingSeconds(Date.now());
    if (secRem !== null) {
      secTimerEl.style.display = 'inline-flex';
      secTimerEl.textContent = `Sec: ${formatClock(secRem)}`;
    } else {
      secTimerEl.style.display = 'none';
    }
  }

  function openSubmitDialog() {
    const summary = getPaletteSummary(session.attempt);
    const hasDrafts = summary.unsavedDrafts > 0;
    const lang = ctx.state.lang;

    const rows = [
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: t('paletteAnswered', lang) }), el('strong', { text: String(summary[PALETTE_STATES.ANSWERED]) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: t('paletteAnsweredMarked', lang) }), el('strong', { text: String(summary[PALETTE_STATES.ANSWERED_MARKED]) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: t('paletteMarked', lang) }), el('strong', { text: String(summary[PALETTE_STATES.MARKED]) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: `${t('paletteNotAnswered', lang)} + ${t('paletteNotVisited', lang)}` }), el('strong', { text: String(summary[PALETTE_STATES.NOT_ANSWERED] + summary[PALETTE_STATES.NOT_VISITED]) })]),
      ]),
      el('p', {
        className: 'small muted',
        text: session.attempt.answeredMarkedCountsAsAttempted
          ? 'Note: "Answered & Marked for Review" responses count as attempted for scoring.'
          : 'Note: "Answered & Marked for Review" responses do NOT count for scoring in this config.',
      }),
      hasDrafts
        ? el('div', {
            className: 'notice-banner warn',
            text: `You have ${summary.unsavedDrafts} unsaved draft selection(s) where "Save & Next" was not clicked.`,
          })
        : null,
    ];

    const actions = [
      { label: lang === 'hi' ? 'रद्द करें' : 'Continue Test', variant: '' },
    ];
    if (hasDrafts) {
      actions.push({
        label: lang === 'hi' ? 'ड्राफ्ट सहेजें व जमा करें' : 'Save Drafts & Submit',
        variant: 'btn-primary',
        onClick: async () => {
          await session.submit('manual_with_drafts', Date.now(), { saveDrafts: true });
        },
      });
      actions.push({
        label: lang === 'hi' ? 'केवल सहेजे उत्तर जमा करें' : 'Submit Saved Only',
        variant: 'btn-danger-outline',
        onClick: async () => {
          await session.submit('manual', Date.now(), { saveDrafts: false });
        },
      });
    } else {
      actions.push({
        label: lang === 'hi' ? 'टेस्ट जमा करें' : 'Confirm Submit',
        variant: 'btn-primary',
        onClick: async () => {
          await session.submit('manual', Date.now());
        },
      });
    }

    showModal({
      title: lang === 'hi' ? 'टेस्ट जमा करने की पुष्टि' : 'Submit Practice Test?',
      bodyNodes: rows,
      actions,
    });
  }

  function renderBody() {
    const lang = ctx.state.lang;
    const att = session.attempt;
    const q = session.getCurrentQuestion();
    const activeSec = session.getActiveSection();
    const summary = getPaletteSummary(att);
    const selectedIdx = session.getSelectedOptionForDisplay(q?.id);
    const hasUnsaved = session.hasUnsavedDraft(q?.id);

    root.className = `cbt-shell text-scale-${textSize}`;
    updateClockDisplay();

    // Header
    headerArea.replaceChildren(
      el('div', { className: 'cbt-header-inner' }, [
        el('div', { className: 'stack-sm', style: { gap: '2px' } }, [
          el('div', { className: 'flex-row' }, [
            el('strong', { text: lang === 'hi' ? att.title_hi : att.title_en }),
            el('span', { className: 'badge', text: att.candidateName || 'Guest Learner' }),
          ]),
          el('span', {
            className: 'small muted',
            text: `Q ${att.currentIndex + 1} / ${att.questionOrder.length} • ${formatMarkingScheme(att.positiveMarks, att.negativeMarks)}`,
          }),
        ]),
        el('div', { className: 'flex-row' }, [
          secTimerEl,
          timerEl,
          el('div', { className: 'flex-row', style: { gap: '4px' } }, [
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              'aria-label': 'Decrease question text size',
              text: 'A-',
              onClick: () => {
                textSize = textSize === 'lg' ? 'md' : 'sm';
                ctx.setTextSize(textSize);
                renderBody();
              },
            }),
            el('button', {
              type: 'button',
              className: 'btn btn-sm',
              'aria-label': 'Increase question text size',
              text: 'A+',
              onClick: () => {
                textSize = textSize === 'sm' ? 'md' : 'lg';
                ctx.setTextSize(textSize);
                renderBody();
              },
            }),
          ]),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen',
            onClick: async () => {
              try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
              } catch {
                announceSr('Fullscreen mode is blocked in this browser view.');
              }
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm mobile-palette-trigger',
            'aria-expanded': paletteDrawerOpen ? 'true' : 'false',
            text: lang === 'hi' ? `पैलेट (${summary[PALETTE_STATES.ANSWERED]}/${summary.total})` : `Palette (${summary[PALETTE_STATES.ANSWERED]}/${summary.total})`,
            onClick: () => {
              paletteDrawerOpen = !paletteDrawerOpen;
              renderBody();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            id: 'cbt-header-submit',
            text: t('submitTest', lang),
            onClick: openSubmitDialog,
          }),
        ]),
      ])
    );

    // Section tabs
    sectionsArea.replaceChildren(
      el('div', { className: 'cbt-sections-inner', role: 'tablist', 'aria-label': 'Test sections' }, att.sections.map((sec, sIdx) => {
        const isCurrentSec = sIdx === att.activeSectionIndex;
        const locked = Boolean(att.sectionalLock && !isCurrentSec);
        return el('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': isCurrentSec ? 'true' : 'false',
          disabled: locked,
          className: `sec-tab ${isCurrentSec ? 'active' : ''}`,
          title: locked ? 'Section locked until active section finishes' : '',
          text: `${locked ? '🔒 ' : ''}${lang === 'hi' ? sec.title_hi : sec.title_en} (${sec.count})`,
          onClick: async () => {
            atEndNotice = false;
            await session.switchSection(sIdx);
          },
        });
      }))
    );

    if (!q) return;

    const secPolicy = q.languagePolicy || activeSec?.languagePolicy || 'bilingual';
    const effectiveLang = resolveEffectiveLanguage(lang, secPolicy);
    const stemRes = pickLocalized(q, 'question', effectiveLang, secPolicy);
    const optsRes = pickLocalizedOptions(q, effectiveLang, secPolicy);

    const maxAllowed = att.sectionalLock && activeSec ? activeSec.endIndex : att.questionOrder.length - 1;
    const minAllowed = att.sectionalLock && activeSec ? activeSec.startIndex : 0;
    const isAtLastInScope = att.currentIndex >= maxAllowed;
    const isAtFirstInScope = att.currentIndex <= minAllowed;

    const instantExpl =
      att.showInstantExplanation && session.attempt.savedResponses?.[q.id] !== undefined
        ? el('div', { className: 'card-pale stack-sm', style: { marginTop: '14px' } }, [
            el('strong', {
              className: session.attempt.savedResponses[q.id] === q.correctIndex ? 'badge badge-green' : 'badge badge-danger',
              text:
                session.attempt.savedResponses[q.id] === q.correctIndex
                  ? 'Correct ✓'
                  : `Incorrect • Correct option: ${String.fromCharCode(65 + q.correctIndex)}`,
            }),
            el('p', {
              className: 'small',
              text: pickLocalized(q, 'explanation', effectiveLang, secPolicy).text || 'Explanation not yet added for this item.',
            }),
          ])
        : null;

    const questionCard = el('section', { className: 'cbt-question-card', 'aria-label': 'Active question' }, [
      el('div', { className: 'cbt-q-meta' }, [
        el('div', { className: 'flex-row' }, [
          el('strong', { text: `Question ${att.currentIndex + 1} of ${att.questionOrder.length}` }),
          el('span', { className: 'badge', text: q.topic?.replaceAll('_', ' ') || q.subjectPool }),
          el('span', { className: 'badge', text: q.difficulty }),
          q.reviewStatus === 'pending_review' ? el('span', { className: 'badge badge-warn', text: 'Pending Review' }) : null,
          secPolicy === 'english_only' && lang === 'hi'
            ? el('span', { className: 'badge badge-blue', text: 'English-only section' })
            : null,
        ]),
        el('div', { className: 'flex-row' }, [
          hasUnsaved ? el('span', { className: 'badge badge-warn', text: 'Draft (unsaved)' }) : null,
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: bookmarks.has(q.id) ? '★ Bookmarked' : '☆ Bookmark',
            onClick: async () => {
              const added = await ctx.repo.toggleBookmark(q);
              if (added) bookmarks.add(q.id);
              else bookmarks.delete(q.id);
              renderBody();
            },
          }),
        ]),
      ]),
      el('div', { className: 'cbt-q-body' }, [
        el('div', { className: 'q-stem', id: 'active-question-stem', text: stemRes.text }),
        el(
          'div',
          { className: 'cbt-options', role: 'radiogroup', 'aria-labelledby': 'active-question-stem' },
          optsRes.options.map((optText, idx) => {
            const isSelected = selectedIdx === idx;
            return el('label', { className: `cbt-option-label ${isSelected ? 'selected' : ''}` }, [
              el('input', {
                type: 'radio',
                name: `q_${q.id}`,
                value: String(idx),
                checked: isSelected,
                onChange: async () => {
                  atEndNotice = false;
                  await session.setDraftOption(idx);
                },
              }),
              el('strong', { text: `${String.fromCharCode(65 + idx)}.` }),
              el('span', { text: optText }),
            ]);
          })
        ),
        instantExpl,
        atEndNotice
          ? el('div', { className: 'notice-banner', style: { marginTop: '14px' } }, [
              el('strong', { text: lang === 'hi' ? 'आप अंतिम प्रश्न पर हैं। ' : 'You have reached the last question. ' }),
              el('span', {
                text: att.sectionalLock
                  ? 'Review this section or advance/submit.'
                  : 'Use the palette to jump to any question, or review and submit your test.',
              }),
              el('div', { className: 'flex-row', style: { marginTop: '8px' } }, [
                att.sectionalLock && att.activeSectionIndex < att.sections.length - 1
                  ? el('button', {
                      type: 'button',
                      className: 'btn btn-primary btn-sm',
                      text: 'Advance to Next Section',
                      onClick: async () => {
                        atEndNotice = false;
                        await session.advanceLockedSection();
                      },
                    })
                  : el('button', {
                      type: 'button',
                      className: 'btn btn-primary btn-sm',
                      text: t('reviewSubmit', lang),
                      onClick: openSubmitDialog,
                    }),
              ]),
            ])
          : null,
      ]),
      el('div', { className: 'cbt-action-bar' }, [
        el('div', { className: 'flex-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            id: 'cbt-prev-btn',
            disabled: isAtFirstInScope,
            text: t('previous', lang),
            onClick: async () => {
              atEndNotice = false;
              await session.previous();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            id: 'cbt-clear-btn',
            text: t('clearResponse', lang),
            onClick: async () => {
              atEndNotice = false;
              await session.clearResponse();
            },
          }),
        ]),
        el('div', { className: 'flex-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-purple btn-sm',
            id: 'cbt-mark-btn',
            text: t('markReviewNext', lang),
            onClick: async () => {
              const nav = await session.markForReviewAndNext();
              atEndNotice = Boolean(nav?.atEnd);
              if (atEndNotice) renderBody();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-success btn-sm',
            id: 'cbt-save-next-btn',
            text: isAtLastInScope ? t('reviewSubmit', lang) : t('saveNext', lang),
            onClick: async () => {
              const nav = await session.saveAndNext();
              if (nav?.atEnd) {
                atEndNotice = true;
                renderBody();
                if (isAtLastInScope) openSubmitDialog();
              }
            },
          }),
        ]),
      ]),
    ]);

    const paletteCard = el('aside', {
      className: `cbt-palette-card stack-md ${paletteDrawerOpen ? 'drawer-open' : ''}`,
      'aria-label': 'Question palette',
    }, [
      el('div', { className: 'space-between' }, [
        el('h2', { style: { fontSize: '1rem', margin: 0 }, text: lang === 'hi' ? 'प्रश्न पैलेट' : 'Question Palette' }),
        paletteDrawerOpen
          ? el('button', {
              type: 'button',
              className: 'btn btn-sm',
              'aria-label': 'Close palette',
              text: '✕',
              onClick: () => {
                paletteDrawerOpen = false;
                renderBody();
              },
            })
          : el('span', { className: 'small muted', text: `${summary.total} Qs` }),
      ]),
      el('div', { className: 'palette-legend' }, [
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge', text: `○ ${summary[PALETTE_STATES.NOT_VISITED]}` }), el('span', { text: t('paletteNotVisited', lang) })]),
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge badge-danger', text: `! ${summary[PALETTE_STATES.NOT_ANSWERED]}` }), el('span', { text: t('paletteNotAnswered', lang) })]),
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge badge-green', text: `✓ ${summary[PALETTE_STATES.ANSWERED]}` }), el('span', { text: t('paletteAnswered', lang) })]),
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge badge-purple', text: `⚑ ${summary[PALETTE_STATES.MARKED]}` }), el('span', { text: t('paletteMarked', lang) })]),
        el('div', { className: 'legend-item', style: { gridColumn: '1 / -1' } }, [el('span', { className: 'badge badge-purple', text: `⚑✓ ${summary[PALETTE_STATES.ANSWERED_MARKED]}` }), el('span', { text: t('paletteAnsweredMarked', lang) })]),
      ]),
      el('div', { className: 'palette-grid' }, att.questionOrder.map((qId, idx) => {
        const state = att.paletteStates?.[qId] || PALETTE_STATES.NOT_VISITED;
        const allowed = session.isIndexAllowed(idx);
        return el('button', {
          type: 'button',
          className: `pal-btn state-${state} ${idx === att.currentIndex ? 'current' : ''}`,
          disabled: !allowed,
          'aria-label': `Question ${idx + 1}, status ${state.replace('_', ' ')}`,
          text: String(idx + 1),
          onClick: async () => {
            atEndNotice = false;
            paletteDrawerOpen = false;
            await session.goToQuestion(idx);
          },
        });
      })),
      el('button', {
        type: 'button',
        className: 'btn btn-primary',
        style: { width: '100%' },
        text: t('submitTest', lang),
        onClick: openSubmitDialog,
      }),
    ]);

    const activeEl = document.activeElement;
    const prevFocusId = activeEl?.id || null;
    const prevFocusRadioVal = activeEl?.type === 'radio' ? activeEl.value : null;

    backdrop.className = `palette-backdrop ${paletteDrawerOpen ? 'open' : ''}`;
    workspaceArea.replaceChildren(questionCard, paletteCard);

    if (prevFocusRadioVal !== null) {
      const radio = workspaceArea.querySelector(`input[type="radio"][value="${prevFocusRadioVal}"]`);
      if (radio) radio.focus();
    } else if (prevFocusId) {
      const target = root.querySelector(`#${CSS.escape(prevFocusId)}`);
      if (target) target.focus();
    }
  }

  // Deadline timer polling + visibility pause + keyboard shortcuts
  const timerHandle = setInterval(async () => {
    updateClockDisplay();
    if (session.attempt.isTimed) {
      await session.checkExpiration(Date.now());
    }
  }, 500);

  const onVisibility = () => {
    session.setVisibilityPaused(document.hidden, Date.now());
  };
  document.addEventListener('visibilitychange', onVisibility);

  const onKeyDown = async (ev) => {
    const tag = (ev.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      if (tag === 'input' && ev.target.type === 'radio') {
        // Allow 1-4 / shortcuts cleanly below
      } else {
        return;
      }
    }
    if (document.getElementById('active-modal-overlay')) return;
    if (ev.key === '1' || ev.key === '2' || ev.key === '3' || ev.key === '4') {
      await session.setDraftOption(Number(ev.key) - 1);
    } else if (ev.key === 'ArrowRight' && ev.altKey) {
      ev.preventDefault();
      await session.saveAndNext();
    } else if (ev.key === 'ArrowLeft' && ev.altKey) {
      ev.preventDefault();
      await session.previous();
    } else if (ev.key.toLowerCase() === 'm' && ev.altKey) {
      ev.preventDefault();
      await session.markForReviewAndNext();
    } else if (ev.key === 'Escape' && paletteDrawerOpen) {
      paletteDrawerOpen = false;
      renderBody();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const onBeforeUnload = () => {
    session.setVisibilityPaused(true, Date.now());
  };
  window.addEventListener('beforeunload', onBeforeUnload);

  function cleanup() {
    clearInterval(timerHandle);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('beforeunload', onBeforeUnload);
    session.destroy();
  }

  renderBody();

  return {
    cbtFocusMode: true,
    node: root,
    cleanup,
    refreshOnLangChange: renderBody,
  };
}
