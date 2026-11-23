import { useState, useMemo, useEffect, useCallback } from "react";
import {
  getSellerOrders,
  updateOrderStatus,
  getMyStore,
  getErrorMessage,
} from "../../../api";
import { toast } from "../../../../../components/toast";
import { DEMO_SELLER_ORDERS } from "../../../../../lib/demoData.js";
import { useSellerBrand } from "../../../shared/SellerBrandContext.jsx";

const PAGE_SIZE = 6;

const STATUS_DISPLAY = {
  PENDING_PAYMENT: "Processing",
  PENDING_CONFIRMATION: "Processing",
  PREPARING: "To Ship",
  READY_FOR_PICKUP: "To Ship",
  OUT_FOR_DELIVERY: "In Transit",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const PAYMENT_STATUS_DISPLAY = {
  PENDING: "Pending",
  PAID: "Paid",
  FAILED: "Refunded",
  CANCELLED: "Refunded",
};

function normaliseOrder(raw) {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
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
    category: rawItems[0]?.category || rawItems[0]?.product?.category || "—",
    total: `₱${Number(raw.totalAmount || 0).toFixed(2)}`,
    paymentStatus:
      PAYMENT_STATUS_DISPLAY[raw.payment?.status] ?? raw.payment?.status ?? "Pending",
    orderStatus: STATUS_DISPLAY[raw.orderStatus] ?? raw.orderStatus,
    _rawStatus: raw.orderStatus,
    deliveryMethod: raw.deliveryMethod,
    campusBuilding: raw.campusBuilding,
    campusRoomNumber: raw.campusRoomNumber,
    pickupInstructions: raw.pickupInstructions,
    deliveryNotes: raw.deliveryNotes,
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
  const [searchTerm, setSearchTermState] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [thisWeekOnly, setThisWeekOnlyState] = useState(false);

  const [rawOrders, setRawOrders] = useState([]);
  const [storeInfo, setStoreInfo] = useState({
    name: brand.defaultStoreName,
    pickupLocation: brand.defaultPickupLocation,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usingDemo, setUsingDemo] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [appliedFilters, setAppliedFiltersState] = useState({
    selectedCategories: [],
    selectedStatuses: [],
    selectedPaymentStatuses: [],
  });

  const setSearchTerm = useCallback((val) => {
    setSearchTermState(val);
    setCurrentPage(1);
  }, []);

  const setAppliedFilters = useCallback((filters) => {
    setAppliedFiltersState(filters);
    setCurrentPage(1);
  }, []);

  const setThisWeekOnly = useCallback((updater) => {
    setThisWeekOnlyState(updater);
    setCurrentPage(1);
  }, []);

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

  const fetchOrders = useCallback(async ({ silent = false } = {}) => {
    setLoading(true);
    setError(null);
    try {
      const res = await getSellerOrders();
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setRawOrders(list);
      setUsingDemo(false);
    } catch (err) {
      const msg = getErrorMessage(err, "Unable to fetch live seller orders.");
      if (silent) toast.error(msg);
      setRawOrders(DEMO_SELLER_ORDERS);
      setUsingDemo(true);
      setError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStore();
    fetchOrders();
  }, [fetchStore, fetchOrders]);

  const allOrders = useMemo(() => rawOrders.map(normaliseOrder), [rawOrders]);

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
    async (order, newStatus) => {
      if (!order?._id) return;
      setUpdating(true);
      try {
        if (String(order._id).startsWith("demo-")) {
          setRawOrders((prev) =>
            prev.map((o) => (o.id === order._id ? { ...o, orderStatus: newStatus } : o))
          );
        } else {
          await updateOrderStatus(order._id, newStatus);
          await fetchOrders();
        }
        setSelectedOrder((prev) =>
          prev && prev._id === order._id
            ? {
                ...prev,
                _rawStatus: newStatus,
                orderStatus: STATUS_DISPLAY[newStatus] ?? newStatus,
              }
            : prev
        );
        toast.success(`Order #${order.orderNumber} updated to ${newStatus.replace(/_/g, " ")}.`);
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
  const cancelOrder = useCallback((order) => updateStatus(order, "CANCELLED"), [updateStatus]);

  const filteredOrders = useMemo(() => {
    const { selectedCategories, selectedStatuses, selectedPaymentStatuses } = appliedFilters;

    return allOrders.filter((order) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        String(order.id).toLowerCase().includes(q) ||
        order.buyer.toLowerCase().includes(q) ||
        order.items.toLowerCase().includes(q);

      const matchesCategory =
        selectedCategories.length === 0 ||
        selectedCategories.includes(order.category);

      const matchesStatus =
        selectedStatuses.length === 0 ||
        selectedStatuses.includes(order.orderStatus);

      const matchesPayment =
        selectedPaymentStatuses.length === 0 ||
        selectedPaymentStatuses.includes(order.paymentStatus);

      const matchesWeek = !thisWeekOnly || isThisWeek(order.createdAtIso || order.date);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStatus &&
        matchesPayment &&
        matchesWeek
      );
    });
  }, [allOrders, searchTerm, appliedFilters, thisWeekOnly]);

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
    thisWeekOnly,
    setThisWeekOnly,
    loading,
    error,
    usingDemo,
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
  };
}
