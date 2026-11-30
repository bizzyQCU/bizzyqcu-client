import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ORDER_STATUS,
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS,
  PAYMENT_STATUS_LABELS,
  REFUND_STATUS,
  REFUND_STATUS_LABELS,
} from '../src/lib/constants.js';
import {
  canCancel,
  canConfirmReceived,
  canReportIssue,
  canRequestRefund,
  getCancelRestrictionReason,
  hasPerishableItems,
} from '../src/lib/orderRules.js';
import { categories } from '../src/subsystems/orders/pages/OrderPage/orderCategories.js';
import {
  closeLiveSyncChannel,
  emitLiveSync,
  subscribeLiveSync,
} from '../src/lib/liveSync.js';

describe('Order Integration Rules & Constants', () => {
  describe('Canonical status label maps', () => {
    it('provides display labels for every server OrderStatus', () => {
      for (const status of Object.values(ORDER_STATUS)) {
        assert.ok(ORDER_STATUS_LABELS[status], `Missing label for ${status}`);
      }
      assert.strictEqual(ORDER_STATUS_LABELS.PENDING_PAYMENT, 'Pending Payment');
      assert.strictEqual(ORDER_STATUS_LABELS.PENDING_CONFIRMATION, 'Pending Confirmation');
      assert.strictEqual(ORDER_STATUS_LABELS.PREPARING, 'Preparing');
      assert.strictEqual(ORDER_STATUS_LABELS.READY_FOR_PICKUP, 'Ready for Pickup');
      assert.strictEqual(ORDER_STATUS_LABELS.OUT_FOR_DELIVERY, 'Out for Delivery');
      assert.strictEqual(ORDER_STATUS_LABELS.COMPLETED, 'Completed');
      assert.strictEqual(ORDER_STATUS_LABELS.CANCELLED, 'Cancelled');
      assert.strictEqual(ORDER_STATUS_LABELS.REJECTED, 'Rejected');
      assert.strictEqual(ORDER_STATUS_LABELS.EXPIRED, 'Expired');
      assert.strictEqual(ORDER_STATUS_LABELS.FAILED, 'Failed');
    });

    it('provides display labels for every server PaymentStatus', () => {
      for (const paymentStatus of Object.values(PAYMENT_STATUS)) {
        assert.ok(PAYMENT_STATUS_LABELS[paymentStatus], `Missing label for ${paymentStatus}`);
      }
      assert.strictEqual(PAYMENT_STATUS_LABELS.EXPIRED, 'Expired');
      assert.strictEqual(PAYMENT_STATUS_LABELS.PARTIALLY_REFUNDED, 'Partially Refunded');
      assert.strictEqual(PAYMENT_STATUS_LABELS.REFUNDED, 'Refunded');
    });

    it('provides display labels for every server RefundStatus', () => {
      for (const refundStatus of Object.values(REFUND_STATUS)) {
        assert.ok(REFUND_STATUS_LABELS[refundStatus], `Missing label for ${refundStatus}`);
      }
    });
  });

  describe('Buyer order action guards (aligned with order.state.ts)', () => {
    it('allows buyer cancellation only on PENDING_PAYMENT or PENDING_CONFIRMATION when unpaid', () => {
      assert.strictEqual(
        canCancel({ rawStatus: 'PENDING_PAYMENT', paymentStatusRaw: 'PENDING' }),
        true
      );
      assert.strictEqual(
        canCancel({ orderStatus: 'PENDING_CONFIRMATION', payment: { status: 'PENDING' } }),
        true
      );
      assert.strictEqual(
        canCancel({ orderStatus: 'PENDING_CONFIRMATION', payment: { status: 'PAID' } }),
        false
      );
      assert.strictEqual(
        canCancel({ orderStatus: 'PREPARING', payment: { status: 'PENDING' } }),
        false
      );
      assert.strictEqual(
        canCancel({ orderStatus: 'READY_FOR_PICKUP', payment: { status: 'PENDING' } }),
        false
      );
      assert.strictEqual(
        canCancel({ orderStatus: 'OUT_FOR_DELIVERY', payment: { status: 'PAID' } }),
        false
      );
      assert.strictEqual(
        canCancel({ orderStatus: 'COMPLETED', payment: { status: 'PAID' } }),
        false
      );
    });

    it('blocks buyer cancellation for orders containing perishable Food & Beverages items', () => {
      const perishableOrderFromFlag = {
        orderStatus: 'PENDING_CONFIRMATION',
        payment: { status: 'PENDING' },
        hasPerishableItems: true,
      };
      assert.strictEqual(hasPerishableItems(perishableOrderFromFlag), true);
      assert.strictEqual(canCancel(perishableOrderFromFlag), false);
      assert.ok(getCancelRestrictionReason(perishableOrderFromFlag));

      const perishableOrderFromItems = {
        orderStatus: 'PENDING_PAYMENT',
        payment: { status: 'PENDING' },
        items: [
          {
            product: {
              name: 'Iced Coffee',
              category: { name: 'Food & Beverages', slug: 'food-beverages' },
            },
          },
        ],
      };
      assert.strictEqual(hasPerishableItems(perishableOrderFromItems), true);
      assert.strictEqual(canCancel(perishableOrderFromItems), false);
      assert.ok(getCancelRestrictionReason(perishableOrderFromItems));

      const nonPerishableOrder = {
        orderStatus: 'PENDING_CONFIRMATION',
        payment: { status: 'PENDING' },
        items: [
          {
            product: {
              name: 'QCU Lanyard',
              category: { name: 'Apparel & Uniforms', slug: 'apparel-uniforms' },
            },
          },
        ],
      };
      assert.strictEqual(hasPerishableItems(nonPerishableOrder), false);
      assert.strictEqual(canCancel(nonPerishableOrder), true);
      assert.strictEqual(getCancelRestrictionReason(nonPerishableOrder), null);
    });

    it('allows buyer receipt confirmation only when ready for pickup or out for delivery', () => {
      assert.strictEqual(canConfirmReceived({ orderStatus: 'READY_FOR_PICKUP' }), true);
      assert.strictEqual(canConfirmReceived({ orderStatus: 'OUT_FOR_DELIVERY' }), true);
      assert.strictEqual(canConfirmReceived({ orderStatus: 'PREPARING' }), false);
      assert.strictEqual(canConfirmReceived({ orderStatus: 'COMPLETED' }), false);
    });

    it('allows issue/refund reporting only for completed or paid orders', () => {
      assert.strictEqual(canReportIssue({ orderStatus: 'COMPLETED' }), true);
      assert.strictEqual(
        canReportIssue({ orderStatus: 'PREPARING', payment: { status: 'PAID' } }),
        true
      );
      assert.strictEqual(
        canReportIssue({ orderStatus: 'PENDING_CONFIRMATION', payment: { status: 'PENDING' } }),
        false
      );
      assert.strictEqual(
        canRequestRefund({ orderStatus: 'COMPLETED', refundRequested: false }),
        true
      );
      assert.strictEqual(
        canRequestRefund({ orderStatus: 'COMPLETED', refundRequested: true }),
        false
      );
      assert.strictEqual(
        canRequestRefund({
          orderStatus: 'COMPLETED',
          refundRequests: [{ id: 'r1', status: 'REQUESTED' }],
        }),
        false
      );
      assert.strictEqual(
        canRequestRefund({
          orderStatus: 'COMPLETED',
          payment: { status: 'REFUNDED' },
        }),
        false
      );
    });
  });

  describe('Buyer order category filters', () => {
    const byId = (id) => categories.find((c) => c.id === id);

    it('groups canonical server statuses into the expected buyer tabs', () => {
      assert.strictEqual(
        byId('topay').match({ rawStatus: 'PENDING_PAYMENT', paymentStatusRaw: 'PENDING' }),
        true
      );
      assert.strictEqual(
        byId('topay').match({ rawStatus: 'FAILED', paymentStatusRaw: 'FAILED' }),
        false
      );
      assert.strictEqual(
        byId('topay').match({ rawStatus: 'PENDING_CONFIRMATION', paymentStatusRaw: 'PAID' }),
        false
      );
      assert.strictEqual(
        byId('preparing').match({ rawStatus: 'PENDING_CONFIRMATION', paymentStatusRaw: 'PAID' }),
        true
      );
      assert.strictEqual(byId('preparing').match({ rawStatus: 'PREPARING' }), true);
      assert.strictEqual(byId('delivery').match({ rawStatus: 'READY_FOR_PICKUP' }), true);
      assert.strictEqual(byId('delivery').match({ rawStatus: 'OUT_FOR_DELIVERY' }), true);
      assert.strictEqual(byId('completed').match({ rawStatus: 'COMPLETED' }), true);
      assert.strictEqual(byId('cancelled').match({ rawStatus: 'CANCELLED' }), true);
      assert.strictEqual(byId('cancelled').match({ rawStatus: 'REJECTED' }), true);
      assert.strictEqual(byId('cancelled').match({ rawStatus: 'EXPIRED' }), true);
      assert.strictEqual(byId('cancelled').match({ rawStatus: 'FAILED' }), true);
      assert.strictEqual(byId('return').match({ paymentStatusRaw: 'REFUNDED' }), true);
      assert.strictEqual(byId('return').match({ paymentStatusRaw: 'PARTIALLY_REFUNDED' }), true);
      assert.strictEqual(byId('return').match({ hasRefundRequest: true }), true);
    });
  });

  describe('Live sync pub/sub', () => {
    it('delivers matching topic events and stops after unsubscribe', () => {
      const target = new EventTarget();
      const prevWindow = globalThis.window;
      const prevCustomEvent = globalThis.CustomEvent;

      globalThis.window = {
        dispatchEvent: (e) => target.dispatchEvent(e),
        addEventListener: (t, fn) => target.addEventListener(t, fn),
        removeEventListener: (t, fn) => target.removeEventListener(t, fn),
      };

      try {
        const seen = [];
        const unsub = subscribeLiveSync(['orders', 'messages'], (detail) => {
          seen.push(detail.topic);
        });

        emitLiveSync('products', { id: 'p1' });
        emitLiveSync('orders', { id: 'o1' });
        emitLiveSync('messages', { id: 'm1' });
        unsub();
        emitLiveSync('orders', { id: 'o2' });

        assert.deepStrictEqual(seen, ['orders', 'messages']);
      } finally {
        closeLiveSyncChannel();
        globalThis.window = prevWindow;
        globalThis.CustomEvent = prevCustomEvent;
      }
    });
  });
});

