import http from 'node:http';
import { test, expect } from '@playwright/test';
import { API_LIMITS, ApiErrorWithCodeSchema, HealthResponseSchema, parseWithSchema } from './schemas';

function rawHttpGet(baseUrl: string, rawPath: string): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  const parsed = new URL(baseUrl);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: parsed.hostname,
        port: Number(parsed.port) || 80,
        path: rawPath,
        method: 'GET',
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body,
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test.describe('API Security Contracts (Routing, Traversal & Injection)', () => {
  test('unknown /api/* routes return structured JSON 404 across HTTP methods', async ({ request }) => {
    const endpoints = ['/api/products', '/api/orders', '/api/auth/login', '/api/admin/users'];
    const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

    for (const endpoint of endpoints) {
      for (const method of methods) {
        const res = await request.fetch(endpoint, { method });
        expect(res.status(), `${method} ${endpoint}`).toBe(404);
        expect(res.headers()['content-type']).toContain('application/json');
        expect(res.headers()['cache-control']).toBe('no-store');
        expect(res.headers()['x-content-type-options']).toBe('nosniff');

        const raw = await res.text();
        expect(raw).not.toMatch(/<!doctype html|at\s+\w+\s+\(|SyntaxError/i);
        const body = JSON.parse(raw);
        const parsed = parseWithSchema(ApiErrorWithCodeSchema, body, `${method} ${endpoint}`);
        expect(parsed.success, parsed.message).toBe(true);
        expect(body.code).toBe('NOT_FOUND');
      }
    }
  });

  test('raw HTTP path traversal and malformed encoding probes return JSON 400 with exact error codes', async ({ baseURL }) => {
    const targetBase = baseURL || 'http://localhost:3000';
    const probes: Array<{ path: string; expectedCode: 'INVALID_PATH' | 'INVALID_ENCODING' }> = [
      { path: '/api/%2e%2e/%2e%2e/etc/passwd', expectedCode: 'INVALID_PATH' },
      { path: '/api/%252e%252e/etc/passwd', expectedCode: 'INVALID_PATH' },
      { path: '/api/../etc/passwd', expectedCode: 'INVALID_PATH' },
      { path: '/api/..%2fetc/passwd', expectedCode: 'INVALID_PATH' },
      { path: '/api/%2e%2e%5cetc%5cpasswd', expectedCode: 'INVALID_PATH' },
      { path: '/api/health%00.json', expectedCode: 'INVALID_PATH' },
      { path: '/api/%E0%A4%A', expectedCode: 'INVALID_ENCODING' },
    ];

    for (const probe of probes) {
      const res = await rawHttpGet(targetBase, probe.path);
      expect(res.status, `Probe ${probe.path} should return 400`).toBe(400);
      expect(String(res.headers['content-type'] || '')).toContain('application/json');
      expect(String(res.headers['cache-control'] || '')).toBe('no-store');
      expect(res.body).not.toMatch(/root:x:|\/bin\/bash|<!doctype html|SyntaxError|at\s+\w+\s+\(/i);

      const body = JSON.parse(res.body);
      const parsed = parseWithSchema(ApiErrorWithCodeSchema, body, `probe ${probe.path}`);
      expect(parsed.success, parsed.message).toBe(true);
      expect(body.code).toBe(probe.expectedCode);
    }
  });

  test('benign query string containing double dots is not falsely rejected', async ({ baseURL }) => {
    const targetBase = baseURL || 'http://localhost:3000';
    const res = await rawHttpGet(targetBase, '/api/health?note=a..b&range=1..5');
    expect(res.status).toBe(200);
    expect(String(res.headers['content-type'] || '')).toContain('application/json');
    const parsed = parseWithSchema(HealthResponseSchema, JSON.parse(res.body), 'benign query string');
    expect(parsed.success, parsed.message).toBe(true);
  });

  test('SQL/NoSQL-like injection inputs on invalid payloads fail safely without leaking internals', async ({ request }) => {
    const ipHeaders = { 'X-Forwarded-For': '198.51.100.31' };
    const payloads = [
      { message: { $gt: '' }, language: 'en-IN' },
      { message: { $where: 'function(){return true;}' }, language: 'en-IN' },
      { message: "' OR '1'='1' --", language: "' OR '1'='1" },
      { message: '../../etc/passwd', language: '../../../etc/passwd' },
    ];

    for (const payload of payloads) {
      const res = await request.post('/api/assistant', { headers: ipHeaders, data: payload });
      expect(res.status()).toBe(400);
      expect(res.headers()['content-type']).toContain('application/json');

      const raw = await res.text();
      expect(raw).not.toMatch(/SQL|Mongo|SyntaxError|<!doctype html|at\s+\w+\s+\(|root:x:/i);
      const body = JSON.parse(raw);
      const parsed = parseWithSchema(ApiErrorWithCodeSchema, body, 'injection payload');
      expect(parsed.success, parsed.message).toBe(true);
      expect(body.code).toBe('VALIDATION_ERROR');
    }
  });
});

test.describe.serial('POST /api/assistant Rate Limiting Contract (Isolated IP Bucket)', () => {
  // Unique RFC 5737 documentation IP per run so repeated runs within 60s don't collide.
  const runOctet = (Math.floor(Date.now() / 1000) % 200) + 40;
  const rateLimitIp = `203.0.113.${runOctet}`;
  const unaffectedIp = `203.0.113.${runOctet === 240 ? 10 : runOctet + 1}`;

  test('enforces 25 req/min sliding-window limit, returns 429 RATE_LIMIT with Retry-After, and isolates other clients', async ({ request }) => {
    // Use invalid empty payload so limiter is exercised without spending Gemini quota.
    for (let i = 1; i <= API_LIMITS.RATE_LIMIT_MAX_REQUESTS; i++) {
      const res = await request.post('/api/assistant', {
        headers: { 'X-Forwarded-For': rateLimitIp },
        data: { message: '' },
      });
      expect(res.status(), `Request #${i} should still pass rate limiter`).toBe(400);
      expect(res.headers()['x-ratelimit-limit']).toBe(String(API_LIMITS.RATE_LIMIT_MAX_REQUESTS));
      expect(res.headers()['x-ratelimit-remaining']).toBe(String(API_LIMITS.RATE_LIMIT_MAX_REQUESTS - i));
    }

    const blocked = await request.post('/api/assistant', {
      headers: { 'X-Forwarded-For': rateLimitIp },
      data: { message: '' },
    });
    expect(blocked.status()).toBe(429);
    expect(blocked.headers()['content-type']).toContain('application/json');
    expect(blocked.headers()['cache-control']).toBe('no-store');
    expect(blocked.headers()['x-ratelimit-limit']).toBe(String(API_LIMITS.RATE_LIMIT_MAX_REQUESTS));
    expect(blocked.headers()['x-ratelimit-remaining']).toBe('0');

    const retryAfter = Number(blocked.headers()['retry-after']);
    expect(Number.isFinite(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThanOrEqual(1);

    const blockedBody = await blocked.json();
    const parsedBlocked = parseWithSchema(ApiErrorWithCodeSchema, blockedBody, '429 rate limit error');
    expect(parsedBlocked.success, parsedBlocked.message).toBe(true);
    expect(blockedBody.code).toBe('RATE_LIMIT');

    // A separate client IP must not be affected by the exhausted bucket.
    const otherClient = await request.post('/api/assistant', {
      headers: { 'X-Forwarded-For': unaffectedIp },
      data: { message: '' },
    });
    expect(otherClient.status()).toBe(400);
    expect(otherClient.headers()['x-ratelimit-remaining']).toBe(String(API_LIMITS.RATE_LIMIT_MAX_REQUESTS - 1));
  });
});
