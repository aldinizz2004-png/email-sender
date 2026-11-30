export interface SendEmailRequest {
  to: string;
  subject: string;
  body: string;
}

export interface SendEmailResponse {
  success: boolean;
  message: string;
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
}

export type FieldName = keyof SendEmailRequest;
export type FieldErrors = Partial<Record<FieldName, string>>;

export const FIELD_LIMITS = {
  to: 254,
  subject: 200,
  body: 10000,
} as const satisfies Record<FieldName, number>;

export type SendResult =
  | { readonly kind: 'success'; readonly message: string }
  | { readonly kind: 'validation'; readonly message: string; readonly errors: FieldErrors }
  | { readonly kind: 'server'; readonly status: number; readonly message: string }
  | { readonly kind: 'network'; readonly message: string };

export type ParseResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: FieldErrors };

export type ApiStatus = 'checking' | 'online' | 'offline';
export type BannerKind = 'success' | 'danger';
export type HistoryOutcome = 'sent' | 'failed';

export interface HistoryEntry {
  readonly id: number;
  readonly to: string;
  readonly subject: string;
  readonly time: string;
  readonly outcome: HistoryOutcome;
}
