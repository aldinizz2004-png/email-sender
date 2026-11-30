import { FIELD_LIMITS } from './types.js';
import type { ApiStatus, BannerKind, FieldErrors, FieldName, HistoryEntry, SendEmailRequest } from './types.js';

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
};

export const elements = {
  form: byId<HTMLFormElement>('emailForm'),
  fieldset: byId<HTMLFieldSetElement>('formFields'),
  to: byId<HTMLInputElement>('to'),
  subject: byId<HTMLInputElement>('subject'),
  body: byId<HTMLTextAreaElement>('body'),
  send: byId<HTMLButtonElement>('sendButton'),
  banner: byId<HTMLElement>('banner'),
  apiStatus: byId<HTMLElement>('apiStatus'),
  subjectCount: byId<HTMLElement>('subjectCount'),
  bodyCount: byId<HTMLElement>('bodyCount'),
  previewAvatar: byId<HTMLElement>('previewAvatar'),
  previewTo: byId<HTMLElement>('previewTo'),
  previewSubject: byId<HTMLElement>('previewSubject'),
  previewBody: byId<HTMLElement>('previewBody'),
  history: byId<HTMLElement>('history'),
  historyCount: byId<HTMLElement>('historyCount'),
  clear: byId<HTMLButtonElement>('clearButton'),
};

const fields: Record<FieldName, HTMLInputElement | HTMLTextAreaElement> = {
  to: elements.to,
  subject: elements.subject,
  body: elements.body,
};

const fieldNames: readonly FieldName[] = ['to', 'subject', 'body'];

const escapeHtml = (value: string): string =>
  value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[char] ?? char;
  });

export const readDraft = (): SendEmailRequest => ({
  to: elements.to.value,
  subject: elements.subject.value,
  body: elements.body.value,
});

export const renderCounters = (draft: SendEmailRequest): void => {
  elements.subjectCount.textContent = `${draft.subject.length} / ${FIELD_LIMITS.subject}`;
  elements.bodyCount.textContent = `${draft.body.length} / ${FIELD_LIMITS.body}`;
  elements.bodyCount.classList.toggle('counter-warn', draft.body.length > FIELD_LIMITS.body * 0.9);
};

export const renderPreview = (draft: SendEmailRequest): void => {
  const to = draft.to.trim();
  const subject = draft.subject.trim();
  const body = draft.body.trim();
  elements.previewAvatar.textContent = to === '' ? '?' : to.charAt(0).toUpperCase();
  elements.previewTo.textContent = to === '' ? 'recipient@example.com' : to;
  elements.previewTo.classList.toggle('is-placeholder', to === '');
  elements.previewSubject.textContent = subject === '' ? 'Your subject appears here' : subject;
  elements.previewSubject.classList.toggle('is-placeholder', subject === '');
  elements.previewBody.textContent = body === '' ? 'Start typing the message and it shows here as the recipient will read it.' : body;
  elements.previewBody.classList.toggle('is-placeholder', body === '');
};

export const setApiStatus = (status: ApiStatus): void => {
  const labels: Record<ApiStatus, string> = { checking: 'Checking API', online: 'API online', offline: 'API offline' };
  elements.apiStatus.className = `api-status api-${status}`;
  elements.apiStatus.textContent = labels[status];
};

export const showBanner = (text: string, kind: BannerKind): void => {
  elements.banner.className = `banner banner-${kind}`;
  elements.banner.setAttribute('role', kind === 'danger' ? 'alert' : 'status');
  elements.banner.textContent = text;
  elements.banner.hidden = false;
};

export const hideBanner = (): void => {
  elements.banner.hidden = true;
  elements.banner.textContent = '';
};

export const clearFieldErrors = (): void => {
  for (const name of fieldNames) {
    fields[name].classList.remove('is-invalid');
    fields[name].removeAttribute('aria-invalid');
    byId<HTMLElement>(`${name}Error`).textContent = '';
  }
};

export const showFieldErrors = (errors: FieldErrors): void => {
  clearFieldErrors();
  let firstInvalid: HTMLElement | null = null;
  for (const name of fieldNames) {
    const message = errors[name];
    if (!message) continue;
    fields[name].classList.add('is-invalid');
    fields[name].setAttribute('aria-invalid', 'true');
    byId<HTMLElement>(`${name}Error`).textContent = message;
    firstInvalid ??= fields[name];
  }
  firstInvalid?.focus();
};

export const setSending = (sending: boolean): void => {
  elements.fieldset.disabled = sending;
  elements.send.disabled = sending;
  elements.send.setAttribute('aria-busy', String(sending));
  elements.send.innerHTML = sending
    ? '<span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Sending...'
    : 'Send email';
};

export const resetForm = (): void => {
  elements.form.reset();
  clearFieldErrors();
};

export const renderHistory = (entries: readonly HistoryEntry[]): void => {
  elements.historyCount.textContent = entries.length === 0 ? '' : String(entries.length);
  if (entries.length === 0) {
    elements.history.innerHTML = '<li class="history-empty">Emails you send appear here, with their result.</li>';
    return;
  }
  elements.history.innerHTML = entries
    .map(
      (entry) => `
        <li class="history-item">
          <span class="history-dot history-${entry.outcome}" aria-hidden="true"></span>
          <div class="history-text">
            <span class="history-subject">${escapeHtml(entry.subject)}</span>
            <span class="history-meta">${escapeHtml(entry.to)}  |  ${escapeHtml(entry.time)}</span>
          </div>
          <span class="history-state history-state-${entry.outcome}">${entry.outcome === 'sent' ? 'Sent' : 'Failed'}</span>
        </li>`,
    )
    .join('');
};
