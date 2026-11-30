import { isPerishableProduct } from "./categories.js";

export function isCartItemSelectable(item) {
  if (!item) return false;
  return (
    item.isAvailable !== false &&
    item.storeOpen !== false &&
    item.storeVerified !== false &&
    Number(item.stockQuantity ?? 0) > 0
  );
}

export function computeMaxCartQty(item) {
  if (!item) return 0;
  if (item.isAvailable === false || item.storeOpen === false || item.storeVerified === false) {
    return 0;
  }
  if (typeof item.stockQuantity === "number") {
    if (item.stockQuantity <= 0) return 0;
    return Math.min(99, item.stockQuantity);
  }
  return 99;
}

export function mapServerCartItems(serverItems = [], checkedMap = {}) {
  if (!Array.isArray(serverItems)) return [];
  return serverItems.map((ci) => {
    const product = ci.product || {};
    const store = product.store || {};
    const productAvailable =
      product.isAvailable !== false &&
      (!product.approvalStatus || product.approvalStatus === "VERIFIED");
    const storeVerified = !store.approvalStatus || store.approvalStatus === "VERIFIED";
    const storeOpen = store.isOpen !== false;
    const available = productAvailable && storeVerified && storeOpen;
    const rawStock = Number(product.stockQuantity ?? 0);
    const stockQty = available ? Math.max(0, rawStock) : 0;

    let unavailableReason = null;
    if (!storeVerified || !productAvailable) {
      unavailableReason = "unavailable";
    } else if (!storeOpen) {
      unavailableReason = "store_closed";
    } else if (stockQty <= 0) {
      unavailableReason = "out_of_stock";
    }

    const canSelect = available && stockQty > 0;
    const checked = canSelect
      ? checkedMap[ci.productId] !== undefined
        ? Boolean(checkedMap[ci.productId])
        : true
      : false;

    const imageUrls = Array.isArray(product.imageUrls)
      ? product.imageUrls.filter((u) => typeof u === "string" && u.trim())
      : typeof product.imageUrl === "string" && product.imageUrl.trim()
        ? [product.imageUrl.trim()]
        : [];

    return {
      id: ci.productId,
      cartItemId: ci.id,
      productId: ci.productId,
      storeId: store.id || product.storeId,
      storeName: store.name || "Campus Store",
      pickupLocation: store.pickupLocation || "Campus Pickup Counter",
      isPaymongoVerified: Boolean(store.sellerProfile?.isPaymongoVerified),
      storeOpen,
      storeVerified,
      title: product.name || "Campus Product",
      name: product.name || "Campus Product",
      description: product.description || "",
      meta: "",
      price: Number(product.price || 0),
      qty: Number(ci.quantity || 1),
      quantity: Number(ci.quantity || 1),
      stockQuantity: stockQty,
      isAvailable: available,
      unavailableReason,
      imageUrls,
      imageUrl: imageUrls[0] || null,
      category: product.category || null,
      isPerishable: isPerishableProduct(product),
      checked,
    };
  });
}

export function detectCartPriceChanges(previousItems = [], nextItems = []) {
  if (!Array.isArray(previousItems) || previousItems.length === 0) return [];
  const prevMap = new Map(
    previousItems.map((i) => [i.productId || i.id, Number(i.price || 0)])
  );
  const changes = [];
  for (const item of nextItems) {
    const key = item.productId || item.id;
    if (!prevMap.has(key)) continue;
    const oldPrice = prevMap.get(key);
    const newPrice = Number(item.price || 0);
    if (oldPrice > 0 && newPrice > 0 && Math.abs(oldPrice - newPrice) >= 0.01) {
      changes.push({
        productId: key,
        name: item.name || item.title || "Campus Product",
        oldPrice,
        newPrice,
      });
    }
  }
  return changes;
}
