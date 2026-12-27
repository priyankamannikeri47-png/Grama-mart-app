import { type Locator, type Page } from '@playwright/test';
import { AssistantComponent } from './components/assistant.component';
import { RoleModalComponent } from './components/role-modal.component';
import { ProductModalComponent } from './components/product-modal.component';

/**
 * Page Object Model for the Grama Mart storefront shell.
 * Returns locators and performs user actions; assertions belong in spec files.
 */
export class GramaMartPage {
  readonly searchInput: Locator;
  readonly cartButton: Locator;
  readonly loginButton: Locator;
  readonly mobileNav: Locator;
  readonly assistant: AssistantComponent;
  readonly roleModal: RoleModalComponent;
  readonly productModal: ProductModalComponent;

  constructor(protected readonly page: Page) {
    this.searchInput = page.getByRole('searchbox');
    this.cartButton = page.getByRole('button', { name: /My Cart|item/i });
    this.loginButton = page.getByRole('button', { name: 'Login', exact: true });
    this.mobileNav = page.getByRole('navigation', { name: 'Mobile navigation' });
    this.assistant = new AssistantComponent(page);
    this.roleModal = new RoleModalComponent(page);
    this.productModal = new ProductModalComponent(page);
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async navigateTopLink(label: 'Home' | 'Categories' | 'Nearby Shops' | 'Live Map' | 'Offers' | 'My Orders'): Promise<void> {
    await this.page.getByRole('navigation').first().getByRole('button', { name: label, exact: true }).click();
  }

  async navigateMobileBottomNav(label: 'Home' | 'Categories' | 'Nearby Shops' | 'Offers' | 'My Orders'): Promise<void> {
    await this.mobileNav.getByRole('button', { name: label, exact: true }).click();
  }

  async openAccountModal(): Promise<void> {
    await this.loginButton.click();
  }

  async search(query: string): Promise<void> {
    await this.searchInput.fill(query);
    await this.searchInput.press('Enter');
  }

  getAddButtons(): Locator {
    return this.page.getByRole('button', { name: 'ADD', exact: true });
  }

  getProductCard(productName: string): Locator {
    return this.page
      .getByRole('article')
      .filter({
        has: this.page.getByRole('heading', { name: productName, exact: true }),
      })
      .first();
  }

  async openProductDetails(productName: string): Promise<void> {
    await this.getProductCard(productName).getByRole('heading', { name: productName, exact: true }).click();
  }
}
