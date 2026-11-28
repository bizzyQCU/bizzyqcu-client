import { useMemo, useState } from "react";
import { useAnalytics } from "../../shared/hooks/useAnalytics";
import { useDateRange } from "../../shared/hooks/useDateRange";
import { useSellerBrand } from "../../shared/SellerBrandContext.jsx";
import { addDays, fmtRange, startOfDay, toISODate } from "../../shared/utils/dates";
import { downloadText } from "../../shared/utils/csv";
import { SkeletonCard, SkeletonKpiRow } from "../../../../components/Skeleton.jsx";
import { useToast } from "../../../../components/toast";
import Sidebar from "../components/Sidebar";
import SellerTopBar from "../components/SellerTopBar";
import PageHeader from "../components/analytics/PageHeader";
import KpiRow from "../components/analytics/KpiRow";
import WeeklySalesChart from "../components/analytics/WeeklySalesChart";
import TopRevenueDrivers from "../components/analytics/TopRevenueDrivers";
import TrafficChannels from "../components/analytics/TrafficChannels";
import PriorityActions from "../components/analytics/PriorityActions";
import DateRangeModal from "../components/date-range/DateRangeModal";
import ExportCsvModal from "../components/export/ExportCsvModal";

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function Analytics() {
  const toast = useToast();
  const brand = useSellerBrand();
  const initialRange = useMemo(() => {
    const end = startOfDay(new Date());
    const start = addDays(end, -29);
    return {
      start,
      end,
      compare: true,
      presetId: "last-30",
    };
  }, []);

  const { applied, apply } = useDateRange(initialRange);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const dateRange = {
    start: toISODate(applied.start),
    end: toISODate(applied.end),
  };

  const { data, loading, error, refresh } = useAnalytics(dateRange, brand);
  const modalOpen = dateModalOpen || exportModalOpen;

  const generateFullOrgReport = () => {
    if (!data) {
      toast.warning("Wait for analytics data to finish loading before generating the report.");
      return;
    }

    const periodText = fmtRange(applied.start, applied.end);
    const orgName = escapeHtml(data.org?.name || brand.defaultStoreName);
    const orgLocation = escapeHtml(data.org?.location || "QCU Campus");
    const weeklyRows = (data.weeklySales || [])
      .map(
        (w) =>
          `<tr><td>${escapeHtml(w.label)}</td><td>${escapeHtml(w.tag)}</td><td style="text-align:right">PHP ${Number(w.revenue || 0).toFixed(2)}</td></tr>`
      )
      .join("");
    const productRows = (data.topProducts || [])
      .map(
        (p) =>
          `<tr><td>${escapeHtml(p.name)}</td><td style="text-align:right">${Number(p.sold || 0)}</td><td style="text-align:right">PHP ${Number(p.revenue || 0).toFixed(2)}</td><td>${escapeHtml(p.stockLabel || "")}</td></tr>`
      )
      .join("");

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(brand.reportTitle)} - ${orgName}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 900px; margin: 40px auto; padding: 0 24px; line-height: 1.5; }
    h1 { margin: 0 0 4px; color: ${brand.theme.reportAccentHex}; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc; }
    .card small { display: block; color: #64748b; text-transform: uppercase; font-size: 11px; font-weight: 700; }
    .card strong { font-size: 20px; }
    h2 { margin: 24px 0 8px; font-size: 16px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 18px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; text-align: left; }
    th { color: #475569; font-size: 11px; text-transform: uppercase; }
  </style>
</head>
<body>
  <h1>${escapeHtml(brand.reportHeading)}</h1>
  <div class="meta">
    <strong>${orgName}</strong> · ${orgLocation}<br/>
    Reporting Period: ${escapeHtml(periodText)} · Generated ${escapeHtml(new Date().toLocaleString())}
  </div>
  <div class="grid">
    <div class="card"><small>Gross Revenue</small><strong>PHP ${Number(data.kpis?.grossRevenue || 0).toFixed(2)}</strong></div>
    <div class="card"><small>Net Earnings</small><strong>PHP ${Number(data.kpis?.netRevenue ?? data.kpis?.grossRevenue ?? 0).toFixed(2)}</strong></div>
    <div class="card"><small>Completed Orders</small><strong>${Number(data.kpis?.completedOrders || 0)}</strong></div>
    <div class="card"><small>Avg Order Value</small><strong>PHP ${Number(data.kpis?.avgOrderValue || 0).toFixed(2)}</strong></div>
  </div>
  <h2>Period Sales Breakdown</h2>
  <table>
    <thead><tr><th>Period</th><th>Summary</th><th style="text-align:right">Revenue</th></tr></thead>
    <tbody>${weeklyRows || '<tr><td colspan="3">No sales buckets recorded for this period.</td></tr>'}</tbody>
  </table>
  <h2>Top Performing Products</h2>
  <table>
    <thead><tr><th>Product</th><th style="text-align:right">Units Sold</th><th style="text-align:right">Revenue</th><th>Stock</th></tr></thead>
    <tbody>${productRows || '<tr><td colspan="4">No product performance data recorded.</td></tr>'}</tbody>
  </table>
</body>
</html>`;

    const filename = `${brand.reportFilePrefix}-${toISODate(applied.end)}.html`;
    downloadText(html, filename, "text/html");
    toast.success(`${brand.reportToastLabel} downloaded (${filename}).`);
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 transition-colors">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <SellerTopBar
          storeName={data?.org?.name}
          storeLocation={data?.org?.location}
        />

        <main
          inert={modalOpen ? "" : undefined}
          aria-hidden={modalOpen}
          className="p-6 sm:p-8 max-w-7xl mx-auto w-full flex flex-col gap-6"
        >
          <PageHeader
            period={fmtRange(applied.start, applied.end)}
            loading={loading}
            onRefresh={refresh}
            onExport={() => setExportModalOpen(true)}
            onOpenDatePicker={() => setDateModalOpen(true)}
            onGenerateReport={generateFullOrgReport}
          />

          {loading ? (
            <div className="space-y-6">
              <SkeletonKpiRow count={4} />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            </div>
          ) : error ? (
            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl p-6 text-center">
              <h3 className="text-lg font-bold text-rose-900 dark:text-rose-200 mb-2">
                Failed to load analytics
              </h3>
              <p className="text-sm text-rose-700 dark:text-rose-300 mb-4">{error.message}</p>
              <button
                type="button"
                onClick={refresh}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                Try Again
              </button>
            </div>
          ) : data ? (
            <>
              <KpiRow kpis={data.kpis} critical={data.criticalStock} />

              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {data.weeklySales && data.weeklySales.length > 0 ? (
                  <WeeklySalesChart
                    weeks={data.weeklySales}
                    projected={data.projectedNovember}
                  />
                ) : (
                  <div className="lg:col-span-7 bg-white dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-white/10 p-6 shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                        Weekly Sales Trajectory
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Weekly store sales trends and momentum over time
                      </p>
                    </div>
                    <div className="py-10 text-center">
                      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        No sales recorded for this period yet.
                      </p>
                    </div>
                  </div>
                )}
                <TopRevenueDrivers
                  products={data.topProducts}
                  totalRevenue={data.kpis.grossRevenue}
                />
              </section>

              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch pb-8">
                {data.traffic && data.traffic.channels && data.traffic.channels.length > 0 ? (
                  <TrafficChannels traffic={data.traffic} />
                ) : (
                  <div className="bg-white dark:bg-slate-900/80 rounded-xl border border-slate-200 dark:border-white/10 p-6 shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1">
                        Primary Traffic Channels
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Visitor attribution across campus discovery channels
                      </p>
                    </div>
                    <div className="py-8 text-center">
                      <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                        No traffic channel visits recorded for this period yet.
                      </p>
                    </div>
                  </div>
                )}

                <PriorityActions
                  actions={data.actions || []}
                  nextReview={data.nextReview}
                  onGenerateReport={generateFullOrgReport}
                />
              </section>
            </>
          ) : null}
        </main>

        {dateModalOpen && (
          <DateRangeModal
            open
            applied={applied}
            onApply={apply}
            onClose={() => setDateModalOpen(false)}
          />
        )}

        {exportModalOpen && data && (
          <ExportCsvModal
            data={data}
            appliedRange={applied}
            org={data.org.name}
            user={data.org.name}
            onClose={() => setExportModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
