/**
 * Production Distraction-Free CBT Runner View:
 * - Server-synced deadline countdown + automatic finalize_attempt on expiry
 * - Bounded batched save_responses sync with offline IndexedDB pending cache & conflict warning
 * - BroadcastChannel duplicate-tab detection
 * - 72/28 desktop split + mobile collapsible palette drawer + sticky action bar
 * - KaTeX math rendering + language switch preserving selection & respecting english_only sections
 */
import { PALETTE_STATES } from '../../lib/config.js';
import { el, formatClock, renderMathSafeText } from '../../lib/dom.js';
import { formatMarkingScheme } from '../../lib/fraction.js';
import { clearPendingAttemptCache, loadPendingAttemptCache, savePendingAttemptCache } from '../../lib/pendingCache.js';
import { navigate } from '../../lib/router.js';
import { getSupabaseClient } from '../../lib/supabase.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';
import { pickOptions, pickText, resolveSectionLang, t } from '../../i18n/strings.js';
import { getStoredGuestToken } from '../auth/authService.js';
import { closeModal, openModal, showToast } from '../../components/shell.js';
import { computePaletteState, ServerCbtEngine, summarizePalette } from './cbtEngine.js';

export async function renderCbtView(ctx, routeInfo) {
  const attemptId = routeInfo.param;
  const client = getSupabaseClient();
  const guestToken = ctx.state.user ? null : getStoredGuestToken();

  const { data: payload, error } = await client.rpc('get_attempt_questions', {
    p_attempt_id: attemptId,
    p_guest_token: guestToken,
  });

  if (error || !payload) {
    return {
      cbtFocusMode: false,
      node: el('div', { className: 'card notice-banner danger stack-md' }, [
        el('h1', { text: 'Unable to Load Attempt' }),
        el('p', { text: error?.message || 'Attempt not found or unauthorized.' }),
        el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: 'Return Home', onClick: () => navigate('/') }),
      ]),
    };
  }

  if (payload.attempt.status === 'submitted') {
    navigate(`/results/${attemptId}`, {}, { replace: true });
    return { cbtFocusMode: false, node: el('div', {}) };
  }

  const engine = new ServerCbtEngine({
    attempt: payload.attempt,
    items: payload.items,
    initialResponses: payload.responses || [],
    serverNowIso: payload.server_now,
  });

  // Restore any unsynced offline pending cache if newer than server
  const cached = await loadPendingAttemptCache(attemptId);
  if (cached?.responses && !engine.isExpired()) {
    for (const r of cached.responses) {
      const existing = engine.responses.get(r.question_index);
      if (existing && (r.draft_index !== null || r.saved_index !== null)) {
        engine.responses.set(r.question_index, { ...existing, ...r });
        engine.dirtyIndices.add(r.question_index);
      }
    }
  }

  let paletteOpen = false;
  let atEndNotice = false;
  let syncStatusText = 'Synced ✓';
  let syncWarn = false;
  let finalizing = false;
  let textSize = ctx.state.textSize || 'md';
  let conflictMsg = '';

  const root = el('div', { className: `cbt-shell text-scale-${textSize}` });
  const headerBar = el('header', { className: 'cbt-header' });
  const sectionsBar = el('div', { className: 'cbt-sections-bar' });
  const bannerBox = el('div', { style: { display: 'none', margin: '8px 16px 0' } });
  const workspace = el('div', { className: 'cbt-workspace' });
  const backdrop = el('div', {
    className: 'palette-backdrop',
    onClick: () => {
      paletteOpen = false;
      render();
    },
  });
  const timerEl = el('div', { className: 'cbt-timer' });
  const syncBadge = el('span', { className: 'badge badge-green' });

  root.appendChild(headerBar);
  root.appendChild(sectionsBar);
  root.appendChild(bannerBox);
  root.appendChild(workspace);
  root.appendChild(backdrop);

  const tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  let channel = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel('mock_setu_v3_attempt');
      channel.onmessage = (ev) => {
        const msg = ev?.data;
        if (!msg || msg.attemptId !== attemptId || msg.sender === tabId) return;
        if (msg.type === 'submitted') {
          cleanup();
          closeModal();
          navigate(`/results/${attemptId}`, {}, { replace: true });
        } else if (msg.type === 'active') {
          conflictMsg = 'This attempt is open in another tab. Avoid simultaneous edits to prevent sync sequence conflicts.';
          render();
        }
      };
      channel.postMessage({ type: 'active', attemptId, sender: tabId });
    } catch {
      channel = null;
    }
  }

  async function persistLocalPending() {
    await savePendingAttemptCache(attemptId, {
      responses: Array.from(engine.responses.values()),
    });
  }

  let syncTimer = null;
  async function syncToServer({ immediate = false } = {}) {
    if (engine.status !== 'in_progress') return;
    if (!immediate) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => void syncToServer({ immediate: true }), 750);
      return;
    }
    const batch = engine.drainDirtyBatch();
    if (batch.length === 0) return;
    syncStatusText = 'Syncing...';
    syncWarn = false;
    syncBadge.textContent = syncStatusText;

    try {
      const { data, error: saveErr } = await client.rpc('save_responses', {
        p_attempt_id: attemptId,
        p_responses: batch,
        p_active_section_index: engine.activeSectionIndex,
        p_active_question_index: engine.currentIndex,
        p_active_lang: ctx.state.lang,
        p_sync_seq: engine.syncSeq,
        p_guest_token: guestToken,
      });
      if (saveErr) throw saveErr;
      engine.syncSeq = data.sync_seq;
      syncStatusText = 'Synced ✓';
      syncWarn = false;
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('DEADLINE_EXPIRED') || msg.includes('ALREADY_FINALIZED')) {
        await handleFinalize(true);
        return;
      }
      engine.requeueBatch(batch);
      syncStatusText = msg.includes('STALE_SYNC_SEQ') ? 'Tab conflict — reload recommended' : 'Offline — saved to recovery cache';
      syncWarn = true;
    }
    syncBadge.className = `badge ${syncWarn ? 'badge-warn' : 'badge-green'}`;
    syncBadge.textContent = syncStatusText;
  }

  async function handleFinalize(autoSubmitted = false, { saveDrafts = false } = {}) {
    if (finalizing) return;
    finalizing = true;
    closeModal();
    try {
      engine.flushActiveTime(Date.now());
      if (saveDrafts) engine.commitAllDrafts();
      const pending = engine.drainDirtyBatch();
      if (pending.length > 0 && !autoSubmitted) {
        try {
          const { error: flushErr } = await client.rpc('save_responses', {
            p_attempt_id: attemptId,
            p_responses: pending,
            p_active_section_index: engine.activeSectionIndex,
            p_active_question_index: engine.currentIndex,
            p_active_lang: ctx.state.lang,
            p_sync_seq: engine.syncSeq,
            p_guest_token: guestToken,
          });
          if (flushErr) {
            console.warn('[MockSetu CBT] Pre-finalize save_responses failed:', flushErr.message);
          }
        } catch (flushEx) {
          console.warn('[MockSetu CBT] Pre-finalize flush exception:', flushEx?.message || flushEx);
        }
      }
      const { error: finErr } = await client.rpc('finalize_attempt', {
        p_attempt_id: attemptId,
        p_auto_submitted: autoSubmitted,
        p_guest_token: guestToken,
      });
      if (finErr) throw finErr;
      engine.status = 'submitted';
      await clearPendingAttemptCache(attemptId);
      channel?.postMessage({ type: 'submitted', attemptId, sender: tabId });
      cleanup();
      navigate(`/results/${attemptId}`, {}, { replace: true });
    } catch (err) {
      finalizing = false;
      showToast(`Submission failed: ${err.message}`);
    }
  }

  function openSubmitConfirm() {
    const summary = summarizePalette(engine.items, engine.responses);
    const lang = ctx.state.lang;
    const body = [
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: t('stateAnswered', lang) }), el('strong', { text: String(summary[PALETTE_STATES.ANSWERED]) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: t('stateAnsweredMarked', lang) }), el('strong', { text: String(summary[PALETTE_STATES.ANSWERED_MARKED]) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: t('stateMarked', lang) }), el('strong', { text: String(summary[PALETTE_STATES.MARKED]) })]),
        el('div', { className: 'card-pale' }, [el('div', { className: 'small muted', text: `${t('stateNotAnswered', lang)} + ${t('stateNotVisited', lang)}` }), el('strong', { text: String(summary[PALETTE_STATES.NOT_ANSWERED] + summary[PALETTE_STATES.NOT_VISITED]) })]),
      ]),
      summary.unsavedDrafts > 0
        ? el('div', { className: 'notice-banner warn', text: `${summary.unsavedDrafts} question(s) have unsaved draft selections where Save & Next was not clicked.` })
        : null,
    ];
    const actions = [{ label: 'Continue Test' }];
    if (summary.unsavedDrafts > 0) {
      actions.push({
        label: 'Save Drafts & Submit',
        variant: 'btn-primary',
        onClick: () => void handleFinalize(false, { saveDrafts: true }),
      });
      actions.push({
        label: 'Submit Saved Only',
        variant: 'btn-danger-outline',
        onClick: () => void handleFinalize(false, { saveDrafts: false }),
      });
    } else {
      actions.push({
        label: 'Confirm Submit',
        variant: 'btn-primary',
        onClick: () => void handleFinalize(false),
      });
    }
    openModal({
      title: lang === 'hi' ? 'टेस्ट जमा करें?' : 'Submit Practice Test?',
      bodyNodes: body,
      actions,
    });
  }

  function updateClock() {
    if (!engine.attempt.is_timed) {
      timerEl.textContent = 'Untimed';
      timerEl.classList.remove('low');
      return;
    }
    const rem = engine.getRemainingSeconds(Date.now());
    timerEl.textContent = formatClock(rem);
    if (rem <= 300) timerEl.classList.add('low');
    else timerEl.classList.remove('low');
  }

  function render() {
    const lang = ctx.state.lang;
    const item = engine.getCurrentItem();
    const rec = engine.getCurrentRecord();
    const summary = summarizePalette(engine.items, engine.responses);
    const selectedOpt = engine.getSelectedOptionForDisplay(engine.currentIndex);
    const hasDraft = engine.hasUnsavedDraft(engine.currentIndex);

    root.className = `cbt-shell text-scale-${textSize}`;
    updateClock();
    syncBadge.className = `badge ${syncWarn ? 'badge-warn' : 'badge-green'}`;
    syncBadge.textContent = syncStatusText;

    if (conflictMsg) {
      bannerBox.className = 'notice-banner warn';
      bannerBox.style.display = 'block';
      bannerBox.textContent = conflictMsg;
    }

    headerBar.replaceChildren(
      el('div', { className: 'cbt-header-inner' }, [
        el('div', {}, [
          el('strong', { text: engine.attempt.title_snapshot }),
          el('div', {
            className: 'small',
            style: { color: '#CBD5E1' },
            text: `Q ${engine.currentIndex + 1} / ${engine.items.length} • ${formatMarkingScheme(engine.attempt.positive_num, engine.attempt.positive_den, engine.attempt.negative_num, engine.attempt.negative_den)}`,
          }),
        ]),
        el('div', { className: 'flex-row' }, [
          syncBadge,
          timerEl,
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: lang === 'en' ? 'EN / हिं' : 'हिं / EN',
            onClick: () => {
              ctx.toggleLang();
              render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            'aria-label': 'Decrease text size',
            text: 'A-',
            onClick: () => {
              textSize = textSize === 'lg' ? 'md' : 'sm';
              ctx.setTextSize(textSize);
              render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            'aria-label': 'Increase text size',
            text: 'A+',
            onClick: () => {
              textSize = textSize === 'sm' ? 'md' : 'lg';
              ctx.setTextSize(textSize);
              render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: document.fullscreenElement ? 'Exit FS' : 'Fullscreen',
            onClick: async () => {
              try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen?.();
              } catch {
                showToast('Fullscreen blocked by browser');
              }
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm mobile-palette-trigger',
            text: `Palette (${summary[PALETTE_STATES.ANSWERED]}/${summary.total})`,
            onClick: () => {
              paletteOpen = !paletteOpen;
              render();
            },
          }),
          el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: t('submitTest', lang), onClick: openSubmitConfirm }),
        ]),
      ])
    );

    sectionsBar.replaceChildren(
      el('div', { className: 'cbt-sections-inner', role: 'tablist' }, engine.sections.map((sec) => {
        const active = sec.section_index === engine.activeSectionIndex;
        const locked = Boolean(engine.attempt.sectional_lock && !active);
        return el('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': active ? 'true' : 'false',
          disabled: locked,
          className: `sec-tab ${active ? 'active' : ''}`,
          text: `${locked ? '🔒 ' : ''}${lang === 'hi' ? sec.title_hi : sec.title_en} (${sec.count})`,
          onClick: () => {
            atEndNotice = false;
            engine.goToQuestion(sec.startIndex);
            void persistLocalPending();
            void syncToServer();
            render();
          },
        });
      }))
    );

    if (!item) return;

    const effLang = resolveSectionLang(lang, item.language_policy);
    const stemText = pickText(item, 'question', effLang, item.language_policy);
    const passageText = pickText(item, 'passage', effLang, item.language_policy);
    const options = pickOptions(item, effLang, item.language_policy);

    const activeSec = engine.sections.find((s) => s.section_index === engine.activeSectionIndex);
    const minAllowed = engine.attempt.sectional_lock && activeSec ? activeSec.startIndex : 0;
    const maxAllowed = engine.attempt.sectional_lock && activeSec ? activeSec.endIndex : engine.items.length - 1;
    const atLast = engine.currentIndex >= maxAllowed;

    const stemNode = el('div', { className: 'q-stem', id: 'cbt-q-stem' });
    stemNode.appendChild(renderMathSafeText(stemText));

    const qCard = el('section', { className: 'cbt-question-card' }, [
      el('div', { className: 'cbt-q-meta' }, [
        el('div', { className: 'flex-row' }, [
          el('strong', { text: `Question ${engine.currentIndex + 1} of ${engine.items.length}` }),
          el('span', { className: 'badge', text: item.topic }),
          el('span', { className: 'badge', text: item.difficulty }),
          item.language_policy === 'english_only' && lang === 'hi'
            ? el('span', { className: 'badge badge-blue', text: 'English-only section' })
            : null,
        ]),
        hasDraft ? el('span', { className: 'badge badge-warn', text: 'Draft (unsaved)' }) : null,
      ]),
      el('div', { className: 'cbt-q-body' }, [
        passageText ? el('div', { className: 'passage-box' }, [renderMathSafeText(passageText)]) : null,
        sanitizeHttpUrl(item.media_url)
          ? el('img', {
              src: sanitizeHttpUrl(item.media_url),
              alt: `Figure for Question ${engine.currentIndex + 1}`,
              loading: 'lazy',
              style: { maxWidth: '100%', maxHeight: '320px', borderRadius: '8px', marginBottom: '12px', border: '1px solid var(--border)' },
            })
          : null,
        stemNode,
        el('div', { className: 'cbt-options', role: 'radiogroup', 'aria-labelledby': 'cbt-q-stem' }, options.map((opt, idx) => {
          const optSpan = el('span', {});
          optSpan.appendChild(renderMathSafeText(opt));
          return el('label', { className: `cbt-option-label ${selectedOpt === idx ? 'selected' : ''}` }, [
            el('input', {
              type: 'radio',
              name: `q_${item.sort_order}`,
              value: String(idx),
              checked: selectedOpt === idx,
              onChange: () => {
                atEndNotice = false;
                engine.setDraftOption(idx);
                void persistLocalPending();
                void syncToServer();
                render();
              },
            }),
            el('strong', { text: `${String.fromCharCode(65 + idx)}.` }),
            optSpan,
          ]);
        })),
        atEndNotice
          ? el('div', { className: 'notice-banner', style: { marginTop: '14px' } }, [
              el('strong', { text: 'End of section/test reached. ' }),
              el('span', { text: 'No automatic wraparound. Use the palette to review any question or click Review & Submit.' }),
            ])
          : null,
      ]),
      el('div', { className: 'cbt-action-bar' }, [
        el('div', { className: 'flex-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            disabled: engine.currentIndex <= minAllowed,
            text: t('previous', lang),
            onClick: () => {
              atEndNotice = false;
              engine.previous();
              void persistLocalPending();
              void syncToServer();
              render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm',
            text: t('clearResponse', lang),
            onClick: () => {
              atEndNotice = false;
              engine.clearResponse();
              void persistLocalPending();
              void syncToServer({ immediate: true });
              render();
            },
          }),
        ]),
        el('div', { className: 'flex-row' }, [
          el('button', {
            type: 'button',
            className: 'btn btn-purple btn-sm',
            text: t('markReviewNext', lang),
            onClick: () => {
              const nav = engine.markForReviewAndNext();
              atEndNotice = Boolean(nav.atEnd);
              void persistLocalPending();
              void syncToServer({ immediate: true });
              render();
            },
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-success btn-sm',
            text: atLast ? t('reviewSubmit', lang) : t('saveNext', lang),
            onClick: () => {
              const nav = engine.saveAndNext();
              atEndNotice = Boolean(nav.atEnd);
              void persistLocalPending();
              void syncToServer({ immediate: true });
              render();
              if (nav.atEnd) openSubmitConfirm();
            },
          }),
        ]),
      ]),
    ]);

    const paletteAside = el('aside', {
      className: `cbt-palette-card stack-md ${paletteOpen ? 'drawer-open' : ''}`,
      'aria-label': 'Question Palette',
    }, [
      el('div', { className: 'space-between' }, [
        el('strong', { text: 'Question Palette' }),
        paletteOpen
          ? el('button', { type: 'button', className: 'btn btn-sm', text: '✕', onClick: () => { paletteOpen = false; render(); } })
          : el('span', { className: 'small muted', text: `${summary.total} Qs` }),
      ]),
      el('div', { className: 'palette-legend' }, [
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge', text: `○ ${summary[PALETTE_STATES.NOT_VISITED]}` }), el('span', { text: t('stateNotVisited', lang) })]),
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge badge-danger', text: `! ${summary[PALETTE_STATES.NOT_ANSWERED]}` }), el('span', { text: t('stateNotAnswered', lang) })]),
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge badge-green', text: `✓ ${summary[PALETTE_STATES.ANSWERED]}` }), el('span', { text: t('stateAnswered', lang) })]),
        el('div', { className: 'legend-item' }, [el('span', { className: 'badge badge-purple', text: `⚑ ${summary[PALETTE_STATES.MARKED]}` }), el('span', { text: t('stateMarked', lang) })]),
        el('div', { className: 'legend-item', style: { gridColumn: '1 / -1' } }, [el('span', { className: 'badge badge-purple', text: `⚑✓ ${summary[PALETTE_STATES.ANSWERED_MARKED]}` }), el('span', { text: t('stateAnsweredMarked', lang) })]),
      ]),
      el('div', { className: 'palette-grid' }, engine.items.map((it) => {
        const st = computePaletteState(engine.responses.get(it.sort_order));
        const allowed = engine.isIndexAllowed(it.sort_order);
        return el('button', {
          type: 'button',
          disabled: !allowed,
          className: `pal-btn state-${st} ${it.sort_order === engine.currentIndex ? 'current' : ''}`,
          'aria-label': `Question ${it.sort_order + 1}, ${st}`,
          text: String(it.sort_order + 1),
          onClick: () => {
            atEndNotice = false;
            paletteOpen = false;
            engine.goToQuestion(it.sort_order);
            void persistLocalPending();
            void syncToServer();
            render();
          },
        });
      })),
      el('button', { type: 'button', className: 'btn btn-primary', style: { width: '100%' }, text: t('submitTest', lang), onClick: openSubmitConfirm }),
    ]);

    backdrop.className = `palette-backdrop ${paletteOpen ? 'open' : ''}`;
    workspace.replaceChildren(qCard, paletteAside);
  }

  const tickId = setInterval(() => {
    updateClock();
    if (engine.isExpired(Date.now()) && !finalizing) {
      void handleFinalize(true);
    }
  }, 500);

  const onVis = () => {
    engine.setVisibilityPaused(document.hidden, Date.now());
    if (document.hidden) void persistLocalPending();
  };
  document.addEventListener('visibilitychange', onVis);

  const onOnline = () => {
    if (engine.status === 'in_progress') {
      void syncToServer({ immediate: true });
    }
  };
  window.addEventListener('online', onOnline);

  const onBeforeUnload = (ev) => {
    if (engine.status === 'in_progress') {
      engine.setVisibilityPaused(true, Date.now());
      void persistLocalPending();
      ev.preventDefault();
      ev.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', onBeforeUnload);

  function cleanup() {
    clearInterval(tickId);
    clearTimeout(syncTimer);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('beforeunload', onBeforeUnload);
    channel?.close();
  }

  render();
  return { cbtFocusMode: true, node: root, cleanup };
}
