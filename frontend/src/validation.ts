import { FIELD_LIMITS } from './types.js';
import type { FieldErrors, ParseResult, SendEmailRequest } from './types.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateRequest = (draft: SendEmailRequest): ParseResult<SendEmailRequest> => {
  const errors: FieldErrors = {};
  const to = draft.to.trim();
  const subject = draft.subject.trim();
  const body = draft.body.trim();

  if (to === '') errors.to = 'Recipient email is required.';
  else if (!EMAIL_PATTERN.test(to)) errors.to = 'Enter a valid email address.';
  else if (to.length > FIELD_LIMITS.to) errors.to = 'Recipient email is too long.';

  if (subject === '') errors.subject = 'Subject is required.';
  else if (subject.length > FIELD_LIMITS.subject) errors.subject = `Subject must be ${FIELD_LIMITS.subject} characters or fewer.`;

  if (body === '') errors.body = 'Email body is required.';
  else if (body.length > FIELD_LIMITS.body) errors.body = `Email body must be ${FIELD_LIMITS.body} characters or fewer.`;

  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value: { to, subject, body } };
};
