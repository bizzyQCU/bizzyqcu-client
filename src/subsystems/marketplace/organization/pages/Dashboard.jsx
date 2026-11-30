import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  DollarSign,
  Package,
  RotateCw,
  ShoppingBag,
  Store,
  TrendingUp,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import SellerTopBar from "../components/SellerTopBar";
import PendingApprovalNotice from "../components/PendingApprovalNotice";
import { SkeletonKpiRow, SkeletonCard } from "../../../../components/Skeleton.jsx";
import { useToast } from "../../../../components/toast";
import { useAuth } from "../../../../hooks/useAuth";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { useSellerBrand } from "../../shared/SellerBrandContext.jsx";
import {
  getErrorMessage,
  getMyStore,
  getSellerDashboard,
  getSellerOrders,
} from "../../api";
import { peso } from "../../shared/utils/format";

const ACTIVE_ORDER_KEYS = [
  "PENDING_PAYMENT",
  "PENDING_CONFIRMATION",
  "PREPARING",
  "READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
];

const ORDER_STATUS_BADGE = {
  PENDING_PAYMENT: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  PENDING_CONFIRMATION: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  PREPARING: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400",
  READY_FOR_PICKUP: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400",
  OUT_FOR_DELIVERY: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
  COMPLETED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  CANCELLED: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
};

function formatStatus(status) {
  return String(status || "")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const brand = useSellerBrand();
  const toast = useToast();
  const basePrefix = brand.basePrefix;
  const dashboardTitle = brand.dashboardTitle;

  const [dashboard, setDashboard] = useState(null);
  const [storeInfo, setStoreInfo] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [missingStore, setMissingStore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const isPendingApproval =
    user?.role === "SELLER" &&
    (user?.verificationStatus !== "VERIFIED" ||
      (user?.sellerProfile?.verificationStatus &&
        user.sellerProfile.verificationStatus !== "VERIFIED"));

  const loadDashboard = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (isPendingApproval) {
        setLoading(false);
        return;
      }
      if (!background) {
        setLoading(true);
        setError(null);
        setMissingStore(false);
      }

      try {
        const [dashRes, storeRes, ordersRes] = await Promise.allSettled([
          getSellerDashboard(),
          getMyStore(),
          getSellerOrders(),
        ]);

        const dashErr = dashRes.status === "rejected" ? dashRes.reason : null;
        const storeErr = storeRes.status === "rejected" ? storeRes.reason : null;

        if (dashErr?.response?.status === 404 || storeErr?.response?.status === 404) {
          setMissingStore(true);
          setDashboard(null);
          setStoreInfo(null);
          setRecentOrders([]);
          return;
        }

        if (dashRes.status === "rejected") {
          throw dashRes.reason;
        }

        const dashData = dashRes.value?.data || dashRes.value || null;
        const storeData =
          storeRes.status === "fulfilled"
            ? storeRes.value?.data || storeRes.value
            : dashData?.store || null;
        const ordersList =
          ordersRes.status === "fulfilled"
            ? ordersRes.value?.data || ordersRes.value || []
            : [];

        setDashboard(dashData);
        setStoreInfo(storeData);
        setRecentOrders(Array.isArray(ordersList) ? ordersList.slice(0, 6) : []);
        setError(null);
      } catch (err) {
        if (!background) {
          const msg = getErrorMessage(err, "Unable to load seller dashboard.");
          setError(msg);
          if (silent) toast.error(msg);
        }
      } finally {
        if (!background) {
          setLoading(false);
        }
      }
    },
    [isPendingApproval, toast]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useLiveSync(
    useCallback(() => loadDashboard({ silent: true, background: true }), [loadDashboard]),
    { topics: ["orders", "products", "verifications"], intervalMs: 7000, enabled: !isPendingApproval }
  );

  useLiveSync(
    useCallback(() => {
      refreshUser().catch(() => {});
    }, [refreshUser]),
    { topics: ["verifications"], intervalMs: 7000, enabled: isPendingApproval }
  );

  const handleRefresh = async () => {
    if (isPendingApproval) {
      setLoading(true);
      try {
        await refreshUser();
      } finally {
        setLoading(false);
      }
      return;
    }
    loadDashboard({ silent: true });
  };

  const ordersByStatus = dashboard?.ordersByStatus || {};
  const activeOrdersCount = ACTIVE_ORDER_KEYS.reduce(
    (sum, key) => sum + (Number(ordersByStatus[key]) || 0),
    0
  );
  const verifiedProductsCount =
    Number(dashboard?.productsByApproval?.VERIFIED) || 0;
  const pendingProductsCount =
    Number(dashboard?.productsByApproval?.PENDING) || 0;
  const lowStockProducts = dashboard?.lowStock?.products || [];
  const lowStockThreshold = dashboard?.lowStock?.threshold ?? 5;
  const topSelling = dashboard?.topSelling || [];

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 transition-colors">
      <Sidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <SellerTopBar
          storeName={storeInfo?.name || dashboard?.store?.name}
          storeLocation={storeInfo?.pickupLocation}
        />

        <main className="p-6 sm:p-8 space-y-6 flex-1 overflow-y-auto max-w-7xl w-full mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                {dashboardTitle}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Overview of your store sales, product approvals, stock alerts,
                and incoming orders.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 dark:border-white/10 rounded-lg bg-white dark:bg-slate-900/80 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors disabled:opacity-60"
            >
              <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loading ? (
            <div className="space-y-6">
              <SkeletonKpiRow count={4} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            </div>
          ) : isPendingApproval ? (
            <PendingApprovalNotice user={user} settingsPath={`${basePrefix}/settings`} />
          ) : missingStore ? (
            <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200 dark:border-white/10 p-8 shadow-sm max-w-2xl">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Store className="w-6 h-6" />
                </div>
                <div className="space-y-3">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    {brand.setupTitle}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    Your seller account is active, but you haven&apos;t registered a
                    campus store profile yet. Set up your {brand.setupEntityNoun} name,
                    pickup location, and store bio in Account Settings to unlock
                    live dashboard metrics and product listings.
                  </p>
                  <Link
                    to={`${basePrefix}/settings`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold transition-colors shadow-sm"
                  >
                    <span>Set Up Store in Account Settings</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          ) : error ? (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl p-6 text-center">
              <h3 className="text-base font-bold text-rose-900 dark:text-rose-200 mb-1">
                Unable to load seller dashboard
              </h3>
              <p className="text-sm text-rose-700 dark:text-rose-300 mb-4">{error}</p>
              <button
                type="button"
                onClick={loadDashboard}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : (
            <>
              {storeInfo?.approvalStatus === "REJECTED" && (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-rose-900 dark:text-rose-200">
                      Store Profile Rejected by Administrator
                    </p>
                    <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed">
                      {storeInfo.rejectionReason
                        ? `Reason: "${storeInfo.rejectionReason}". Update your store details in Account Settings to resubmit for approval.`
                        : "Your store profile was not approved. Update your store details in Account Settings to resubmit for approval."}
                    </p>
                  </div>
                  <Link
                    to={`${basePrefix}/settings`}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition-colors"
                  >
                    <span>Update Store Settings</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}

              {storeInfo?.approvalStatus === "PENDING" && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-950/30 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                      Store Profile Pending Approval
                    </p>
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      Your store profile is awaiting administrator approval before your products appear in the buyer marketplace.
                    </p>
                  </div>
                  <Link
                    to={`${basePrefix}/settings`}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-600 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100/60 transition-colors"
                  >
                    <span>Store Settings</span>
                  </Link>
                </div>
              )}

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900/80 p-5 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Total Revenue
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <DollarSign className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {peso(dashboard?.sales?.totalRevenue ?? 0)}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    From completed store orders
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900/80 p-5 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Completed Orders
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {Number(dashboard?.sales?.completedOrders ?? 0).toLocaleString()}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Successfully fulfilled
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900/80 p-5 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Pending &amp; Active Orders
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                      <ClipboardList className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {activeOrdersCount.toLocaleString()}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Awaiting prep, pickup, or delivery
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900/80 p-5 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Verified Products
                    </span>
                    <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <Package className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-slate-900 dark:text-white">
                    {verifiedProductsCount.toLocaleString()}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {pendingProductsCount > 0
                      ? `${pendingProductsCount} awaiting approval`
                      : "All listings reviewed"}
                  </p>
                </div>
              </div>

              {/* Middle Row: Low Stock Alerts & Top Selling Products */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-white/10 p-6 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Low Stock Alerts
                      </h2>
                    </div>
                    <Link
                      to={`${basePrefix}/inventory`}
                      className="text-xs font-semibold text-[#0284C7] dark:text-amber-400 hover:underline"
                    >
                      Manage Inventory →
                    </Link>
                  </div>

                  {lowStockProducts.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 flex-1 flex items-center justify-center">
                      All products are above {lowStockThreshold} units in stock.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-white/5 flex-1">
                      {lowStockProducts.map((item) => (
                        <li
                          key={item.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {item.name}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                              item.stockQuantity === 0
                                ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
                                : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                            }`}
                          >
                            {item.stockQuantity === 0
                              ? "Out of stock"
                              : `${item.stockQuantity} left`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="bg-white dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-white/10 p-6 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Top Selling Products
                      </h2>
                    </div>
                    <Link
                      to={`${basePrefix}/products`}
                      className="text-xs font-semibold text-[#0284C7] dark:text-amber-400 hover:underline"
                    >
                      View Products →
                    </Link>
                  </div>

                  {topSelling.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 flex-1 flex items-center justify-center">
                      No completed sales recorded yet.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-white/5 flex-1">
                      {topSelling.map((item) => (
                        <li
                          key={item.productId}
                          className="py-2.5 flex items-center justify-between gap-3 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
                              {item.name || "Store Product"}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {item.unitsSold} units sold
                            </p>
                          </div>
                          <span className="font-bold text-slate-900 dark:text-white shrink-0">
                            {peso(item.revenue)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>

              {/* Recent Orders Table */}
              <section className="bg-white dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Recent Orders
                    </h2>
                  </div>
                  <Link
                    to={`${basePrefix}/orders`}
                    className="text-xs font-semibold text-[#0284C7] dark:text-amber-400 hover:underline"
                  >
                    Open Orders Portal →
                  </Link>
                </div>

                {recentOrders.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No incoming orders for your store yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-slate-50/60 dark:bg-slate-800/40 border-b border-slate-200 dark:border-white/10 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          <th className="py-3 px-6">Order #</th>
                          <th className="py-3 px-6">Buyer</th>
                          <th className="py-3 px-6">Items</th>
                          <th className="py-3 px-6">Total</th>
                          <th className="py-3 px-6">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                        {recentOrders.map((order) => (
                          <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-3.5 px-6 font-semibold text-[#0284C7] dark:text-sky-400 whitespace-nowrap">
                              {order.orderNumber}
                            </td>
                            <td className="py-3.5 px-6 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {order.buyer?.fullName || "—"}
                            </td>
                            <td className="py-3.5 px-6 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                              {order.items
                                ?.map((i) => `${i.productNameSnapshot} ×${i.quantity}`)
                                .join(", ") || "—"}
                            </td>
                            <td className="py-3.5 px-6 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                              {peso(order.totalAmount)}
                            </td>
                            <td className="py-3.5 px-6 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  ORDER_STATUS_BADGE[order.orderStatus] ||
                                  "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {formatStatus(order.orderStatus)}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
