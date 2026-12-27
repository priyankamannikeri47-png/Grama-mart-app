import { test, expect } from '../../fixtures/grama-mart.fixture';

/**
 * NOTE: Grama Mart does not have a dedicated Delivery Partner role or dashboard.
 * Order fulfillment status transitions live in the Shopkeeper Dashboard -> Orders tab.
 */
test.describe('Shopkeeper Inventory & Order Status Management', () => {
  test('adds, updates price, toggles stock, verifies persistence on reload, and deletes a product', async ({
    appPage,
    shopkeeperPage,
    page,
  }) => {
    const productName = 'QA Fresh Jaggery Blocks';
    await appPage.goto();

    await test.step('open Shopkeeper Dashboard and add new product', async () => {
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('shopkeeper');
      await shopkeeperPage.openProductsTab();
      await shopkeeperPage.addProduct({
        name: productName,
        category: 'Atta & Rice',
        unit: '1 kg',
        price: '75',
      });
      await expect(shopkeeperPage.getProductCard(productName)).toBeVisible();
    });

    await test.step('update product price and toggle stock availability', async () => {
      await shopkeeperPage.updateProductPrice(productName, '82');
      await expect(shopkeeperPage.getProductPriceField(productName)).toHaveValue('82');
      await shopkeeperPage.toggleProductStock(productName);
      await expect(shopkeeperPage.getProductStockButton(productName)).toHaveText('Out');
    });

    await test.step('reload page and confirm product changes persisted', async () => {
      await page.reload();
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('shopkeeper');
      await shopkeeperPage.openProductsTab();
      await expect(shopkeeperPage.getProductCard(productName)).toBeVisible();
      await expect(shopkeeperPage.getProductPriceField(productName)).toHaveValue('82');
      await expect(shopkeeperPage.getProductStockButton(productName)).toHaveText('Out');
    });

    await test.step('delete product and confirm removal persists after reload', async () => {
      await shopkeeperPage.deleteProduct(productName);
      await expect(shopkeeperPage.getProductCard(productName)).toBeHidden();
      await page.reload();
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('shopkeeper');
      await shopkeeperPage.openProductsTab();
      await expect(shopkeeperPage.getProductCard(productName)).toBeHidden();
    });
  });

  test('transitions order status Placed -> Packed -> Out for Delivery -> Delivered and verifies in Customer My Orders', async ({
    appPage,
    shopkeeperPage,
    page,
    isMobile,
  }) => {
    const orderId = 'GM-9912';
    await appPage.goto();

    await test.step('progress order status through full lifecycle in Shopkeeper Orders tab', async () => {
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('shopkeeper');
      await shopkeeperPage.openOrdersTab();

      const statusSelect = shopkeeperPage.getOrderStatusSelect(orderId);
      await expect(statusSelect).toBeVisible();

      for (const nextStatus of ['Placed', 'Packed', 'Out for Delivery', 'Delivered'] as const) {
        await shopkeeperPage.updateOrderStatus(orderId, nextStatus);
        await expect(statusSelect).toHaveValue(nextStatus);
      }
    });

    await test.step('verify updated Delivered status in Customer My Orders after reload', async () => {
      await shopkeeperPage.returnToCustomerStore();
      await page.reload();
      if (isMobile) {
        await appPage.navigateMobileBottomNav('My Orders');
      } else {
        await appPage.navigateTopLink('My Orders');
      }
      const orderCard = page.locator('div.bg-white.border.rounded-xl').filter({ hasText: orderId }).first();
      await expect(orderCard).toContainText('Delivered');
    });
  });
});
