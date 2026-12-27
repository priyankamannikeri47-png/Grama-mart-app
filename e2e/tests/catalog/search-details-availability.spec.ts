import { test, expect } from '../../fixtures/grama-mart.fixture';

test.describe('Product Search, Details & Stock Availability', () => {
  test('supports product search, empty results state, and filter clearing @smoke', async ({ appPage, page }) => {
    await appPage.goto();

    await test.step('search for an existing product', async () => {
      await appPage.search('milk');
      await expect(page.getByRole('heading', { name: /Results for "milk"/i })).toBeVisible();
      await expect(appPage.getProductCard('Amul Taaza Toned Fresh Milk')).toBeVisible();
    });

    await test.step('show empty state for nonexistent search query', async () => {
      await appPage.search('zzznonexistentgrocery999');
      await expect(page.getByText('No products match your search')).toBeVisible();
      await page.getByRole('button', { name: 'Clear Filters', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'All Groceries', exact: true })).toBeVisible();
    });
  });

  test('filters catalog by shop and category', async ({ appPage, page, isMobile }) => {
    await appPage.goto();

    await test.step('filter by category via Categories view', async () => {
      if (isMobile) {
        await appPage.navigateMobileBottomNav('Categories');
      } else {
        await appPage.navigateTopLink('Categories');
      }
      await expect(page.getByRole('heading', { name: 'Shop by Category', exact: true })).toBeVisible();
      await page.getByRole('button', { name: /Vegetables/i }).first().click();
      await expect(page.getByRole('heading', { name: 'Vegetables', exact: true })).toBeVisible();
    });

    await test.step('filter by shop using the shop dropdown', async () => {
      const shopFilter = page.getByRole('combobox', { name: 'Filter by shop' });
      await shopFilter.selectOption('Green Basket Mart');
      await expect(page.getByRole('heading', { name: 'Green Basket Mart', exact: true })).toBeVisible();
      await expect(page.getByRole('article').first()).toBeVisible();
    });
  });

  test('opens Product Detail modal, adds item to cart, and closes cleanly', async ({ appPage }) => {
    await appPage.goto();
    const productName = 'Amul Taaza Toned Fresh Milk';

    await appPage.openProductDetails(productName);
    await expect(appPage.productModal.title).toHaveText(productName);
    await expect(appPage.productModal.getModalText('Sri Lakshmi General Store')).toBeVisible();
    await expect(appPage.productModal.addToCartButton).toBeVisible();

    await appPage.productModal.addToCart();
    await expect(appPage.cartButton).toContainText('1 item');
    await expect(appPage.productModal.addToCartButton).toBeHidden();

    await appPage.productModal.close();
    await expect(appPage.productModal.title).toBeHidden();
  });

  test('displays Out of stock overlay and prevents adding unavailable products', async ({
    appPage,
    shopkeeperPage,
  }) => {
    const targetProduct = 'Amul Taaza Toned Fresh Milk';
    await appPage.goto();

    await test.step('mark product out of stock in Shopkeeper Dashboard', async () => {
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('shopkeeper');
      await shopkeeperPage.openProductsTab();
      await expect(shopkeeperPage.getProductStockButton(targetProduct)).toHaveText('In Stock');
      await shopkeeperPage.toggleProductStock(targetProduct);
      await expect(shopkeeperPage.getProductStockButton(targetProduct)).toHaveText('Out');
      await shopkeeperPage.returnToCustomerStore();
    });

    await test.step('verify storefront shows Out of stock and disables ADD button', async () => {
      const card = appPage.getProductCard(targetProduct);
      await expect(card.getByText('Out of stock')).toBeVisible();
      await expect(card.getByRole('button', { name: 'ADD', exact: true })).toBeDisabled();
      await expect(appPage.cartButton).toContainText('My Cart');
    });

    await test.step('restore product stock state for test cleanliness', async () => {
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('shopkeeper');
      await shopkeeperPage.openProductsTab();
      await shopkeeperPage.toggleProductStock(targetProduct);
      await expect(shopkeeperPage.getProductStockButton(targetProduct)).toHaveText('In Stock');
    });
  });
});
