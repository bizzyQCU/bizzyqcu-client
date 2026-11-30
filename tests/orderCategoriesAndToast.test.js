import { describe, it } from 'node:test';
import assert from 'node:assert';
import { categories } from '../src/subsystems/orders/pages/OrderPage/orderCategories.js';
import { getToastDedupeKey } from '../src/components/toast/toastDedupe.js';
import { canConfirmReceived } from '../src/lib/orderRules.js';

describe('Order categories, confirm receipt, and toast deduplication', () => {
  it('routes terminal FAILED orders to Cancelled instead of To Pay', () => {
    const toPay = categories.find((c) => c.id === 'topay');
    const cancelled = categories.find((c) => c.id === 'cancelled');

    const failedOrder = {
      rawStatus: 'FAILED',
      orderStatus: 'FAILED',
      paymentStatusRaw: 'FAILED',
      status: 'Failed',
    };
    const pendingPayOrder = {
      rawStatus: 'PENDING_PAYMENT',
      orderStatus: 'PENDING_PAYMENT',
      paymentStatusRaw: 'PENDING',
      status: 'Pending Payment',
    };

    assert.strictEqual(toPay.match(failedOrder), false);
    assert.strictEqual(cancelled.match(failedOrder), true);
    assert.strictEqual(toPay.match(pendingPayOrder), true);
    assert.strictEqual(cancelled.match(pendingPayOrder), false);
  });

  it('allows buyer receipt confirmation only when Ready for Pickup or Out for Delivery', () => {
    assert.strictEqual(canConfirmReceived({ rawStatus: 'READY_FOR_PICKUP' }), true);
    assert.strictEqual(canConfirmReceived({ rawStatus: 'OUT_FOR_DELIVERY' }), true);
    assert.strictEqual(canConfirmReceived({ rawStatus: 'PREPARING' }), false);
    assert.strictEqual(canConfirmReceived({ rawStatus: 'COMPLETED' }), false);
    assert.strictEqual(canConfirmReceived({ rawStatus: 'PENDING_CONFIRMATION' }), false);
  });

  it('produces identical dedupe keys for matching toast headers and content', () => {
    const k1 = getToastDedupeKey('error', 'Validation', ' Item out of stock ', '');
    const k2 = getToastDedupeKey('error', 'Validation', 'Item out of stock', undefined);
    const k3 = getToastDedupeKey('info', 'Validation', 'Item out of stock', '');
    const kFn = getToastDedupeKey('info', 'Custom', () => null, '');

    assert.strictEqual(k1, k2);
    assert.notStrictEqual(k1, k3);
    assert.strictEqual(kFn, null);
  });
});
