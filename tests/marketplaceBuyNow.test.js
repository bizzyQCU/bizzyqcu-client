import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildBuyNowCheckoutState,
  clampPurchaseQuantity,
} from "../src/subsystems/orders/components/MarketPage/marketplaceHelpers.js";

describe("Marketplace Buy Now Helpers", () => {
  describe("clampPurchaseQuantity", () => {
    it("keeps valid integer quantities within stock bounds", () => {
      assert.strictEqual(clampPurchaseQuantity(3, 10), 3);
      assert.strictEqual(clampPurchaseQuantity("5", 10), 5);
    });

    it("clamps quantities above available stock and caps at 99", () => {
      assert.strictEqual(clampPurchaseQuantity(15, 7), 7);
      assert.strictEqual(clampPurchaseQuantity(150, 200), 99);
    });

    it("clamps invalid, zero, or negative quantities to 1 when stock is available", () => {
      assert.strictEqual(clampPurchaseQuantity(0, 5), 1);
      assert.strictEqual(clampPurchaseQuantity(-4, 5), 1);
      assert.strictEqual(clampPurchaseQuantity("abc", 5), 1);
      assert.strictEqual(clampPurchaseQuantity(undefined, undefined), 1);
      assert.strictEqual(clampPurchaseQuantity(120, null), 99);
    });

    it("returns 0 when stockQuantity is 0 or negative", () => {
      assert.strictEqual(clampPurchaseQuantity(1, 0), 0);
      assert.strictEqual(clampPurchaseQuantity(3, -2), 0);
    });
  });

  describe("buildBuyNowCheckoutState", () => {
    it("builds a single-item checkout state payload with clamped quantity and store metadata", () => {
      const product = {
        id: "prod-1",
        storeId: "store-1",
        name: "Inestwist",
        description: "Crispy campus snack",
        price: "56.00",
        stockQuantity: 4,
        isAvailable: true,
        imageUrls: ["/uploads/a.jpg", "", null, "/uploads/b.jpg"],
        store: {
          id: "store-1",
          name: "Enkavro",
          pickupLocation: "Belmonte Hall Booth 2",
          isOpen: true,
          approvalStatus: "VERIFIED",
          sellerProfile: { isPaymongoVerified: true },
        },
      };

      const state = buildBuyNowCheckoutState(product, {
        quantity: 6,
        from: "/marketplace?category=Food",
      });

      assert.strictEqual(state.storeId, "store-1");
      assert.strictEqual(state.from, "/marketplace?category=Food");
      assert.strictEqual(state.items.length, 1);
      assert.deepStrictEqual(state.items[0], {
        id: "prod-1",
        productId: "prod-1",
        storeId: "store-1",
        storeName: "Enkavro",
        pickupLocation: "Belmonte Hall Booth 2",
        isPaymongoVerified: true,
        storeOpen: true,
        storeVerified: true,
        isAvailable: true,
        name: "Inestwist",
        description: "Crispy campus snack",
        price: 56,
        quantity: 4,
        stockQuantity: 4,
        imageUrls: ["/uploads/a.jpg", "/uploads/b.jpg"],
        imageUrl: "/uploads/a.jpg",
      });
    });

    it("applies safe defaults and omits isPaymongoVerified when not a boolean", () => {
      const product = {
        id: "prod-2",
        name: "QCU Lanyard",
        price: 75,
        stockQuantity: 10,
        store: {
          id: "store-2",
          isOpen: false,
          approvalStatus: "PENDING",
        },
      };

      const state = buildBuyNowCheckoutState(product);

      assert.strictEqual("isPaymongoVerified" in state.items[0], false);
      assert.strictEqual(state.items[0].storeName, "Campus Store");
      assert.strictEqual(state.items[0].pickupLocation, "Campus Pickup Counter");
      assert.strictEqual(state.items[0].storeOpen, false);
      assert.strictEqual(state.items[0].storeVerified, false);
      assert.strictEqual(state.items[0].quantity, 1);
      assert.deepStrictEqual(state.items[0].imageUrls, []);
      assert.strictEqual(state.items[0].imageUrl, null);
      assert.strictEqual(state.from, "/marketplace");
    });
  });
});
