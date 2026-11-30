import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPageAnalyticsSummary } from '../src/lib/pageAnalytics.js';
import { canRequestRefund } from '../src/lib/orderRules.js';
import { exportDatasets } from '../src/subsystems/marketplace/shared/data/exportDatasets.js';

describe('Analytics Honesty & Refund Eligibility', () => {
  it('returns 0 views and empty sessions when no localStorage events exist (no fabricated 323 baseline)', () => {
    const summary = getPageAnalyticsSummary(30);
    assert.strictEqual(summary.totalViews, 0);
    assert.strictEqual(summary.uniqueSessions, 0);
    assert.deepStrictEqual(summary.pages, []);
  });

  it('shows N/A margin in inventory export when marginPct is unmeasured (null)', () => {
    const inv = exportDatasets.find((d) => d.id === 'inventory');
    const rows = inv.toRows({
      topProducts: [{ name: 'QCU Lanyard', sold: 5, marginPct: null, revenue: 500, stockLabel: '10 left' }],
    });
    assert.strictEqual(rows[0][2], 'N/A');
  });

  it('prevents duplicate refund requests when an open or processed request exists or payment is REFUNDED', () => {
    assert.strictEqual(
      canRequestRefund({ orderStatus: 'COMPLETED', payment: { status: 'PAID' }, refundRequests: [] }),
      true
    );
    assert.strictEqual(
      canRequestRefund({
        orderStatus: 'COMPLETED',
        payment: { status: 'PAID' },
        refundRequests: [{ id: 'r1', status: 'SELLER_APPROVED' }],
      }),
      false
    );
    assert.strictEqual(
      canRequestRefund({
        orderStatus: 'COMPLETED',
        payment: { status: 'PARTIALLY_REFUNDED' },
        refundRequests: [{ id: 'r1', status: 'REJECTED' }],
      }),
      true
    );
    assert.strictEqual(
      canRequestRefund({
        orderStatus: 'COMPLETED',
        payment: { status: 'REFUNDED' },
        refundRequests: [],
      }),
      false
    );
  });
});
