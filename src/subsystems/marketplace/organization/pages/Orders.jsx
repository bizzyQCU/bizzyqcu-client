import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  getModalStackIndex,
  isTopModal,
  registerModal,
  unregisterModal,
} from "../../../../lib/modalStack.js";
import { useScrollLock } from "../../shared/hooks/useScrollLock.js";
import { useSellerOrders } from "../components/orders/useSellerOrders";
import { useSellerBrand } from "../../shared/SellerBrandContext.jsx";
import FilterModal from "../components/orders/FilterModal";
import Sidebar from "../components/Sidebar";
import SellerTopBar from "../components/SellerTopBar";
import ConfirmDialog from "../../../orders/components/Dialogs/ConfirmDialog.jsx";
import OrderReasonDialog, { SELLER_CANCEL_REASONS } from "../../../orders/components/Dialogs/OrderReasonDialog.jsx";
import OrderReceiptModal from "../../../orders/components/OrderPage/OrderReceiptModal.jsx";
import SellerRefundsTab from "../components/orders/SellerRefundsTab.jsx";
import { SkeletonTableRows } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import {
  ActiveFilterChips,
  DateRangeSelect,
  FilterBar,
  FilterMenu,
} from "../../../../components/filters";

import "../components/orders/SellerOrders.css";

const ORDER_STATUS_MENU_OPTIONS = [
  { value: "Pending Payment", label: "Pending Payment" },
  { value: "Pending Confirmation", label: "Pending Confirmation" },
  { value: "Preparing", label: "Preparing" },
  { value: "Ready for Pickup", label: "Ready for Pickup" },
  { value: "Out for Delivery", label: "Out for Delivery" },
  { value: "Completed", label: "Completed" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "Rejected", label: "Rejected" },
  { value: "Expired", label: "Expired" },
  { value: "Failed", label: "Failed" },
];

const PAYMENT_STATUS_MENU_OPTIONS = [
  { value: "Paid", label: "Paid" },
  { value: "Pending", label: "Pending" },
  { value: "Partially Refunded", label: "Partially Refunded" },
  { value: "Refunded", label: "Refunded" },
  { value: "Failed", label: "Failed" },
  { value: "Cancelled", label: "Cancelled" },
  { value: "Expired", label: "Expired" },
];

const DELIVERY_METHOD_MENU_OPTIONS = [
  { value: "", label: "All Fulfillment" },
  { value: "PICKUP", label: "Campus Pickup" },
  { value: "ROOM_TO_ROOM", label: "Room-to-Room" },
];

const PAYMENT_METHOD_MENU_OPTIONS = [
  { value: "", label: "All Payment Methods" },
  { value: "ONLINE", label: "GCash (PayMongo)" },
  { value: "CASH", label: "Cash" },
];

const SELLER_ORDER_SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "amount_desc", label: "Total: High to Low" },
  { value: "amount_asc", label: "Total: Low to High" },
];

import {
  RotateCw,
  Search,
  SlidersHorizontal,
  Calendar,
  CreditCard,
  PackageCheck,
  Truck,
  CheckCircle2,
  MessageSquare,
  Receipt,
  X,
  Shirt,
  Sparkles,
} from "lucide-react";
import { getOrderStatusIcon } from "../../../../lib/orderStatusIcons.js";

const PAGE_SIZE = 6;

export default function Orders() {
  const navigate = useNavigate();
  const brand = useSellerBrand();
  const [searchParams, setSearchParams] = useSearchParams();
  const orderIdParam = searchParams.get("orderId");
  const {
    allOrders,
    searchTerm,
    setSearchTerm,
    clearSearch,
    setCurrentPage,
    orders,
    totalFiltered,
    safePage,
    totalPages,
    isFilterModalOpen,
    setIsFilterModalOpen,
    appliedFilters,
    setAppliedFilters,
    datePreset,
    from,
    to,
    setDateRange,
    sortBy,
    setSortBy,
    resetAllFilters,
    selectedOrder,
    setSelectedOrder,
    thisWeekOnly,
    setThisWeekOnly,
    loading,
    error,
    updating,
    storeInfo,
    metrics,
    refresh,
    confirmOrder,
    readyForPickup,
    outForDelivery,
    completeOrder,
    cancelOrder,
    rejectOrder,
  } = useSellerOrders();

  const drawerId = useId();
  const [drawerZ, setDrawerZ] = useState(60);
  const [activeTab, setActiveTab] = useState("orders");
  const [reasonModal, setReasonModal] = useState(null);
  const [confirmStatusAction, setConfirmStatusAction] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);

  useScrollLock(Boolean(selectedOrder));

  const closeOrderPanel = () => {
    setSelectedOrder(null);
    if (orderIdParam) {
      const next = new URLSearchParams(searchParams);
      next.delete("orderId");
      setSearchParams(next, { replace: true });
    }
  };

  const closeOrderPanelRef = useRef(closeOrderPanel);
  closeOrderPanelRef.current = closeOrderPanel;

  // Open slide-over automatically when navigated with ?orderId=...
  useEffect(() => {
    if (!orderIdParam || allOrders.length === 0) return;
    const match = allOrders.find(
      (o) => o._id === orderIdParam || o.orderNumber === orderIdParam || o.id === orderIdParam
    );
    if (match) {
      setSelectedOrder(match);
    }
  }, [orderIdParam, allOrders, setSelectedOrder]);

  // Close slide-over on Escape only when it is the topmost modal
  useEffect(() => {
    if (!selectedOrder) return undefined;
    const stackIdx = registerModal(drawerId);
    setDrawerZ(60 + stackIdx * 2);
    const onKey = (e) => {
      if (e.key === "Escape" && isTopModal(drawerId)) {
        e.stopPropagation();
        closeOrderPanelRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unregisterModal(drawerId);
    };
  }, [selectedOrder, drawerId]);

  const totalActiveFilters =
    appliedFilters.selectedCategories.length +
    appliedFilters.selectedStatuses.length +
    appliedFilters.selectedPaymentStatuses.length +
    (appliedFilters.deliveryMethod ? 1 : 0) +
    (appliedFilters.paymentMethod ? 1 : 0) +
    (from || to ? 1 : 0);

  const activeChips = useMemo(() => {
    const chips = [];
    if (searchTerm && searchTerm.trim()) {
      chips.push({
        key: "search",
        label: `Search: "${searchTerm.trim()}"`,
        onRemove: () => clearSearch?.(),
      });
    }
    (appliedFilters.selectedCategories || []).forEach((cat) => {
      chips.push({
        key: `cat-${cat}`,
        label: `Category: ${cat}`,
        onRemove: () =>
          setAppliedFilters({
            ...appliedFilters,
            selectedCategories: appliedFilters.selectedCategories.filter((c) => c !== cat),
          }),
      });
    });
    (appliedFilters.selectedStatuses || []).forEach((st) => {
      chips.push({
        key: `st-${st}`,
        label: `Status: ${st}`,
        onRemove: () =>
          setAppliedFilters({
            ...appliedFilters,
            selectedStatuses: appliedFilters.selectedStatuses.filter((s) => s !== st),
          }),
      });
    });
    (appliedFilters.selectedPaymentStatuses || []).forEach((pst) => {
      chips.push({
        key: `pst-${pst}`,
        label: `Payment Status: ${pst}`,
        onRemove: () =>
          setAppliedFilters({
            ...appliedFilters,
            selectedPaymentStatuses: appliedFilters.selectedPaymentStatuses.filter((s) => s !== pst),
          }),
      });
    });
    if (appliedFilters.deliveryMethod) {
      const dmLabel =
        DELIVERY_METHOD_MENU_OPTIONS.find((o) => o.value === appliedFilters.deliveryMethod)?.label ||
        appliedFilters.deliveryMethod;
      chips.push({
        key: "deliveryMethod",
        label: `Fulfillment: ${dmLabel}`,
        onRemove: () =>
          setAppliedFilters({
            ...appliedFilters,
            deliveryMethod: "",
          }),
      });
    }
    if (appliedFilters.paymentMethod) {
      const pmLabel =
        PAYMENT_METHOD_MENU_OPTIONS.find((o) => o.value === appliedFilters.paymentMethod)?.label ||
        appliedFilters.paymentMethod;
      chips.push({
        key: "paymentMethod",
        label: `Payment: ${pmLabel}`,
        onRemove: () =>
          setAppliedFilters({
            ...appliedFilters,
            paymentMethod: "",
          }),
      });
    }
    if (from || to) {
      chips.push({
        key: "date",
        label: `Date: ${from || "…"} → ${to || "…"}`,
        onRemove: () => setDateRange({ preset: "all", from: "", to: "" }),
      });
    }
    return chips;
  }, [
    searchTerm,
    clearSearch,
    appliedFilters,
    setAppliedFilters,
    from,
    to,
    setDateRange,
  ]);

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] relative">
      <Sidebar />

      <OrderReasonDialog
        open={Boolean(reasonModal)}
        title={
          reasonModal?.targetStatus === "REJECTED"
            ? `Decline order #${reasonModal?.order?.orderNumber || reasonModal?.order?.id || ""}?`
            : `Cancel order #${reasonModal?.order?.orderNumber || reasonModal?.order?.id || ""}?`
        }
        subtitle="Please specify why this order is being cancelled or declined. Reserved items will be returned to stock and the buyer will be notified."
        reasons={SELLER_CANCEL_REASONS}
        confirmLabel={reasonModal?.targetStatus === "REJECTED" ? "Decline Order" : "Cancel Order"}
        tone="danger"
        warningBanner={
          reasonModal?.order?._rawPaymentStatus === "PAID"
            ? "This order has already been paid. Confirming will restore item stock and automatically create a full refund record for the buyer."
            : null
        }
        loading={updating}
        onCancel={() => setReasonModal(null)}
        onConfirm={(reason) => {
          const modal = reasonModal;
          setReasonModal(null);
          if (!modal?.order) return;
          if (modal.targetStatus === "REJECTED") {
            rejectOrder(modal.order, reason);
          } else {
            cancelOrder(modal.order, reason);
          }
        }}
      />
      <ConfirmDialog
        open={Boolean(confirmStatusAction)}
        title={confirmStatusAction?.title}
        message={confirmStatusAction?.message}
        confirmLabel={confirmStatusAction?.confirmLabel}
        tone={confirmStatusAction?.tone || "primary"}
        loading={updating}
        onCancel={() => setConfirmStatusAction(null)}
        onConfirm={() => {
          const run = confirmStatusAction?.run;
          setConfirmStatusAction(null);
          run?.();
        }}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <SellerTopBar
          storeName={storeInfo.name}
          storeLocation={storeInfo.pickupLocation}
        />

        <main className="p-6 sm:p-8 space-y-6 flex-1 overflow-y-auto max-w-7xl w-full mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
              <p className="text-sm text-slate-500">
                Manage customer orders, payments, refund requests, and campus fulfillment.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
                {[
                  { id: "orders", label: "Orders" },
                  { id: "refunds", label: "Refund Requests" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      activeTab === tab.id
                        ? "bg-[#0284C7] text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {activeTab === "orders" && (
                <button
                  type="button"
                  onClick={refresh}
                  disabled={loading}
                  className="flex items-center space-x-2 px-4 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 shadow-sm transition-colors disabled:opacity-50"
                >
                  <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  <span>Refresh</span>
                </button>
              )}
            </div>
          </div>

          {activeTab === "refunds" ? (
            <SellerRefundsTab />
          ) : (
            <>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-slate-600">New Orders</span>
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">{metrics.newOrders}</div>
              <p className="text-xs text-slate-500 mt-1">Awaiting confirmation</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-slate-600">To Process</span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <PackageCheck className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">{metrics.toProcess}</div>
              <p className="text-xs text-slate-500 mt-1">Ready for prep / pickup</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-slate-600">In Transit</span>
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">{metrics.inTransit}</div>
              <p className="text-xs text-slate-500 mt-1">En route to room delivery</p>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-slate-600">Completed</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-bold text-slate-900">{metrics.completed}</div>
              <p className="text-xs text-slate-500 mt-1">Fulfilled successfully</p>
            </div>
          </div>

          {/* Search, Filter & Date Range Controls */}
          <FilterBar
            searchValue={searchTerm}
            onSearchChange={setSearchTerm}
            onClearSearch={clearSearch}
            searchPlaceholder="Search by order ID, buyer name, QCU ID, or item..."
            searchLabel="Search orders by ID, buyer, or product"
            sortControl={
              <FilterMenu
                prefix="Sort:"
                label="Sort"
                ariaLabel="Sort seller orders"
                value={sortBy}
                options={SELLER_ORDER_SORT_OPTIONS}
                onChange={setSortBy}
                align="right"
              />
            }
            rightActions={
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(true)}
                className={`h-10 inline-flex items-center gap-2 px-3.5 border rounded-xl text-xs font-bold shadow-sm transition-colors ${
                  totalActiveFilters > 0
                    ? "border-[#0284C7]/50 bg-sky-50 text-[#0369A1]"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>All Filters</span>
                {totalActiveFilters > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#0284C7] text-white">
                    {totalActiveFilters}
                  </span>
                )}
              </button>
            }
          >
            <FilterMenu
              multiple
              label="Order Status"
              ariaLabel="Filter by order status"
              value={appliedFilters.selectedStatuses}
              options={ORDER_STATUS_MENU_OPTIONS}
              onChange={(selectedStatuses) =>
                setAppliedFilters({ ...appliedFilters, selectedStatuses })
              }
            />

            <FilterMenu
              multiple
              label="Payment Status"
              ariaLabel="Filter by payment status"
              value={appliedFilters.selectedPaymentStatuses}
              options={PAYMENT_STATUS_MENU_OPTIONS}
              onChange={(selectedPaymentStatuses) =>
                setAppliedFilters({ ...appliedFilters, selectedPaymentStatuses })
              }
            />

            <FilterMenu
              label="Fulfillment"
              ariaLabel="Filter by fulfillment method"
              value={appliedFilters.deliveryMethod}
              options={DELIVERY_METHOD_MENU_OPTIONS}
              onChange={(deliveryMethod) =>
                setAppliedFilters({ ...appliedFilters, deliveryMethod })
              }
            />

            <FilterMenu
              label="Payment Method"
              ariaLabel="Filter by payment method"
              value={appliedFilters.paymentMethod}
              options={PAYMENT_METHOD_MENU_OPTIONS}
              onChange={(paymentMethod) =>
                setAppliedFilters({ ...appliedFilters, paymentMethod })
              }
            />

            <DateRangeSelect
              preset={datePreset}
              from={from}
              to={to}
              onChange={setDateRange}
              align="left"
            />
          </FilterBar>

          <ActiveFilterChips
            chips={activeChips}
            totalCount={loading ? undefined : totalFiltered}
            resultLabel={totalFiltered === 1 ? "order" : "orders"}
            onClearAll={resetAllFilters}
          />

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {loading ? (
            <SkeletonTableRows rows={5} columns={5} />
          ) : orders.length === 0 ? (
            <EmptyState
              variant="orders"
              title={
                activeChips.length > 0
                  ? "No orders match this view"
                  : "No customer orders yet"
              }
              description={
                activeChips.length > 0
                  ? "No orders match your current search, date range, or status filters."
                  : "Orders placed by QCU buyers will appear here for confirmation and fulfillment."
              }
              action={
                activeChips.length > 0 && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="rounded-lg bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Reset Filters
                  </button>
                )
              }
            />
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[950px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-3.5 px-6">Order ID</th>
                      <th className="py-3.5 px-6">Order Date</th>
                      <th className="py-3.5 px-6">Buyer</th>
                      <th className="py-3.5 px-6">Items</th>
                      <th className="py-3.5 px-6">Total</th>
                      <th className="py-3.5 px-6">Payment Status</th>
                      <th className="py-3.5 px-6">Order Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {orders.map((order) => (
                      <tr
                        key={order._id || order.id}
                        onClick={() => setSelectedOrder(order)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <td className="py-4 px-6 font-semibold text-[#0284C7] hover:underline whitespace-nowrap">
                          {order.id}
                        </td>
                        <td className="py-4 px-6 text-slate-500 text-xs whitespace-nowrap">
                          {order.date}
                        </td>
                        <td className="py-4 px-6 font-medium text-slate-800 whitespace-nowrap">
                          {order.buyer}
                        </td>
                        <td className="py-4 px-6 text-slate-700 whitespace-nowrap max-w-[260px] truncate">
                          {order.items}
                        </td>
                        <td className="py-4 px-6 font-bold text-slate-900 whitespace-nowrap">
                          {order.total}
                        </td>
                        <td className="py-4 px-6 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              order.paymentStatus === "Paid"
                                ? "bg-emerald-50 text-emerald-700"
                                : order.paymentStatus === "Pending"
                                  ? "bg-amber-50 text-amber-700"
                                  : order.paymentStatus === "Refunded" || order.paymentStatus === "Partially Refunded"
                                    ? "bg-purple-50 text-purple-700"
                                    : order.paymentStatus === "Failed" || order.paymentStatus === "Cancelled"
                                      ? "bg-rose-50 text-rose-700"
                                      : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {order.paymentStatus}
                          </span>
                        </td>
                        <td className="py-4 px-6 whitespace-nowrap text-slate-600 font-medium">
                          {order.orderStatus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-6 py-4 border-t border-slate-200">
                <Pagination
                  page={safePage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                  totalItems={totalFiltered}
                  pageSize={PAGE_SIZE}
                />
              </div>
            </div>
          )}
            </>
          )}
        </main>
      </div>

      {/* FILTER MODAL */}
      <FilterModal
        isOpen={isFilterModalOpen}
        initialFilters={appliedFilters}
        onClose={() => setIsFilterModalOpen(false)}
        onApply={(filterData) => {
          setAppliedFilters(filterData);
        }}
      />

      {/* ORDER DETAILS SLIDE-OVER PANEL */}
      {selectedOrder && typeof document !== "undefined" && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Order details for ${selectedOrder.id}`}
          style={{ zIndex: Math.max(drawerZ, 60 + getModalStackIndex(drawerId) * 2) }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeOrderPanel();
          }}
          className="fixed inset-0 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm flex justify-end modal-overlay"
        >
          <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-y-auto overscroll-contain">
            <div className="p-6 border-b border-slate-200 flex items-start justify-between bg-white sticky top-0 z-10">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 tracking-wider uppercase">
                  Order Details
                </span>
                <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
                  {selectedOrder.id}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center space-x-1">
                  <Calendar className="w-3.5 h-3.5 mr-1" />
                  <span>{selectedOrder.date}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={closeOrderPanel}
                aria-label="Close order details"
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1 text-sm text-slate-700">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Current Status
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                    selectedOrder._rawStatus === "COMPLETED"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : selectedOrder._rawStatus === "CANCELLED" ||
                          selectedOrder._rawStatus === "REJECTED" ||
                          selectedOrder._rawStatus === "FAILED"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : selectedOrder._rawStatus === "EXPIRED"
                          ? "bg-slate-100 text-slate-700 border border-slate-300"
                          : selectedOrder._rawStatus === "PREPARING" ||
                              selectedOrder._rawStatus === "READY_FOR_PICKUP" ||
                              selectedOrder._rawStatus === "OUT_FOR_DELIVERY"
                            ? "bg-sky-50 text-sky-700 border border-sky-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {(() => {
                    const StatusIcon = getOrderStatusIcon(selectedOrder._rawStatus);
                    return <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
                  })()}
                  <span>{selectedOrder._rawStatus ? selectedOrder._rawStatus.replace(/_/g, " ") : selectedOrder.orderStatus}</span>
                </span>
              </div>

              {["CANCELLED", "REJECTED", "EXPIRED", "FAILED"].includes(selectedOrder._rawStatus) && (
                <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/70 text-xs text-rose-900 space-y-1">
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span>
                      {selectedOrder.orderStatus}
                      {selectedOrder.cancelledByRole
                        ? ` by ${
                            selectedOrder.cancelledByRole === "BUYER"
                              ? "Buyer"
                              : selectedOrder.cancelledByRole === "SELLER"
                                ? "Seller"
                                : "Admin"
                          }`
                        : ""}
                    </span>
                    {selectedOrder.cancelledAt && (
                      <span className="text-[11px] font-medium text-rose-700">
                        {new Date(selectedOrder.cancelledAt).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {selectedOrder.cancellationReason && (
                    <p>
                      <span className="font-semibold">Reason:</span> {selectedOrder.cancellationReason}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Customer Details
                </h3>
                <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Buyer Name</span>
                    <span className="font-semibold text-slate-900">{selectedOrder.buyer}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Student ID</span>
                    <span className="font-medium text-slate-800 font-mono text-xs bg-slate-200/60 px-2 py-0.5 rounded">
                      {selectedOrder.studentId || "Not provided"}
                    </span>
                  </div>
                  {selectedOrder.buyerContactNumber && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Buyer Contact</span>
                      <span className="font-medium text-slate-800 font-mono text-xs">
                        {selectedOrder.buyerContactNumber}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">Pickup Location</span>
                    <span className="font-medium text-slate-800 text-right">
                      {selectedOrder.pickupBooth || storeInfo.pickupLocation || "Campus Pickup Counter"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Ordered Items
                  </h3>
                  <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded font-medium">
                    {selectedOrder.itemsList ? selectedOrder.itemsList.length : 1} items
                  </span>
                </div>
                <div className="space-y-2">
                  {(selectedOrder.itemsList && selectedOrder.itemsList.length > 0
                    ? selectedOrder.itemsList
                    : [{ name: selectedOrder.items, qty: 1, unit: selectedOrder.total, price: selectedOrder.total }]
                  ).map((itm, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-9 h-9 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center shrink-0">
                          <Shirt className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 text-xs">{itm.name}</p>
                          <p className="text-[11px] text-slate-500">
                            Quantity: {itm.qty} • Unit: {itm.unit}
                          </p>
                        </div>
                      </div>
                      <span className="font-bold text-slate-900 text-xs">{itm.price}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Fulfillment Details
                </h3>
                <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Method</span>
                    <span className="font-semibold text-slate-800">
                      {selectedOrder.deliveryMethod === "ROOM_TO_ROOM"
                        ? "Room-to-room Delivery"
                        : "Campus Pickup"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Location</span>
                    <span className="font-medium text-slate-800 text-right">
                      {selectedOrder.deliveryMethod === "ROOM_TO_ROOM"
                        ? [selectedOrder.campusBuilding, selectedOrder.campusRoomNumber]
                            .filter(Boolean)
                            .join(" · ") || "Campus Building & Room"
                        : selectedOrder.pickupBooth ||
                          storeInfo.pickupLocation ||
                          "Campus Pickup Counter"}
                    </span>
                  </div>
                  {selectedOrder.pickupInstructions && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Pickup Note</span>
                      <span className="font-medium text-slate-800 text-right">
                        {selectedOrder.pickupInstructions}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {(selectedOrder.deliveryNotes || selectedOrder.deliveryNote) && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Student Delivery Note
                  </h3>
                  <div className="p-3 bg-amber-50/50 border border-amber-200/60 rounded-xl text-xs text-amber-900 italic">
                    {selectedOrder.deliveryNotes || selectedOrder.deliveryNote}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Payment Breakdown
                </h3>
                <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-medium text-slate-800">{selectedOrder.total}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payment Method</span>
                    <span className="font-medium text-slate-800 flex items-center">
                      <Sparkles className="w-3.5 h-3.5 text-sky-500 mr-1" />
                      {selectedOrder.paymentMethod || "Cash"}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200">
                    <span className="text-slate-500">Payment Status</span>
                    <span
                      className={`font-bold ${
                        selectedOrder.paymentStatus === "Paid"
                          ? "text-emerald-600"
                          : selectedOrder.paymentStatus === "Pending"
                            ? "text-amber-600"
                            : selectedOrder.paymentStatus === "Refunded" ||
                                selectedOrder.paymentStatus === "Partially Refunded"
                              ? "text-purple-600"
                              : selectedOrder.paymentStatus === "Failed" ||
                                  selectedOrder.paymentStatus === "Cancelled"
                                ? "text-rose-600"
                                : "text-slate-600"
                      }`}
                    >
                      {selectedOrder.paymentStatus}
                    </span>
                  </div>
                  {selectedOrder.paidAt && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Paid At</span>
                      <span className="font-medium text-slate-800 text-right">
                        {new Date(selectedOrder.paidAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                  {selectedOrder.paymentRef && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Payment Ref</span>
                      <span
                        className="font-mono font-semibold text-slate-800 truncate max-w-[200px]"
                        title={selectedOrder.paymentRef}
                      >
                        {selectedOrder.paymentRef}
                      </span>
                    </div>
                  )}
                  {selectedOrder.refundedAmount > 0 && (
                    <div className="flex justify-between text-purple-700 font-semibold">
                      <span>Refunded Amount</span>
                      <span>-₱{selectedOrder.refundedAmount.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              </div>

              {Array.isArray(selectedOrder.statusHistory) && selectedOrder.statusHistory.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Status Timeline
                  </h3>
                  <div className="bg-slate-50/50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                    {selectedOrder.statusHistory.map((h, idx, arr) => {
                      const HistIcon = getOrderStatusIcon(h.toStatus);
                      const isNeg = ["CANCELLED", "REJECTED", "EXPIRED", "FAILED"].includes(h.toStatus);
                      const isDone = h.toStatus === "COMPLETED";
                      return (
                        <div key={h.id} className="relative flex items-start justify-between gap-3">
                          {idx < arr.length - 1 && (
                            <span
                              aria-hidden="true"
                              className="absolute left-3.5 top-7 bottom-[-0.75rem] w-px bg-slate-200"
                            />
                          )}
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${
                                isDone
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                                  : isNeg
                                    ? "border-rose-200 bg-rose-50 text-rose-600"
                                    : "border-sky-200 bg-sky-50 text-sky-600"
                              }`}
                            >
                              <HistIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 pt-0.5">
                              <p className="font-semibold text-slate-800">
                                {h.toStatus.replace(/_/g, " ")}
                                {h.actorRole ? ` (${h.actorRole.toLowerCase()})` : ""}
                              </p>
                              {h.reason && <p className="text-[11px] text-slate-500 mt-0.5">{h.reason}</p>}
                            </div>
                          </div>
                          <span className="text-[11px] text-slate-400 whitespace-nowrap pt-1">
                            {new Date(h.createdAt).toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between p-4 bg-slate-900 text-white rounded-xl shadow-md">
                <span className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                  Total Amount
                </span>
                <span className="text-lg font-bold">{selectedOrder.total}</span>
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 bg-white sticky bottom-0 z-10 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={closeOrderPanel}
                className="px-4 py-2.5 border border-slate-300 rounded-xl text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
              >
                Close
              </button>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setReceiptOrder({
                      ...selectedOrder,
                      storeName: storeInfo.name,
                      pickupBooth: selectedOrder.pickupBooth || storeInfo.pickupLocation,
                      items: selectedOrder.itemsList || [],
                      totalAmount: Number(String(selectedOrder.total || "0").replace(/[^0-9.-]/g, "")),
                    })
                  }
                  className="px-3.5 py-2.5 border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-sm font-semibold transition-colors flex items-center space-x-1.5"
                >
                  <Receipt className="w-4 h-4" />
                  <span>E-Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigate(`${brand.basePrefix}/messages?orderId=${encodeURIComponent(selectedOrder._id)}`)
                  }
                  className="px-3.5 py-2.5 border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl text-sm font-semibold transition-colors flex items-center space-x-1.5"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Message Buyer</span>
                </button>

                {(["PENDING_PAYMENT", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"].includes(
                  selectedOrder._rawStatus
                ) &&
                  selectedOrder._rawPaymentStatus !== "PAID") ||
                (selectedOrder._rawStatus === "PREPARING" &&
                  selectedOrder._rawPaymentStatus === "PAID") ? (
                  <button
                    type="button"
                    onClick={() =>
                      setReasonModal({ order: selectedOrder, targetStatus: "CANCELLED" })
                    }
                    disabled={updating}
                    className="px-3.5 py-2.5 border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60"
                  >
                    Cancel
                  </button>
                ) : null}

                {selectedOrder._rawStatus === "PENDING_PAYMENT" && (
                  <span className="inline-flex items-center px-3 py-2 text-xs font-semibold text-amber-700 bg-amber-50 rounded-xl border border-amber-200">
                    Awaiting Buyer GCash Payment
                  </span>
                )}

                {selectedOrder._rawStatus === "PENDING_CONFIRMATION" && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setReasonModal({ order: selectedOrder, targetStatus: "REJECTED" })
                      }
                      disabled={updating}
                      className="px-3.5 py-2.5 border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 rounded-xl text-sm font-semibold transition-colors disabled:opacity-60"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmStatusAction({
                          title: `Confirm order #${selectedOrder.orderNumber || selectedOrder.id}?`,
                          message: "The buyer will be notified that their order is now being prepared.",
                          confirmLabel: "Start Preparing",
                          tone: "primary",
                          run: () => confirmOrder(selectedOrder),
                        })
                      }
                      disabled={updating}
                      className="px-4 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-sm font-semibold shadow-sm transition-colors flex items-center space-x-1.5 disabled:opacity-60"
                    >
                      <PackageCheck className="w-4 h-4" />
                      <span>{updating ? "Updating…" : "Confirm & Start Preparing"}</span>
                    </button>
                  </>
                )}

                {selectedOrder._rawStatus === "PREPARING" &&
                  (selectedOrder.deliveryMethod === "ROOM_TO_ROOM" ? (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmStatusAction({
                          title: "Mark as Out for Delivery?",
                          message: "Notify the buyer that this order is now on its way to their campus room.",
                          confirmLabel: "Dispatch Order",
                          tone: "primary",
                          run: () => outForDelivery(selectedOrder),
                        })
                      }
                      disabled={updating}
                      className="px-4 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-sm font-semibold shadow-sm transition-colors flex items-center space-x-1.5 disabled:opacity-60"
                    >
                      <Truck className="w-4 h-4" />
                      <span>{updating ? "Updating…" : "Dispatch / Out for Delivery"}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmStatusAction({
                          title: "Mark as Ready for Pickup?",
                          message: "Notify the buyer that this order is ready at your pickup location.",
                          confirmLabel: "Ready for Pickup",
                          tone: "primary",
                          run: () => readyForPickup(selectedOrder),
                        })
                      }
                      disabled={updating}
                      className="px-4 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-sm font-semibold shadow-sm transition-colors flex items-center space-x-1.5 disabled:opacity-60"
                    >
                      <PackageCheck className="w-4 h-4" />
                      <span>{updating ? "Updating…" : "Ready for Pickup"}</span>
                    </button>
                  ))}

                {(selectedOrder._rawStatus === "READY_FOR_PICKUP" ||
                  selectedOrder._rawStatus === "OUT_FOR_DELIVERY") && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmStatusAction({
                        title:
                          selectedOrder.deliveryMethod === "ROOM_TO_ROOM"
                            ? "Confirm order delivered?"
                            : "Confirm order picked up?",
                        message: "Only complete this order after handoff to the buyer.",
                        confirmLabel:
                          selectedOrder.deliveryMethod === "ROOM_TO_ROOM"
                            ? "Mark Delivered"
                            : "Mark Picked Up",
                        tone: "success",
                        run: () => completeOrder(selectedOrder),
                      })
                    }
                    disabled={updating}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-colors flex items-center space-x-1.5 disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {updating
                        ? "Updating…"
                        : selectedOrder.deliveryMethod === "ROOM_TO_ROOM"
                          ? "Mark as Delivered"
                          : "Mark as Picked Up"}
                    </span>
                  </button>
                )}

                {selectedOrder._rawStatus === "COMPLETED" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Completed
                  </span>
                )}

                {(selectedOrder._rawStatus === "CANCELLED" ||
                  selectedOrder._rawStatus === "REJECTED" ||
                  selectedOrder._rawStatus === "FAILED") && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 rounded-xl border border-rose-200">
                    <X className="w-4 h-4 text-rose-600" />
                    {selectedOrder.orderStatus}
                  </span>
                )}

                {selectedOrder._rawStatus === "EXPIRED" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl border border-slate-300">
                    <X className="w-4 h-4 text-slate-600" />
                    Expired
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      <OrderReceiptModal
        open={Boolean(receiptOrder)}
        order={receiptOrder}
        onClose={() => setReceiptOrder(null)}
      />
    </div>
  );
}
