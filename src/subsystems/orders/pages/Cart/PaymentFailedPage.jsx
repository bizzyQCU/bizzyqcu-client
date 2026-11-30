import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import { useCart } from "../../../../lib/CartContext.jsx";
import { getMyOrders } from "../../api.js";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../../../lib/constants.js";

export default function PaymentFailedPage() {
  const navigate = useNavigate();
  const { state, search } = useLocation();
  const queryOrder = new URLSearchParams(search).get("order");
  const initialOrder = state?.order || null;
  const [resolvedOrder, setResolvedOrder] = useState(initialOrder);
  const [resolving, setResolving] = useState(false);

  const rawOrderNumber = resolvedOrder?.orderNumber || queryOrder;

  useEffect(() => {
    setResolvedOrder(initialOrder);
  }, [initialOrder]);

  useEffect(() => {
    if (!queryOrder || initialOrder?.id) return undefined;
    let cancelled = false;
    setResolving(true);
    getMyOrders()
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const match = list.find(
          (o) => o.orderNumber === queryOrder || o.id === queryOrder
        );
        if (match) setResolvedOrder(match);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setResolving(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queryOrder, initialOrder]);

  const orderNumber = rawOrderNumber
    ? rawOrderNumber.startsWith("#")
      ? rawOrderNumber
      : `#${rawOrderNumber}`
    : "—";
  const { selected: items, selectedTotal: total } = useCart();
  const displayTotal =
    resolvedOrder?.totalAmount != null ? Number(resolvedOrder.totalAmount) : total;
  const itemCount = resolvedOrder?.items?.length ?? items.length;
  const hasRecordedOrder = Boolean(resolvedOrder?.id);
  const orderStatusLabel = resolvedOrder?.orderStatus
    ? ORDER_STATUS_LABELS[resolvedOrder.orderStatus] || resolvedOrder.orderStatus
    : null;
  const paymentStatusLabel = resolvedOrder?.payment?.status
    ? PAYMENT_STATUS_LABELS[resolvedOrder.payment.status] || resolvedOrder.payment.status
    : null;

  return (
    <div className="flex justify-center py-8">
      <div className="flex w-full max-w-[490px] flex-col items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 text-center shadow-sm md:p-8">
        <div
          aria-hidden="true"
          className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-500 dark:text-rose-400"
        >
          <Icon name="alert" className="h-6 w-6" strokeWidth={2.5} />
        </div>
        <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
          <Icon name="alert" className="h-3.5 w-3.5 shrink-0 text-rose-500" />
          <span>Payment cancelled or incomplete</span>
        </div>
        <h1 className="mb-2 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 md:text-2xl">
          Payment didn&apos;t go through.
        </h1>
        <p className="mb-6 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          {resolving
            ? "Checking the recorded status of your order..."
            : hasRecordedOrder
              ? `Order ${orderNumber} is currently recorded as ${orderStatusLabel || "Pending Payment"}${paymentStatusLabel ? ` (Payment: ${paymentStatusLabel})` : ""}. Review the existing order instead of creating a duplicate checkout.`
              : "No completed payment was recorded. Return to your cart or orders to check before placing a new order."}
        </p>

        <div className="mb-4 flex w-full flex-col gap-3">
          {hasRecordedOrder ? (
            <>
              <button
                type="button"
                onClick={() => navigate(`/orders/${resolvedOrder.id}`)}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-3 text-sm font-semibold text-white dark:text-slate-950 shadow-sm transition-all hover:bg-[#0369A1] dark:hover:bg-amber-300 active:scale-[0.99]"
              >
                <Icon name="bag" className="h-4 w-4" />
                <span>View Order Details ({orderNumber})</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/orders")}
                className="flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-semibold text-[#0369A1] dark:text-sky-300 transition-all hover:bg-sky-50/50 dark:hover:bg-slate-800 active:scale-[0.99]"
              >
                <span>My Orders</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate("/orders")}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-3 text-sm font-semibold text-white dark:text-slate-950 shadow-sm transition-all hover:bg-[#0369A1] dark:hover:bg-amber-300 active:scale-[0.99]"
              >
                <Icon name="bag" className="h-4 w-4" />
                <span>Check My Orders</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/cart")}
                className="flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-semibold text-[#0369A1] dark:text-sky-300 transition-all hover:bg-sky-50/50 dark:hover:bg-slate-800 active:scale-[0.99]"
              >
                <Icon name="cart" className="h-4 w-4" />
                <span>Return to cart</span>
              </button>
            </>
          )}
        </div>

        <Link
          to="/marketplace"
          className="mb-6 text-xs font-semibold text-[#0369A1] dark:text-sky-400 underline underline-offset-2 transition-colors hover:text-[#0284C7]"
        >
          Back to marketplace
        </Link>

        <section
          aria-label="Order Breakdown"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 text-left"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
            <div className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>Order Reference:</span>
              <span className="font-bold text-slate-900 dark:text-slate-100">{orderNumber}</span>
            </div>
            <div className="inline-flex items-center gap-1 rounded border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
              <Icon name="pin" className="h-3 w-3 text-sky-500 dark:text-sky-400" />
              <span>QCU San Bartolome</span>
            </div>
          </div>
          {orderStatusLabel && (
            <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Order Status</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">{orderStatusLabel}</span>
            </div>
          )}
          <div className="mb-3 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Items summary ({itemCount} {itemCount === 1 ? "item" : "items"})</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">₱{displayTotal.toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span>Campus Delivery</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">Free</span>
            </div>
          </div>
          <div className="mb-1 flex items-center justify-between border-t border-slate-200 dark:border-slate-700 pt-2.5">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100">Total Due</span>
            <span className="text-base font-extrabold text-slate-900 dark:text-amber-300">₱{displayTotal.toFixed(2)}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
