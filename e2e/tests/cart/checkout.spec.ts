import { test, expect } from '../../fixtures/grama-mart.fixture';

test.describe('Cart & Checkout Flow', () => {
  test('manages quantities, removes items, and handles invalid/valid coupons', async ({ appPage, cartPage, page }) => {
    await appPage.goto();
    const milkCard = appPage.getProductCard('Amul Taaza Toned Fresh Milk');

    await test.step('add item and increase quantity to meet coupon minimum', async () => {
      await milkCard.getByRole('button', { name: 'ADD', exact: true }).click();
      await expect(appPage.cartButton).toContainText('1 item');
      await appPage.cartButton.click();
      await expect(cartPage.heading).toBeVisible();
      await expect(cartPage.billDetailsHeading).toBeVisible();

      // Increase from 1 to 4 (4 × ₹28 = ₹112 >= DAIRY20 minOrder ₹99)
      const incBtn = cartPage.getIncreaseQtyButtons().first();
      await incBtn.click();
      await incBtn.click();
      await incBtn.click();
      await expect(cartPage.heading).toContainText('4 items');
    });

    await test.step('reject invalid coupon code', async () => {
      await cartPage.applyCoupon('INVALID99');
      await expect(page.getByRole('status')).toContainText(/Invalid coupon/i);
    });

    await test.step('apply valid coupon DAIRY20 and verify discount row', async () => {
      await cartPage.applyCoupon('DAIRY20');
      await expect(page.getByText(/Applied DAIRY20/i)).toBeVisible();
      await expect(page.getByText('Coupon discount')).toBeVisible();
    });

    await test.step('decrease quantity and remove item back to empty state', async () => {
      await cartPage.getDecreaseQtyButtons().first().click();
      await expect(cartPage.heading).toContainText('3 items');
      await cartPage.getRemoveItemButtons().first().click();
      await expect(cartPage.emptyHeading).toBeVisible();
    });
  });

  test('completes full checkout with new address, payment selection, order placement, and reload persistence @smoke', async ({
    appPage,
    cartPage,
    page,
  }) => {
    await appPage.goto();

    await appPage.getProductCard('Amul Taaza Toned Fresh Milk').getByRole('button', { name: 'ADD', exact: true }).click();
    await appPage.cartButton.click();
    await expect(cartPage.billDetailsHeading).toBeVisible();

    await test.step('add and select a new delivery address', async () => {
      await cartPage.addNewAddress({
        label: 'QA Home',
        houseNo: 'Flat 204, Lakeview',
        locality: 'College Road',
        pinCode: '591307',
      });
      await expect(page.getByText('QA Home', { exact: true })).toBeVisible();
      await expect(page.getByText(/Flat 204, Lakeview/i)).toBeVisible();
    });

    await test.step('cycle through UPI, COD, and Card payment options', async () => {
      await cartPage.selectPayment('UPI');
      await cartPage.selectPayment('COD');
      await cartPage.selectPayment('Card');
      await expect(cartPage.getPaymentOption('Card')).toBeVisible();
    });

    await test.step('place order and verify it appears in My Orders', async () => {
      await expect(cartPage.placeOrderButton).toBeVisible();
      await cartPage.placeOrder();
      await expect(page.getByText(/Card/i).first()).toBeVisible();
      await expect(page.getByText('Placed', { exact: true }).first()).toBeVisible();
      await expect(page.getByText(/Amul Taaza Toned Fresh Milk \(1\)/i)).toBeVisible();
    });

    await test.step('reload page and confirm order persists in localStorage', async () => {
      await page.reload();
      await expect(appPage.cartButton).toContainText('My Cart');
      if (await appPage.mobileNav.isVisible()) {
        await appPage.navigateMobileBottomNav('My Orders');
      } else {
        await appPage.navigateTopLink('My Orders');
      }
      await expect(page.getByText(/Amul Taaza Toned Fresh Milk \(1\)/i)).toBeVisible();
      await expect(page.getByText('Placed', { exact: true }).first()).toBeVisible();
    });
  });
});
