import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import useLiveSync from "../hooks/useLiveSync.js";
import { toast } from "../components/toast";
import { getErrorMessage } from "../lib/api-client.js";
import { emitLiveSync } from "./liveSync.js";
import {
  getServerCart,
  addServerCartItem,
  updateServerCartItem,
  removeServerCartItem,
  clearServerCart,
} from "../subsystems/orders/api.js";

const CartContext = createContext(null);

const isChecked = (i) => i.checked !== false;

function mapServerCartItems(serverItems = [], checkedMap = {}) {
  if (!Array.isArray(serverItems)) return [];
  return serverItems.map((ci) => {
    const product = ci.product || {};
    const store = product.store || {};
    const available =
      product.isAvailable !== false &&
      product.approvalStatus === "VERIFIED" &&
      store.approvalStatus === "VERIFIED" &&
      store.isOpen !== false;
    const stockQty = available ? Number(product.stockQuantity ?? 0) : 0;

    return {
      id: ci.productId,
      cartItemId: ci.id,
      productId: ci.productId,
      storeId: store.id || product.storeId,
      storeName: store.name || "Campus Store",
      pickupLocation: store.pickupLocation || "Campus Pickup Counter",
      storeOpen: store.isOpen !== false,
      title: product.name || "Campus Product",
      name: product.name || "Campus Product",
      meta: "",
      price: Number(product.price || 0),
      qty: Number(ci.quantity || 1),
      quantity: Number(ci.quantity || 1),
      stockQuantity: stockQty,
      isAvailable: available,
      imageUrl: product.imageUrls?.[0] || null,
      checked: checkedMap[ci.productId] !== undefined ? checkedMap[ci.productId] : true,
    };
  });
}

export function CartProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const canUseCart = Boolean(
    isAuthenticated && user?.id && (user.role === "BUYER" || user.role === "SELLER")
  );

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const checkedMapRef = useRef({});

  const refreshCart = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (!canUseCart) {
        setItems([]);
        setLoading(false);
        return [];
      }
      if (!silent && !background) setLoading(true);
      try {
        const res = await getServerCart();
        const serverCart = res?.data || res;
        const mapped = mapServerCartItems(serverCart?.items || [], checkedMapRef.current);
        setItems(mapped);
        return mapped;
      } catch (err) {
        if (!background && !silent) {
          toast.error(getErrorMessage(err, "Unable to load your cart."));
        }
        return [];
      } finally {
        if (!silent && !background) setLoading(false);
      }
    },
    [canUseCart]
  );

  useEffect(() => {
    if (!canUseCart) {
      checkedMapRef.current = {};
      setItems([]);
      return;
    }
    refreshCart({ silent: true });
  }, [canUseCart, refreshCart]);

  useLiveSync(
    () => refreshCart({ silent: true, background: true }),
    { topics: ["cart", "products", "orders"], intervalMs: 12000, enabled: canUseCart }
  );

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const add = useCallback(
    async (item) => {
      if (!canUseCart) {
        toast.info("Please sign in with a buyer account to add items to cart.");
        return false;
      }
      const productId = item.productId || item.id;
      const addQty = Math.max(1, Number(item.qty ?? item.quantity ?? 1));
      if (!productId) return false;

      if (typeof item.stockQuantity === "number" && item.stockQuantity <= 0) {
        toast.warning(`${item.name || "This product"} is currently out of stock.`);
        return false;
      }

      const existing = itemsRef.current.find((i) => i.productId === productId);
      const maxStock =
        typeof item.stockQuantity === "number" && item.stockQuantity > 0
          ? Math.min(99, item.stockQuantity)
          : 99;
      if (existing && existing.qty + addQty > maxStock) {
        toast.warning(`Only ${maxStock} available in stock.`);
        return false;
      }

      try {
        checkedMapRef.current[productId] = true;
        await addServerCartItem(productId, addQty);
        await refreshCart({ silent: true, background: true });
        emitLiveSync("cart", { productId });
        return true;
      } catch (err) {
        toast.error(getErrorMessage(err, "Could not add item to cart."));
        return false;
      }
    },
    [canUseCart, refreshCart]
  );

  const setQty = useCallback(
    async (id, qty) => {
      const target = itemsRef.current.find((i) => i.id === id || i.productId === id);
      if (!target) return;

      const maxStock =
        typeof target.stockQuantity === "number" && target.stockQuantity > 0
          ? Math.min(99, target.stockQuantity)
          : 99;
      const clamped = Math.max(1, Math.min(maxStock, Number(qty) || 1));
      if (qty > maxStock) {
        toast.warning(`Maximum available quantity is ${maxStock}.`);
      }
      if (clamped === target.qty) return;

      const previousItems = itemsRef.current;
      setItems((prev) =>
        prev.map((i) =>
          i.id === target.id ? { ...i, qty: clamped, quantity: clamped } : i
        )
      );

      try {
        if (target.cartItemId) {
          await updateServerCartItem(target.cartItemId, clamped);
          await refreshCart({ silent: true, background: true });
          emitLiveSync("cart", { productId: target.productId });
        }
      } catch (err) {
        setItems(previousItems);
        toast.error(getErrorMessage(err, "Could not update cart quantity."));
      }
    },
    [refreshCart]
  );

  const toggleSelected = useCallback((id) => {
    setItems((prev) =>
      prev.map((i) => {
        if (i.id === id || i.productId === id) {
          const next = !isChecked(i);
          checkedMapRef.current[i.productId] = next;
          return { ...i, checked: next };
        }
        return i;
      })
    );
  }, []);

  const setAllSelected = useCallback((on) => {
    setItems((prev) =>
      prev.map((i) => {
        checkedMapRef.current[i.productId] = Boolean(on);
        return { ...i, checked: Boolean(on) };
      })
    );
  }, []);

  const remove = useCallback(
    async (id) => {
      const target = itemsRef.current.find((i) => i.id === id || i.productId === id);
      if (!target) return;
      const previousItems = itemsRef.current;
      setItems((prev) => prev.filter((i) => i.id !== target.id));

      try {
        if (target.cartItemId) {
          await removeServerCartItem(target.cartItemId);
          emitLiveSync("cart", { productId: target.productId });
        }
      } catch (err) {
        setItems(previousItems);
        toast.error(getErrorMessage(err, "Could not remove item from cart."));
      }
    },
    []
  );

  const removeSelected = useCallback(async () => {
    const targets = itemsRef.current.filter(isChecked);
    if (targets.length === 0) return;
    const previousItems = itemsRef.current;
    setItems((prev) => prev.filter((i) => !isChecked(i)));

    try {
      await Promise.all(
        targets
          .filter((t) => t.cartItemId)
          .map((t) => removeServerCartItem(t.cartItemId))
      );
      await refreshCart({ silent: true, background: true });
      emitLiveSync("cart");
    } catch (err) {
      setItems(previousItems);
      toast.error(getErrorMessage(err, "Could not remove selected items."));
    }
  }, [refreshCart]);

  const clearCheckedOut = useCallback(
    async (checkedOutItems) => {
      if (Array.isArray(checkedOutItems) && checkedOutItems.length > 0) {
        const productIds = new Set(
          checkedOutItems.flatMap((i) => [i.id, i.productId].filter(Boolean))
        );
        const directCartItemIds = new Set(
          checkedOutItems.map((i) => i.cartItemId).filter(Boolean)
        );
        const matchingFromState = itemsRef.current
          .filter((i) => productIds.has(i.id) || productIds.has(i.productId))
          .map((i) => i.cartItemId)
          .filter(Boolean);
        const allIdsToDelete = Array.from(new Set([...directCartItemIds, ...matchingFromState]));

        setItems((prev) =>
          prev.filter((i) => !productIds.has(i.id) && !productIds.has(i.productId))
        );

        await Promise.allSettled(
          allIdsToDelete.map((cid) => removeServerCartItem(cid))
        );
        await refreshCart({ silent: true, background: true });
        emitLiveSync("cart");
      } else {
        await removeSelected();
      }
    },
    [refreshCart, removeSelected]
  );

  const clear = useCallback(async () => {
    const previousItems = itemsRef.current;
    setItems([]);
    checkedMapRef.current = {};
    try {
      await clearServerCart();
      emitLiveSync("cart");
    } catch (err) {
      setItems(previousItems);
      toast.error(getErrorMessage(err, "Could not clear cart."));
    }
  }, []);

  const value = useMemo(() => {
    const selected = items.filter(isChecked);
    const getItemQty = (i) => i.qty ?? i.quantity ?? 1;
    const count = items.reduce((s, i) => s + getItemQty(i), 0);
    const selectedCount = selected.reduce((s, i) => s + getItemQty(i), 0);
    const selectedTotal = selected.reduce(
      (s, i) => s + (Number(i.price) || 0) * getItemQty(i),
      0
    );
    const allSelected = items.length > 0 && items.every(isChecked);

    return {
      items,
      loading,
      count,
      allSelected,
      selected,
      selectedCount,
      selectedTotal,
      refreshCart,
      add,
      setQty,
      remove,
      removeSelected,
      clearCheckedOut,
      clear,
      toggleSelected,
      setAllSelected,
      isChecked,
    };
  }, [
    items,
    loading,
    refreshCart,
    add,
    setQty,
    remove,
    removeSelected,
    clearCheckedOut,
    clear,
    toggleSelected,
    setAllSelected,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
