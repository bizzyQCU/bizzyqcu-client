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
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../../../lib/constants.js";
import { hasPerishableItems } from "../../../../lib/orderRules.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { useFilterParams } from "../../../../hooks/useFilterParams.js";
import { filterAndSortOrders } from "../../../../lib/filterUtils.js";
import { ActiveFilterChips, DateRangeSelect, FilterBar, FilterMenu } from "../../../../components/filters";

const RATED_STORAGE_KEY = "bizzyqcu_rated_orders_v1";
const PAGE_SIZE = 6;

const ORDER_SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "amount_desc", label: "Total ↓" },
  { value: "amount_asc", label: "Total ↑" },
];

const PAYMENT_METHOD_OPTIONS = [
  { value: "", label: "All Payments" },
  { value: "ONLINE", label: "GCash / PayMongo" },
  { value: "CASH", label: "Cash" },
];

const DELIVERY_METHOD_OPTIONS = [
  { value: "", label: "All Fulfillment" },
  { value: "PICKUP", label: "Campus Pickup" },
  { value: "ROOM_TO_ROOM", label: "Room-to-Room" },
];

const ORDER_FILTER_DEFAULTS = {
  tab: "all",
  search: "",
  paymentMethod: "",
  deliveryMethod: "",
  datePreset: "all",
  from: "",
  to: "",
  sort: "newest",
  page: 1,
};

const tiles = categories.filter((c) => c.id !== "all");

function getOrderTone(orderStatus) {
  if (orderStatus === "COMPLETED") return "emerald";
  if (orderStatus === "CANCELLED" || orderStatus === "REJECTED" || orderStatus === "FAILED") return "rose";
  if (orderStatus === "EXPIRED") return "slate";
  if (orderStatus === "PENDING_PAYMENT" || orderStatus === "PENDING_CONFIRMATION") return "amber";
  return "sky";
}

function mapOrders(list) {
  return list.map((order) => {
    const rawItems = Array.isArray(order.items) ? order.items : [];
    const itemNames = rawItems
      .map((i) => i.productNameSnapshot || i.product?.name)
      .filter(Boolean);
    const firstItemName = itemNames[0];
    const itemsSummary = firstItemName
      ? `${firstItemName}${rawItems.length > 1 ? ` + ${rawItems.length - 1} more` : ""}`
      : null;

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      seller: order.store?.name || "Campus Store",
      status: ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus,
      rawStatus: order.orderStatus,
      paymentStatusRaw: order.payment?.status || "PENDING",
      paymentStatusLabel: PAYMENT_STATUS_LABELS[order.payment?.status] || order.payment?.status || "Pending",
      paymentMethod: order.paymentMethod,
      refundedAmount: Number(order.payment?.refundedAmount || 0),
      hasRefundRequest: Array.isArray(order.refundRequests) && order.refundRequests.length > 0,
      itemsSummary,
      itemNames: itemNames.join(" "),
      hasPerishableItems: hasPerishableItems(order),
      tone: getOrderTone(order.orderStatus),
      total: Number(order.totalAmount || 0),
      deliveryMethod: order.deliveryMethod || "PICKUP",
      fulfillment: order.deliveryMethod === "ROOM_TO_ROOM" ? "Room-to-room delivery" : "Pickup",
      createdAt: order.createdAt,
    };
  });
}

export default function MB_OrdersPage() {
  const { addRating } = useRatings();
  const toast = useToast();
  const {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    setFilters,
    resetFilters,
  } = useFilterParams(ORDER_FILTER_DEFAULTS, {
    ignoreCountKeys: ["page", "sort", "tab", "datePreset"],
  });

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
  const [error, setError] = useState(null);

  const loadOrders = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (!background) {
        if (silent) setRefreshing(true);
        else setLoading(true);
        setError(null);
      }
      try {
        const res = await getMyOrders();
        const raw = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setOrders(mapOrders(raw));
        setError(null);
      } catch (err) {
        if (!background) {
          const msg = getErrorMessage(err, "Unable to fetch orders.");
          setError(msg);
          if (silent) toast.error(msg);
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [toast]
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useLiveSync(
    useCallback(() => loadOrders({ silent: true, background: true }), [loadOrders]),
    { topics: ["orders", "messages"], intervalMs: 5000 }
  );

  const current = categories.find((c) => c.id === values.tab) || categories[0];
  const visible = useMemo(
    () =>
      filterAndSortOrders(
        orders,
        {
          search: values.search,
          paymentMethod: values.paymentMethod,
          deliveryMethod: values.deliveryMethod,
          from: values.from,
          to: values.to,
          sort: values.sort,
        },
        current.match
      ),
    [current, orders, values]
  );

  const activeChips = useMemo(() => {
    const list = [];
    if (values.search) {
      list.push({ key: "search", label: `Search: "${values.search}"`, onRemove: clearSearch });
    }
    if (values.paymentMethod) {
      const pmLabel = PAYMENT_METHOD_OPTIONS.find((o) => o.value === values.paymentMethod)?.label || values.paymentMethod;
      list.push({
        key: "paymentMethod",
        label: `Payment: ${pmLabel}`,
        onRemove: () => setFilter("paymentMethod", ""),
      });
    }
    if (values.deliveryMethod) {
      const dmLabel = DELIVERY_METHOD_OPTIONS.find((o) => o.value === values.deliveryMethod)?.label || values.deliveryMethod;
      list.push({
        key: "deliveryMethod",
        label: `Fulfillment: ${dmLabel}`,
        onRemove: () => setFilter("deliveryMethod", ""),
      });
    }
    if (values.from || values.to) {
      list.push({
        key: "date",
        label: `Date: ${values.from || "…"} → ${values.to || "…"}`,
        onRemove: () => setFilters({ datePreset: "all", from: "", to: "" }),
      });
    }
    return list;
  }, [values, clearSearch, setFilter, setFilters]);

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const paginated = useMemo(
    () => visible.slice((values.page - 1) * PAGE_SIZE, values.page * PAGE_SIZE),
    [visible, values.page]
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

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">My Purchases</p>
          <button
            type="button"
            onClick={() => setFilter("tab", "all")}
            className="flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-amber-400"
          >
            View all
            <Icon name="chevronDown" className="h-3 w-3 -rotate-90" />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {tiles.map((t) => {
            const count = orders.filter(t.match).length;
            const selected = values.tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter("tab", selected ? "all" : t.id)}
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

      <FilterBar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        onClearSearch={clearSearch}
        searchPlaceholder="Search order #, seller, or item..."
        searchLabel="Search orders, sellers, or products"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort orders"
            value={values.sort}
            options={ORDER_SORT_OPTIONS}
            onChange={(nextSort) => setFilter("sort", nextSort)}
            align="right"
          />
        }
      >
        <FilterMenu
          label="Payment"
          ariaLabel="Filter by payment method"
          value={values.paymentMethod}
          options={PAYMENT_METHOD_OPTIONS}
          onChange={(val) => setFilter("paymentMethod", val)}
        />

        <FilterMenu
          label="Fulfillment"
          ariaLabel="Filter by fulfillment method"
          value={values.deliveryMethod}
          options={DELIVERY_METHOD_OPTIONS}
          onChange={(val) => setFilter("deliveryMethod", val)}
        />

        <DateRangeSelect
          preset={values.datePreset}
          from={values.from}
          to={values.to}
          onChange={({ preset, from, to }) =>
            setFilters({ datePreset: preset, from, to })
          }
          align="left"
        />
      </FilterBar>

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{current.label}</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {visible.length} {visible.length === 1 ? "order" : "orders"}
        </span>
      </div>

      <ActiveFilterChips
        chips={activeChips}
        totalCount={loading ? undefined : visible.length}
        resultLabel={visible.length === 1 ? "order" : "orders"}
        onClearAll={resetFilters}
      />

      {loading ? (
        <SkeletonOrderList count={3} />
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
          title={activeChips.length > 0 ? "No orders match your filters" : "No orders in this category yet"}
          description="Purchases you place on BizzyQCU appear here."
          action={
            activeChips.length > 0 ? (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
              >
                Reset Filters
              </button>
            ) : (
              <Link
                to="/marketplace"
                className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
              >
                Browse Marketplace
              </Link>
            )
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
            page={values.page}
            totalPages={totalPages}
            onPageChange={(nextPage) => setFilter("page", nextPage)}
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
