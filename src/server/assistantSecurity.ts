export type SupportedLanguage = 'en-IN' | 'kn-IN' | 'hi-IN';

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['en-IN', 'kn-IN', 'hi-IN'];
export const MAX_MESSAGE_LENGTH = 1000;
export const MAX_HISTORY_ITEMS = 8;
export const MAX_HISTORY_TEXT_LENGTH = 800;
export const MAX_PRODUCTS_CONTEXT = 80;
export const MAX_SHOPS_CONTEXT = 25;
export const MAX_OFFERS_CONTEXT = 20;
export const MAX_ORDERS_CONTEXT = 10;
export const MAX_CART_CONTEXT = 30;

export interface SanitizedHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface ValidatedAssistantPayload {
  message: string;
  language: SupportedLanguage;
  history: SanitizedHistoryItem[];
  context: Record<string, unknown>;
}

/**
 * Strips non-printable control characters (preserving spaces/newlines/tabs) and trims text.
 */
export function sanitizePlainText(input: string, maxLength: number): string {
  // Remove ASCII control chars except \t (0x09), \n (0x0A), \r (0x0D)
  let cleaned = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0x20 || code === 0x09 || code === 0x0a || code === 0x0d) {
      if (code !== 0x7f) {
        cleaned += input[i];
      }
    }
  }
  return cleaned.trim().slice(0, maxLength);
}

/**
 * Validates and normalizes incoming POST /api/assistant payloads to prevent
 * oversized prompts, invalid languages, malformed history, or unbounded context arrays.
 */
export function validateAssistantRequest(rawBody: unknown): ValidationResult<ValidatedAssistantPayload> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const body = rawBody as Record<string, unknown>;
  if (typeof body.message !== 'string') {
    return { ok: false, error: 'Please enter or speak a question.' };
  }

  const rawTrimmed = body.message.trim();
  if (!rawTrimmed) {
    return { ok: false, error: 'Please enter or speak a question.' };
  }
  if (rawTrimmed.length > MAX_MESSAGE_LENGTH) {
    return { ok: false, error: `Message is too long. Please keep it under ${MAX_MESSAGE_LENGTH} characters.` };
  }

  const message = sanitizePlainText(rawTrimmed, MAX_MESSAGE_LENGTH);
  if (!message) {
    return { ok: false, error: 'Please enter or speak a valid question.' };
  }

  let language: SupportedLanguage = 'en-IN';
  if (body.language !== undefined) {
    if (typeof body.language !== 'string' || !SUPPORTED_LANGUAGES.includes(body.language as SupportedLanguage)) {
      return { ok: false, error: 'Unsupported language. Use en-IN, kn-IN, or hi-IN.' };
    }
    language = body.language as SupportedLanguage;
  }

  const history: SanitizedHistoryItem[] = [];
  if (Array.isArray(body.history)) {
    for (const item of body.history.slice(-MAX_HISTORY_ITEMS)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if ((rec.role === 'user' || rec.role === 'assistant') && typeof rec.text === 'string') {
        const text = sanitizePlainText(rec.text, MAX_HISTORY_TEXT_LENGTH);
        if (text) {
          history.push({ role: rec.role, text });
        }
      }
    }
  }

  const rawCtx = body.context && typeof body.context === 'object' && !Array.isArray(body.context)
    ? (body.context as Record<string, unknown>)
    : {};

  const context: Record<string, unknown> = {
    products: Array.isArray(rawCtx.products) ? rawCtx.products.slice(0, MAX_PRODUCTS_CONTEXT) : [],
    shops: Array.isArray(rawCtx.shops) ? rawCtx.shops.slice(0, MAX_SHOPS_CONTEXT) : [],
    offers: Array.isArray(rawCtx.offers) ? rawCtx.offers.slice(0, MAX_OFFERS_CONTEXT) : [],
    orders: Array.isArray(rawCtx.orders) ? rawCtx.orders.slice(0, MAX_ORDERS_CONTEXT) : [],
    cart: Array.isArray(rawCtx.cart) ? rawCtx.cart.slice(0, MAX_CART_CONTEXT) : [],
    location: rawCtx.location && typeof rawCtx.location === 'object' ? rawCtx.location : undefined,
    user: rawCtx.user && typeof rawCtx.user === 'object' ? rawCtx.user : undefined,
  };

  return { ok: true, data: { message, language, history, context } };
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Simple in-memory sliding-window rate limiter (per client key).
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const buckets = new Map<string, number[]>();

  return {
    check(key: string, nowMs: number = Date.now()): RateLimitResult {
      const cutoff = nowMs - windowMs;
      const existing = buckets.get(key) || [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= limit) {
        const oldest = active[0];
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
        buckets.set(key, active);
        return { allowed: false, limit, remaining: 0, retryAfterSeconds };
      }

      active.push(nowMs);
      buckets.set(key, active);
      return {
        allowed: true,
        limit,
        remaining: Math.max(0, limit - active.length),
        retryAfterSeconds: 0,
      };
    },
    reset(): void {
      buckets.clear();
    },
  };
}

/**
 * Strips potentially unsafe markdown/HTML characters from AI reply text before sending to UI/TTS.
 */
export function sanitizeAssistantReply(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/[*#`]/g, '')
    .trim();
}

export interface PathCheckResult {
  suspicious: boolean;
  reason?: 'INVALID_ENCODING' | 'PATH_TRAVERSAL';
}

const TRAVERSAL_SEGMENT_RE = /(?:^|[\\/])\.\.(?:[\\/]|$)/;
const ENCODED_TRAVERSAL_RE = /%2e%2e|%252e|%5c|%00/i;

/**
 * Validates the raw pathname portion of an incoming URL to reject encoded,
 * double-encoded, decoded, backslash, null-byte traversal probes, and malformed
 * percent-encoding — without double-decoding or touching query parameters.
 */
export function isSuspiciousRequestPath(rawUrl: string): PathCheckResult {
  const splitIdx = rawUrl.search(/[?#]/);
  const rawPathname = splitIdx === -1 ? rawUrl : rawUrl.slice(0, splitIdx);

  if (rawPathname.includes('\0') || rawPathname.includes('\\') || TRAVERSAL_SEGMENT_RE.test(rawPathname)) {
    return { suspicious: true, reason: 'PATH_TRAVERSAL' };
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPathname);
  } catch {
    return { suspicious: true, reason: 'INVALID_ENCODING' };
  }

  // Check single-decoded path for traversal/null/backslash AND residual encoded
  // traversal sequences (catches double-encoding without recursive decoding).
  if (
    decoded.includes('\0') ||
    decoded.includes('\\') ||
    TRAVERSAL_SEGMENT_RE.test(decoded) ||
    ENCODED_TRAVERSAL_RE.test(decoded)
  ) {
    return { suspicious: true, reason: 'PATH_TRAVERSAL' };
  }

  return { suspicious: false };
}

