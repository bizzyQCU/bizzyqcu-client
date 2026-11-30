/**
 * Clamps a buyer-selected purchase quantity against available stock (1..99),
 * or returns 0 when the item is explicitly out of stock.
 *
 * @param {number|string} quantity
 * @param {number|null|undefined} stockQuantity
 * @returns {number}
 */
export function clampPurchaseQuantity(quantity, stockQuantity) {
  if (typeof stockQuantity === "number" && stockQuantity <= 0) {
    return 0;
  }

  const max =
    typeof stockQuantity === "number" && stockQuantity > 0
      ? Math.min(Math.floor(stockQuantity), 99)
      : 99;

  const parsed = Number.parseInt(quantity, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }

  return Math.min(parsed, max);
}

/**
 * Builds the navigation state object expected by CheckoutPage for a single-product Buy Now flow.
 *
 * @param {object} product
 * @param {{ quantity?: number, from?: string }} [options]
 * @returns {{ items: object[], storeId: string|undefined, from: string }}
 */
export function buildBuyNowCheckoutState(
  product,
  { quantity = 1, from = "/marketplace" } = {}
) {
  const storeId = product?.storeId || product?.store?.id;
  const isPaymongoVerified = product?.store?.sellerProfile?.isPaymongoVerified;
  const imageUrls = Array.isArray(product?.imageUrls)
    ? product.imageUrls.filter(Boolean)
    : [];
  const safeQuantity = clampPurchaseQuantity(quantity, product?.stockQuantity);

  return {
    items: [
      {
        id: product?.id,
        productId: product?.id,
        storeId,
        storeName: product?.store?.name || "Campus Store",
        pickupLocation: product?.store?.pickupLocation || "Campus Pickup Counter",
        ...(typeof isPaymongoVerified === "boolean"
          ? { isPaymongoVerified }
          : {}),
        storeOpen: product?.store?.isOpen !== false,
        storeVerified:
          !product?.store?.approvalStatus ||
          product.store.approvalStatus === "VERIFIED",
        isAvailable: product?.isAvailable !== false,
        name: product?.name,
        description: product?.description || "",
        price: Number(product?.price) || 0,
        quantity: safeQuantity,
        stockQuantity: product?.stockQuantity,
        imageUrls,
        imageUrl: imageUrls[0] || null,
      },
    ],
    storeId,
    from,
  };
}
