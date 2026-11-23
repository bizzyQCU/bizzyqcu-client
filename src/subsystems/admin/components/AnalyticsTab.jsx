import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Eye, Monitor, RefreshCw, Smartphone, Users } from "lucide-react";
import { getSalesAnalytics } from "../api";
import { useToast } from "../../../components/toast";
import { SkeletonKpiRow, SkeletonCard } from "../../../components/Skeleton.jsx";
import { getPageAnalyticsSummary } from "../../../lib/pageAnalytics.js";
import { DEMO_ADMIN_SALES } from "../../../lib/demoData.js";

export default function AnalyticsTab() {
  const toast = useToast();
  const [rangeDays, setRangeDays] = useState(30);
  const [pageStats, setPageStats] = useState(() => getPageAnalyticsSummary(30));
  const [salesData, setSalesData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [usingDemoSales, setUsingDemoSales] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setPageStats(getPageAnalyticsSummary(rangeDays));
    try {
      const res = await getSalesAnalytics();
      const payload = res?.data || res;
      const summary = payload?.summary || (payload?.totalRevenue !== undefined ? payload : null);
      if (summary) {
        setSalesData({ summary });
        setUsingDemoSales(false);
      } else {
        setSalesData(DEMO_ADMIN_SALES);
        setUsingDemoSales(true);
      }
    } catch (err) {
      setSalesData(DEMO_ADMIN_SALES);
      setUsingDemoSales(true);
      toast.error(err?.apiMessage || "Could not load platform totals from server. Showing baseline metrics.");
    } finally {
      setLoading(false);
    }
  }, [rangeDays, toast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const maxDailyViews = useMemo(() => {
    const counts = pageStats.dailyBuckets.map((d) => d.views);
    return Math.max(1, ...counts);
  }, [pageStats.dailyBuckets]);

  const maxPageViews = useMemo(() => {
    const counts = pageStats.pages.map((p) => p.views);
    return Math.max(1, ...counts);
  }, [pageStats.pages]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Page &amp; Platform Analytics
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Monitor storefront page traffic, visitor devices, route engagement, and campus-wide marketplace volume.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-1">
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
            onClick={loadAnalytics}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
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
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Top Visited Platform Pages</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Live route share across buyer, public, and seller workflows</p>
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
          {usingDemoSales && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-amber-500/15 text-[#0284C7] dark:text-amber-300 border border-sky-200 dark:border-amber-500/30">
              Sample Totals
            </span>
          )}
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
      </div>
    </div>
  );
}
