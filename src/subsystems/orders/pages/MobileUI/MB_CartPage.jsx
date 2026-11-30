import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import FullScreenPage from "../../components/MobileUI/FullScreenPage.jsx";
import Icon from "../../../../components/Icon.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import SelectCircle from "../../components/Cart/SelectCircle.jsx";
import { useToast } from "../../../../components/toast";
import { useCart } from "../../../../lib/CartContext.jsx";
import { computeMaxCartQty, isCartItemSelectable } from "../../../../lib/cartHelpers.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";

export default function MB_CartPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const goBack = () => (location.key !== "default" ? navigate(-1) : navigate("/marketplace"));
  const {
    items, count, allSelected, selected, selectedCount, selectedTotal,
    priceChanges, dismissPriceChanges, refreshCart,
    setQty, remove, removeSelected, clear, toggleSelected, setAllSelected, isChecked,
  } = useCart();
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    refreshCart({ silent: true });
  }, [refreshCart]);

  const hasOverStockSelected = selected.some(
    (i) => typeof i.stockQuantity === "number" && i.qty > i.stockQuantity
  );

  const header = (
    <div className="flex items-center justify-between px-4 py-3">
      <button type="button" aria-label="Back" onClick={goBack} className="rounded-full p-1.5 text-slate-700 dark:text-slate-200">
        <Icon name="arrowLeft" className="h-5 w-5" />
      </button>
      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">Your cart</span>
      <span className="w-8" />
    </div>
  );

  if (items.length === 0) {
    return (
      <FullScreenPage header={header}>
        <div className="p-6">
          <EmptyState
            variant="products"
            title="Your cart is empty"
            description="Add a product from a campus store and it will appear here."
            action={
              <button
                type="button"
                onClick={() => navigate("/marketplace")}
                className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2.5 text-xs font-semibold text-white dark:text-slate-950"
              >
                Browse the marketplace
              </button>
            }
          />
        </div>
      </FullScreenPage>
    );
  }

  return (
    <FullScreenPage
      header={header}
      footer={
        <>
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active order subtotal</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{selectedCount} {selectedCount === 1 ? "item" : "items"} selected</p>
            </div>
            <span className="text-lg font-extrabold text-slate-900 dark:text-amber-300">₱{selectedTotal.toFixed(2)}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate("/checkout")}
            disabled={selectedCount === 0 || hasOverStockSelected}
            className="mt-3 w-full rounded-full bg-[#0284C7] dark:bg-amber-400 py-3 text-xs font-semibold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#0369A1] disabled:opacity-50"
          >
            {selectedCount === 0
              ? "Select items to checkout"
              : hasOverStockSelected
                ? "Quantity exceeds stock"
                : `Checkout · ₱${selectedTotal.toFixed(2)}`}
          </button>
        </>
      }
    >
      <div className="px-4 py-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Active cart</p>
        <div className="mt-2 flex">
          <span className="rounded-full bg-slate-900 dark:bg-amber-400 px-3 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950">
            All items · {count}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <SelectCircle checked={allSelected} onToggle={() => setAllSelected(!allSelected)} label="Select all items" />
            <span
              onClick={() => setAllSelected(!allSelected)}
              className="cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              Select all
            </span>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() =>
                setConfirm({
                  title: "Remove selected items?",
                  message: `${selectedCount} selected ${selectedCount === 1 ? "item" : "items"} will be removed from your cart.`,
                  confirmLabel: "Remove",
                  tone: "danger",
                  action: () => {
                    removeSelected();
                    toast.info("Selected items removed.");
                  },
                })
              }
              className="rounded-full px-3 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 disabled:opacity-40"
            >
              Remove
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirm({
                  title: "Clear your cart?",
                  message: "All items will be removed. This can't be undone.",
                  confirmLabel: "Clear cart",
                  tone: "danger",
                  action: () => {
                    clear();
                    toast.info("Cart cleared.");
                  },
                })
              }
              className="rounded-full px-3 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400"
            >
              Clear
            </button>
          </div>
        </div>

        {priceChanges.length > 0 && (
          <div className="mt-3 flex items-start justify-between gap-2 rounded-2xl border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-[11px] text-amber-900 dark:text-amber-200">
            <div>
              <p className="font-bold">Prices updated</p>
              <p className="mt-0.5 text-[10px]">
                {priceChanges
                  .map((c) => `${c.name}: ₱${c.oldPrice.toFixed(2)} → ₱${c.newPrice.toFixed(2)}`)
                  .join(" · ")}
              </p>
            </div>
            <button type="button" onClick={dismissPriceChanges} aria-label="Dismiss price alert" className="p-0.5">
              <Icon name="x" className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <ul className="mt-3 space-y-3">
          {items.map((i) => {
            const selectable = isCartItemSelectable(i);
            const checked = isChecked(i);
            const maxQty = computeMaxCartQty(i);
            const overStock = selectable && typeof i.stockQuantity === "number" && i.qty > i.stockQuantity;
            const rawImg = i.imageUrl || i.image;
            const imgSrc = rawImg ? resolveMediaUrl(rawImg) || rawImg : null;
            return (
              <li
                key={i.id}
                className={`flex items-center gap-3 rounded-2xl border bg-white dark:bg-slate-900 p-3 transition-all ${
                  !selectable
                    ? "border-rose-200 dark:border-rose-900/60 opacity-75"
                    : checked
                      ? "border-sky-300 dark:border-sky-700 shadow-sm"
                      : "border-slate-200 dark:border-slate-800 opacity-70"
                }`}
              >
                <div className={!selectable ? "pointer-events-none opacity-40" : ""}>
                  <SelectCircle checked={checked} onToggle={() => selectable && toggleSelected(i.id)} label={`Select ${i.title}`} />
                </div>
                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sky-100 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={i.title || i.name}
                      className="h-full w-full rounded-xl object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        if (e.currentTarget.nextSibling) {
                          e.currentTarget.nextSibling.style.display = "flex";
                        }
                      }}
                    />
                  ) : null}
                  <div className={`h-full w-full items-center justify-center ${imgSrc ? "hidden" : "flex"}`}>
                    <Icon name="tag" className="h-5 w-5" />
                  </div>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{i.title}</p>
                      {i.storeName && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                          <Icon name="storefront" className="h-2.5 w-2.5" />
                          <span className="max-w-[120px] truncate">{i.storeName}</span>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={`Delete ${i.title} from cart`}
                      onClick={() =>
                        setConfirm({
                          title: "Delete this item?",
                          message: `${i.title} will be removed from your cart.`,
                          confirmLabel: "Delete",
                          tone: "danger",
                          action: () => {
                            remove(i.id);
                            toast.info(`Removed ${i.title} from cart.`);
                          },
                        })
                      }
                      className="shrink-0 text-slate-400 dark:text-slate-500 transition hover:text-rose-500"
                    >
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                    {i.meta && <span className="truncate">{i.meta}</span>}
                    {i.unavailableReason === "store_closed" && (
                      <span className="shrink-0 font-semibold text-rose-600 dark:text-rose-400">Store closed</span>
                    )}
                    {i.unavailableReason === "unavailable" && (
                      <span className="shrink-0 font-semibold text-rose-600 dark:text-rose-400">Unavailable</span>
                    )}
                    {i.unavailableReason === "out_of_stock" && (
                      <span className="shrink-0 font-semibold text-rose-600 dark:text-rose-400">Out of stock</span>
                    )}
                    {overStock && (
                      <span className="shrink-0 font-semibold text-rose-600 dark:text-rose-400">
                        Max {i.stockQuantity} left
                      </span>
                    )}
                    {selectable && !overStock && i.stockQuantity > 0 && i.stockQuantity <= 5 && (
                      <span className="shrink-0 font-semibold text-amber-600 dark:text-amber-400">Only {i.stockQuantity} left</span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-slate-900 dark:text-amber-300">₱{(i.price * i.qty).toFixed(2)}</span>
                    <div className="flex items-center rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={!selectable || i.qty <= 1}
                        onClick={() => setQty(i.id, i.qty - 1)}
                        className="flex h-7 w-7 items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-40"
                      >
                        −
                      </button>
                      <span aria-live="polite" className="min-w-[1.5rem] text-center text-xs font-bold text-slate-900 dark:text-slate-100">
                        {i.qty}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={!selectable || i.qty >= maxQty}
                        onClick={() => setQty(i.id, i.qty + 1)}
                        className="flex h-7 w-7 items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.action();
          setConfirm(null);
        }}
      />
    </FullScreenPage>
  );
}
