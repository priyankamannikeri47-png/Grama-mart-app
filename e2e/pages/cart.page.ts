import { type Locator, type Page } from '@playwright/test';

export interface NewAddressInput {
  label?: string;
  houseNo: string;
  locality: string;
  pinCode: string;
}

/**
 * Page Object Model for the Grama Mart Cart & Checkout view.
 * Returns locators and performs user actions; assertions belong in spec files.
 */
export class CartPage {
  readonly heading: Locator;
  readonly emptyHeading: Locator;
  readonly browseGroceriesButton: Locator;
  readonly billDetailsHeading: Locator;
  readonly deliveryAddressHeading: Locator;
  readonly addAddressToggleButton: Locator;
  readonly addressLabelInput: Locator;
  readonly houseNoInput: Locator;
  readonly localityInput: Locator;
  readonly pinCodeInput: Locator;
  readonly saveAddressButton: Locator;
  readonly couponInput: Locator;
  readonly applyCouponButton: Locator;
  readonly removeCouponButton: Locator;
  readonly placeOrderButton: Locator;
  readonly backButton: Locator;

  constructor(protected readonly page: Page) {
    this.heading = page.getByRole('heading', { name: /My Cart/i });
    this.emptyHeading = page.getByRole('heading', { name: 'Your cart is empty', exact: true });
    this.browseGroceriesButton = page.getByRole('button', { name: 'Browse Groceries', exact: true });
    this.billDetailsHeading = page.getByRole('heading', { name: 'Bill Details', exact: true });
    this.deliveryAddressHeading = page.getByRole('heading', { name: 'Delivery Address', exact: true });
    this.addAddressToggleButton = page.getByRole('button', { name: /\+ Add New|Cancel/i });
    this.addressLabelInput = page.getByPlaceholder('Label (Home / Work)');
    this.houseNoInput = page.getByPlaceholder('House / Plot No.');
    this.localityInput = page.getByPlaceholder('Area / Locality');
    this.pinCodeInput = page.getByPlaceholder('PIN Code');
    this.saveAddressButton = page.getByRole('button', { name: 'Save Address', exact: true });
    this.couponInput = page.getByPlaceholder('e.g. VEG40, OIL25');
    this.applyCouponButton = page.getByRole('button', { name: 'Apply', exact: true });
    this.removeCouponButton = page.getByRole('button', { name: 'Remove', exact: true });
    this.placeOrderButton = page.getByRole('button', { name: /Place Order/i });
    this.backButton = page.getByRole('button', { name: 'Back to shopping', exact: true });
  }

  getDecreaseQtyButtons(): Locator {
    return this.page.getByRole('button', { name: 'Decrease quantity', exact: true });
  }

  getIncreaseQtyButtons(): Locator {
    return this.page.getByRole('button', { name: 'Increase quantity', exact: true });
  }

  getRemoveItemButtons(): Locator {
    return this.page.getByRole('button', { name: /^Remove .+/i });
  }

  getPaymentOption(method: 'UPI' | 'COD' | 'Card'): Locator {
    return this.page.getByRole('button', { name: method, exact: true });
  }

  async addNewAddress(input: NewAddressInput): Promise<void> {
    await this.page.getByRole('button', { name: '+ Add New', exact: true }).click();
    if (input.label) {
      await this.addressLabelInput.fill(input.label);
    }
    await this.houseNoInput.fill(input.houseNo);
    await this.localityInput.fill(input.locality);
    await this.pinCodeInput.fill(input.pinCode);
    await this.saveAddressButton.click();
  }

  async applyCoupon(code: string): Promise<void> {
    await this.couponInput.fill(code);
    await this.applyCouponButton.click();
  }

  async selectPayment(method: 'UPI' | 'COD' | 'Card'): Promise<void> {
    await this.getPaymentOption(method).click();
  }

  async placeOrder(): Promise<void> {
    await this.placeOrderButton.click();
  }
}
