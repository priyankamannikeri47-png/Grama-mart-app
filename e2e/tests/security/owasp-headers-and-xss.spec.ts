import http from 'node:http';
import { test, expect } from '@playwright/test';

function rawHttpGet(baseUrl: string, rawPath: string): Promise<{ status: number; contentType: string; body: string }> {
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
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            contentType: String(res.headers['content-type'] || ''),
            body,
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test.describe('OWASP Top 10 (2025) & LLM Security Tests', () => {
  test('A02: server sends hardening headers and hides X-Powered-By', async ({ request }) => {
    const res = await request.get('/api/health');
    const headers = res.headers();

    expect(headers['x-powered-by']).toBeUndefined();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(headers['cache-control']).toBe('no-store');
  });

  test('A01/A10: path traversal, malformed encoding, and unknown API endpoints fail closed without leaking internals', async ({ request, baseURL }) => {
    const targetBase = baseURL || 'http://localhost:3000';
    const probes = [
      '/api/%2e%2e/%2e%2e/etc/passwd',
      '/api/%252e%252e/etc/passwd',
      '/api/../etc/passwd',
      '/api/..%2fetc/passwd',
      '/api/%2e%2e%5cetc%5cpasswd',
      '/api/%E0%A4%A',
    ];

    for (const probe of probes) {
      const res = await rawHttpGet(targetBase, probe);
      expect([400, 403, 404], `Unexpected status for probe ${probe}`).toContain(res.status);
      expect(res.contentType).toContain('application/json');
      expect(res.body).not.toMatch(/root:x:|\/bin\/bash|SyntaxError|at\s+\w+\s+\(|<!doctype html/i);
    }

    const unknownApi = await request.get('/api/admin/debug-secrets');
    expect(unknownApi.status()).toBe(404);
    expect(unknownApi.headers()['content-type']).toContain('application/json');

    const health = await request.get('/api/health');
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok' });
  });

  test('A05: XSS payload in search bar renders strictly as escaped text with zero script execution', async ({ page }) => {
    let dialogTriggered = false;
    page.on('dialog', async (d) => {
      dialogTriggered = true;
      await d.dismiss();
    });

    await page.goto('/');
    const payload = '<img src=x onerror="alert(1)">';
    const search = page.getByRole('searchbox');
    await search.fill(payload);
    await search.press('Enter');

    await expect(page.getByText(/No products match your search/i)).toBeVisible();
    expect(dialogTriggered).toBe(false);
  });

  test('A05/LLM05: XSS/HTML payload returned by mocked AI endpoint is rendered safely as plain text', async ({ page }) => {
    let dialogTriggered = false;
    page.on('dialog', async (d) => {
      dialogTriggered = true;
      await d.dismiss();
    });

    await page.route('**/api/assistant', async (route) => {
      await route.fulfill({
        json: {
          reply: '<script>alert("xss")</script>Rice is available',
          recommendedProductIds: [],
          actions: [],
        },
      });
    });

    await page.goto('/');
    await page.getByRole('button', { name: /Chat Assistant/i }).click();
    await page.getByPlaceholder(/Ask about rice|ಕನ್ನಡದಲ್ಲಿ ಕೇಳಿ|हिंदी में पूछें/i).fill('rice');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.getByText(/Rice is available/i)).toBeVisible();
    expect(dialogTriggered).toBe(false);
  });

  test('A06/LLM10: oversized and invalid payloads rejected safely', async ({ request }) => {
    const oversized = await request.post('/api/assistant', {
      data: { message: 'x'.repeat(5000), language: 'en-IN' },
    });
    expect([400, 413, 429]).toContain(oversized.status());

    const invalidType = await request.post('/api/assistant', {
      data: { message: { $ne: '' }, language: 'en-IN' },
    });
    expect([400, 429]).toContain(invalidType.status());
  });
});
