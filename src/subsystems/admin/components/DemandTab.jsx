import { useCallback, useEffect, useState } from "react";
import { Building2, RefreshCw, TrendingUp } from "lucide-react";
import { getDemandAnalytics } from "../api";
import { useToast } from "../../../components/toast";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonCard } from "../../../components/Skeleton.jsx";
import useLiveSync from "../../../hooks/useLiveSync.js";
import { getDisplayCategoryName } from "../../../lib/categories.js";
import { ActiveFilterChips, DateRangeSelect } from "../../../components/filters";

export default function DemandTab() {
  const toast = useToast();
  const [data, setData] = useState({ topCategories: [], ordersByCampusBuilding: [] });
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
      const topCategories = payload?.topCategories || [];
      const ordersByCampusBuilding = payload?.ordersByCampusBuilding || [];
      setData({ topCategories, ordersByCampusBuilding });
    } catch (err) {
      if (!background) {
        setData({ topCategories: [], ordersByCampusBuilding: [] });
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
  const maxUnits = Math.max(1, ...categories.map((c) => Number(c.unitsSold || 0)));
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
        </div>
      )}
    </div>
  );
}
