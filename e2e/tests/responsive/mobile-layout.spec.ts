import { test, expect } from '../../fixtures/grama-mart.fixture';

test.describe('Mobile Responsiveness & Layout Integrity', () => {
  test('renders mobile bottom navigation, supports navigation across views, and avoids horizontal overflow', async ({
    appPage,
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Mobile bottom navigation assertions target the Pixel 7 mobile-chrome project');

    await appPage.goto();
    await expect(appPage.mobileNav).toBeVisible();

    const views: Array<{ nav: 'Home' | 'Categories' | 'Nearby Shops' | 'Offers' | 'My Orders'; expectedHeading?: RegExp }> = [
      { nav: 'Categories', expectedHeading: /Shop by Category/i },
      { nav: 'Nearby Shops', expectedHeading: /Nearby Shops/i },
      { nav: 'Offers', expectedHeading: /Offers|Deals/i },
      { nav: 'My Orders', expectedHeading: /My Orders/i },
      { nav: 'Home' },
    ];

    for (const v of views) {
      await appPage.navigateMobileBottomNav(v.nav);
      if (v.expectedHeading) {
        await expect(page.getByRole('heading', { name: v.expectedHeading }).first()).toBeVisible();
      }
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow, `Horizontal overflow detected on mobile view: ${v.nav}`).toBe(false);
    }
  });

  test('supports mobile search and cart usability without overlapping floating AI buttons', async ({
    appPage,
    cartPage,
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, 'Mobile layout overlap assertions target the Pixel 7 mobile-chrome project');

    await appPage.goto();

    await test.step('verify dual floating AI buttons stay cleanly above mobile bottom navigation', async () => {
      const navBox = await appPage.mobileNav.boundingBox();
      const voiceBox = await appPage.assistant.voiceFab.boundingBox();
      const chatBox = await appPage.assistant.chatFab.boundingBox();

      expect(navBox).not.toBeNull();
      expect(voiceBox).not.toBeNull();
      expect(chatBox).not.toBeNull();

      // Bottom edge of both floating buttons must sit above top edge of mobile bottom navigation
      expect(voiceBox!.y + voiceBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
      expect(chatBox!.y + chatBox!.height).toBeLessThanOrEqual(navBox!.y + 1);
      // Voice button positioned to the left of Chat button
      expect(voiceBox!.x).toBeLessThan(chatBox!.x);
    });

    await test.step('search and add product to cart on mobile', async () => {
      await appPage.search('milk');
      await expect(page.getByRole('heading', { name: /Results for "milk"/i })).toBeVisible();
      await appPage.getAddButtons().first().click();
      await expect(appPage.cartButton).toContainText('1 item');
      await appPage.cartButton.click();
      await expect(cartPage.placeOrderButton).toBeVisible();

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow, 'Horizontal overflow detected on mobile cart view').toBe(false);
    });
  });
});
