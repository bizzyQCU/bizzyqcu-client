import { useState } from "react";
import { Link } from "react-router-dom";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import OrderReasonDialog, { BUYER_CANCEL_REASONS } from "../../components/Dialogs/OrderReasonDialog.jsx";
import { useToast } from "../../../../components/toast";
import { cancelOrder, updateOrderStatus } from "../../api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { canCancel, canConfirmReceived, canReportIssue, getCancelRestrictionReason, hasPerishableItems } from "../../../../lib/orderRules.js";
import { emitLiveSync } from "../../../../lib/liveSync.js";

export const toneClass = {
  amber: "border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300",
  sky: "border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300",
  emerald: "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300",
  rose: "border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300",
  slate: "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
  purple: "border-purple-200 dark:border-purple-900 bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300",
};

function getPaymentToneClass(paymentStatusRaw) {
  if (paymentStatusRaw === "PAID") return toneClass.emerald;
  if (paymentStatusRaw === "REFUNDED" || paymentStatusRaw === "PARTIALLY_REFUNDED") return toneClass.purple;
  if (paymentStatusRaw === "FAILED" || paymentStatusRaw === "CANCELLED") return toneClass.rose;
  if (paymentStatusRaw === "EXPIRED") return toneClass.slate;
  return toneClass.amber;
}

export default function OrderCard({ order, rated, onRate, onUpdated }) {
  const toast = useToast();
  const [locallyCancelled, setLocallyCancelled] = useState(false);
  const [locallyCompleted, setLocallyCompleted] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const status = locallyCancelled ? "Cancelled" : locallyCompleted ? "Completed" : order.status;
  const rawStatus = locallyCancelled ? "CANCELLED" : locallyCompleted ? "COMPLETED" : order.rawStatus;
  const canBuyerCancel = !locallyCancelled && !locallyCompleted && canCancel(order);
  const canBuyerConfirmReceived = !locallyCancelled && !locallyCompleted && canConfirmReceived(order);
  const isPerishableOrder = hasPerishableItems(order);
  const cancelRestrictionReason = !locallyCancelled && !locallyCompleted ? getCancelRestrictionReason(order) : null;
  const shortcut = "rounded-full border px-3 py-1 text-xs font-semibold transition";
  const paymentMethodShort =
    order.paymentMethod === "GCASH_PAYMONGO" ? "GCash" : "Cash";
  const paymentLabel =
    order.paymentMethod === "CASH" && order.paymentStatusRaw !== "PAID"
      ? "Cash on Handover"
      : `${paymentMethodShort} • ${order.paymentStatusLabel || "Pending"}`;
  const placedAtLabel = order.createdAt
    ? new Date(order.createdAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
      })
    : null;

  async function handleCancel(reason) {
    setConfirmAction(null);
    setBusy(true);
    try {
      await cancelOrder(order.id, reason);
      setLocallyCancelled(true);
      emitLiveSync("orders", { orderId: order.id, action: "cancelled" });
      emitLiveSync("products", { reason: "order_cancelled" });
      window.dispatchEvent(new Event("bizzyqcu:notifs-updated"));
      toast.success(`Order #${order.orderNumber} cancelled.`);
      onUpdated?.();
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to cancel order."));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReceived() {
    setConfirmAction(null);
    setBusy(true);
    try {
      await updateOrderStatus(order.id, "COMPLETED");
      setLocallyCompleted(true);
      emitLiveSync("orders", { orderId: order.id, action: "completed" });
      window.dispatchEvent(new Event("bizzyqcu:notifs-updated"));
      toast.success(`Order #${order.orderNumber} marked as received!`);
      onUpdated?.();
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to confirm order receipt."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
      <ConfirmDialog
        open={confirmAction === "receive"}
        title={`Confirm receipt for #${order.orderNumber}?`}
        message="Only confirm once you have physically received your items. This marks the order as Completed."
        confirmLabel="Order Received"
        tone="primary"
        loading={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleConfirmReceived}
      />
      <OrderReasonDialog
        open={confirmAction === "cancel"}
        title={`Cancel order #${order.orderNumber}?`}
        subtitle="Select a cancellation reason. Reserved items will be restored to stock and the seller will be notified."
        reasons={BUYER_CANCEL_REASONS}
        confirmLabel="Cancel order"
        tone="danger"
        loading={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={handleCancel}
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">#{order.orderNumber}</span>
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${toneClass[locallyCancelled ? "rose" : order.tone] || toneClass.sky}`}>
            {status}
          </span>
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getPaymentToneClass(order.paymentStatusRaw)}`}>
            {paymentLabel}
          </span>
          {isPerishableOrder && (
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${toneClass.amber}`}>
              Perishable
            </span>
          )}
        </div>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          Seller: <span className="font-semibold text-slate-700 dark:text-slate-200">{order.seller}</span>
          {placedAtLabel ? ` • ${placedAtLabel}` : ""}
        </p>
        {order.itemsSummary && (
          <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600 dark:text-slate-300 max-w-md">
            {order.itemsSummary}
          </p>
        )}
        <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{order.fulfillment}</p>
        {(rawStatus === "READY_FOR_PICKUP" || rawStatus === "OUT_FOR_DELIVERY") && (
          <p className="mt-1 text-[11px] font-medium text-sky-600 dark:text-sky-400">
            {rawStatus === "READY_FOR_PICKUP" ? "Ready for campus pickup" : "En route — awaiting handover"}
          </p>
        )}
        {cancelRestrictionReason && (
          <p className="mt-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
            Perishable goods cannot be cancelled once placed.
          </p>
        )}
      </div>

      <div className="text-right">
        <p className="text-base font-bold text-slate-900 dark:text-amber-300">₱{order.total.toFixed(2)}</p>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <Link
            to={`/orders/${order.id}`}
            className={`${shortcut} border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800`}
          >
            View details
          </Link>
          {canBuyerConfirmReceived && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmAction("receive")}
              className={`${shortcut} border-emerald-500 bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50`}
            >
              Order Received
            </button>
          )}
          {canBuyerCancel && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmAction("cancel")}
              className={`${shortcut} border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50`}
            >
              Cancel
            </button>
          )}
          {canReportIssue(order) && !locallyCancelled && (
            <Link
              to={`/marketplace/support?orderId=${encodeURIComponent(order.id)}`}
              className={`${shortcut} border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40`}
            >
              Report issue
            </Link>
          )}
          {rawStatus === "COMPLETED" && (
            <button
              type="button"
              onClick={() => onRate(order)}
              className={`${shortcut} border-amber-300 dark:border-amber-600/60 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10`}
            >
              {rated ? "★ Edit rating" : "★ Rate products"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
