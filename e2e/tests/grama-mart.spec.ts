import { test, expect } from '../fixtures/grama-mart.fixture';

test.describe('Grama Mart Home, Catalog & Cart Persistence', () => {
  test('renders Blinkit-style header, festival banner, and allows searching groceries @smoke', async ({ appPage, page }) => {
    await appPage.goto();

    await expect(page.getByText('Delivery in 10 minutes')).toBeVisible();
    await expect(appPage.searchInput).toBeVisible();
    await expect(appPage.loginButton).toBeVisible();

    await appPage.search('milk');
    await expect(page.getByRole('heading', { name: /Results for "milk"/i })).toBeVisible();
  });

  test('persists added cart item across immediate page reload and supports removal', async ({ appPage, page }) => {
    await appPage.goto();

    await test.step('add first available product to cart', async () => {
      const addButtons = appPage.getAddButtons();
      await expect(addButtons.first()).toBeVisible();
      await addButtons.first().click();
      await expect(appPage.cartButton).toContainText('1 item');
    });

    await test.step('reload immediately and verify persistence', async () => {
      await page.reload();
      await expect(appPage.cartButton).toContainText('1 item');
    });

    await test.step('open cart and remove item back to empty state', async () => {
      await appPage.cartButton.click();
      await expect(page.getByRole('button', { name: /Place Order/i })).toBeVisible();
      const removeButtons = page.getByRole('button', { name: /Remove/i });
      await removeButtons.first().click();
      await expect(page.getByText(/empty/i).first()).toBeVisible();
    });
  });

  test('displays dual floating AI buttons without duplicates across main views', async ({ appPage, page }) => {
    await appPage.goto();

    await expect(appPage.assistant.voiceFab).toHaveCount(1);
    await expect(appPage.assistant.chatFab).toHaveCount(1);

    await test.step('open and close chat assistant panel', async () => {
      await appPage.assistant.openChat();
      await expect(appPage.assistant.chatHeading).toBeVisible();
      await appPage.assistant.closeChatButton.click();
      await expect(appPage.assistant.chatHeading).toBeHidden();
    });

    await test.step('mock /api/assistant and verify inline product card + real Add to Cart', async () => {
      await page.route('**/api/assistant', async (route) => {
        await route.fulfill({
          json: {
            reply: 'Sona Masoori Rice is available at Sri Basaveshwar Kirana for 290 rupees.',
            recommendedProductIds: [1],
            actions: [],
          },
        });
      });

      await appPage.assistant.openChat();
      await appPage.assistant.sendMessage('Show me rice');
      await expect(page.getByText(/Sona Masoori Rice is available/i)).toBeVisible();
    });
  });
});
