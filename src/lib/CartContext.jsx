import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import useLiveSync from "../hooks/useLiveSync.js";
import { toast } from "../components/toast";
import { getErrorMessage } from "../lib/api-client.js";
import { emitLiveSync } from "./liveSync.js";
import {
  computeMaxCartQty,
  detectCartPriceChanges,
  isCartItemSelectable,
  mapServerCartItems,
} from "./cartHelpers.js";
import {
  getServerCart,
  addServerCartItem,
  updateServerCartItem,
  removeServerCartItem,
  clearServerCart,
} from "../subsystems/orders/api.js";

const CartContext = createContext(null);

const isChecked = (i) => isCartItemSelectable(i) && i.checked !== false;

function readCheckedMap(userId) {
  if (!userId) return {};
  try {
    const raw = sessionStorage.getItem(`bizzyqcu_cart_checked_${userId}`);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeCheckedMap(userId, map) {
  if (!userId) return;
  try {
    sessionStorage.setItem(`bizzyqcu_cart_checked_${userId}`, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function CartProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const canUseCart = Boolean(
    isAuthenticated && user?.id && (user.role === "BUYER" || user.role === "SELLER")
  );

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [priceChanges, setPriceChanges] = useState([]);
  const checkedMapRef = useRef({});
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const persistCheckedMap = useCallback(
    (nextMap) => {
      checkedMapRef.current = nextMap;
      writeCheckedMap(user?.id, nextMap);
    },
    [user?.id]
  );

  const dismissPriceChanges = useCallback(() => setPriceChanges([]), []);

  const refreshCart = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (!canUseCart) {
        setItems([]);
        setPriceChanges([]);
        setLoading(false);
        return [];
      }
      if (!silent && !background) setLoading(true);
      try {
        const res = await getServerCart();
        const serverCart = res?.data || res;
        const mapped = mapServerCartItems(serverCart?.items || [], checkedMapRef.current);
        const detected = detectCartPriceChanges(itemsRef.current, mapped);
        if (detected.length > 0) {
          setPriceChanges(detected);
        }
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
      setPriceChanges([]);
      return;
    }
    checkedMapRef.current = readCheckedMap(user?.id);
    refreshCart({ silent: true });
  }, [canUseCart, user?.id, refreshCart]);

  useLiveSync(
    () => refreshCart({ silent: true, background: true }),
    { topics: ["cart", "products", "orders"], intervalMs: 12000, enabled: canUseCart }
  );

  const add = useCallback(
    async (item) => {
      if (!canUseCart) {
        toast.info("Please sign in with a buyer account to add items to cart.");
        return false;
      }
      const productId = item.productId || item.id;
      const addQty = Math.max(1, Number(item.qty ?? item.quantity ?? 1));
      if (!productId) return false;

      if (item.storeOpen === false) {
        toast.warning(`${item.storeName || "This store"} is currently closed.`);
        return false;
      }
      if (item.isAvailable === false || item.storeVerified === false) {
        toast.warning(`${item.name || "This product"} is currently unavailable.`);
        return false;
      }

      const maxStock = computeMaxCartQty(item);
      if (maxStock <= 0) {
        toast.warning(`${item.name || "This product"} is currently out of stock.`);
        return false;
      }

      const existing = itemsRef.current.find((i) => i.productId === productId);
      const nextTotalQty = (existing ? existing.qty : 0) + addQty;
      if (nextTotalQty > maxStock) {
        toast.warning(`Only ${maxStock} available in stock.`);
        return false;
      }

      try {
        persistCheckedMap({ ...checkedMapRef.current, [productId]: true });
        await addServerCartItem(productId, addQty);
        await refreshCart({ silent: true, background: true });
        emitLiveSync("cart", { productId });
        return true;
      } catch (err) {
        toast.error(getErrorMessage(err, "Could not add item to cart."));
        return false;
      }
    },
    [canUseCart, persistCheckedMap, refreshCart]
  );

  const setQty = useCallback(
    async (id, qty) => {
      const target = itemsRef.current.find((i) => i.id === id || i.productId === id);
      if (!target) return;

      const maxStock = computeMaxCartQty(target);
      if (maxStock <= 0) {
        toast.warning(`${target.name || "This item"} is currently unavailable or out of stock.`);
        return;
      }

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

  const toggleSelected = useCallback(
    (id) => {
      setItems((prev) => {
        const nextCheckedMap = { ...checkedMapRef.current };
        const updated = prev.map((i) => {
          if (i.id === id || i.productId === id) {
            if (!isCartItemSelectable(i)) {
              nextCheckedMap[i.productId] = false;
              return { ...i, checked: false };
            }
            const next = !isChecked(i);
            nextCheckedMap[i.productId] = next;
            return { ...i, checked: next };
          }
          return i;
        });
        persistCheckedMap(nextCheckedMap);
        return updated;
      });
    },
    [persistCheckedMap]
  );

  const setAllSelected = useCallback(
    (on) => {
      setItems((prev) => {
        const nextCheckedMap = { ...checkedMapRef.current };
        const updated = prev.map((i) => {
          const selectable = isCartItemSelectable(i);
          const next = selectable ? Boolean(on) : false;
          nextCheckedMap[i.productId] = next;
          return { ...i, checked: next };
        });
        persistCheckedMap(nextCheckedMap);
        return updated;
      });
    },
    [persistCheckedMap]
  );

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
    persistCheckedMap({});
    try {
      await clearServerCart();
      emitLiveSync("cart");
    } catch (err) {
      setItems(previousItems);
      toast.error(getErrorMessage(err, "Could not clear cart."));
    }
  }, [persistCheckedMap]);

  const value = useMemo(() => {
    const selectableItems = items.filter(isCartItemSelectable);
    const selected = selectableItems.filter(isChecked);
    const getItemQty = (i) => i.qty ?? i.quantity ?? 1;
    const count = items.reduce((s, i) => s + getItemQty(i), 0);
    const selectedCount = selected.reduce((s, i) => s + getItemQty(i), 0);
    const selectedTotal = selected.reduce(
      (s, i) => s + (Number(i.price) || 0) * getItemQty(i),
      0
    );
    const allSelected =
      selectableItems.length > 0 && selectableItems.every((i) => i.checked !== false);

    return {
      items,
      loading,
      priceChanges,
      dismissPriceChanges,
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
    priceChanges,
    dismissPriceChanges,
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
