import { useCallback, useEffect, useState } from "react";
import { Building2, Clock, CreditCard, Package, RefreshCw, TrendingUp } from "lucide-react";
import { getDemandAnalytics } from "../api";
import { useToast } from "../../../components/toast";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonCard } from "../../../components/Skeleton.jsx";
import useLiveSync from "../../../hooks/useLiveSync.js";
import { getDisplayCategoryName } from "../../../lib/categories.js";
import { ActiveFilterChips, DateRangeSelect } from "../../../components/filters";

export default function DemandTab() {
  const toast = useToast();
  const [data, setData] = useState({
    summary: { completedOrders: 0 },
    topProducts: [],
    topCategories: [],
    ordersByCampusBuilding: [],
    ordersByDeliveryMethod: [],
    ordersByPaymentMethod: [],
    ordersByHour: [],
  });
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ preset: "all", from: "", to: "" });

  const loadDemand = useCallback(async ({ background = false } = {}) => {
    if (!background) setLoading(true);
    try {
      const res = await getDemandAnalytics({
        from: dateRange.from || undefined,
        to: dateRange.to || undefined,
      });
      const payload = res?.data || res;
      setData({
        summary: payload?.summary || { completedOrders: 0 },
        topProducts: payload?.topProducts || [],
        topCategories: payload?.topCategories || [],
        ordersByCampusBuilding: payload?.ordersByCampusBuilding || [],
        ordersByDeliveryMethod: payload?.ordersByDeliveryMethod || [],
        ordersByPaymentMethod: payload?.ordersByPaymentMethod || [],
        ordersByHour: payload?.ordersByHour || [],
      });
    } catch (err) {
      if (!background) {
        setData({
          summary: { completedOrders: 0 },
          topProducts: [],
          topCategories: [],
          ordersByCampusBuilding: [],
          ordersByDeliveryMethod: [],
          ordersByPaymentMethod: [],
          ordersByHour: [],
        });
        toast.error(err?.apiMessage || "Could not load demand analytics.");
      }
    } finally {
      if (!background) setLoading(false);
    }
  }, [dateRange.from, dateRange.to, toast]);

  useEffect(() => {
    loadDemand();
  }, [loadDemand]);

  useLiveSync(
    () => loadDemand({ background: true }),
    { topics: ["orders"], intervalMs: 12000 }
  );

  const categories = data?.topCategories || [];
  const buildings = data?.ordersByCampusBuilding || [];
  const topProducts = data?.topProducts || [];
  const deliveryMethods = data?.ordersByDeliveryMethod || [];
  const paymentMethods = data?.ordersByPaymentMethod || [];
  const ordersByHour = data?.ordersByHour || [];
  const maxUnits = Math.max(1, ...categories.map((c) => Number(c.unitsSold || 0)));
  const maxHourOrders = Math.max(1, ...ordersByHour.map((h) => Number(h.orderCount || 0)));
  const activeChips =
    dateRange.from || dateRange.to
      ? [
          {
            key: "date",
            label: `Date: ${dateRange.from || "…"} → ${dateRange.to || "…"}`,
            onRemove: () => setDateRange({ preset: "all", from: "", to: "" }),
          },
        ]
      : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <DateRangeSelect
          preset={dateRange.preset}
          from={dateRange.from}
          to={dateRange.to}
          onChange={setDateRange}
          align="left"
        />
        <button
          type="button"
          onClick={() => loadDemand()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 shadow-sm disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <ActiveFilterChips
        chips={activeChips}
        onClearAll={() => setDateRange({ preset: "all", from: "", to: "" })}
      />

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-white/95 dark:bg-slate-900/85 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-amber-400/15 border border-sky-200 dark:border-amber-400/30 text-[#0284C7] dark:text-amber-400 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Top Categories on Campus</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Units sold &amp; gross sales by product category</p>
              </div>
            </div>

            {categories.length === 0 ? (
              <EmptyState
                variant="analytics"
                compact
                title="No category sales yet"
                description="Category demand bars will appear once student stores complete orders."
              />
            ) : (
              <div className="space-y-3">
                {categories.map((cat, idx) => (
                  <div
                    key={cat.name || idx}
                    className="bg-slate-50/90 dark:bg-slate-950/70 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2"
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2 text-xs sm:text-sm">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {getDisplayCategoryName(cat.name, "Campus Items")}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 font-semibold">
                        {cat.unitsSold || 0} sold • ₱{Number(cat.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#38BDF8] dark:from-amber-500 dark:to-amber-300"
                        style={{ width: `${Math.max(6, Math.round(((cat.unitsSold || 0) / maxUnits) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white/95 dark:bg-slate-900/85 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-sky-400/15 border border-amber-200 dark:border-sky-400/30 text-amber-600 dark:text-sky-400 flex items-center justify-center">
                <Building2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Orders by QCU Campus Building</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Helps coordinate room-to-room delivery routes and pickup booths</p>
              </div>
            </div>

            {buildings.length === 0 ? (
              <EmptyState
                variant="analytics"
                compact
                title="No building deliveries yet"
                description="Building order distribution populates as campus orders are placed."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {buildings.slice(0, 8).map((bldg, idx) => (
                  <div
                    key={bldg.campusBuilding || idx}
                    className="bg-slate-50/90 dark:bg-slate-950/70 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                      {bldg.campusBuilding || "Campus Pickup"}
                    </span>
                    <span className="text-xs font-extrabold text-[#0284C7] dark:text-amber-300 bg-sky-50 dark:bg-amber-400/10 px-2.5 py-1 rounded-full border border-sky-200 dark:border-amber-400/25 shrink-0">
                      {bldg.orderCount || 0} orders
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Top Selling Products */}
          <section className="bg-white/95 dark:bg-slate-900/85 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-400/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Package className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Top Selling Products</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {data.summary?.completedOrders || 0} completed orders in selected range
                </p>
              </div>
            </div>

            {topProducts.length === 0 ? (
              <EmptyState
                variant="analytics"
                compact
                title="No product sales yet"
                description="Top-selling products appear once orders are completed."
              />
            ) : (
              <div className="space-y-2.5">
                {topProducts.slice(0, 6).map((prod, idx) => (
                  <div
                    key={prod.productId || idx}
                    className="bg-slate-50/90 dark:bg-slate-950/70 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">{prod.name || "Product"}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {prod.store?.name || "Campus Store"}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-extrabold text-[#0284C7] dark:text-amber-300">
                        {prod.unitsSold || 0} sold
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        ₱{Number(prod.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Fulfillment & Payment Method Mix */}
          <section className="bg-white/95 dark:bg-slate-900/85 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-400/15 border border-indigo-200 dark:border-indigo-400/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <CreditCard className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Fulfillment &amp; Payment Mix</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Order volume by delivery and payment method</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Delivery Method
                </p>
                {deliveryMethods.length === 0 ? (
                  <p className="text-slate-400">No data</p>
                ) : (
                  deliveryMethods.map((d) => (
                    <div
                      key={d.deliveryMethod}
                      className="bg-slate-50/90 dark:bg-slate-950/70 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {d.deliveryMethod === "ROOM_TO_ROOM" ? "Room Delivery" : "Campus Pickup"}
                      </span>
                      <span className="font-extrabold text-[#0284C7] dark:text-amber-300">
                        {d.orderCount}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Payment Method
                </p>
                {paymentMethods.length === 0 ? (
                  <p className="text-slate-400">No data</p>
                ) : (
                  paymentMethods.map((p) => (
                    <div
                      key={p.paymentMethod}
                      className="bg-slate-50/90 dark:bg-slate-950/70 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 flex items-center justify-between"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {p.paymentMethod === "GCASH_PAYMONGO" ? "GCash / PayMongo" : "Cash"}
                      </span>
                      <span className="font-extrabold text-[#0284C7] dark:text-amber-300">
                        {p.orderCount}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Peak Order Hours (Manila Time) */}
          <section className="lg:col-span-2 bg-white/95 dark:bg-slate-900/85 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-amber-400/15 border border-sky-200 dark:border-amber-400/30 text-[#0284C7] dark:text-amber-400 flex items-center justify-center">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Orders by Hour (Manila Time)</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Campus peak ordering hours across 24-hour cycle</p>
              </div>
            </div>
            <div className="h-32 flex items-end gap-1 overflow-x-auto pb-1">
              {ordersByHour.map((slot) => {
                const count = Number(slot.orderCount || 0);
                const heightPct = count > 0 ? Math.max(10, Math.round((count / maxHourOrders) * 100)) : 4;
                const hrLabel = `${String(slot.hour).padStart(2, "0")}`;
                return (
                  <div key={slot.hour} className="flex-1 min-w-[18px] flex flex-col items-center gap-1 h-full justify-end">
                    {count > 0 && (
                      <span className="text-[9px] font-mono font-bold text-slate-600 dark:text-slate-300">
                        {count}
                      </span>
                    )}
                    <div
                      title={`${hrLabel}:00 — ${count} orders (₱${Number(slot.revenue || 0).toFixed(2)})`}
                      className={`w-full rounded-t ${
                        count > 0
                          ? "bg-gradient-to-t from-[#0284C7] to-[#38BDF8] dark:from-amber-500 dark:to-amber-300"
                          : "bg-slate-200 dark:bg-slate-800"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[9px] font-mono text-slate-400">{hrLabel}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
