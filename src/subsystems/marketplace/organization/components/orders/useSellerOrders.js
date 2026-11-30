import { useState, useMemo, useEffect, useCallback } from "react";
import {
  getSellerOrders,
  updateOrderStatus,
  getMyStore,
  getErrorMessage,
} from "../../../api";
import { toast } from "../../../../../components/toast";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../../../../lib/constants.js";
import { emitLiveSync } from "../../../../../lib/liveSync.js";
import useLiveSync from "../../../../../hooks/useLiveSync.js";
import { useFilterParams } from "../../../../../hooks/useFilterParams.js";
import { computeDatePresetRange } from "../../../../../lib/filterUtils.js";
import { useSellerBrand } from "../../../shared/SellerBrandContext.jsx";
import { resolveProductCategoryName } from "../../../../../lib/categories.js";

const PAGE_SIZE = 6;

const SELLER_ORDERS_FILTER_DEFAULTS = {
  search: "",
  categories: [],
  statuses: [],
  paymentStatuses: [],
  deliveryMethod: "",
  paymentMethod: "",
  datePreset: "all",
  from: "",
  to: "",
  sort: "newest",
  page: 1,
};

function normaliseOrder(raw) {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const itemCategories = Array.from(
    new Set(
      rawItems
        .map((i) =>
          resolveProductCategoryName(
            {
              id: i.product?.id || i.productId,
              category: i.product?.category || i.category,
            },
            ""
          )
        )
        .filter(Boolean)
    )
  );
  const firstProductCategory = itemCategories[0] || "—";
  const rawPaymentStatus = raw.payment?.status ?? "PENDING";

  return {
    _id: raw.id,
    id: raw.orderNumber || raw.id,
    orderNumber: raw.orderNumber || raw.id,
    createdAtIso: raw.createdAt,
    date: new Date(raw.createdAt).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }),
    buyer: raw.buyer?.fullName ?? "Campus Buyer",
    studentId: raw.buyer?.qcuIdNumber ?? null,
    items:
      rawItems
        .map((i) => i.productNameSnapshot || i.product?.name || "Item")
        .join(", ") || "—",
    itemsList: rawItems.map((i) => {
      const name = i.productNameSnapshot || i.product?.name || "Item";
      const unitVal = Number(i.unitPriceSnapshot ?? i.priceAtPurchase ?? i.product?.price ?? 0);
      const qty = Number(i.quantity || 1);
      const sub = Number(i.subtotal ?? unitVal * qty);
      return {
        name,
        qty,
        unit: `₱${unitVal.toFixed(2)}`,
        price: `₱${sub.toFixed(2)}`,
      };
    }),
    category: firstProductCategory,
    categories: itemCategories,
    totalAmountNum: Number(raw.totalAmount || 0),
    total: `₱${Number(raw.totalAmount || 0).toFixed(2)}`,
    paymentStatus: PAYMENT_STATUS_LABELS[rawPaymentStatus] ?? rawPaymentStatus,
    _rawPaymentStatus: rawPaymentStatus,
    _rawPaymentMethod: raw.paymentMethod,
    orderStatus: ORDER_STATUS_LABELS[raw.orderStatus] ?? raw.orderStatus,
    _rawStatus: raw.orderStatus,
    deliveryMethod: raw.deliveryMethod,
    campusBuilding: raw.campusBuilding,
    campusRoomNumber: raw.campusRoomNumber,
    pickupInstructions: raw.pickupInstructions,
    deliveryNotes: raw.deliveryNotes,
    buyerContactNumber: raw.buyerContactNumber || raw.buyer?.contactNumber || null,
    cancellationReason: raw.cancellationReason || null,
    cancelledByRole: raw.cancelledByRole || null,
    cancelledAt: raw.cancelledAt || null,
    paidAt: raw.payment?.paidAt || null,
    paymentRef:
      raw.payment?.paymongoPaymentIntentId ||
      raw.payment?.paymongoCheckoutId ||
      raw.payment?.id ||
      null,
    refundedAmount: Number(raw.payment?.refundedAmount || 0),
    statusHistory: Array.isArray(raw.statusHistory) ? raw.statusHistory : [],
    paymentMethod: raw.paymentMethod === "GCASH_PAYMONGO" ? "GCash (PayMongo)" : "Cash",
    pickupBooth: raw.store?.pickupLocation ?? null,
    messageCount: raw._count?.messages ?? 0,
  };
}

function isThisWeek(dateInput) {
  if (!dateInput) return false;
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  const startOfWeek = new Date(now);
  // Start rolling 7-day / Monday-anchored window accurately in local time
  startOfWeek.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  startOfWeek.setHours(0, 0, 0, 0);
  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);
  return date >= startOfWeek && date < endOfWeek;
}

export function useSellerOrders() {
  const brand = useSellerBrand();
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    setFilters,
    resetFilters,
  } = useFilterParams(SELLER_ORDERS_FILTER_DEFAULTS, {
    ignoreCountKeys: ["page", "sort", "datePreset"],
  });

  const [rawOrders, setRawOrders] = useState([]);
  const [storeInfo, setStoreInfo] = useState({
    name: brand.defaultStoreName,
    pickupLocation: brand.defaultPickupLocation,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updating, setUpdating] = useState(false);

  const searchTerm = searchInput;
  const setSearchTerm = useCallback(
    (val) => {
      if (!val) clearSearch();
      else setSearchInput(val);
    },
    [clearSearch, setSearchInput]
  );

  const appliedFilters = useMemo(
    () => ({
      selectedCategories: Array.isArray(values.categories) ? values.categories : [],
      selectedStatuses: Array.isArray(values.statuses) ? values.statuses : [],
      selectedPaymentStatuses: Array.isArray(values.paymentStatuses) ? values.paymentStatuses : [],
      deliveryMethod: values.deliveryMethod || "",
      paymentMethod: values.paymentMethod || "",
    }),
    [
      values.categories,
      values.statuses,
      values.paymentStatuses,
      values.deliveryMethod,
      values.paymentMethod,
    ]
  );

  const setAppliedFilters = useCallback(
    (filters) => {
      setFilters({
        categories: Array.isArray(filters.selectedCategories) ? filters.selectedCategories : [],
        statuses: Array.isArray(filters.selectedStatuses) ? filters.selectedStatuses : [],
        paymentStatuses: Array.isArray(filters.selectedPaymentStatuses)
          ? filters.selectedPaymentStatuses
          : [],
        deliveryMethod: filters.deliveryMethod ?? values.deliveryMethod ?? "",
        paymentMethod: filters.paymentMethod ?? values.paymentMethod ?? "",
      });
    },
    [setFilters, values.deliveryMethod, values.paymentMethod]
  );

  const datePreset = values.datePreset || "all";
  const from = values.from || "";
  const to = values.to || "";
  const setDateRange = useCallback(
    ({ preset = "all", from: nextFrom = "", to: nextTo = "" } = {}) => {
      setFilters({ datePreset: preset, from: nextFrom, to: nextTo });
    },
    [setFilters]
  );

  const thisWeekOnly = datePreset === "7d";
  const setThisWeekOnly = useCallback(
    (updater) => {
      const nextBool = typeof updater === "function" ? updater(thisWeekOnly) : Boolean(updater);
      if (nextBool) {
        setDateRange(computeDatePresetRange("7d"));
      } else {
        setDateRange({ preset: "all", from: "", to: "" });
      }
    },
    [thisWeekOnly, setDateRange]
  );

  const sortBy = values.sort || "newest";
  const setSortBy = useCallback((val) => setFilter("sort", val), [setFilter]);
  const currentPage = values.page || 1;
  const setCurrentPage = useCallback((p) => setFilter("page", p), [setFilter]);

  const fetchStore = useCallback(async () => {
    try {
      const res = await getMyStore();
      const store = res?.data || res;
      if (store) {
        setStoreInfo({
          name: store.name || brand.defaultStoreName,
          pickupLocation: store.pickupLocation || brand.defaultPickupLocation,
        });
      }
    } catch {
      // Fallback labels apply cleanly
    }
  }, [brand.defaultStoreName, brand.defaultPickupLocation]);

  const fetchOrders = useCallback(async ({ silent = false, background = false } = {}) => {
    if (!background) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await getSellerOrders();
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRawOrders(list);
      setError(null);
    } catch (err) {
      if (!background) {
        const msg = getErrorMessage(err, "Unable to fetch live seller orders.");
        if (silent) toast.error(msg);
        setError(msg);
      }
    } finally {
      if (!background) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchStore();
    fetchOrders();
  }, [fetchStore, fetchOrders]);

  useLiveSync(
    useCallback(() => fetchOrders({ silent: true, background: true }), [fetchOrders]),
    { topics: ["orders", "messages"], intervalMs: 5000 }
  );

  const allOrders = useMemo(() => rawOrders.map(normaliseOrder), [rawOrders]);

  useEffect(() => {
    setSelectedOrder((prev) => {
      if (!prev) return prev;
      const updated = allOrders.find((o) => o._id === prev._id);
      return updated || prev;
    });
  }, [allOrders]);

  // Recalculate metrics respecting the "This Week" toggle
  const metrics = useMemo(() => {
    let newOrders = 0;
    let toProcess = 0;
    let inTransit = 0;
    let completed = 0;

    const source = thisWeekOnly
      ? rawOrders.filter((o) => isThisWeek(o.createdAt))
      : rawOrders;

    for (const o of source) {
      if (
        o.orderStatus === "PENDING_PAYMENT" ||
        o.orderStatus === "PENDING_CONFIRMATION"
      ) {
        newOrders += 1;
      } else if (
        o.orderStatus === "PREPARING" ||
        o.orderStatus === "READY_FOR_PICKUP"
      ) {
        toProcess += 1;
      } else if (o.orderStatus === "OUT_FOR_DELIVERY") {
        inTransit += 1;
      } else if (o.orderStatus === "COMPLETED") {
        completed += 1;
      }
    }

    return { newOrders, toProcess, inTransit, completed };
  }, [rawOrders, thisWeekOnly]);

  const updateStatus = useCallback(
    async (order, newStatus, reason) => {
      if (!order?._id) return;
      setUpdating(true);
      try {
        await updateOrderStatus(order._id, newStatus, reason);
        emitLiveSync("orders", { orderId: order._id, orderStatus: newStatus });
        if (newStatus === "CANCELLED" || newStatus === "REJECTED") {
          emitLiveSync("products", { reason: "order_cancelled" });
        }
        await fetchOrders({ silent: true, background: true });
        setSelectedOrder((prev) =>
          prev && prev._id === order._id
            ? {
                ...prev,
                _rawStatus: newStatus,
                orderStatus: ORDER_STATUS_LABELS[newStatus] ?? newStatus,
                cancellationReason: reason?.trim() || prev.cancellationReason,
              }
            : prev
        );
        toast.success(
          `Order #${order.orderNumber} updated to ${ORDER_STATUS_LABELS[newStatus] || newStatus.replace(/_/g, " ")}.`
        );
      } catch (err) {
        toast.error(getErrorMessage(err, "Could not update order status."));
      } finally {
        setUpdating(false);
      }
    },
    [fetchOrders]
  );

  const confirmOrder = useCallback((order) => updateStatus(order, "PREPARING"), [updateStatus]);
  const readyForPickup = useCallback((order) => updateStatus(order, "READY_FOR_PICKUP"), [updateStatus]);
  const outForDelivery = useCallback((order) => updateStatus(order, "OUT_FOR_DELIVERY"), [updateStatus]);
  const completeOrder = useCallback((order) => updateStatus(order, "COMPLETED"), [updateStatus]);
  const cancelOrder = useCallback(
    (order, reason) => updateStatus(order, "CANCELLED", reason),
    [updateStatus]
  );
  const rejectOrder = useCallback(
    (order, reason) => updateStatus(order, "REJECTED", reason),
    [updateStatus]
  );

  const filteredOrders = useMemo(() => {
    const {
      selectedCategories,
      selectedStatuses,
      selectedPaymentStatuses,
      deliveryMethod,
      paymentMethod,
    } = appliedFilters;

    const q = String(values.search || "").trim().toLowerCase();
    const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toMs = to ? new Date(`${to}T23:59:59.999`).getTime() : null;

    const filtered = allOrders.filter((order) => {
      const matchesSearch =
        !q ||
        String(order.id).toLowerCase().includes(q) ||
        order.buyer.toLowerCase().includes(q) ||
        String(order.studentId || "").toLowerCase().includes(q) ||
        order.items.toLowerCase().includes(q);

      const matchesCategory =
        selectedCategories.length === 0 ||
        (Array.isArray(order.categories) && order.categories.length > 0
          ? order.categories.some((c) => selectedCategories.includes(c))
          : selectedCategories.includes(order.category));

      const matchesStatus =
        selectedStatuses.length === 0 ||
        selectedStatuses.includes(order.orderStatus);

      const matchesPayment =
        selectedPaymentStatuses.length === 0 ||
        selectedPaymentStatuses.includes(order.paymentStatus);

      const matchesDelivery =
        !deliveryMethod ||
        String(order.deliveryMethod || "").toUpperCase() === String(deliveryMethod).toUpperCase();

      const matchesPaymentMethod =
        !paymentMethod ||
        (paymentMethod === "ONLINE"
          ? order._rawPaymentMethod === "GCASH_PAYMONGO" || order._rawPaymentMethod === "ONLINE"
          : order._rawPaymentMethod === paymentMethod);

      let matchesDate = true;
      if (fromMs !== null || toMs !== null) {
        const createdMs = order.createdAtIso ? new Date(order.createdAtIso).getTime() : NaN;
        if (!Number.isFinite(createdMs)) matchesDate = false;
        else {
          if (fromMs !== null && createdMs < fromMs) matchesDate = false;
          if (toMs !== null && createdMs > toMs) matchesDate = false;
        }
      }

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStatus &&
        matchesPayment &&
        matchesDelivery &&
        matchesPaymentMethod &&
        matchesDate
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === "amount_desc") return (b.totalAmountNum || 0) - (a.totalAmountNum || 0);
      if (sortBy === "amount_asc") return (a.totalAmountNum || 0) - (b.totalAmountNum || 0);
      const tA = a.createdAtIso ? new Date(a.createdAtIso).getTime() : 0;
      const tB = b.createdAtIso ? new Date(b.createdAtIso).getTime() : 0;
      return sortBy === "oldest" ? tA - tB : tB - tA;
    });
    return sorted;
  }, [allOrders, values.search, appliedFilters, from, to, sortBy]);

  const totalFiltered = filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pagedOrders = filteredOrders.slice(startIndex, startIndex + PAGE_SIZE);

  const pageNumbers = useMemo(() => {
    const pages = [];
    for (let i = 1; i <= totalPages; i++) pages.push(i);
    return pages;
  }, [totalPages]);

  return {
    allOrders,
    searchTerm,
    setSearchTerm,
    clearSearch,
    currentPage,
    setCurrentPage,
    orders: pagedOrders,
    totalFiltered,
    startIndex,
    safePage,
    pageNumbers,
    totalPages,
    isFilterModalOpen,
    setIsFilterModalOpen,
    selectedOrder,
    setSelectedOrder,
    appliedFilters,
    setAppliedFilters,
    datePreset,
    from,
    to,
    setDateRange,
    sortBy,
    setSortBy,
    resetAllFilters: resetFilters,
    thisWeekOnly,
    setThisWeekOnly,
    loading,
    error,
    updating,
    storeInfo,
    metrics,
    refresh: () => fetchOrders({ silent: true }),
    updateStatus,
    confirmOrder,
    readyForPickup,
    outForDelivery,
    completeOrder,
    markCompleted: completeOrder,
    cancelOrder,
    rejectOrder,
  };
}
