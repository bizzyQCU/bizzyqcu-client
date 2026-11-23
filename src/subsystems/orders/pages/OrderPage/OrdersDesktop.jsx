import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import RatingModal from "../../components/OrderPage/RatingModal.jsx";
import { SkeletonOrderList } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import { useToast } from "../../../../components/toast";
import { useRatings } from "../../../../lib/RatingContext.jsx";
import OrderCard from "./OrderCard.jsx";
import { categories } from "./orderCategories.js";
import { getMyOrders } from "../../api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { DEMO_BUYER_ORDERS } from "../../../../lib/demoData.js";

const RATED_STORAGE_KEY = "bizzyqcu_rated_orders_v1";
const PAGE_SIZE = 8;

const STATUS_LABELS = {
  PENDING_PAYMENT: "To pay",
  PENDING_CONFIRMATION: "Waiting for approval",
  PREPARING: "Preparing",
  READY_FOR_PICKUP: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

function readRatedMap() {
  try {
    const raw = localStorage.getItem(RATED_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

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

export default function OrdersDesktop() {
  const { addRating } = useRatings();
  const toast = useToast();
  const [active, setActive] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [ratingFor, setRatingFor] = useState(null);
  const [rated, setRated] = useState(readRatedMap);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [usingDemo, setUsingDemo] = useState(false);

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await getMyOrders();
        const raw = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        if (raw.length > 0) {
          setOrders(mapOrders(raw));
          setUsingDemo(false);
        } else {
          setOrders([]);
          setUsingDemo(false);
        }
      } catch (err) {
        const msg = getErrorMessage(err, "Unable to fetch orders.");
        if (silent) toast.error(msg);
        setOrders(mapOrders(DEMO_BUYER_ORDERS));
        setUsingDemo(true);
        setError(null);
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
  const visible = useMemo(
    () =>
      orders
        .filter(current.match)
        .filter((o) =>
          `${o.orderNumber} ${o.seller} ${o.status}`.toLowerCase().includes(query.toLowerCase())
        ),
    [orders, current, query]
  );

  useEffect(() => {
    setPage(1);
  }, [active, query]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const paginated = useMemo(
    () => visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [visible, page]
  );

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <aside className="w-full shrink-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm lg:w-60">
        <div className="flex items-center gap-3 pb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950">
            <Icon name="bag" className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">My Orders</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Manage your purchases</p>
          </div>
        </div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Orders
        </p>
        <nav className="space-y-1" aria-label="Order categories">
          {categories.map((c) => {
            const selected = active === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-current={selected ? "page" : undefined}
                onClick={() => setActive(c.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                  selected
                    ? "bg-sky-100/80 dark:bg-sky-950/60 font-semibold text-slate-900 dark:text-slate-100"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    name={c.icon}
                    className={`h-4 w-4 ${selected ? "text-[#0284C7] dark:text-amber-400" : "text-slate-400 dark:text-slate-500"}`}
                  />
                  {c.label}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    selected
                      ? "bg-white dark:bg-slate-900 text-sky-700 dark:text-amber-300"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {orders.filter(c.match).length}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      <section className="min-w-0 flex-1 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              {current.label}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {visible.length} {visible.length === 1 ? "order" : "orders"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Icon name="search" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search orders or sellers"
                placeholder="Search orders or sellers..."
                className="w-full rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-2 pl-9 pr-4 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <button
              type="button"
              onClick={() => loadOrders({ silent: true })}
              disabled={loading || refreshing}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm transition hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
            </button>
          </div>
        </div>

        {usingDemo && (
          <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-500/10 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200">
            Showing sample QCU orders because the live orders endpoint is currently unavailable.
          </div>
        )}

        {loading ? (
          <SkeletonOrderList count={4} />
        ) : error ? (
          <EmptyState
            variant="orders"
            title="Could not load orders"
            description={error}
            action={
              <button
                type="button"
                onClick={() => loadOrders({ silent: true })}
                className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
              >
                Try again
              </button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            variant="orders"
            title={query ? "No orders match your search" : "No orders in this category yet"}
            description="Orders placed from QCU campus stores will appear here with real-time status tracking."
            action={
              <Link
                to="/marketplace"
                className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
              >
                Explore Marketplace
              </Link>
            }
          />
        ) : (
          <>
            <div className="space-y-4">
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
      </section>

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
              // ignore quota error
            }
            toast.success(`Thank you for rating ${ratingFor.seller}!`);
            setRatingFor(null);
          }}
        />
      )}
    </div>
  );
}
