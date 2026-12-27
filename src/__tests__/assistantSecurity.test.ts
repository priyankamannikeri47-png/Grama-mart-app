import { describe, it, expect, beforeEach } from 'vitest';
import {
  sanitizePlainText,
  sanitizeAssistantReply,
  validateAssistantRequest,
  createRateLimiter,
  isSuspiciousRequestPath,
  MAX_MESSAGE_LENGTH,
  MAX_HISTORY_ITEMS,
  MAX_PRODUCTS_CONTEXT,
  MAX_SHOPS_CONTEXT,
  MAX_OFFERS_CONTEXT,
  MAX_ORDERS_CONTEXT,
  MAX_CART_CONTEXT,
} from '../server/assistantSecurity';

describe('sanitizePlainText', () => {
  it('should strip non-printable control characters while preserving spaces and newlines', () => {
    // Arrange
    const raw = '  hello\u0000\u0007 world\nline2\u007f\tindented  ';
    // Act
    const result = sanitizePlainText(raw, 100);
    // Assert
    expect(result).toBe('hello world\nline2\tindented');
  });

  it('should truncate text exceeding the provided maxLength', () => {
    const result = sanitizePlainText('a'.repeat(50), 10);
    expect(result).toHaveLength(10);
  });
});

describe('sanitizeAssistantReply', () => {
  it('should remove HTML tags and markdown formatting characters for safe UI and TTS output', () => {
    const raw = '<b>Fresh</b> **Rice** #1 `offer` <script>alert(1)</script> at ₹290';
    const result = sanitizeAssistantReply(raw);
    expect(result).toBe('Fresh Rice 1 offer alert(1) at ₹290');
    expect(result).not.toContain('<script>');
    expect(result).not.toContain('**');
  });
});

describe('validateAssistantRequest', () => {
  it('should reject null, primitives, and array payloads', () => {
    expect(validateAssistantRequest(null).ok).toBe(false);
    expect(validateAssistantRequest('hello').ok).toBe(false);
    expect(validateAssistantRequest([]).ok).toBe(false);
  });

  it('should reject missing, empty, or whitespace-only messages', () => {
    expect(validateAssistantRequest({}).ok).toBe(false);
    expect(validateAssistantRequest({ message: '   ' }).ok).toBe(false);
    expect(validateAssistantRequest({ message: 123 }).ok).toBe(false);
  });

  it('should reject messages containing only control characters', () => {
    const result = validateAssistantRequest({ message: '\u0000\u0007\u001b' });
    expect(result.ok).toBe(false);
  });

  it('should reject messages exceeding MAX_MESSAGE_LENGTH', () => {
    const result = validateAssistantRequest({ message: 'x'.repeat(MAX_MESSAGE_LENGTH + 1) });
    expect(result.ok).toBe(false);
    expect(result.error).toContain(String(MAX_MESSAGE_LENGTH));
  });

  it('should reject unsupported language codes', () => {
    const result = validateAssistantRequest({ message: 'rice', language: 'fr-FR' });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('Unsupported language');
  });

  it('should accept valid payloads in en-IN, kn-IN, and hi-IN', () => {
    for (const lang of ['en-IN', 'kn-IN', 'hi-IN'] as const) {
      const res = validateAssistantRequest({ message: 'Find rice', language: lang });
      expect(res.ok).toBe(true);
      expect(res.data?.language).toBe(lang);
    }
  });

  it('should default language to en-IN when omitted', () => {
    const res = validateAssistantRequest({ message: 'Show milk' });
    expect(res.ok).toBe(true);
    expect(res.data?.language).toBe('en-IN');
  });

  it('should filter malformed history entries and cap history length', () => {
    const history = [
      { role: 'system', text: 'inject me' },
      null,
      ...Array.from({ length: 12 }, (_, i) => ({
        role: i % 2 === 0 ? 'user' : 'assistant',
        text: `msg ${i}`,
      })),
    ];
    const res = validateAssistantRequest({ message: 'rice', history });
    expect(res.ok).toBe(true);
    expect(res.data?.history.length).toBeLessThanOrEqual(MAX_HISTORY_ITEMS);
    expect(res.data?.history.every((h) => h.role === 'user' || h.role === 'assistant')).toBe(true);
  });

  it('should bound context array lengths to prevent unbounded prompt size', () => {
    const res = validateAssistantRequest({
      message: 'rice',
      context: {
        products: Array.from({ length: 200 }, (_, i) => ({ id: i })),
        shops: Array.from({ length: 50 }, (_, i) => ({ name: `s${i}` })),
        offers: Array.from({ length: 50 }, (_, i) => ({ code: `o${i}` })),
        orders: Array.from({ length: 50 }, (_, i) => ({ id: `ord${i}` })),
        cart: Array.from({ length: 80 }, (_, i) => ({ name: `c${i}` })),
        location: { city: 'Gokak' },
        user: { name: 'Tester' },
      },
    });
    expect(res.ok).toBe(true);
    expect(res.data?.context.products).toHaveLength(MAX_PRODUCTS_CONTEXT);
    expect(res.data?.context.shops).toHaveLength(MAX_SHOPS_CONTEXT);
    expect(res.data?.context.offers).toHaveLength(MAX_OFFERS_CONTEXT);
    expect(res.data?.context.orders).toHaveLength(MAX_ORDERS_CONTEXT);
    expect(res.data?.context.cart).toHaveLength(MAX_CART_CONTEXT);
  });

  it('should safely handle non-object context fields', () => {
    const res = validateAssistantRequest({ message: 'milk', context: ['bad'] });
    expect(res.ok).toBe(true);
    expect(res.data?.context.products).toEqual([]);
  });
});

describe('createRateLimiter', () => {
  const limiter = createRateLimiter(3, 60_000);

  beforeEach(() => {
    limiter.reset();
  });

  it('should allow requests up to the limit and reject subsequent calls with retryAfterSeconds', () => {
    const t0 = 1_700_000_000_000;
    expect(limiter.check('ip-1', t0)).toEqual({ allowed: true, limit: 3, remaining: 2, retryAfterSeconds: 0 });
    expect(limiter.check('ip-1', t0 + 1000)).toEqual({ allowed: true, limit: 3, remaining: 1, retryAfterSeconds: 0 });
    expect(limiter.check('ip-1', t0 + 2000)).toEqual({ allowed: true, limit: 3, remaining: 0, retryAfterSeconds: 0 });

    const blocked = limiter.check('ip-1', t0 + 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(57);
  });

  it('should isolate rate-limit buckets per client key', () => {
    const t0 = 1_700_000_000_000;
    limiter.check('ip-a', t0);
    limiter.check('ip-a', t0 + 100);
    limiter.check('ip-a', t0 + 200);
    expect(limiter.check('ip-a', t0 + 300).allowed).toBe(false);
    expect(limiter.check('ip-b', t0 + 300).allowed).toBe(true);
  });

  it('should allow requests again after the sliding window expires', () => {
    const t0 = 1_700_000_000_000;
    limiter.check('ip-1', t0);
    limiter.check('ip-1', t0 + 100);
    limiter.check('ip-1', t0 + 200);
    expect(limiter.check('ip-1', t0 + 500).allowed).toBe(false);
    expect(limiter.check('ip-1', t0 + 60_001).allowed).toBe(true);
  });
});

describe('isSuspiciousRequestPath', () => {
  it('should allow legitimate app, API, asset, and query-string URLs', () => {
    expect(isSuspiciousRequestPath('/').suspicious).toBe(false);
    expect(isSuspiciousRequestPath('/api/health').suspicious).toBe(false);
    expect(isSuspiciousRequestPath('/api/assistant').suspicious).toBe(false);
    expect(isSuspiciousRequestPath('/api/admin/debug-secrets').suspicious).toBe(false);
    expect(isSuspiciousRequestPath('/src/assets/images/cat_vegetables_1798351869969.jpg').suspicious).toBe(false);
    expect(isSuspiciousRequestPath('/products?q=rice..dal&note=100%25').suspicious).toBe(false);
  });

  it('should reject decoded path traversal attempts', () => {
    expect(isSuspiciousRequestPath('/api/../etc/passwd')).toEqual({
      suspicious: true,
      reason: 'PATH_TRAVERSAL',
    });
    expect(isSuspiciousRequestPath('/api/v1/../../secret')).toEqual({
      suspicious: true,
      reason: 'PATH_TRAVERSAL',
    });
  });

  it('should reject single-encoded and double-encoded path traversal attempts', () => {
    expect(isSuspiciousRequestPath('/api/%2e%2e/%2e%2e/etc/passwd').suspicious).toBe(true);
    expect(isSuspiciousRequestPath('/api/%252e%252e/etc/passwd').suspicious).toBe(true);
    expect(isSuspiciousRequestPath('/api/..%2fetc/passwd').suspicious).toBe(true);
    expect(isSuspiciousRequestPath('/api/%2e%2e%5cetc%5cpasswd').suspicious).toBe(true);
  });

  it('should reject backslashes and null bytes in pathnames', () => {
    expect(isSuspiciousRequestPath('/api\\..\\etc\\passwd').suspicious).toBe(true);
    expect(isSuspiciousRequestPath('/api/health%00.json').suspicious).toBe(true);
  });

  it('should reject malformed percent-encoding safely', () => {
    expect(isSuspiciousRequestPath('/api/%E0%A4%A')).toEqual({
      suspicious: true,
      reason: 'INVALID_ENCODING',
    });
    expect(isSuspiciousRequestPath('/api/%ZZ')).toEqual({
      suspicious: true,
      reason: 'INVALID_ENCODING',
    });
  });
});

