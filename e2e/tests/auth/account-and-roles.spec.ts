import { test, expect } from '../../fixtures/grama-mart.fixture';

/**
 * NOTE: Grama Mart currently uses a workspace switcher modal ("Account & Role")
 * with no email/password login, signup/registration form, or backend auth session.
 * These tests validate the implemented account display and role-switching workflows only.
 */
test.describe('Account & Role Management', () => {
  test('opens Account & Role modal and displays existing profile information @smoke', async ({ appPage }) => {
    await appPage.goto();

    await appPage.openAccountModal();
    await expect(appPage.roleModal.heading).toBeVisible();
    await expect(appPage.roleModal.getProfileText('Apoorva Patil')).toBeVisible();
    await expect(appPage.roleModal.getProfileText('apoorva@gramamart.com')).toBeVisible();

    await expect(appPage.roleModal.customerOption).toBeVisible();
    await expect(appPage.roleModal.shopkeeperOption).toBeVisible();
    await expect(appPage.roleModal.adminOption).toBeVisible();

    await appPage.roleModal.close();
    await expect(appPage.roleModal.heading).toBeHidden();
  });

  test('switches between Customer Store, Shopkeeper Dashboard, and Admin Panel', async ({
    appPage,
    shopkeeperPage,
    adminPage,
  }) => {
    await appPage.goto();

    await test.step('switch to Shopkeeper Dashboard', async () => {
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('shopkeeper');
      await expect(shopkeeperPage.overviewTab).toBeVisible();
      await expect(shopkeeperPage.productsTab).toBeVisible();
    });

    await test.step('return to Customer Store from Shopkeeper Dashboard', async () => {
      await shopkeeperPage.returnToCustomerStore();
      await expect(appPage.searchInput).toBeVisible();
      await expect(appPage.loginButton).toBeVisible();
    });

    await test.step('switch to Admin Panel', async () => {
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('admin');
      await expect(adminPage.overviewTab).toBeVisible();
      await expect(adminPage.festivalBannersTab).toBeVisible();
    });

    await test.step('return to Customer Store from Admin Panel', async () => {
      await adminPage.returnToCustomerStore();
      await expect(appPage.searchInput).toBeVisible();
      await expect(appPage.loginButton).toBeVisible();
    });

    await test.step('select Customer Store directly inside Account & Role modal', async () => {
      await appPage.openAccountModal();
      await appPage.roleModal.selectRole('customer');
      await expect(appPage.roleModal.heading).toBeHidden();
      await expect(appPage.searchInput).toBeVisible();
    });
  });
});
