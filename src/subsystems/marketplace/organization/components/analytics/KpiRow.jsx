import KpiCard from "./KpiCard";
import CriticalStockCard from "./CriticalStockCard";
import { peso } from "../../../shared/utils/format";

export default function KpiRow({ kpis, critical, hasComparison = false }) {
  const safeKpis = kpis || {};
  const hasVisitors = (safeKpis.uniqueVisitors ?? 0) > 0;

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
      <KpiCard
        label="Gross revenue"
        value={peso(safeKpis.grossRevenue ?? 0, 0)}
        delta={safeKpis.revenueChangePct ?? 0}
        deltaNote="vs previous period"
        hasComparison={hasComparison}
      />

      <KpiCard
        label="Completed orders"
        value={(safeKpis.completedOrders ?? 0).toLocaleString()}
        delta={safeKpis.ordersChangePct ?? 0}
        deltaNote="fulfilled successfully"
        footerLabel="Avg. order value"
        footerValue={peso(safeKpis.avgOrderValue ?? 0)}
        hasComparison={hasComparison}
      />

      <KpiCard
        label="Conversion rate"
        value={hasVisitors && safeKpis.conversionRatePct != null ? `${safeKpis.conversionRatePct}%` : "—"}
        valueClass="text-[#0284C7] dark:text-sky-400"
        delta={hasVisitors ? safeKpis.conversionChangePct ?? 0 : 0}
        deltaNote={hasVisitors ? "visitor conversion rate" : "No visitors yet"}
        footerLabel="Unique visitors"
        footerValue={hasVisitors ? safeKpis.uniqueVisitors.toLocaleString() : "—"}
        hasComparison={hasVisitors && hasComparison}
      />

      <CriticalStockCard
        isCritical={critical?.isCritical}
        productName={critical?.productName || "All Products In Stock"}
        unitsLeft={critical?.unitsLeft ?? 0}
        note={critical?.note || "Healthy inventory levels"}
      />
    </section>
  );
}
