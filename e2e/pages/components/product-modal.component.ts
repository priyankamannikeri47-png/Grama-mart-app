import { type Locator, type Page } from '@playwright/test';

/**
 * Component object for Grama Mart's Product Detail modal.
 * Returns locators and performs user actions; assertions belong in spec files.
 */
export class ProductModalComponent {
  readonly container: Locator;
  readonly title: Locator;
  readonly addToCartButton: Locator;
  readonly closeButton: Locator;

  constructor(private readonly page: Page) {
    this.addToCartButton = page.getByRole('button', { name: 'Add to Cart', exact: true });
    // Scope to the topmost product detail overlay anchored by the delivery badge or modal wrapper
    this.container = page.locator('div.fixed.inset-0').filter({
      has: page.locator('div.h-56'),
    });
    this.title = this.container.getByRole('heading', { level: 2 });
    this.closeButton = this.container.getByRole('button', { name: 'Close modal', exact: true });
  }

  getModalText(text: string | RegExp): Locator {
    return this.container.getByText(text);
  }

  getIncrementButton(): Locator {
    return this.container.locator('div.h-10.rounded-lg').getByRole('button').last();
  }

  getDecrementButton(): Locator {
    return this.container.locator('div.h-10.rounded-lg').getByRole('button').first();
  }

  async addToCart(): Promise<void> {
    await this.addToCartButton.click();
  }

  async close(): Promise<void> {
    await this.closeButton.click();
  }
}
