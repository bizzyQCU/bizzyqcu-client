import SelectCircle from "../../components/Cart/SelectCircle.jsx";
import useIsMobile from "../../../../hooks/useIsMobile.js";
import MB_CartPage from "../MobileUI/MB_CartPage.jsx";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import { useToast } from "../../../../components/toast";
import { useCart } from "../../../../lib/CartContext.jsx";
import { computeMaxCartQty, isCartItemSelectable } from "../../../../lib/cartHelpers.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";

function CartDesktop() {
  const navigate = useNavigate();
  const toast = useToast();
  const [confirm, setConfirm] = useState(null);
  const {
    items,
    count,
    allSelected,
    selected,
    selectedCount,
    selectedTotal,
    priceChanges,
    dismissPriceChanges,
    refreshCart,
    setQty,
    remove,
    removeSelected,
    clear,
    toggleSelected,
    setAllSelected,
    isChecked,
  } = useCart();

  useEffect(() => {
    refreshCart({ silent: true });
  }, [refreshCart]);

  const hasOverStockSelected = selected.some(
    (i) => typeof i.stockQuantity === "number" && i.qty > i.stockQuantity
  );

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg py-6">
        <EmptyState
          variant="products"
          title="Your cart is empty"
          description="Add products from any verified QCU campus store and they will appear here."
          action={
            <Link
              to="/marketplace"
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2.5 text-xs font-semibold text-white dark:text-slate-950 shadow-sm transition hover:opacity-90"
            >
              Browse Marketplace
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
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
      <section className="space-y-5 lg:col-span-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">Your cart</h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {selectedCount} of {count} items selected for checkout
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/marketplace"
              className="rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40"
            >
              Continue shopping
            </Link>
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
              className="rounded-full px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              Clear cart
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <SelectCircle checked={allSelected} onToggle={() => setAllSelected(!allSelected)} label="Select all items" />
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Select all</span>
          </div>
          <button
            type="button"
            onClick={() =>
              setConfirm({
                title: "Remove selected items?",
                message: `${selectedCount} selected ${selectedCount === 1 ? "item" : "items"} will be removed from your cart.`,
                confirmLabel: "Remove",
                tone: "danger",
                action: () => {
                  removeSelected();
                  toast.info("Selected items removed from cart.");
                },
              })
            }
            disabled={selectedCount === 0}
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 transition hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Remove selected
          </button>
        </div>

        {priceChanges.length > 0 && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
            <div>
              <p className="font-bold">Item prices were updated by the seller</p>
              <p className="mt-0.5 text-[11px] opacity-90">
                {priceChanges
                  .map((c) => `${c.name}: ₱${c.oldPrice.toFixed(2)} → ₱${c.newPrice.toFixed(2)}`)
                  .join(" · ")}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissPriceChanges}
              aria-label="Dismiss price change notice"
              className="rounded-lg p-1 hover:bg-amber-200/50 dark:hover:bg-amber-800/40"
            >
              <Icon name="x" className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <ul className="space-y-3">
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
                className={`flex flex-wrap items-center gap-4 rounded-2xl border p-4 transition-all duration-200 ${
                  !selectable
                    ? "border-rose-200 dark:border-rose-900/60 bg-slate-50/80 dark:bg-slate-950 opacity-80"
                    : checked
                      ? "border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 shadow-sm ring-1 ring-sky-200/60 dark:ring-sky-800/50"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950"
                }`}
              >
                <div className={!selectable ? "pointer-events-none opacity-40" : ""}>
                  <SelectCircle
                    checked={checked}
                    onToggle={() => selectable && toggleSelected(i.id)}
                    label={`Select ${i.title}`}
                  />
                </div>

                <div
                  className={`relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border transition-colors duration-200 ${
                    checked
                      ? "border-sky-100 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:border-slate-700"
                      : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500"
                  }`}
                >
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
                    <Icon name="tag" className="h-6 w-6" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className={`truncate text-sm font-bold ${checked ? "text-slate-900 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}`}>
                      {i.title}
                    </h2>
                    {i.storeName && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                        <Icon name="storefront" className="h-3 w-3" />
                        <span className="max-w-[130px] truncate">{i.storeName}</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    {i.meta && <span>{i.meta}</span>}
                    {i.unavailableReason === "store_closed" && (
                      <span className="font-semibold text-rose-600 dark:text-rose-400">Store closed</span>
                    )}
                    {i.unavailableReason === "unavailable" && (
                      <span className="font-semibold text-rose-600 dark:text-rose-400">Currently unavailable</span>
                    )}
                    {i.unavailableReason === "out_of_stock" && (
                      <span className="font-semibold text-rose-600 dark:text-rose-400">Out of stock</span>
                    )}
                    {overStock && (
                      <span className="font-semibold text-rose-600 dark:text-rose-400">
                        Exceeds available stock ({i.stockQuantity} left)
                      </span>
                    )}
                    {selectable && !overStock && i.stockQuantity > 0 && i.stockQuantity <= 5 && (
                      <span className="font-semibold text-amber-600 dark:text-amber-400">Only {i.stockQuantity} left</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">₱{i.price.toFixed(2)} each</p>
                </div>

                <div className="flex items-center rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950" role="group" aria-label={`Quantity for ${i.title}`}>
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty(i.id, i.qty - 1)}
                    disabled={!selectable || i.qty <= 1}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 dark:text-slate-300 transition hover:bg-white dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="text-base leading-none">−</span>
                  </button>
                  <span aria-live="polite" className="min-w-[2rem] text-center text-xs font-bold text-slate-900 dark:text-slate-100">
                    {i.qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={!selectable || i.qty >= maxQty}
                    onClick={() => setQty(i.id, i.qty + 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 dark:text-slate-300 transition hover:bg-white dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="text-base leading-none">+</span>
                  </button>
                </div>

                <div className="w-24 text-right">
                  <p className={`text-sm font-extrabold ${checked ? "text-slate-900 dark:text-slate-100" : "text-slate-400 dark:text-slate-500"}`}>
                    ₱{(i.price * i.qty).toFixed(2)}
                  </p>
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
                  className="rounded-full p-2 text-slate-400 dark:text-slate-500 transition hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <aside className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm lg:col-span-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Order summary</h2>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Only selected items are included</p>
        <div className="mt-4 space-y-2 border-b border-slate-100 dark:border-slate-800 pb-4 text-xs">
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Subtotal ({selectedCount} {selectedCount === 1 ? "item" : "items"})</span>
            <span className="font-medium text-slate-700 dark:text-slate-200">₱{selectedTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Campus delivery fee</span>
            <span className="font-medium text-emerald-600 dark:text-emerald-400">Free</span>
          </div>
        </div>
        <div className="flex items-baseline justify-between pt-4">
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">Total</span>
          <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-amber-300">₱{selectedTotal.toFixed(2)}</span>
        </div>
        {hasOverStockSelected && (
          <p className="mt-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
            Adjust item quantities to match available stock before checking out.
          </p>
        )}
        <button
          type="button"
          onClick={() => navigate("/checkout")}
          disabled={selectedCount === 0 || hasOverStockSelected}
          className="mt-5 w-full rounded-full bg-[#0284C7] dark:bg-amber-400 py-3 text-xs font-semibold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#0369A1] dark:hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {selectedCount === 0
            ? "Select items to checkout"
            : hasOverStockSelected
              ? "Quantity exceeds stock"
              : "Proceed to checkout"}
        </button>
        <p className="mt-3 text-center text-[11px] text-slate-500 dark:text-slate-400">Delivery details and PayMongo / Cash payment come next.</p>
      </aside>
    </div>
  );
}

export default function CartPage() {
  return useIsMobile() ? <MB_CartPage /> : <CartDesktop />;
}
