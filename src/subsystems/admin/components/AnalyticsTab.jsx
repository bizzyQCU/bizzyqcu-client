import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Eye, Monitor, RefreshCw, Smartphone, Store, Users } from "lucide-react";
import { getSalesAnalytics, getStoreAnalytics } from "../api";
import { useToast } from "../../../components/toast";
import { SkeletonKpiRow, SkeletonCard } from "../../../components/Skeleton.jsx";
import { getPageAnalyticsSummary } from "../../../lib/pageAnalytics.js";
import useLiveSync from "../../../hooks/useLiveSync.js";

export default function AnalyticsTab() {
  const toast = useToast();
  const [rangeDays, setRangeDays] = useState(30);
  const [pageStats, setPageStats] = useState(() => getPageAnalyticsSummary(30));
  const [salesData, setSalesData] = useState({
    summary: { totalRevenue: 0, orderCount: 0, averageOrderValue: 0 },
    series: [],
  });
  const [storeRows, setStoreRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async ({ background = false } = {}) => {
    if (!background) setLoading(true);
    setPageStats(getPageAnalyticsSummary(rangeDays));
    try {
      const toDate = new Date();
      const to = toDate.toISOString().slice(0, 10);
      const from =
        rangeDays > 0
          ? new Date(toDate.getTime() - rangeDays * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
          : "2024-01-01";
      const groupBy = rangeDays === 0 ? "month" : "day";
      const [salesRes, storesRes] = await Promise.all([
        getSalesAnalytics({ from, to, groupBy }),
        getStoreAnalytics({ from, to }),
      ]);
      const payload = salesRes?.data || salesRes;
      const summary = payload?.summary || (payload?.totalRevenue !== undefined ? payload : null);
      const series = Array.isArray(payload?.series) ? payload.series : [];
      setSalesData({
        summary: summary || { totalRevenue: 0, orderCount: 0, averageOrderValue: 0 },
        series,
      });
      const storesPayload = storesRes?.data || storesRes;
      setStoreRows(Array.isArray(storesPayload?.stores) ? storesPayload.stores : []);
    } catch (err) {
      if (!background) {
        setSalesData({ summary: { totalRevenue: 0, orderCount: 0, averageOrderValue: 0 }, series: [] });
        setStoreRows([]);
        toast.error(err?.apiMessage || "Could not load platform totals from server.");
      }
    } finally {
      if (!background) setLoading(false);
    }
  }, [rangeDays, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useLiveSync(
    () => loadAnalytics({ background: true }),
    { topics: ["orders"], intervalMs: 12000 }
  );

  const maxDailyViews = useMemo(() => {
    const counts = pageStats.dailyBuckets.map((d) => d.views);
    return Math.max(1, ...counts);
  }, [pageStats.dailyBuckets]);

  const maxPageViews = useMemo(() => {
    const counts = pageStats.pages.map((p) => p.views);
    return Math.max(1, ...counts);
  }, [pageStats.pages]);

  return (
    <div className="space-y-5">
      {/* Range & Refresh Controls */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="inline-flex rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-sm">
          {[
            { days: 7, label: "7D" },
            { days: 30, label: "30D" },
            { days: 0, label: "All Time" },
          ].map((opt) => (
            <button
              key={opt.days}
              type="button"
              onClick={() => setRangeDays(opt.days)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                rangeDays === opt.days
                  ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => loadAnalytics()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 shadow-sm disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Web Traffic KPIs */}
      {loading ? (
        <SkeletonKpiRow count={4} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Total Page Views</span>
              <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-amber-400/15 text-[#0284C7] dark:text-amber-400 flex items-center justify-center">
                <Eye className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white">{pageStats.totalViews.toLocaleString()}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Tracked route navigations</p>
          </div>

          <div className="bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Unique Sessions</span>
              <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-400/15 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
                <Users className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white">{pageStats.uniqueSessions.toLocaleString()}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Distinct visitor sessions</p>
          </div>

          <div className="bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Pages / Session</span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-400/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white">{pageStats.avgPagesPerSession}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Average browsing depth</p>
          </div>

          <div className="bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-5 rounded-2xl shadow-sm space-y-2">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
              <span>Device Mix</span>
              <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-400/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
              </span>
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white">{pageStats.mobileSharePct}% Mobile</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {pageStats.desktopViews} desktop • {pageStats.mobileViews} mobile views
            </p>
          </div>
        </div>
      )}

      {/* Traffic Trend + Top Visited Pages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Session Navigation (This Browser)</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Local browser route hits recorded on this device</p>
            </div>
            <span className="text-xs font-mono font-bold text-[#0284C7] dark:text-amber-300 bg-sky-50 dark:bg-amber-400/15 px-2.5 py-1 rounded-full border border-sky-200 dark:border-amber-400/30">
              {pageStats.pages.length} routes
            </span>
          </div>

          <div className="space-y-3">
            {pageStats.pages.slice(0, 8).map((page) => (
              <div key={page.path} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-slate-900 dark:text-white truncate">{page.label}</span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">{page.path}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-slate-500 dark:text-slate-400">{page.uniqueVisitors} visitors</span>
                    <span className="font-extrabold text-[#0284C7] dark:text-amber-300">{page.views} views ({page.sharePct}%)</span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0284C7] to-[#38BDF8] dark:from-amber-400 dark:to-amber-300 transition-all"
                    style={{ width: `${Math.max(4, Math.round((page.views / maxPageViews) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Daily Activity Trend + Device Breakdown */}
        <div className="bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-6 rounded-2xl shadow-sm flex flex-col justify-between space-y-6">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Recent Daily Page Views</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Last {pageStats.dailyBuckets.length} days activity</p>
            <div className="mt-6 h-40 flex items-end gap-2">
              {pageStats.dailyBuckets.map((day) => {
                const heightPct = Math.max(8, Math.round((day.views / maxDailyViews) * 100));
                return (
                  <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">{day.views}</span>
                    <div
                      title={`${day.label}: ${day.views} views`}
                      className="w-full max-w-[32px] rounded-t-lg bg-gradient-to-t from-[#0369A1] to-[#38BDF8] dark:from-amber-500 dark:to-amber-300 transition-all"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">{day.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                <Monitor className="w-3.5 h-3.5 text-[#0284C7] dark:text-sky-400" aria-hidden="true" /> Desktop
              </span>
              <span className="font-bold text-slate-900 dark:text-white">{100 - pageStats.mobileSharePct}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                <Smartphone className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" /> Mobile
              </span>
              <span className="font-bold text-slate-900 dark:text-white">{pageStats.mobileSharePct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Campus-Wide Marketplace Snapshot */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Campus-Wide Marketplace Summary
          </h3>
        </div>

        {loading || !salesData ? (
          <SkeletonCard />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">Campus GMV (Settled)</div>
              <p className="text-2xl font-black text-[#0284C7] dark:text-amber-400 mt-1.5">
                ₱{Number(salesData.summary?.totalRevenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">Platform-wide settled payments</span>
            </div>

            <div className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">Completed Orders</div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5">{salesData.summary?.orderCount || 0}</p>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">Picked up or delivered on campus</span>
            </div>

            <div className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">Average Basket Size</div>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5">
                ₱{Number(salesData.summary?.averageOrderValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">Per completed order</span>
            </div>
          </div>
        )}

        {!loading && salesData.series?.length > 0 && (
          <div className="bg-white/95 dark:bg-slate-900/85 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Settled Revenue Trend ({rangeDays === 0 ? "Monthly" : "Daily"})
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Net completed order revenue across {salesData.series.length} {rangeDays === 0 ? "months" : "days"}
                </p>
              </div>
            </div>
            <div className="h-44 flex items-end gap-2 overflow-x-auto pb-1">
              {(() => {
                const maxRev = Math.max(1, ...salesData.series.map((s) => Number(s.revenue || 0)));
                return salesData.series.slice(-14).map((point) => {
                  const rev = Number(point.revenue || 0);
                  const heightPct = Math.max(8, Math.round((rev / maxRev) * 100));
                  const label = point.bucket
                    ? new Date(point.bucket).toLocaleDateString("en-US", {
                        month: "short",
                        ...(rangeDays === 0 ? { year: "2-digit" } : { day: "numeric" }),
                      })
                    : "";
                  return (
                    <div
                      key={String(point.bucket)}
                      className="flex-1 min-w-[38px] flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300">
                        ₱{Math.round(rev).toLocaleString()}
                      </span>
                      <div
                        title={`${label}: ₱${rev.toFixed(2)} (${point.orderCount || 0} orders)`}
                        className="w-full max-w-[32px] rounded-t-lg bg-gradient-to-t from-[#0284C7] to-[#38BDF8] dark:from-amber-500 dark:to-amber-300"
                        style={{ height: `${heightPct}%` }}
                      />
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                        {label}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}

        {!loading && (
          <div className="bg-white/95 dark:bg-slate-900/85 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-amber-400/15 text-[#0284C7] dark:text-amber-400 flex items-center justify-center">
                  <Store className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">Store Performance Leaderboard</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Net settled revenue and completion rate per store</p>
                </div>
              </div>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                {storeRows.length} stores
              </span>
            </div>

            {storeRows.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No store order metrics recorded in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-3 font-bold">Store</th>
                      <th className="py-2 px-3 font-bold">Tier</th>
                      <th className="py-2 px-3 font-bold text-right">Completed / Total</th>
                      <th className="py-2 px-3 font-bold text-right">Completion</th>
                      <th className="py-2 pl-3 font-bold text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {storeRows.slice(0, 15).map((st) => (
                      <tr key={st.storeId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">{st.name}</td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                          {String(st.sellerType || "").replace(/_/g, " ")}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700 dark:text-slate-200">
                          {st.orders} / {st.totalOrders}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                          {Number(st.completionRate || 0).toFixed(0)}%
                        </td>
                        <td className="py-2.5 pl-3 text-right font-extrabold text-[#0284C7] dark:text-amber-300">
                          ₱{Number(st.revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
