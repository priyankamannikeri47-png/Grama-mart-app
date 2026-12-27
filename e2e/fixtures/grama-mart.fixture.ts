import { test as base, expect } from '@playwright/test';
import { GramaMartPage } from '../pages/grama-mart.page';
import { CartPage } from '../pages/cart.page';
import { ShopkeeperPage } from '../pages/shopkeeper.page';
import { AdminPage } from '../pages/admin.page';

interface GramaMartFixtures {
  appPage: GramaMartPage;
  cartPage: CartPage;
  shopkeeperPage: ShopkeeperPage;
  adminPage: AdminPage;
}

export const test = base.extend<GramaMartFixtures>({
  appPage: async ({ page }, use) => {
    await use(new GramaMartPage(page));
  },
  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },
  shopkeeperPage: async ({ page }, use) => {
    await use(new ShopkeeperPage(page));
  },
  adminPage: async ({ page }, use) => {
    await use(new AdminPage(page));
  },
});

export { expect };
