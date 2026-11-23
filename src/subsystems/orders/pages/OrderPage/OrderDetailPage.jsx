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
import { canConfirmReceived, canRequestRefund } from "../../../../lib/orderRules.js";
import { getOrderById, cancelOrder, updateOrderStatus } from "../../api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { DEMO_BUYER_ORDERS } from "../../../../lib/demoData.js";

const STATUS_LABELS = {
  PENDING_PAYMENT: "To pay",
  PENDING_CONFIRMATION: "Waiting for approval",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function getTimelineSteps(orderStatus, deliveryMethod) {
  if (orderStatus === "CANCELLED") {
    return [
      { label: "Order Placed", state: "done" },
      { label: "Cancelled", state: "current" },
    ];
  }

  const fulfillmentLabel = deliveryMethod === "ROOM_TO_ROOM" ? "Out for delivery" : "Ready for pickup";

  const stages = [
    { label: "Waiting for approval" },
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
  const [refundRequested, setRefundRequested] = useState(false);
  const [rated, setRated] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmReceived, setConfirmReceived] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [showRating, setShowRating] = useState(false);
  const [zoom, setZoom] = useState(null);

  const isDemo = String(id).startsWith("demo-");

  const loadOrder = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);

      if (isDemo) {
        const found = DEMO_BUYER_ORDERS.find((o) => o.id === id) || null;
        setOrder(found);
        setStatus(found ? STATUS_LABELS[found.orderStatus] ?? found.orderStatus : null);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        const res = await getOrderById(id);
        setOrder(res.data);
        setStatus(STATUS_LABELS[res.data.orderStatus] ?? res.data.orderStatus);
      } catch (err) {
        const fallback = DEMO_BUYER_ORDERS.find((o) => o.id === id);
        if (fallback) {
          setOrder(fallback);
          setStatus(STATUS_LABELS[fallback.orderStatus] ?? fallback.orderStatus);
        } else {
          setError(err);
          if (silent) toast.error(getErrorMessage(err, "Unable to refresh order."));
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id, isDemo, toast]
  );

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleCancel = async () => {
    setConfirmCancel(false);
    setCancelling(true);
    setCancelError(null);
    try {
      if (isDemo) {
        setOrder((prev) => ({ ...prev, orderStatus: "CANCELLED" }));
        setStatus("Cancelled");
        toast.success("Order cancelled.");
      } else {
        const res = await cancelOrder(order.id);
        setOrder((prev) => ({
          ...prev,
          orderStatus: res.data.orderStatus,
          updatedAt: res.data.updatedAt,
        }));
        setStatus(STATUS_LABELS[res.data.orderStatus] ?? res.data.orderStatus);
        toast.success(`Order #${order.orderNumber} cancelled.`);
      }
    } catch (err) {
      const msg = getErrorMessage(err, "Failed to cancel order.");
      setCancelError(msg);
      toast.error(msg);
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmReceived = async () => {
    setConfirmReceived(false);
    try {
      if (!isDemo) {
        await updateOrderStatus(order.id, "COMPLETED");
      }
      setOrder((prev) => ({ ...prev, orderStatus: "COMPLETED" }));
      setStatus("Completed");
      toast.success("Order marked as completed!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not update order status."));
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
  const live = { ...order, status, refundRequested };
  const canCancelOrder =
    order.orderStatus === "PENDING_PAYMENT" || order.orderStatus === "PENDING_CONFIRMATION";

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
      <ConfirmDialog
        open={confirmReceived}
        title="Confirm order received?"
        message="Confirm only after receiving and checking your items."
        confirmLabel="Confirm received"
        tone="primary"
        onCancel={() => setConfirmReceived(false)}
        onConfirm={handleConfirmReceived}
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
                className="flex w-full items-center justify-center space-x-2 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-bold text-[#0369A1] dark:text-sky-300 transition-colors hover:bg-sky-50 dark:hover:bg-sky-950/40"
                onClick={() => openSeller({ key: `order-${order.id}`, name: seller, initials })}
              >
                <Icon name="chat" className="h-4 w-4 text-[#0369A1] dark:text-sky-300" />
                <span>Message seller</span>
              </button>
            </div>

            {canConfirmReceived(live) && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setConfirmReceived(true)}
                  className="w-full rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  Confirm Order Received
                </button>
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
                disabled={rated || status !== "Completed"}
                onClick={() => setShowRating(true)}
                className="w-full rounded-full border border-amber-300 dark:border-amber-600/60 px-4 py-2.5 text-sm font-bold text-amber-600 dark:text-amber-300 transition hover:bg-amber-50 dark:hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {rated ? "Rating submitted" : "★ Rate seller"}
              </button>
            </div>

            {canRequestRefund(live) && (
              <button
                type="button"
                onClick={() => {
                  setRefundRequested(true);
                  toast.info("Refund request submitted for admin review.");
                }}
                className="mt-3 w-full rounded-full border border-rose-300 dark:border-rose-800 px-4 py-2.5 text-sm font-bold text-rose-600 dark:text-rose-400 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                Request refund (stale item)
              </button>
            )}
            {refundRequested && (
              <p className="mt-2 text-center text-[11px] text-rose-600 dark:text-rose-400">
                Refund requested. Customer support will review it.
              </p>
            )}

            <div className="mt-6 space-y-3.5 border-t border-slate-100 dark:border-slate-800 pt-5 text-xs">
              {order.payment?.id && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Payment Reference</span>
                  <span className="font-mono font-bold tracking-wider text-slate-800 dark:text-slate-100">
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
            toast.success(`Rated ${seller}!`);
            setShowRating(false);
          }}
        />
      )}
    </div>
  );
}
