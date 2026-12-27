import { type Locator, type Page } from '@playwright/test';

/**
 * Page Object Model for the Grama Mart Admin Panel.
 * Returns locators and performs user actions; assertions belong in spec files.
 */
export class AdminPage {
  readonly headerLabel: Locator;
  readonly backToCustomerButton: Locator;
  readonly overviewTab: Locator;
  readonly festivalBannersTab: Locator;
  readonly shopApprovalsHeading: Locator;
  readonly recentOrdersHeading: Locator;
  readonly ordersTable: Locator;

  constructor(protected readonly page: Page) {
    this.headerLabel = page.getByText('Admin Panel', { exact: true });
    this.backToCustomerButton = page.getByRole('button', { name: /Customer Store/i });
    this.overviewTab = page.getByRole('button', { name: 'Platform Overview', exact: true });
    this.festivalBannersTab = page.getByRole('button', { name: /Festival Banners/i });
    this.shopApprovalsHeading = page.getByRole('heading', { name: /Shop Registrations & Approvals/i });
    this.recentOrdersHeading = page.getByRole('heading', { name: 'Recent Platform Orders', exact: true });
    this.ordersTable = page.getByRole('table');
  }

  getShopCard(shopName: string): Locator {
    return this.page.locator('section').filter({ has: this.shopApprovalsHeading }).locator('div.border.rounded-xl').filter({
      has: this.page.getByRole('heading', { name: shopName, exact: true }),
    });
  }

  getShopActionButton(shopName: string): Locator {
    return this.getShopCard(shopName).getByRole('button', { name: /^(Pause|Approve)$/ });
  }

  async openFestivalBannersTab(): Promise<void> {
    await this.festivalBannersTab.click();
  }

  async openOverviewTab(): Promise<void> {
    await this.overviewTab.click();
  }

  async toggleShopApproval(shopName: string): Promise<void> {
    await this.getShopActionButton(shopName).click();
  }

  async returnToCustomerStore(): Promise<void> {
    await this.backToCustomerButton.click();
  }
}
