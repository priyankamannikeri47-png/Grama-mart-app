import { test, expect } from '../../fixtures/grama-mart.fixture';

test.describe('Admin Dashboard', () => {
  test('opens Admin Panel, verifies KPI cards, orders table, and Festival Banners tab @smoke', async ({
    appPage,
    adminPage,
    page,
  }) => {
    await appPage.goto();
    await appPage.openAccountModal();
    await appPage.roleModal.selectRole('admin');

    await test.step('verify Platform Overview KPI cards', async () => {
      await expect(adminPage.overviewTab).toBeVisible();
      await expect(page.getByText('Registered Shops', { exact: true })).toBeVisible();
      await expect(page.getByText('Total Products', { exact: true })).toBeVisible();
      await expect(page.getByText('Platform Orders', { exact: true })).toBeVisible();
      await expect(page.getByText('Order Volume', { exact: true })).toBeVisible();
    });

    await test.step('verify Recent Platform Orders table contains seeded orders', async () => {
      await expect(adminPage.recentOrdersHeading).toBeVisible();
      await expect(adminPage.ordersTable).toBeVisible();
      await expect(adminPage.ordersTable).toContainText('GM-9912');
      await expect(adminPage.ordersTable).toContainText('GM-9840');
    });

    await test.step('open Festival Banners tab and verify manager renders', async () => {
      await adminPage.openFestivalBannersTab();
      await expect(page.getByRole('button', { name: /Add|New Campaign/i }).first()).toBeVisible();
    });
  });

  test('pauses and re-approves a shop with persistence across reload', async ({
    appPage,
    adminPage,
    page,
  }) => {
    const shopName = 'Green Basket Mart';
    await appPage.goto();
    await appPage.openAccountModal();
    await appPage.roleModal.selectRole('admin');

    await test.step('pause an approved shop', async () => {
      await expect(adminPage.getShopActionButton(shopName)).toHaveText('Pause');
      await adminPage.toggleShopApproval(shopName);
      await expect(adminPage.getShopActionButton(shopName)).toHaveText('Approve');
      await expect(adminPage.getShopCard(shopName)).toContainText('Pending');
    });

    await test.step('reload page and confirm Pending status persisted', async () => {
      await page.reload();
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('admin');
      await expect(adminPage.getShopActionButton(shopName)).toHaveText('Approve');
      await expect(adminPage.getShopCard(shopName)).toContainText('Pending');
    });

    await test.step('re-approve shop to restore clean state', async () => {
      await adminPage.toggleShopApproval(shopName);
      await expect(adminPage.getShopActionButton(shopName)).toHaveText('Pause');
      await expect(adminPage.getShopCard(shopName)).toContainText('Approved');
    });
  });
});
