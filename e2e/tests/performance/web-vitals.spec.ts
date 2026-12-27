import { test, expect } from '@playwright/test';

test.describe('Core Web Vitals Lab Checks', () => {
  test('home page meets LCP (<=2.5s) and CLS (<=0.1) budgets', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const vitals = await page.evaluate(
      () =>
        new Promise<{ lcp: number; cls: number }>((resolve) => {
          let lcp = 0;
          let cls = 0;

          try {
            const lcpObserver = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                lcp = Math.max(lcp, entry.startTime);
              }
            });
            lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
          } catch {
            // Unsupported in older browsers
          }

          try {
            const clsObserver = new PerformanceObserver((list) => {
              for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>) {
                if (!entry.hadRecentInput && typeof entry.value === 'number') {
                  cls += entry.value;
                }
              }
            });
            clsObserver.observe({ type: 'layout-shift', buffered: true });
          } catch {
            // Unsupported in older browsers
          }

          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve({ lcp, cls });
            });
          });
        })
    );

    expect(vitals.lcp).toBeLessThanOrEqual(2500);
    expect(vitals.cls).toBeLessThanOrEqual(0.1);
  });
});
