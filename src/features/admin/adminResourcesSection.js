/**
 * Admin CMS Module: Study Notes, Formula Sheets, Syllabus, Verified PYQs & Current Affairs.
 * Uses RPCs list_resources_cms + upsert_resource_cms (with audit trail and source URL checks).
 */
import { el } from '../../lib/dom.js';
import { sanitizeHttpUrl } from '../../lib/validation.js';
import { openModal, showToast } from '../../components/shell.js';

export const RESOURCE_KINDS = Object.freeze([
  { id: 'notes', label: 'Study Notes' },
  { id: 'chapter_notes', label: 'Chapter Notes (PDF / Guide)' },
  { id: 'pyq', label: 'Verified PYQ' },
  { id: 'syllabus', label: 'Exam Syllabus' },
  { id: 'current_affairs', label: 'Current Affairs' },
  { id: 'formula', label: 'Formula Sheet' },
  { id: 'practice_instructions', label: 'Practice Guide / Instructions' },
  { id: 'article', label: 'Exam Strategy Article' },
]);

const ALLOWED_UPLOAD_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function renderAdminResourcesSection(host, adminCtx) {
  await renderResourcesCmsView({
    client: adminCtx.client,
    container: host,
    canEdit: adminCtx.canEdit,
    canApprove: adminCtx.canApprove,
  });
  return () => {};
}

export async function renderResourcesCmsView({ client, container, canEdit, canApprove }) {
  let kindFilter = '';
  let statusFilter = '';
  let search = '';
  const listWrap = el('div', { className: 'stack-sm' });

  const [{ data: exams }, { data: subjects }] = await Promise.all([
    client.from('exams').select('id, title_en').order('title_en'),
    client.from('subjects').select('id, name_en').order('name_en'),
  ]);

  function openResourceModal(existing = null) {
    const form = {
      id: existing?.id || null,
      kind: existing?.kind || 'notes',
      exam_id: existing?.exam_id || '',
      subject_id: existing?.subject_id || 'quant',
      topic_slug: existing?.topic_slug || '',
      title_en: existing?.title_en || '',
      title_hi: existing?.title_hi || '',
      summary_en: existing?.summary_en || '',
      summary_hi: existing?.summary_hi || '',
      body_en: existing?.body_en || '',
      body_hi: existing?.body_hi || '',
      source_title: existing?.source_title || '',
      source_url: existing?.source_url || '',
      fact_checked_at: existing?.fact_checked_at || '',
      expires_at: existing?.expires_at || '',
      event_date: existing?.event_date || '',
      publication_date: existing?.publication_date || '',
      ca_category: existing?.ca_category || '',
      linked_question_ids: Array.isArray(existing?.linked_question_ids) ? existing.linked_question_ids : [],
      attachment_url: existing?.attachment_url || '',
      attachment_name: existing?.attachment_name || '',
      attachment_mime: existing?.attachment_mime || '',
      review_status: existing?.review_status || 'pending_review',
    };
    const errEl = el('p', { className: 'small', style: { color: 'var(--danger)' } });
    const statusChoices = ['draft', 'pending_review', ...(canApprove ? ['approved', 'published', 'archived'] : [])];
    const attStatus = el('div', { className: 'small muted', text: form.attachment_url ? `Attached: ${form.attachment_name || form.attachment_url}` : 'No PDF or diagram uploaded yet (max 5 MB: PDF, PNG, JPG, WEBP).' });
    const attUrlIn = el('input', {
      type: 'url',
      value: form.attachment_url,
      placeholder: 'Or paste HTTPS attachment URL (PDF / image)',
      onInput: (e) => { form.attachment_url = e.target.value; },
    });
    const attFileIn = el('input', {
      type: 'file',
      accept: '.pdf,.png,.jpg,.jpeg,.webp',
      onChange: async (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        errEl.textContent = '';
        if (!ALLOWED_UPLOAD_MIMES.has(file.type)) {
          errEl.textContent = `Unsupported file type (${file.type || 'unknown'}). Upload PDF, PNG, JPG, or WEBP only.`;
          return;
        }
        if (file.size > MAX_UPLOAD_BYTES) {
          errEl.textContent = 'File exceeds 5 MB upload cap.';
          return;
        }
        attStatus.textContent = `Uploading ${file.name} securely...`;
        const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]+/g, '_')}`;
        const path = `${form.kind || 'notes'}/${safeName}`;
        const up = await client.storage.from('study-materials').upload(path, file, { contentType: file.type, upsert: false });
        if (up.error) {
          attStatus.textContent = 'Upload failed. Ensure Migration 009 storage bucket "study-materials" exists.';
          errEl.textContent = up.error.message;
          return;
        }
        const { data: pub } = client.storage.from('study-materials').getPublicUrl(path);
        form.attachment_url = pub?.publicUrl || '';
        form.attachment_name = file.name;
        form.attachment_mime = file.type;
        attUrlIn.value = form.attachment_url;
        attStatus.textContent = `Uploaded: ${file.name}`;
        showToast('File uploaded to Storage cleanly.');
      },
    });

    openModal({
      title: existing ? `Edit Resource: ${existing.title_en}` : 'Create Bilingual Study / PYQ Resource',
      bodyNodes: [
        el('div', { className: 'form-grid' }, [
          el('select', { onChange: (e) => { form.kind = e.target.value; } }, RESOURCE_KINDS.map((k) => el('option', { value: k.id, text: k.label, selected: k.id === form.kind }))),
          el('select', { onChange: (e) => { form.exam_id = e.target.value; } }, [
            el('option', { value: '', text: 'General / All Exams', selected: !form.exam_id }),
            ...(exams || []).map((ex) => el('option', { value: ex.id, text: ex.title_en, selected: ex.id === form.exam_id })),
          ]),
          el('select', { onChange: (e) => { form.subject_id = e.target.value; } }, [
            el('option', { value: '', text: 'All Subjects', selected: !form.subject_id }),
            ...(subjects || []).map((s) => el('option', { value: s.id, text: s.name_en, selected: s.id === form.subject_id })),
          ]),
          el('input', { type: 'text', value: form.topic_slug, placeholder: 'Topic slug (e.g. percentage)', onInput: (e) => { form.topic_slug = e.target.value; } }),
          el('select', { onChange: (e) => { form.review_status = e.target.value; } }, statusChoices.map((s) => el('option', { value: s, text: `Status: ${s}`, selected: s === form.review_status }))),
        ]),
        el('div', { className: 'grid-2' }, [
          el('input', { type: 'text', value: form.title_en, placeholder: 'Title (English) *', onInput: (e) => { form.title_en = e.target.value; } }),
          el('input', { type: 'text', value: form.title_hi, placeholder: 'Title (Hindi)', onInput: (e) => { form.title_hi = e.target.value; } }),
        ]),
        el('div', { className: 'grid-2' }, [
          el('input', { type: 'text', value: form.summary_en, placeholder: 'Short Summary (English)', onInput: (e) => { form.summary_en = e.target.value; } }),
          el('input', { type: 'text', value: form.summary_hi, placeholder: 'Short Summary (Hindi)', onInput: (e) => { form.summary_hi = e.target.value; } }),
        ]),
        el('textarea', { value: form.body_en, placeholder: 'Full Content (English)', style: { minHeight: '95px' }, onInput: (e) => { form.body_en = e.target.value; } }),
        el('textarea', { value: form.body_hi, placeholder: 'Full Content (Hindi)', style: { minHeight: '95px' }, onInput: (e) => { form.body_hi = e.target.value; } }),
        el('div', { className: 'form-grid' }, [
          el('input', { type: 'text', value: form.source_title, placeholder: 'Official Source Title (PYQ/Syllabus)', onInput: (e) => { form.source_title = e.target.value; } }),
          el('input', { type: 'url', value: form.source_url, placeholder: 'https://official-source.gov.in/...', onInput: (e) => { form.source_url = e.target.value; } }),
          el('input', { type: 'date', value: form.fact_checked_at, title: 'Fact-checked Date', onInput: (e) => { form.fact_checked_at = e.target.value; } }),
          el('input', { type: 'date', value: form.expires_at, title: 'Optional Expiry (Current Affairs)', onInput: (e) => { form.expires_at = e.target.value; } }),
        ]),
        el('div', { className: 'form-grid' }, [
          el('select', { onChange: (e) => { form.ca_category = e.target.value; } }, [
            el('option', { value: '', text: 'CA Category (General)', selected: !form.ca_category }),
            ...['national', 'international', 'science_tech', 'economy', 'sports', 'awards_appointments', 'general'].map((c) =>
              el('option', { value: c, text: `CA: ${c.replace('_', ' ')}`, selected: form.ca_category === c })
            ),
          ]),
          el('input', { type: 'date', value: form.event_date, title: 'Actual Event Date (Current Affairs / Notice)', onInput: (e) => { form.event_date = e.target.value; } }),
          el('input', { type: 'date', value: form.publication_date, title: 'Mock Setu Publication Date', onInput: (e) => { form.publication_date = e.target.value; } }),
          el('input', {
            type: 'text',
            value: (form.linked_question_ids || []).join(', '),
            placeholder: 'Linked Q IDs (e.g. Q-101, Q-202)',
            onInput: (e) => {
              form.linked_question_ids = e.target.value.split(',').map((s) => s.trim()).filter(Boolean);
            },
          }),
        ]),
        el('div', { className: 'card-pale stack-sm' }, [
          el('strong', { className: 'small', text: 'PDF / Diagram Attachment (Supabase Storage Bucket: study-materials)' }),
          attFileIn,
          attUrlIn,
          attStatus,
        ]),
        errEl,
      ],
      actions: [
        { label: 'Cancel' },
        {
          label: existing ? 'Save Resource Changes' : 'Save Resource',
          variant: 'btn-primary',
          onClick: async () => {
            errEl.textContent = '';
            if (!form.title_en.trim()) {
              errEl.textContent = 'English title is required.';
              return false;
            }
            if (form.source_url.trim() && !sanitizeHttpUrl(form.source_url)) {
              errEl.textContent = 'Source URL must start with http:// or https://';
              return false;
            }
            if (form.attachment_url.trim() && !sanitizeHttpUrl(form.attachment_url)) {
              errEl.textContent = 'Attachment URL must start with http:// or https://';
              return false;
            }
            const { error } = await client.rpc('upsert_resource_cms', { p_payload: form });
            if (error) {
              errEl.textContent = error.message;
              return false;
            }
            showToast(`Saved ${form.kind}: ${form.title_en}`);
            await fetchResources();
            return true;
          },
        },
      ],
    });
  }

  async function fetchResources() {
    const { data, error } = await client.rpc('list_resources_cms', {
      p_kind: kindFilter || null,
      p_status: statusFilter || null,
      p_search: search,
      p_limit: 80,
    });
    if (error) {
      listWrap.replaceChildren(el('div', { className: 'notice-banner danger', text: error.message }));
      return;
    }
    const items = data || [];
    if (items.length === 0) {
      listWrap.replaceChildren(el('p', { className: 'card-pale muted', text: 'No resources match current filters.' }));
      return;
    }

    listWrap.replaceChildren(
      el('div', { className: 'table-wrap' }, [
        el('table', {}, [
          el('thead', {}, el('tr', {}, [
            el('th', { text: 'Kind' }),
            el('th', { text: 'Title (EN / HI)' }),
            el('th', { text: 'Exam / Subject' }),
            el('th', { text: 'Source / Verified' }),
            el('th', { text: 'Status' }),
            el('th', { text: 'Actions' }),
          ])),
          el('tbody', {}, items.map((r) =>
            el('tr', {}, [
              el('td', {}, el('span', { className: 'badge', text: r.kind })),
              el('td', { text: `${r.title_en}${r.title_hi ? ` / ${r.title_hi.slice(0, 32)}` : ''}` }),
              el('td', { text: `${r.exam_id || 'All'} • ${r.subject_id || 'General'}` }),
              el('td', { text: r.fact_checked_at ? `Checked ${r.fact_checked_at}` : (r.source_title || 'Unattributed') }),
              el('td', {}, el('span', { className: `badge ${r.review_status === 'published' ? 'badge-green' : 'badge-warn'}`, text: r.review_status })),
              el('td', {}, el('div', { className: 'flex-row' }, [
                canEdit || canApprove
                  ? el('button', { type: 'button', className: 'btn btn-sm', text: 'Edit', onClick: () => openResourceModal(r) })
                  : null,
                canApprove && r.review_status !== 'published'
                  ? el('button', {
                      type: 'button',
                      className: 'btn btn-primary btn-sm',
                      text: 'Publish',
                      onClick: async () => {
                        const { error: pubErr } = await client.rpc('upsert_resource_cms', {
                          p_payload: { ...r, review_status: 'published' },
                        });
                        if (pubErr) showToast(pubErr.message);
                        else {
                          showToast(`Published "${r.title_en}"`);
                          await fetchResources();
                        }
                      },
                    })
                  : null,
                canApprove && r.review_status === 'published'
                  ? el('button', {
                      type: 'button',
                      className: 'btn btn-sm',
                      text: 'Archive',
                      onClick: async () => {
                        const { error: arcErr } = await client.rpc('upsert_resource_cms', {
                          p_payload: { ...r, review_status: 'archived' },
                        });
                        if (arcErr) showToast(arcErr.message);
                        else await fetchResources();
                      },
                    })
                  : null,
              ])),
            ])
          )),
        ]),
      ])
    );
  }

  container.replaceChildren(
    el('div', { className: 'card stack-md' }, [
      el('div', { className: 'space-between' }, [
        el('div', {}, [
          el('h2', { text: 'Study Notes, Formula Sheets, Syllabus, Verified PYQs & Current Affairs' }),
          el('p', { className: 'small muted', text: 'Bilingual CMS workbench with official source verification, fact-check timestamps, and reviewer publish gates.' }),
        ]),
        canEdit ? el('button', { type: 'button', className: 'btn btn-primary btn-sm', text: '+ Add Resource', onClick: () => openResourceModal(null) }) : null,
      ]),
      el('div', { className: 'card-pale form-grid' }, [
        el('input', { type: 'search', placeholder: 'Search titles or topics...', onInput: (e) => { search = e.target.value; void fetchResources(); } }),
        el('select', { onChange: (e) => { kindFilter = e.target.value; void fetchResources(); } }, [
          el('option', { value: '', text: 'All Content Kinds' }),
          ...RESOURCE_KINDS.map((k) => el('option', { value: k.id, text: k.label })),
        ]),
        el('select', { onChange: (e) => { statusFilter = e.target.value; void fetchResources(); } }, [
          el('option', { value: '', text: 'All Statuses' }),
          ...['draft', 'pending_review', 'approved', 'published', 'archived'].map((s) => el('option', { value: s, text: s })),
        ]),
      ]),
      listWrap,
    ])
  );

  await fetchResources();
}
