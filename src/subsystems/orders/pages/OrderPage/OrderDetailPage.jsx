import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import RatingModal from "../../components/OrderPage/RatingModal.jsx";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import Lightbox from "../../components/MarketPage/Lightbox.jsx";
import { SkeletonDetail } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { useMessages } from "../../../../lib/MessageContext.jsx";
import { useRatings } from "../../../../lib/RatingContext.jsx";
import ProductArt, { galleryFor } from "../../components/MarketPage/ProductArt.jsx";
import { canCancel, canReportIssue } from "../../../../lib/orderRules.js";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../../../lib/constants.js";
import { emitLiveSync } from "../../../../lib/liveSync.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { getOrderById, cancelOrder, verifyOrderPayment } from "../../api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";

const RATED_STORAGE_KEY = "bizzyqcu_rated_orders_v1";

function readRatedMap() {
  try {
    const raw = localStorage.getItem(RATED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function getTimelineSteps(orderStatus, deliveryMethod) {
  if (orderStatus === "CANCELLED") {
    return [
      { label: "Order Placed", state: "done" },
      { label: "Cancelled", state: "current" },
    ];
  }

  const fulfillmentLabel = deliveryMethod === "ROOM_TO_ROOM" ? "Out for Delivery" : "Ready for Pickup";
  const initialLabel = orderStatus === "PENDING_PAYMENT" ? "Pending Payment" : "Pending Confirmation";

  const stages = [
    { label: initialLabel },
    { label: "Preparing" },
    { label: fulfillmentLabel },
    { label: "Completed" },
  ];

  const rankMap = {
    PENDING_PAYMENT: 0,
    PENDING_CONFIRMATION: 0,
    PREPARING: 1,
    READY_FOR_PICKUP: 2,
    OUT_FOR_DELIVERY: 2,
    COMPLETED: 3,
  };

  const currentRank = rankMap[orderStatus] ?? 0;

  return stages.map((stage, idx) => ({
    label: stage.label,
    state: idx < currentRank ? "done" : idx === currentRank ? "current" : "todo",
  }));
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const { openSeller } = useMessages();
  const { addRating } = useRatings();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [status, setStatus] = useState(null);
  const [rated, setRated] = useState(() => Boolean(readRatedMap()[id]));
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [showRating, setShowRating] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  useEffect(() => {
    setRated(Boolean(readRatedMap()[id]));
  }, [id]);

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

  const handleCancel = async () => {
    setConfirmCancel(false);
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await cancelOrder(order.id);
      setOrder((prev) => ({
        ...prev,
        orderStatus: res.data.orderStatus,
        updatedAt: res.data.updatedAt,
      }));
      setStatus(ORDER_STATUS_LABELS[res.data.orderStatus] ?? res.data.orderStatus);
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
  const canCancelOrder = canCancel(order);
  const paymentStatusLabel = PAYMENT_STATUS_LABELS[order.payment?.status] || order.payment?.status || "Pending";

  return (
    <div className="mx-auto max-w-[1440px]">
      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this order?"
        message="The seller will be notified. Cancelled orders can't be restored."
        confirmLabel="Cancel order"
        tone="danger"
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
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFD444]/60 dark:border-amber-500/40 bg-[#FFD444]/20 dark:bg-amber-500/15 px-3 py-1 text-xs font-bold text-[#854D0E] dark:text-amber-300">
            <span className="h-2 w-2 rounded-full bg-[#EAB308] dark:bg-amber-400" />
            {status}
          </span>
        </div>
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          {new Date(order.createdAt).toLocaleDateString()}
        </p>
      </div>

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
                {getTimelineSteps(order.orderStatus, order.deliveryMethod).map((step, idx, arr) => {
                  const isDone = step.state === "done";
                  const isCurrent = step.state === "current";
                  const isLast = idx === arr.length - 1;
                  const currentIdx = arr.findIndex((s) => s.state === "current");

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
                        className={`relative z-10 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full transition-all ${
                          isDone
                            ? "bg-emerald-500 text-white shadow-sm ring-4 ring-white dark:ring-slate-900"
                            : isCurrent
                              ? "bg-sky-500 dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm ring-4 ring-sky-100 dark:ring-amber-500/20"
                              : "border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        }`}
                      >
                        {isDone && <Icon name="check" className="h-4 w-4" strokeWidth={3} />}
                        {isCurrent && <span className="h-2 w-2 rounded-full bg-white dark:bg-slate-950" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-start justify-between">
                {getTimelineSteps(order.orderStatus, order.deliveryMethod).map((step) => {
                  const isDone = step.state === "done";
                  const isCurrent = step.state === "current";

                  return (
                    <div key={step.label} className="flex flex-1 flex-col items-center">
                      <p
                        className={`text-center text-xs font-semibold ${
                          isCurrent
                            ? "font-bold text-sky-600 dark:text-amber-300"
                            : isDone
                              ? "text-slate-700 dark:text-slate-200"
                              : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {step.label}
                      </p>
                      {isCurrent && (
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
                            Qty: {i.quantity}
                          </span>
                        </div>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-900 dark:text-amber-300">₱{price.toFixed(2)}</span>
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
                </div>
              </div>
            </div>
          </section>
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
                <Icon name="document" className="h-4 w-4 text-slate-600 dark:text-slate-300" />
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
                  Your seller will mark this order as Completed upon physical handover.
                </p>
              </div>
            )}

            {canCancelOrder && (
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
            )}
            {cancelError && (
              <p className="mt-2 text-center text-xs font-medium text-rose-600 dark:text-rose-400">{cancelError}</p>
            )}

            <div className="mt-4">
              <button
                type="button"
                disabled={rated || order.orderStatus !== "COMPLETED"}
                onClick={() => setShowRating(true)}
                className="w-full rounded-full border border-amber-300 dark:border-amber-600/60 px-4 py-2.5 text-sm font-bold text-amber-600 dark:text-amber-300 transition hover:bg-amber-50 dark:hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {rated ? "Rating submitted" : "★ Rate seller"}
              </button>
            </div>

            {canReportIssue(order) && (
              <Link
                to={`/marketplace/support?orderId=${encodeURIComponent(order.id)}`}
                className="mt-3 flex w-full items-center justify-center rounded-full border border-rose-300 dark:border-rose-800 px-4 py-2.5 text-sm font-bold text-rose-600 dark:text-rose-400 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                Report Issue / Request Refund
              </Link>
            )}

            <div className="mt-6 space-y-3.5 border-t border-slate-100 dark:border-slate-800 pt-5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Payment Status</span>
                <span className="font-semibold text-slate-800 dark:text-slate-100">{paymentStatusLabel}</span>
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
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    {new Date(order.payment.paidAt).toLocaleString("en-PH", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
              )}
              {order.payment?.id && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Payment Reference</span>
                  <span className="font-mono text-[11px] font-bold tracking-wider text-slate-800 dark:text-slate-100 break-all">
                    {order.payment.id}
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

      {showRating && (
        <RatingModal
          seller={seller}
          initials={initials}
          orderRef={`#${order.orderNumber}`}
          onClose={() => setShowRating(false)}
          onSubmit={({ rating, comment }) => {
            addRating(seller, rating, comment);
            setRated(true);
            try {
              const next = { ...readRatedMap(), [order.id]: true };
              localStorage.setItem(RATED_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore storage quota errors
            }
            toast.success(`Rated ${seller}!`);
            setShowRating(false);
          }}
        />
      )}
    </div>
  );
}
