import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import RatingModal from "../../components/OrderPage/RatingModal.jsx";
import { SkeletonOrderList } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import { useToast } from "../../../../components/toast";
import { useRatings } from "../../../../lib/RatingContext.jsx";
import OrderCard from "../OrderPage/OrderCard.jsx";
import { categories } from "../OrderPage/orderCategories.js";
import { getMyOrders } from "../../api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { DEMO_BUYER_ORDERS } from "../../../../lib/demoData.js";

const RATED_STORAGE_KEY = "bizzyqcu_rated_orders_v1";
const PAGE_SIZE = 6;

const STATUS_LABELS = {
  PENDING_PAYMENT: "To pay",
  PENDING_CONFIRMATION: "Waiting for approval",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const tiles = categories.filter((c) => c.id !== "all");

function getOrderTone(orderStatus) {
  if (orderStatus === "COMPLETED") return "emerald";
  if (orderStatus === "CANCELLED") return "rose";
  if (orderStatus === "PENDING_PAYMENT" || orderStatus === "PENDING_CONFIRMATION") return "amber";
  return "sky";
}

function mapOrders(list) {
  return list.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    seller: order.store?.name || "Campus Store",
    status: STATUS_LABELS[order.orderStatus] || order.orderStatus,
    rawStatus: order.orderStatus,
    tone: getOrderTone(order.orderStatus),
    total: Number(order.totalAmount || 0),
    fulfillment: order.deliveryMethod === "ROOM_TO_ROOM" ? "Room-to-room delivery" : "Pickup",
    createdAt: order.createdAt,
  }));
}

export default function MB_OrdersPage() {
  const { addRating } = useRatings();
  const toast = useToast();
  const [active, setActive] = useState("all");
  const [page, setPage] = useState(1);
  const [ratingFor, setRatingFor] = useState(null);
  const [rated, setRated] = useState(() => {
    try {
      const raw = localStorage.getItem(RATED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [usingDemo, setUsingDemo] = useState(false);

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await getMyOrders();
        const raw = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setOrders(mapOrders(raw));
        setUsingDemo(false);
      } catch (err) {
        if (silent) {
          toast.error(getErrorMessage(err, "Unable to refresh orders."));
        }
        setOrders(mapOrders(DEMO_BUYER_ORDERS));
        setUsingDemo(true);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const current = categories.find((c) => c.id === active) || categories[0];
  const visible = useMemo(() => orders.filter(current.match), [current, orders]);

  useEffect(() => {
    setPage(1);
  }, [active]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const paginated = useMemo(
    () => visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [visible, page]
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">My Orders</h1>
        <button
          type="button"
          onClick={() => loadOrders({ silent: true })}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
        >
          <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {usingDemo && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
          Showing sample QCU orders while offline.
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">My Purchases</p>
          <button
            type="button"
            onClick={() => setActive("all")}
            className="flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-amber-400"
          >
            View all
            <Icon name="chevronDown" className="h-3 w-3 -rotate-90" />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {tiles.map((t) => {
            const count = orders.filter(t.match).length;
            const selected = active === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setActive(selected ? "all" : t.id)}
                className="flex flex-col items-center gap-2 text-center transition active:scale-95"
              >
                <span
                  className={`relative flex h-12 w-12 items-center justify-center rounded-xl border transition ${
                    selected
                      ? "border-[#0284C7] dark:border-amber-400 bg-sky-100 dark:bg-amber-400/15 text-[#0284C7] dark:text-amber-300"
                      : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <Icon name={t.icon} className="h-5 w-5" />
                  {count > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                      {count}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] font-semibold leading-tight ${
                    selected ? "text-[#0284C7] dark:text-amber-300" : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {t.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{current.label}</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {visible.length} {visible.length === 1 ? "order" : "orders"}
        </span>
      </div>

      {loading ? (
        <SkeletonOrderList count={3} />
      ) : visible.length === 0 ? (
        <EmptyState
          variant="orders"
          title="No orders in this category yet"
          description="Purchases you place on BizzyQCU appear here."
          action={
            <Link
              to="/marketplace"
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
            >
              Browse Marketplace
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-3">
            {paginated.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                rated={!!rated[o.id]}
                onRate={setRatingFor}
                onUpdated={() => loadOrders({ silent: true })}
              />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={visible.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}

      {ratingFor && (
        <RatingModal
          seller={ratingFor.seller}
          initials={ratingFor.seller
            .split(" ")
            .filter(Boolean)
            .map((w) => w[0])
            .join("")
            .slice(0, 2)}
          orderRef={`#${ratingFor.orderNumber}`}
          onClose={() => setRatingFor(null)}
          onSubmit={({ rating, comment }) => {
            addRating(ratingFor.seller, rating, comment);
            const next = { ...rated, [ratingFor.id]: true };
            setRated(next);
            try {
              localStorage.setItem(RATED_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // ignore
            }
            toast.success(`Rated ${ratingFor.seller}!`);
            setRatingFor(null);
          }}
        />
      )}
    </div>
  );
}
