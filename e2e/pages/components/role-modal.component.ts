import { type Locator, type Page } from '@playwright/test';

/**
 * Component object for Grama Mart's Account & Role switcher modal.
 * Returns locators and performs user actions; assertions belong in spec files.
 * Note: The app currently implements workspace role switching (no password auth/registration).
 */
export class RoleModalComponent {
  readonly heading: Locator;
  readonly dialogContainer: Locator;
  readonly closeButton: Locator;
  readonly customerOption: Locator;
  readonly shopkeeperOption: Locator;
  readonly adminOption: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Account & Role', exact: true });
    this.dialogContainer = this.heading.locator('..').locator('..');
    this.closeButton = this.dialogContainer.getByRole('button', { name: 'Close modal', exact: true });
    this.customerOption = page.getByRole('button', { name: /Customer Store/i });
    this.shopkeeperOption = page.getByRole('button', { name: /Shopkeeper Dashboard/i });
    this.adminOption = page.getByRole('button', { name: /Admin Panel/i });
  }

  getProfileText(text: string | RegExp): Locator {
    return this.dialogContainer.getByText(text);
  }

  async selectRole(role: 'customer' | 'shopkeeper' | 'admin'): Promise<void> {
    if (role === 'customer') {
      await this.customerOption.click();
    } else if (role === 'shopkeeper') {
      await this.shopkeeperOption.click();
    } else {
      await this.adminOption.click();
    }
  }

  async close(): Promise<void> {
    await this.closeButton.click();
  }
}
