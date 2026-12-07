/**
 * Enterprise Announcements & Public Website Settings Section (Owner & Admin Only):
 * Publish homepage banners / exam notices / maintenance notices and manage non-sensitive site_settings
 * (branding tagline, hero copy, support email, social links, footer notice, public feature flags).
 * Never exposes SMTP credentials, OAuth secrets, or RLS settings.
 */
import { el, formatDateTime } from '../../lib/dom.js';
import { showToast } from '../../components/shell.js';
import { iconBtnLabel } from './adminIcons.js';
import { emptyStateCard, statusBadge } from './adminUtils.js';

export async function renderAdminSettingsSection(host, adminCtx) {
  const { client, ctx, canManageRoles } = adminCtx;

  if (!canManageRoles) {
    host.replaceChildren(el('div', { className: 'notice-banner danger', text: 'Only Owner or Admin accounts can manage public website settings and announcements.' }));
    return () => {};
  }

  async function loadAndRender() {
    host.replaceChildren(el('div', { className: 'card muted', text: 'Loading announcements & site configuration...' }));

    const [annRes, setRes] = await Promise.all([
      client.from('announcements').select('*').order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).limit(50),
      client.from('site_settings').select('*').eq('id', 'default').maybeSingle(),
    ]);

    if (annRes.error && setRes.error) {
      host.replaceChildren(el('div', { className: 'notice-banner danger', text: annRes.error.message || setRes.error.message }));
      return;
    }

    const announcements = annRes.data || [];
    const s = setRes.data || {};
    const flags = s.feature_flags || {};
    const soc = s.social_links || {};

    // 1. Announcements Form & List
    let editAnnId = null;
    const aKind = el('select', {}, ['announcement', 'test_release', 'exam_notice', 'maintenance'].map((k) => el('option', { value: k, text: k.replace(/_/g, ' ') })));
    const aTitleEn = el('input', { placeholder: 'Announcement Headline (EN) *' });
    const aTitleHi = el('input', { placeholder: 'घोषणा शीर्षक (HI)' });
    const aBodyEn = el('input', { placeholder: 'Short message details (EN)' });
    const aBodyHi = el('input', { placeholder: 'संदेश विवरण (HI)' });
    const aLink = el('input', { placeholder: 'Optional link e.g. /test-series or https://...' });
    const aExp = el('input', { type: 'date', title: 'Optional expiry date' });
    const aPin = el('input', { type: 'checkbox' });
    const aPub = el('input', { type: 'checkbox', checked: true });

    const annCard = el('div', { className: 'card stack-md' }, [
      el('h3', { text: '1. Public Announcements & Homepage Notices', style: { margin: 0 } }),
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Notice Type' }), aKind]),
        el('div', { className: 'field' }, [el('label', { text: 'Headline (EN) *' }), aTitleEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Headline (HI)' }), aTitleHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Target URL (/route or https://)' }), aLink]),
        el('div', { className: 'field' }, [el('label', { text: 'Optional Expiry Date' }), aExp]),
      ]),
      el('div', { className: 'grid-2' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Message Body (EN)' }), aBodyEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Message Body (HI)' }), aBodyHi]),
      ]),
      el('div', { className: 'row' }, [
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [aPin, el('span', { text: 'Pin Top' })]),
        el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [aPub, el('span', { text: 'Published Publicly' })]),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: async () => {
            const { error } = await client.rpc('upsert_announcement_cms', {
              p_payload: {
                id: editAnnId,
                kind: aKind.value,
                title_en: aTitleEn.value.trim(),
                title_hi: aTitleHi.value.trim(),
                body_en: aBodyEn.value.trim(),
                body_hi: aBodyHi.value.trim(),
                link_url: aLink.value.trim(),
                is_pinned: aPin.checked,
                is_published: aPub.checked,
                expires_at: aExp.value ? `${aExp.value}T23:59:59Z` : null,
              },
            });
            if (error) return showToast(error.message, 'danger');
            editAnnId = null;
            showToast('Announcement published.');
            await loadAndRender();
          },
        }, [iconBtnLabel('announcements', 'Save Announcement')]),
      ]),
      announcements.length
        ? el('div', { className: 'admin-table-wrap' }, [
            el('table', { className: 'admin-table' }, [
              el('thead', {}, el('tr', {}, [el('th', { text: 'Kind' }), el('th', { text: 'Notice' }), el('th', { text: 'State' }), el('th', { text: 'Created' }), el('th', { text: 'Actions' })])),
              el('tbody', {}, announcements.map((a) =>
                el('tr', {}, [
                  el('td', {}, el('span', { className: 'pill', text: a.kind })),
                  el('td', {}, [el('strong', { text: a.title_en }), el('div', { className: 'small muted', text: a.body_en || a.link_url || '' })]),
                  el('td', {}, el('div', { className: 'row' }, [statusBadge(a.is_published ? 'published' : 'draft'), a.is_pinned ? el('span', { className: 'pill', text: 'Pinned' }) : null])),
                  el('td', { className: 'small muted', text: formatDateTime(a.created_at) }),
                  el('td', {}, el('div', { className: 'row' }, [
                    el('button', {
                      type: 'button', className: 'btn btn-sm', text: 'Edit',
                      onClick: () => {
                        editAnnId = a.id;
                        aKind.value = a.kind;
                        aTitleEn.value = a.title_en || '';
                        aTitleHi.value = a.title_hi || '';
                        aBodyEn.value = a.body_en || '';
                        aBodyHi.value = a.body_hi || '';
                        aLink.value = a.link_url || '';
                        aPin.checked = Boolean(a.is_pinned);
                        aPub.checked = Boolean(a.is_published);
                        aExp.value = a.expires_at ? String(a.expires_at).slice(0, 10) : '';
                        aTitleEn.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        aTitleEn.focus();
                      },
                    }),
                  ])),
                ])
              )),
            ]),
          ])
        : emptyStateCard('announcements', 'No Announcements Yet', 'Publish exam date alerts, new mock releases, or maintenance banners above.'),
    ]);

    // 2. Public Portal Settings (Non-Sensitive Only)
    const pName = el('input', { value: s.platform_name || 'Mock Setu' });
    const tagEn = el('input', { value: s.tagline_en || 'Practice Smarter. Prepare With Confidence.' });
    const tagHi = el('input', { value: s.tagline_hi || 'स्मार्ट अभ्यास करें। आत्मविश्वास के साथ तैयारी करें।' });
    const heroEn = el('input', { value: s.hero_headline_en || '', placeholder: 'Optional override for homepage hero headline (EN)' });
    const heroHi = el('input', { value: s.hero_headline_hi || '', placeholder: 'Optional homepage hero headline (HI)' });
    const subEn = el('input', { value: s.hero_subhead_en || '', placeholder: 'Optional homepage subtitle (EN)' });
    const subHi = el('input', { value: s.hero_subhead_hi || '', placeholder: 'Optional homepage subtitle (HI)' });
    const supEmail = el('input', { type: 'email', value: s.support_email || '', placeholder: 'support@mocksetu.example' });
    const footEn = el('input', { value: s.footer_notice_en || '', placeholder: 'Optional footer disclaimer text (EN)' });
    const footHi = el('input', { value: s.footer_notice_hi || '', placeholder: 'Optional footer disclaimer text (HI)' });
    const socTg = el('input', { type: 'url', value: soc.telegram || '', placeholder: 'https://t.me/...' });
    const socYt = el('input', { type: 'url', value: soc.youtube || '', placeholder: 'https://youtube.com/...' });
    const maintChk = el('input', { type: 'checkbox', checked: Boolean(s.maintenance_enabled) });
    const maintEn = el('input', { value: s.maintenance_message_en || '', placeholder: 'Scheduled maintenance notice (EN)' });
    const maintHi = el('input', { value: s.maintenance_message_hi || '', placeholder: 'रखरखाव सूचना (HI)' });

    const fDaily = el('input', { type: 'checkbox', checked: flags.showDailyQuiz !== false });
    const fCustom = el('input', { type: 'checkbox', checked: flags.showCustomBuilder !== false });
    const fStudy = el('input', { type: 'checkbox', checked: flags.showStudyLibrary !== false });
    const fRank = el('input', { type: 'checkbox', checked: flags.showLeaderboard !== false });

    const settingsCard = el('div', { className: 'card stack-md' }, [
      el('div', { className: 'row-between' }, [
        el('div', {}, [
          el('h3', { text: '2. Website Branding, Contact & Public Feature Controls', style: { margin: 0 } }),
          el('p', { className: 'small muted', text: 'Updates public portal display cleanly. SMTP, OAuth secrets, and RLS rules remain strictly server-locked.', style: { margin: '2px 0 0' } }),
        ]),
      ]),
      el('div', { className: 'grid-auto' }, [
        el('div', { className: 'field' }, [el('label', { text: 'Platform Name' }), pName]),
        el('div', { className: 'field' }, [el('label', { text: 'Support Contact Email' }), supEmail]),
        el('div', { className: 'field' }, [el('label', { text: 'Tagline (EN)' }), tagEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Tagline (HI)' }), tagHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Homepage Hero Headline (EN)' }), heroEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Homepage Hero Headline (HI)' }), heroHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Hero Subhead (EN)' }), subEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Hero Subhead (HI)' }), subHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Footer Notice (EN)' }), footEn]),
        el('div', { className: 'field' }, [el('label', { text: 'Footer Notice (HI)' }), footHi]),
        el('div', { className: 'field' }, [el('label', { text: 'Telegram Community URL' }), socTg]),
        el('div', { className: 'field' }, [el('label', { text: 'YouTube Channel URL' }), socYt]),
      ]),
      el('div', { className: 'card-pale stack-sm' }, [
        el('strong', { className: 'small', text: 'Maintenance Banner & Feature Visibility' }),
        el('div', { className: 'row' }, [
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [maintChk, el('span', { text: 'Show Public Maintenance Banner' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [fDaily, el('span', { text: 'Show Daily Quiz' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [fCustom, el('span', { text: 'Show Custom Practice' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [fStudy, el('span', { text: 'Show Study Library' })]),
          el('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, [fRank, el('span', { text: 'Show Leaderboard' })]),
        ]),
        el('div', { className: 'grid-2' }, [maintEn, maintHi]),
      ]),
      el('div', { className: 'row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          onClick: async () => {
            const payload = {
              platform_name: pName.value.trim(),
              tagline_en: tagEn.value.trim(),
              tagline_hi: tagHi.value.trim(),
              hero_headline_en: heroEn.value.trim(),
              hero_headline_hi: heroHi.value.trim(),
              hero_subhead_en: subEn.value.trim(),
              hero_subhead_hi: subHi.value.trim(),
              support_email: supEmail.value.trim(),
              footer_notice_en: footEn.value.trim(),
              footer_notice_hi: footHi.value.trim(),
              maintenance_enabled: maintChk.checked,
              maintenance_message_en: maintEn.value.trim(),
              maintenance_message_hi: maintHi.value.trim(),
              social_links: {
                ...(socTg.value.trim() ? { telegram: socTg.value.trim() } : {}),
                ...(socYt.value.trim() ? { youtube: socYt.value.trim() } : {}),
              },
              feature_flags: {
                showDailyQuiz: fDaily.checked,
                showCustomBuilder: fCustom.checked,
                showStudyLibrary: fStudy.checked,
                showLeaderboard: fRank.checked,
              },
            };
            const { data, error } = await client.rpc('upsert_site_settings_cms', { p_payload: payload });
            if (error) return showToast(error.message, 'danger');
            ctx.state.siteSettings = data;
            showToast('Website settings updated live.');
            await loadAndRender();
          },
        }, [iconBtnLabel('settings', 'Save Website Settings')]),
      ]),
    ]);

    host.replaceChildren(el('div', { className: 'stack-lg' }, [annCard, settingsCard]));
  }

  await loadAndRender();
  return () => {};
}
