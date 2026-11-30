import type { FieldErrors, FieldName, ProblemDetails, SendEmailRequest, SendEmailResponse, SendResult } from './types.js';

const BASE_URL = 'http://localhost:5080';
const SEND_TIMEOUT_MS = 20000;
const HEALTH_TIMEOUT_MS = 4000;

const FIELD_NAMES: readonly FieldName[] = ['to', 'subject', 'body'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isSendEmailResponse = (value: unknown): value is SendEmailResponse =>
  isRecord(value) && typeof value['success'] === 'boolean' && typeof value['message'] === 'string';

export const isProblemDetails = (value: unknown): value is ProblemDetails =>
  isRecord(value) &&
  (value['title'] === undefined || typeof value['title'] === 'string') &&
  (value['detail'] === undefined || typeof value['detail'] === 'string') &&
  (value['errors'] === undefined || isRecord(value['errors']));

const toFieldName = (key: string): FieldName | null => {
  const normalized = key.charAt(0).toLowerCase() + key.slice(1);
  return FIELD_NAMES.find((name) => name === normalized) ?? null;
};

const fieldErrorsFrom = (errors: Record<string, unknown>): FieldErrors => {
  const result: FieldErrors = {};
  for (const [key, messages] of Object.entries(errors)) {
    const field = toFieldName(key);
    const first = Array.isArray(messages) ? messages[0] : undefined;
    if (field && typeof first === 'string') result[field] = first;
  }
  return result;
};

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
};

const withTimeout = async (url: string, init: RequestInit, timeoutMs: number): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

export async function sendEmail(request: SendEmailRequest): Promise<SendResult> {
  let response: Response;
  try {
    response = await withTimeout(
      `${BASE_URL}/api/emails/send`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(request),
      },
      SEND_TIMEOUT_MS,
    );
  } catch (error: unknown) {
    const timedOut = error instanceof DOMException && error.name === 'AbortError';
    return {
      kind: 'network',
      message: timedOut
        ? 'The server took too long to respond. Please try again.'
        : 'Could not reach the server. Make sure the API is running on port 5080.',
    };
  }

  const payload = await readJson(response);

  if (response.ok) {
    return isSendEmailResponse(payload) && payload.success
      ? { kind: 'success', message: payload.message }
      : { kind: 'server', status: response.status, message: 'The server sent an unexpected response.' };
  }

  const problem = isProblemDetails(payload) ? payload : {};
  if (response.status === 400 && problem.errors) {
    const errors = fieldErrorsFrom(problem.errors);
    return {
      kind: 'validation',
      errors,
      message: Object.keys(errors).length > 0 ? 'Please fix the highlighted fields.' : 'The server rejected the request.',
    };
  }

  return {
    kind: 'server',
    status: response.status,
    message: problem.detail ?? problem.title ?? `Request failed with status ${response.status}.`,
  };
}

export async function checkHealth(): Promise<boolean> {
  try {
    const response = await withTimeout(`${BASE_URL}/api/health`, { headers: { Accept: 'application/json' } }, HEALTH_TIMEOUT_MS);
    return response.ok;
  } catch {
    return false;
  }
}
