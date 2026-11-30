import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMaxCartQty,
  detectCartPriceChanges,
  isCartItemSelectable,
  mapServerCartItems,
} from '../src/lib/cartHelpers.js';

describe('Cart & Live Inventory Guards', () => {
  describe('computeMaxCartQty', () => {
    it('returns 0 when stockQuantity is 0 or product/store is unavailable', () => {
      assert.strictEqual(computeMaxCartQty({ stockQuantity: 0, isAvailable: true, storeOpen: true }), 0);
      assert.strictEqual(computeMaxCartQty({ stockQuantity: 10, isAvailable: false, storeOpen: true }), 0);
      assert.strictEqual(computeMaxCartQty({ stockQuantity: 10, isAvailable: true, storeOpen: false }), 0);
      assert.strictEqual(computeMaxCartQty({ stockQuantity: 10, isAvailable: true, storeVerified: false }), 0);
    });

    it('clamps positive stockQuantity between 1 and 99', () => {
      assert.strictEqual(computeMaxCartQty({ stockQuantity: 4, isAvailable: true, storeOpen: true }), 4);
      assert.strictEqual(computeMaxCartQty({ stockQuantity: 150, isAvailable: true, storeOpen: true }), 99);
    });
  });

  describe('mapServerCartItems', () => {
    it('flags unavailable, closed-store, and out-of-stock items and unchecks them', () => {
      const mapped = mapServerCartItems(
        [
          {
            id: 'ci-1',
            productId: 'p-1',
            quantity: 2,
            product: {
              name: 'Org Lanyard',
              price: 85,
              stockQuantity: 12,
              isAvailable: true,
              approvalStatus: 'VERIFIED',
              store: {
                id: 's-1',
                name: 'CS Org',
                isOpen: true,
                approvalStatus: 'VERIFIED',
                sellerProfile: { isPaymongoVerified: true },
              },
            },
          },
          {
            id: 'ci-2',
            productId: 'p-2',
            quantity: 1,
            product: {
              name: 'Closed Store Mug',
              price: 120,
              stockQuantity: 5,
              isAvailable: true,
              approvalStatus: 'VERIFIED',
              store: {
                id: 's-2',
                name: 'Closed Shop',
                isOpen: false,
                approvalStatus: 'VERIFIED',
                sellerProfile: { isPaymongoVerified: false },
              },
            },
          },
          {
            id: 'ci-3',
            productId: 'p-3',
            quantity: 1,
            product: {
              name: 'Paused Pen',
              price: 30,
              stockQuantity: 8,
              isAvailable: false,
              approvalStatus: 'VERIFIED',
              store: { id: 's-1', name: 'CS Org', isOpen: true, approvalStatus: 'VERIFIED' },
            },
          },
          {
            id: 'ci-4',
            productId: 'p-4',
            quantity: 1,
            product: {
              name: 'Sold Out Pin',
              price: 45,
              stockQuantity: 0,
              isAvailable: true,
              approvalStatus: 'VERIFIED',
              store: { id: 's-1', name: 'CS Org', isOpen: true, approvalStatus: 'VERIFIED' },
            },
          },
        ],
        { 'p-1': true, 'p-2': true, 'p-3': true, 'p-4': true }
      );

      assert.strictEqual(mapped[0].checked, true);
      assert.strictEqual(mapped[0].isPaymongoVerified, true);
      assert.strictEqual(mapped[0].unavailableReason, null);
      assert.strictEqual(isCartItemSelectable(mapped[0]), true);

      assert.strictEqual(mapped[1].checked, false);
      assert.strictEqual(mapped[1].unavailableReason, 'store_closed');
      assert.strictEqual(mapped[1].stockQuantity, 0);
      assert.strictEqual(isCartItemSelectable(mapped[1]), false);

      assert.strictEqual(mapped[2].checked, false);
      assert.strictEqual(mapped[2].unavailableReason, 'unavailable');
      assert.strictEqual(isCartItemSelectable(mapped[2]), false);

      assert.strictEqual(mapped[3].checked, false);
      assert.strictEqual(mapped[3].unavailableReason, 'out_of_stock');
      assert.strictEqual(isCartItemSelectable(mapped[3]), false);
    });

    it('preserves all seller imageUrls on mapped cart items and defaults empty arrays', () => {
      const mapped = mapServerCartItems([
        {
          id: 'ci-img-1',
          productId: 'p-img-1',
          quantity: 1,
          product: {
            name: 'Three Photo Tee',
            price: 250,
            stockQuantity: 5,
            isAvailable: true,
            approvalStatus: 'VERIFIED',
            imageUrls: [
              'https://cdn.example.com/1.jpg',
              'https://cdn.example.com/2.jpg',
              'https://cdn.example.com/3.jpg',
            ],
            store: { id: 's-1', name: 'Org Shop', isOpen: true, approvalStatus: 'VERIFIED' },
          },
        },
        {
          id: 'ci-img-2',
          productId: 'p-img-2',
          quantity: 1,
          product: {
            name: 'No Photo Sticker',
            price: 20,
            stockQuantity: 10,
            isAvailable: true,
            approvalStatus: 'VERIFIED',
            store: { id: 's-1', name: 'Org Shop', isOpen: true, approvalStatus: 'VERIFIED' },
          },
        },
      ]);

      assert.deepStrictEqual(mapped[0].imageUrls, [
        'https://cdn.example.com/1.jpg',
        'https://cdn.example.com/2.jpg',
        'https://cdn.example.com/3.jpg',
      ]);
      assert.strictEqual(mapped[0].imageUrl, 'https://cdn.example.com/1.jpg');
      assert.deepStrictEqual(mapped[1].imageUrls, []);
      assert.strictEqual(mapped[1].imageUrl, null);
    });
  });

  describe('detectCartPriceChanges', () => {
    it('detects price changes for matching productIds', () => {
      const changes = detectCartPriceChanges(
        [{ productId: 'p-1', name: 'Hoodie', price: 350 }],
        [{ productId: 'p-1', name: 'Hoodie', price: 399 }]
      );
      assert.deepStrictEqual(changes, [
        { productId: 'p-1', name: 'Hoodie', oldPrice: 350, newPrice: 399 },
      ]);
    });
  });
});
