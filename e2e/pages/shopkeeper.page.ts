import { type Locator, type Page } from '@playwright/test';

export interface NewProductInput {
  name: string;
  category: string;
  unit: string;
  price: string;
}

/**
 * Page Object Model for the Grama Mart Shopkeeper Dashboard.
 * Returns locators and performs user actions; assertions belong in spec files.
 */
export class ShopkeeperPage {
  readonly backToCustomerButton: Locator;
  readonly overviewTab: Locator;
  readonly productsTab: Locator;
  readonly ordersTab: Locator;
  readonly storeSettingsTab: Locator;
  readonly productNameInput: Locator;
  readonly productCategorySelect: Locator;
  readonly productUnitInput: Locator;
  readonly productPriceInput: Locator;
  readonly addItemButton: Locator;

  constructor(protected readonly page: Page) {
    this.backToCustomerButton = page.getByRole('button', { name: /Customer Store/i });
    this.overviewTab = page.getByRole('button', { name: 'Overview', exact: true });
    this.productsTab = page.getByRole('button', { name: /^Products \(/i });
    this.ordersTab = page.getByRole('button', { name: /^Orders \(/i });
    this.storeSettingsTab = page.getByRole('button', { name: 'Store Settings', exact: true });
    this.productNameInput = page.getByPlaceholder('Product name');
    this.productCategorySelect = page.locator('form').getByRole('combobox');
    this.productUnitInput = page.getByPlaceholder('Weight (e.g. 500 g)');
    this.productPriceInput = page.getByPlaceholder('Price ₹');
    this.addItemButton = page.getByRole('button', { name: 'Add Item', exact: true });
  }

  getProductCard(productName: string): Locator {
    return this.page.locator('div.bg-white.border.rounded-xl').filter({
      has: this.page.getByRole('heading', { name: productName, exact: true }),
    });
  }

  getProductStockButton(productName: string): Locator {
    return this.getProductCard(productName).getByRole('button', { name: /^(In Stock|Out)$/ });
  }

  getProductPriceField(productName: string): Locator {
    return this.getProductCard(productName).getByRole('spinbutton');
  }

  getDeleteProductButton(productName: string): Locator {
    return this.page.getByRole('button', { name: `Delete ${productName}`, exact: true });
  }

  getOrderCard(orderId: string): Locator {
    return this.page.locator('div.bg-white.border.rounded-xl').filter({
      hasText: orderId,
    });
  }

  getOrderStatusSelect(orderId: string): Locator {
    return this.getOrderCard(orderId).getByRole('combobox');
  }

  async openProductsTab(): Promise<void> {
    await this.productsTab.click();
  }

  async openOrdersTab(): Promise<void> {
    await this.ordersTab.click();
  }

  async addProduct(input: NewProductInput): Promise<void> {
    await this.productNameInput.fill(input.name);
    await this.productCategorySelect.selectOption(input.category);
    await this.productUnitInput.fill(input.unit);
    await this.productPriceInput.fill(input.price);
    await this.addItemButton.click();
  }

  async updateProductPrice(productName: string, newPrice: string): Promise<void> {
    const field = this.getProductPriceField(productName);
    await field.fill(newPrice);
  }

  async toggleProductStock(productName: string): Promise<void> {
    await this.getProductStockButton(productName).click();
  }

  async deleteProduct(productName: string): Promise<void> {
    await this.getDeleteProductButton(productName).click();
  }

  async updateOrderStatus(
    orderId: string,
    status: 'Placed' | 'Packed' | 'Out for Delivery' | 'Delivered'
  ): Promise<void> {
    await this.getOrderStatusSelect(orderId).selectOption(status);
  }

  async returnToCustomerStore(): Promise<void> {
    await this.backToCustomerButton.click();
  }
}
