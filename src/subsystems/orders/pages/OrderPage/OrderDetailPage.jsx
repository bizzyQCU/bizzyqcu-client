import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FileText } from "lucide-react";
import Icon from "../../../../components/Icon.jsx";
import { getOrderStatusIcon } from "../../../../lib/orderStatusIcons.js";
import RatingModal from "../../components/OrderPage/RatingModal.jsx";
import RefundRequestModal from "../../components/OrderPage/RefundRequestModal.jsx";
import OrderReceiptModal from "../../components/OrderPage/OrderReceiptModal.jsx";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import OrderReasonDialog, { BUYER_CANCEL_REASONS } from "../../components/Dialogs/OrderReasonDialog.jsx";
import Lightbox from "../../components/MarketPage/Lightbox.jsx";
import { SkeletonDetail } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { useMessages } from "../../../../lib/MessageContext.jsx";
import ProductArt, { galleryFor } from "../../components/MarketPage/ProductArt.jsx";
import { canCancel, canConfirmReceived, canReportIssue, canRequestRefund, getCancelRestrictionReason, hasPerishableItems } from "../../../../lib/orderRules.js";
import { isPerishableProduct, PERISHABLE_BADGE_LABEL } from "../../../../lib/categories.js";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, REFUND_STATUS_LABELS } from "../../../../lib/constants.js";
import { emitLiveSync } from "../../../../lib/liveSync.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { getOrderById, cancelOrder, requestOrderRefund, updateOrderStatus, verifyOrderPayment } from "../../api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";

function formatDateTime(ts) {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function getHeaderStatusPillClass(orderStatus) {
  if (orderStatus === "COMPLETED") {
    return "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300";
  }
  if (orderStatus === "CANCELLED" || orderStatus === "REJECTED" || orderStatus === "FAILED") {
    return "border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300";
  }
  if (orderStatus === "EXPIRED") {
    return "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300";
  }
  if (["PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"].includes(orderStatus)) {
    return "border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300";
  }
  return "border-[#FFD444]/60 dark:border-amber-500/40 bg-[#FFD444]/20 dark:bg-amber-500/15 text-[#854D0E] dark:text-amber-300";
}

function getHeaderDotClass(orderStatus) {
  if (orderStatus === "COMPLETED") return "bg-emerald-500";
  if (orderStatus === "CANCELLED" || orderStatus === "REJECTED" || orderStatus === "FAILED") return "bg-rose-500";
  if (orderStatus === "EXPIRED") return "bg-slate-500";
  if (["PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"].includes(orderStatus)) return "bg-sky-500";
  return "bg-[#EAB308] dark:bg-amber-400";
}

function getPaymentStatusTextClass(paymentStatus) {
  if (paymentStatus === "PAID") return "text-emerald-600 dark:text-emerald-400";
  if (paymentStatus === "REFUNDED" || paymentStatus === "PARTIALLY_REFUNDED") {
    return "text-purple-600 dark:text-purple-400";
  }
  if (paymentStatus === "FAILED" || paymentStatus === "CANCELLED") {
    return "text-rose-600 dark:text-rose-400";
  }
  if (paymentStatus === "EXPIRED") return "text-slate-500 dark:text-slate-400";
  return "text-amber-600 dark:text-amber-400";
}

function getTimelineSteps(order) {
  const orderStatus = order?.orderStatus;
  const deliveryMethod = order?.deliveryMethod;
  const history = Array.isArray(order?.statusHistory) ? order.statusHistory : [];
  const historyTime = (statuses) => {
    const match = history.find((h) => statuses.includes(h.toStatus));
    return formatDateTime(match?.createdAt);
  };

  if (["CANCELLED", "REJECTED", "EXPIRED", "FAILED"].includes(orderStatus)) {
    return [
      {
        status: "PENDING_CONFIRMATION",
        label: "Order Placed",
        state: "done",
        timestamp: formatDateTime(order?.createdAt),
      },
      {
        status: orderStatus,
        label: ORDER_STATUS_LABELS[orderStatus] || orderStatus,
        state: "current",
        timestamp:
          formatDateTime(order?.cancelledAt) ||
          historyTime([orderStatus]) ||
          formatDateTime(order?.updatedAt),
      },
    ];
  }

  const isGcashFlow =
    order?.payment?.method === "GCASH_PAYMONGO" || orderStatus === "PENDING_PAYMENT";
  const fulfillmentStatus =
    deliveryMethod === "ROOM_TO_ROOM" ? "OUT_FOR_DELIVERY" : "READY_FOR_PICKUP";
  const fulfillmentLabel =
    deliveryMethod === "ROOM_TO_ROOM" ? "Out for Delivery" : "Ready for Pickup";

  const stages = [
    ...(isGcashFlow
      ? [
          {
            status: "PENDING_PAYMENT",
            label: "Pending Payment",
            timestamp: historyTime(["PENDING_PAYMENT"]) || formatDateTime(order?.createdAt),
          },
        ]
      : []),
    {
      status: "PENDING_CONFIRMATION",
      label: "Pending Confirmation",
      timestamp:
        historyTime(["PENDING_CONFIRMATION"]) ||
        (isGcashFlow
          ? formatDateTime(order?.payment?.paidAt || order?.confirmedAt)
          : formatDateTime(order?.confirmedAt || order?.createdAt)),
    },
    {
      status: "PREPARING",
      label: "Preparing",
      timestamp: formatDateTime(order?.preparingAt) || historyTime(["PREPARING"]),
    },
    {
      status: fulfillmentStatus,
      label: fulfillmentLabel,
      timestamp:
        formatDateTime(
          deliveryMethod === "ROOM_TO_ROOM" ? order?.outForDeliveryAt : order?.readyAt
        ) || historyTime(["OUT_FOR_DELIVERY", "READY_FOR_PICKUP"]),
    },
    {
      status: "COMPLETED",
      label: "Completed",
      timestamp: formatDateTime(order?.completedAt) || historyTime(["COMPLETED"]),
    },
  ];

  const currentRank = Math.max(
    0,
    stages.findIndex((s) => s.status === orderStatus)
  );

  return stages.map((stage, idx) => ({
    status: stage.status,
    label: stage.label,
    timestamp: idx <= currentRank ? stage.timestamp : null,
    state: idx < currentRank ? "done" : idx === currentRank ? "current" : "todo",
  }));
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { openSeller } = useMessages();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [confirmReceive, setConfirmReceive] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  const loadOrder = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (!background) {
        if (silent) setRefreshing(true);
        else setLoading(true);
        setError(null);
      }

      try {
        const res = await getOrderById(id);
        setOrder(res.data);
        setStatus(ORDER_STATUS_LABELS[res.data.orderStatus] ?? res.data.orderStatus);
        setError(null);
      } catch (err) {
        if (!background) {
          setError(err);
          if (silent) toast.error(getErrorMessage(err, "Unable to refresh order."));
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [id, toast]
  );

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useLiveSync(
    useCallback(() => loadOrder({ silent: true, background: true }), [loadOrder]),
    { topics: ["orders", "messages"], intervalMs: 5000 }
  );

  const handleCancel = async (reason) => {
    setConfirmCancel(false);
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await cancelOrder(order.id, reason);
      const updated = res.data || {};
      setOrder((prev) => ({
        ...prev,
        ...updated,
        orderStatus: updated.orderStatus || "CANCELLED",
        updatedAt: updated.updatedAt || prev.updatedAt,
      }));
      setStatus(ORDER_STATUS_LABELS[updated.orderStatus] ?? updated.orderStatus ?? "Cancelled");
      emitLiveSync("orders", { orderId: order.id, action: "cancelled" });
      emitLiveSync("products", { reason: "order_cancelled" });
      window.dispatchEvent(new Event("bizzyqcu:notifs-updated"));
      toast.success(`Order #${order.orderNumber} cancelled.`);
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to cancel order.");
      setCancelError(msg);
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmReceived = async () => {
    if (!order || completing) return;
    setConfirmReceive(false);
    setCompleting(true);
    try {
      const res = await updateOrderStatus(order.id, "COMPLETED");
      const updated = res.data || {};
      setOrder((prev) => ({
        ...prev,
        ...updated,
        orderStatus: updated.orderStatus || "COMPLETED",
      }));
      setStatus(ORDER_STATUS_LABELS[updated.orderStatus] ?? "Completed");
      emitLiveSync("orders", { orderId: order.id, action: "completed" });
      window.dispatchEvent(new Event("bizzyqcu:notifs-updated"));
      toast.success(`Order #${order.orderNumber} marked as completed!`);
      await loadOrder({ silent: true, background: true });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to confirm order receipt."));
    } finally {
      setCompleting(false);
    }
  };

  const handleRefundSubmit = async (payload) => {
    setSubmittingRefund(true);
    try {
      await requestOrderRefund(order.id, payload);
      setShowRefundModal(false);
      await loadOrder({ silent: true, background: true });
      emitLiveSync("orders", { orderId: order.id, action: "refund_requested" });
      toast.success("Refund request submitted for seller & admin review.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to submit refund request."));
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleVerifyOrResumePayment = async () => {
    if (!order || verifyingPayment) return;
    setVerifyingPayment(true);
    try {
      const res = await verifyOrderPayment(order.orderNumber || order.id);
      const payload = res?.data ?? res;
      if (payload?.verified || payload?.status === "PAID") {
        toast.success("PayMongo payment confirmed! Your official e-receipt has been emailed.");
        emitLiveSync("orders", { orderId: order.id });
        await loadOrder({ silent: true });
        return;
      }
      if (payload?.checkoutUrl) {
        window.location.href = payload.checkoutUrl;
        return;
      }
      toast.info("Payment is still awaiting confirmation in PayMongo.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to verify PayMongo payment status."));
    } finally {
      setVerifyingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px]">
        <SkeletonDetail />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <EmptyState
          variant="orders"
          title={error?.response?.status === 404 || !order ? "Order not found" : "Unable to load order"}
          description={error ? getErrorMessage(error) : "We couldn't find that order record."}
          action={
            <Link
              to="/orders"
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
            >
              Back to all orders
            </Link>
          }
        />
      </div>
    );
  }

  const seller = order.store?.name || "Campus Store";
  const initials = seller
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
  const items = order.items ?? [];
  const subtotal = items.reduce(
    (s, i) => s + Number(i.unitPriceSnapshot ?? i.priceAtPurchase ?? i.product?.price ?? 0) * (i.quantity || 1),
    0
  );
  const total = Number(order.totalAmount || subtotal);
  const refundedAmount = Number(order.payment?.refundedAmount || 0);
  const canCancelOrder = canCancel(order);
  const cancelRestrictionReason = getCancelRestrictionReason(order);
  const orderHasPerishable = hasPerishableItems(order);
  const paymentStatusRaw = order.payment?.status || "PENDING";
  const paymentStatusLabel = PAYMENT_STATUS_LABELS[paymentStatusRaw] || paymentStatusRaw;
  const paymentMethodLabel =
    order.paymentMethod === "GCASH_PAYMONGO" ? "GCash (PayMongo)" : "Cash on Handover";
  const paymentRef =
    order.payment?.paymongoPaymentIntentId ||
    order.payment?.paymongoCheckoutId ||
    order.payment?.id;
  const timelineSteps = getTimelineSteps(order);
  const isTerminalNegative = ["CANCELLED", "REJECTED", "EXPIRED", "FAILED"].includes(order.orderStatus);
  const cancelledByLabel =
    order.cancelledByRole === "BUYER"
      ? "Buyer"
      : order.cancelledByRole === "SELLER"
        ? "Seller"
        : order.cancelledByRole === "ADMIN"
          ? "Admin"
          : "System";

  return (
    <div className="mx-auto max-w-[1440px]">
      <ConfirmDialog
        open={confirmReceive}
        title={`Confirm receipt for #${order.orderNumber}?`}
        message="Only confirm once you have physically received your order. This will mark the order as Completed."
        confirmLabel="Order Received"
        tone="primary"
        loading={completing}
        onCancel={() => setConfirmReceive(false)}
        onConfirm={handleConfirmReceived}
      />
      <OrderReasonDialog
        open={confirmCancel}
        title={`Cancel order #${order.orderNumber}?`}
        subtitle="Select a cancellation reason. Reserved items will be returned to stock and the seller will be notified."
        reasons={BUYER_CANCEL_REASONS}
        confirmLabel="Cancel order"
        tone="danger"
        loading={cancelling}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={handleCancel}
      />

      <div className="mb-6">
        <nav className="mb-2 flex items-center space-x-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Link to="/orders" className="flex items-center hover:text-slate-800 dark:hover:text-slate-200">
            <Icon name="chevronLeft" className="mr-1 h-3.5 w-3.5" />
            All Orders
          </Link>
          <span className="text-slate-300 dark:text-slate-600">•</span>
          <span className="font-medium text-slate-800 dark:text-slate-100">Order Tracking</span>
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Order #{order.orderNumber}
          </h1>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${getHeaderStatusPillClass(order.orderStatus)}`}>
            <span className={`h-2 w-2 rounded-full ${getHeaderDotClass(order.orderStatus)}`} />
            {status}
          </span>
        </div>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          Placed {formatDateTime(order.createdAt)}
        </p>
      </div>

      {isTerminalNegative && (
        <div className="mb-6 rounded-2xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/80 dark:bg-rose-950/30 p-4 text-xs text-rose-900 dark:text-rose-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold">
              Order {ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus}
              {order.cancelledByRole ? ` by ${cancelledByLabel}` : ""}
            </p>
            {(order.cancelledAt || order.updatedAt) && (
              <span className="text-[11px] opacity-80">
                {formatDateTime(order.cancelledAt || order.updatedAt)}
              </span>
            )}
          </div>
          {order.cancellationReason && (
            <p className="mt-1">
              <span className="font-semibold">Reason:</span> {order.cancellationReason}
            </p>
          )}
          {paymentStatusRaw === "REFUNDED" && (
            <p className="mt-1 font-semibold text-purple-700 dark:text-purple-300">
              Full refund recorded (₱{(refundedAmount || total).toFixed(2)}).
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex flex-col space-y-6 lg:col-span-8">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-6">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Live Order Progress</h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Status of your order inside QCU Main Campus
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
                  <Icon name="bolt2" className="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />
                  Live Sync
                </div>
                <button
                  type="button"
                  onClick={() => loadOrder({ silent: true })}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
                >
                  <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            <div className="space-y-8">
              <div className="relative flex items-center gap-0">
                {timelineSteps.map((step, idx, arr) => {
                  const isDone = step.state === "done";
                  const isCurrent = step.state === "current";
                  const isLast = idx === arr.length - 1;
                  const currentIdx = arr.findIndex((s) => s.state === "current");
                  const StepIcon = getOrderStatusIcon(step.status);

                  return (
                    <div key={step.label} className="relative flex flex-1 items-center justify-center">
                      {!isLast && (
                        <div
                          className={`absolute left-1/2 top-1/2 z-0 ml-4 h-0.5 w-full -translate-y-1/2 ${
                            idx < (currentIdx === -1 ? arr.length : currentIdx)
                              ? "bg-emerald-500"
                              : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        />
                      )}
                      <div
                        className={`relative z-10 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full transition-all ${
                          isDone
                            ? "bg-emerald-500 text-white shadow-sm ring-4 ring-white dark:ring-slate-900"
                            : isCurrent
                              ? isTerminalNegative
                                ? "bg-rose-500 text-white shadow-sm ring-4 ring-rose-100 dark:ring-rose-500/20"
                                : "bg-sky-500 dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm ring-4 ring-sky-100 dark:ring-amber-500/20"
                              : "border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        <StepIcon className="h-4 w-4" aria-hidden="true" />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-start justify-between">
                {timelineSteps.map((step) => {
                  const isDone = step.state === "done";
                  const isCurrent = step.state === "current";

                  return (
                    <div key={step.label} className="flex flex-1 flex-col items-center px-1">
                      <p
                        className={`text-center text-xs font-semibold ${
                          isCurrent
                            ? isTerminalNegative
                              ? "font-bold text-rose-600 dark:text-rose-400"
                              : "font-bold text-sky-600 dark:text-amber-300"
                            : isDone
                              ? "text-slate-700 dark:text-slate-200"
                              : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {step.label}
                      </p>
                      {step.timestamp && (
                        <span className="mt-0.5 text-center text-[10px] text-slate-400 dark:text-slate-500">
                          {step.timestamp}
                        </span>
                      )}
                      {isCurrent && !isTerminalNegative && (
                        <span className="mt-1 text-[9px] font-bold text-amber-600 dark:text-amber-400">● NOW</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center space-x-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Icon name="bag" className="h-4 w-4 text-sky-600 dark:text-amber-400" />
                <h2>Items in this Order</h2>
              </div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{items.length} Items</span>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((i) => {
                const name = i.productNameSnapshot ?? i.product?.name ?? "Campus Product";
                const price = Number(i.unitPriceSnapshot ?? i.priceAtPurchase ?? i.product?.price ?? 0);
                const qty = Number(i.quantity || 1);
                const lineSubtotal = Number(i.subtotal ?? price * qty);
                const images = i.product?.imageUrls ?? (i.imageUrl ? [i.imageUrl] : []);
                return (
                  <li key={i.id} className="flex items-center justify-between py-4">
                    <div className="flex items-center space-x-4">
                      <button
                        type="button"
                        aria-label={`View photo of ${name}`}
                        onClick={() => setZoom({ id: i.productId || i.id, name, imageUrls: images })}
                        className="h-14 w-14 flex-shrink-0 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 transition-opacity hover:opacity-85"
                      >
                        <ProductArt art={galleryFor(i.productId || i.id, images, name)[0]} />
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{name}</h4>
                          <span className="rounded border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                            Qty: {qty}
                          </span>
                          {(i.isPerishable === true || isPerishableProduct(i.product)) && (
                            <span className="rounded border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              {PERISHABLE_BADGE_LABEL}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          ₱{price.toFixed(2)} each
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-900 dark:text-amber-300">
                      ₱{lineSubtotal.toFixed(2)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 space-y-2 border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                <span>Subtotal</span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">₱{subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                <span>Campus Delivery Fee</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Free</span>
              </div>
              {refundedAmount > 0 && (
                <div className="flex justify-between text-xs text-purple-600 dark:text-purple-400">
                  <span>Refunded Amount</span>
                  <span className="font-semibold">-₱{refundedAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-slate-100 dark:border-slate-800 pt-3">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">Total Amount</span>
                <span className="text-xl font-extrabold text-[#0284C7] dark:text-amber-300">₱{total.toFixed(2)}</span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <div className="mb-4 flex items-center space-x-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Icon name="pin" className="h-4 w-4 text-sky-600 dark:text-amber-400" />
              <h2>Campus Fulfillment &amp; Recipient Details</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div>
                  <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {order.deliveryMethod === "ROOM_TO_ROOM" ? "Drop-off Location" : "Pickup Counter"}
                  </span>
                  {order.deliveryMethod === "ROOM_TO_ROOM" ? (
                    <>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {order.campusBuilding}, {order.campusRoomNumber}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">QCU Campus</p>
                    </>
                  ) : (
                    <>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {order.store?.pickupLocation || "Campus Pickup Counter"}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">QCU Campus</p>
                    </>
                  )}
                </div>
                <div className="mt-4">
                  <span className="inline-flex items-center rounded-md bg-sky-100/80 dark:bg-sky-950/60 px-2.5 py-1 text-[11px] font-semibold text-[#0369A1] dark:text-sky-300">
                    <Icon name="building" className="mr-1 h-3.5 w-3.5" />
                    {order.deliveryMethod === "ROOM_TO_ROOM" ? "Classroom Desk Handoff" : "Pickup at Seller"}
                  </span>
                </div>
              </div>
              <div className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                <div>
                  <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    Recipient Student
                  </span>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {order.buyer?.fullName || "QCU Student"}
                  </h4>
                  {order.buyer?.qcuIdNumber && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{order.buyer?.qcuIdNumber}</p>
                  )}
                  {(order.buyerContactNumber || order.buyer?.contactNumber) && (
                    <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                      Contact: {order.buyerContactNumber || order.buyer?.contactNumber}
                    </p>
                  )}
                </div>
                {(order.pickupInstructions || order.deliveryNotes) && (
                  <div className="mt-3 space-y-1 border-t border-slate-200 dark:border-slate-800 pt-2.5 text-xs text-slate-600 dark:text-slate-300">
                    {order.pickupInstructions && (
                      <p>
                        <span className="font-semibold">Pickup Note:</span> {order.pickupInstructions}
                      </p>
                    )}
                    {order.deliveryNotes && (
                      <p>
                        <span className="font-semibold">Notes:</span> {order.deliveryNotes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {Array.isArray(order.refundRequests) && order.refundRequests.length > 0 && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Refund Requests
                </h2>
                <span className="text-xs font-semibold text-slate-500">
                  {order.refundRequests.length}
                </span>
              </div>
              <div className="space-y-3">
                {order.refundRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {req.type} Refund · ₱{Number(req.approvedAmount ?? req.requestedAmount ?? 0).toFixed(2)}
                      </span>
                      <span className="rounded-full border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-950/40 px-2.5 py-0.5 text-[11px] font-bold text-purple-700 dark:text-purple-300">
                        {REFUND_STATUS_LABELS[req.status] || req.status}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{req.description}</p>
                    {req.sellerNote && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold">Seller note:</span> {req.sellerNote}
                      </p>
                    )}
                    {req.adminNote && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                        <span className="font-semibold">Admin resolution:</span> {req.adminNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col space-y-6 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Order Actions</h2>
            <p className="mb-5 mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Manage transaction status and campus communication
            </p>

            <div>
              <button
                type="button"
                className="flex w-full items-center justify-center space-x-2 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-bold text-[#0369A1] dark:text-sky-300 transition-colors hover:bg-sky-50 dark:hover:bg-sky-950/40 print:hidden"
                onClick={() => openSeller({ key: `order-${order.id}`, name: seller, initials })}
              >
                <Icon name="chat" className="h-4 w-4 text-[#0369A1] dark:text-sky-300" />
                <span>Message seller</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="mt-2.5 flex w-full items-center justify-center space-x-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-100 transition-colors hover:bg-slate-50 dark:hover:bg-slate-700 print:hidden"
              >
                <FileText className="h-4 w-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                <span>Print / Save E-Receipt</span>
              </button>
              {order.orderStatus === "PENDING_PAYMENT" && order.payment?.method === "GCASH_PAYMONGO" && (
                <button
                  type="button"
                  disabled={verifyingPayment}
                  onClick={handleVerifyOrResumePayment}
                  className="mt-2.5 flex w-full items-center justify-center space-x-2 rounded-full bg-[#0369A1] dark:bg-amber-400 px-4 py-2.5 text-sm font-bold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#075985] dark:hover:bg-amber-300 disabled:opacity-50 print:hidden"
                >
                  <Icon name="wallet" className="h-4 w-4" />
                  <span>{verifyingPayment ? "Checking PayMongo…" : "Complete / Verify Payment"}</span>
                </button>
              )}
            </div>

            {(order.orderStatus === "READY_FOR_PICKUP" || order.orderStatus === "OUT_FOR_DELIVERY") && (
              <div className="mt-3 rounded-2xl border border-sky-200 dark:border-sky-800/70 bg-sky-50/80 dark:bg-sky-950/30 px-3.5 py-2.5 text-xs text-sky-800 dark:text-sky-200">
                <p className="font-semibold">
                  {order.orderStatus === "READY_FOR_PICKUP" ? "Ready for campus pickup" : "Out for campus delivery"}
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  Once you receive your items, confirm receipt below to complete this order.
                </p>
                {canConfirmReceived(order) && (
                  <button
                    type="button"
                    disabled={completing}
                    onClick={() => setConfirmReceive(true)}
                    className="mt-2.5 flex w-full items-center justify-center rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50 print:hidden"
                  >
                    {completing ? "Confirming…" : "Order Received"}
                  </button>
                )}
              </div>
            )}

            {canCancelOrder ? (
              <div className="mt-3 text-center">
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={() => setConfirmCancel(true)}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 transition-colors hover:text-rose-600 dark:hover:text-rose-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {cancelling ? "Cancelling…" : "Cancel order"}
                </button>
              </div>
            ) : (cancelRestrictionReason || (orderHasPerishable && !isTerminalNegative && order.orderStatus !== "COMPLETED")) ? (
              <div className="mt-3 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                <p className="font-semibold">Non-cancellable (Perishable Goods)</p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  {cancelRestrictionReason || "Perishable goods (Food & Beverages) cannot be cancelled once the order has been placed."}
                </p>
              </div>
            ) : null}
            {cancelError && (
              <p className="mt-2 text-center text-xs font-medium text-rose-600 dark:text-rose-400">{cancelError}</p>
            )}

            <div className="mt-4">
              <button
                type="button"
                disabled={order.orderStatus !== "COMPLETED"}
                onClick={() => setShowRating(true)}
                className="w-full rounded-full border border-amber-300 dark:border-amber-600/60 px-4 py-2.5 text-sm font-bold text-amber-600 dark:text-amber-300 transition hover:bg-amber-50 dark:hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {Array.isArray(order.reviews) && order.reviews.length > 0 ? "★ Edit product rating" : "★ Rate products"}
              </button>
            </div>

            <div className="mt-3">
              <button
                type="button"
                onClick={() => setShowReceipt(true)}
                className="flex w-full items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                View / Print Receipt
              </button>
            </div>

            {canRequestRefund(order) && (
              <button
                type="button"
                onClick={() => setShowRefundModal(true)}
                className="mt-3 flex w-full items-center justify-center rounded-full border border-rose-300 dark:border-rose-800 px-4 py-2.5 text-sm font-bold text-rose-600 dark:text-rose-400 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                Request Refund
              </button>
            )}

            {canReportIssue(order) && (
              <Link
                to={`/marketplace/support?orderId=${encodeURIComponent(order.id)}`}
                className="mt-2.5 flex w-full items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Open Support Ticket
              </Link>
            )}

            <div className="mt-6 space-y-3.5 border-t border-slate-100 dark:border-slate-800 pt-5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Payment Method</span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">{paymentMethodLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Payment Status</span>
                <span className={`font-bold ${getPaymentStatusTextClass(paymentStatusRaw)}`}>{paymentStatusLabel}</span>
              </div>
              {order.payment?.paymongoCheckoutId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">PayMongo Session</span>
                  <span className="font-mono text-[11px] font-bold text-[#0369A1] dark:text-sky-300 break-all">
                    {order.payment.paymongoCheckoutId}
                  </span>
                </div>
              )}
              {order.payment?.paidAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Paid At</span>
                  <span className="font-medium text-right text-emerald-700 dark:text-emerald-400">
                    {formatDateTime(order.payment.paidAt)}
                  </span>
                </div>
              )}
              {paymentRef && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Payment Reference</span>
                  <span className="truncate max-w-[180px] font-mono text-[11px] font-bold tracking-wider text-slate-800 dark:text-slate-100" title={paymentRef}>
                    {paymentRef}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Fulfillment Type</span>
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {order.deliveryMethod === "ROOM_TO_ROOM" ? "Room-to-room delivery" : "Pickup"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Seller</span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">{seller}</span>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Need campus mediation?</span>
              <Link
                to="/marketplace/support"
                className="flex items-center space-x-1 font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                <span>Support Center</span>
                <Icon name="external" className="h-3.5 w-3.5" strokeWidth={2} />
              </Link>
            </div>
          </div>
        </aside>
      </div>

      <Lightbox
        key={zoom?.id}
        open={!!zoom}
        onClose={() => setZoom(null)}
        title={zoom?.name}
        images={zoom ? galleryFor(zoom.id, zoom.imageUrls, zoom.name) : []}
      />

      <RefundRequestModal
        open={showRefundModal}
        order={order}
        submitting={submittingRefund}
        onCancel={() => setShowRefundModal(false)}
        onSubmit={handleRefundSubmit}
      />

      <OrderReceiptModal
        open={showReceipt}
        order={order}
        onClose={() => setShowReceipt(false)}
      />

      {showRating && (
        <RatingModal
          order={order}
          seller={seller}
          initials={initials}
          orderRef={`#${order.orderNumber}`}
          onClose={() => setShowRating(false)}
          onSubmitted={async () => {
            toast.success("Product ratings saved!");
            setShowRating(false);
            await loadOrder({ silent: true, background: true });
          }}
        />
      )}
    </div>
  );
}
