import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { toast } from "../components/toast";

const CartContext = createContext(null);

const isChecked = (i) => i.checked !== false;

function readStoredCart(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const storageKey = isAuthenticated && user?.id ? `bizzyqcu_cart_${user.id}` : null;
  const [cartState, setCartState] = useState(() => ({
    key: storageKey,
    items: storageKey ? readStoredCart(storageKey) : [],
  }));
  const items = !storageKey
    ? []
    : cartState.key === storageKey
      ? cartState.items
      : readStoredCart(storageKey);

  useEffect(() => {
    if (cartState.key !== storageKey) {
      setCartState({
        key: storageKey,
        items: storageKey ? readStoredCart(storageKey) : [],
      });
    }
  }, [storageKey, cartState.key]);

  useEffect(() => {
    if (!storageKey || cartState.key !== storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(cartState.items));
    } catch {
      // ignore storage quota errors
    }
  }, [storageKey, cartState]);

  const setItems = (updater) => {
    if (!storageKey) return;
    setCartState((prev) => {
      const baseItems = prev.key === storageKey ? prev.items : readStoredCart(storageKey);
      const nextItems = typeof updater === "function" ? updater(baseItems) : updater;
      return { key: storageKey, items: nextItems };
    });
  };

  const value = useMemo(() => {
    const selected = items.filter(isChecked);
    const getItemQty = (i) => i.qty ?? i.quantity ?? 1;
    const count = items.reduce((s, i) => s + getItemQty(i), 0);
    const selectedCount = selected.reduce((s, i) => s + getItemQty(i), 0);
    const selectedTotal = selected.reduce((s, i) => s + (Number(i.price) || 0) * getItemQty(i), 0);
    const allSelected = items.length > 0 && items.every(isChecked);

    // Adding the same product again raises its quantity instead of adding a new line.
    const add = (item) => {
      if (!isAuthenticated || !storageKey) return false;
      setItems((prev) => {
        const itemId = item.id || item.productId;
        const addQty = item.qty ?? item.quantity ?? 1;
        const maxStock =
          typeof item.stockQuantity === "number" && item.stockQuantity > 0
            ? Math.min(99, item.stockQuantity)
            : 99;
        const found = prev.find((i) => (i.id || i.productId) === itemId);
        if (found) {
          const prevStock =
            typeof found.stockQuantity === "number" && found.stockQuantity > 0
              ? Math.min(99, found.stockQuantity)
              : maxStock;
          const rawQty = getItemQty(found) + addQty;
          const newQty = Math.min(prevStock, rawQty);
          if (rawQty > prevStock) {
            toast.warning(`Only ${prevStock} available in stock.`);
          }
          return prev.map((i) =>
            (i.id || i.productId) === itemId
              ? {
                  ...i,
                  ...item,
                  id: itemId,
                  productId: item.productId || itemId,
                  qty: newQty,
                  quantity: newQty,
                  checked: true,
                }
              : i
          );
        }
        const initialQty = Math.max(1, Math.min(maxStock, addQty));
        return [
          ...prev,
          {
            ...item,
            id: itemId,
            productId: item.productId || itemId,
            qty: initialQty,
            quantity: initialQty,
            checked: true,
          },
        ];
      });
      return true;
    };

    const setQty = (id, qty) => {
      let cappedTo = null;
      setItems((prev) =>
        prev.map((i) => {
          if ((i.id || i.productId) === id) {
            const maxStock =
              typeof i.stockQuantity === "number" && i.stockQuantity > 0
                ? Math.min(99, i.stockQuantity)
                : 99;
            const clamped = Math.max(1, Math.min(maxStock, qty));
            if (qty > maxStock) cappedTo = maxStock;
            return { ...i, qty: clamped, quantity: clamped };
          }
          return i;
        })
      );
      if (cappedTo !== null) {
        toast.warning(`Maximum available quantity is ${cappedTo}.`);
      }
    };

    const toggleSelected = (id) =>
      setItems((prev) =>
        prev.map((i) =>
          (i.id || i.productId) === id ? { ...i, checked: !isChecked(i) } : i
        )
      );

    const setAllSelected = (on) =>
      setItems((prev) => prev.map((i) => ({ ...i, checked: on })));

    const remove = (id) =>
      setItems((prev) => prev.filter((i) => (i.id || i.productId) !== id));

    const removeSelected = () => setItems((prev) => prev.filter((i) => !isChecked(i)));

    const clearCheckedOut = (checkedOutItems) => {
      if (Array.isArray(checkedOutItems) && checkedOutItems.length > 0) {
        const checkedOutIds = new Set(
          checkedOutItems.flatMap((i) => [i.id, i.productId].filter(Boolean))
        );
        setItems((prev) =>
          prev.filter((i) => !checkedOutIds.has(i.id) && !checkedOutIds.has(i.productId))
        );
      } else {
        removeSelected();
      }
    };

    const clear = () => setItems([]);

    const buyNow = (item) => {
      if (!isAuthenticated || !storageKey) return false;
      const itemId = item.id || item.productId;
      const qty = item.qty ?? item.quantity ?? 1;
      setItems([
        {
          ...item,
          id: itemId,
          productId: item.productId || itemId,
          qty,
          quantity: qty,
          checked: true,
        },
      ]);
      return true;
    };

    return {
      items,
      count,
      allSelected,
      selected,
      selectedCount,
      selectedTotal,
      add,
      setQty,
      remove,
      removeSelected,
      clearCheckedOut,
      clear,
      buyNow,
      toggleSelected,
      setAllSelected,
      isChecked,
    };
  }, [items, isAuthenticated, storageKey]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
