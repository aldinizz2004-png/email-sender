import { checkHealth, sendEmail } from './api.js';
import type { ApiStatus, HistoryEntry, HistoryOutcome, SendEmailRequest } from './types.js';
import * as ui from './ui.js';
import { validateRequest } from './validation.js';

const HEALTH_INTERVAL_MS = 20000;
const HISTORY_LIMIT = 8;

interface AppState {
  sending: boolean;
  history: HistoryEntry[];
  nextId: number;
}

const state: AppState = { sending: false, history: [], nextId: 1 };

const timeLabel = (): string =>
  new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

const addHistory = (request: SendEmailRequest, outcome: HistoryOutcome): void => {
  const entry: HistoryEntry = {
    id: state.nextId,
    to: request.to,
    subject: request.subject,
    time: timeLabel(),
    outcome,
  };
  state.nextId += 1;
  state.history = [entry, ...state.history].slice(0, HISTORY_LIMIT);
  ui.renderHistory(state.history);
};

const refreshDraftViews = (): void => {
  const draft = ui.readDraft();
  ui.renderCounters(draft);
  ui.renderPreview(draft);
};

async function refreshHealth(): Promise<void> {
  const status: ApiStatus = (await checkHealth()) ? 'online' : 'offline';
  ui.setApiStatus(status);
}

async function handleSubmit(event: SubmitEvent): Promise<void> {
  event.preventDefault();
  if (state.sending) return;

  ui.hideBanner();
  const parsed = validateRequest(ui.readDraft());
  if (!parsed.ok) {
    ui.showFieldErrors(parsed.errors);
    ui.showBanner('Please fix the highlighted fields.', 'danger');
    return;
  }

  ui.clearFieldErrors();
  state.sending = true;
  ui.setSending(true);

  try {
    const result = await sendEmail(parsed.value);
    switch (result.kind) {
      case 'success':
        addHistory(parsed.value, 'sent');
        ui.resetForm();
        refreshDraftViews();
        ui.showBanner(result.message, 'success');
        ui.setApiStatus('online');
        break;
      case 'validation':
        ui.showFieldErrors(result.errors);
        ui.showBanner(result.message, 'danger');
        break;
      case 'server':
        addHistory(parsed.value, 'failed');
        ui.showBanner(result.message, 'danger');
        break;
      case 'network':
        addHistory(parsed.value, 'failed');
        ui.showBanner(result.message, 'danger');
        ui.setApiStatus('offline');
        break;
    }
  } finally {
    state.sending = false;
    ui.setSending(false);
  }
}

const init = (): void => {
  ui.renderHistory(state.history);
  refreshDraftViews();
  ui.setApiStatus('checking');

  ui.elements.form.addEventListener('submit', (event) => void handleSubmit(event));
  ui.elements.form.addEventListener('input', refreshDraftViews);
  ui.elements.clear.addEventListener('click', () => {
    ui.resetForm();
    ui.hideBanner();
    refreshDraftViews();
  });

  void refreshHealth();
  window.setInterval(() => void refreshHealth(), HEALTH_INTERVAL_MS);
};

init();
