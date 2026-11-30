// Export dataset configurations derived cleanly from live seller analytics

export const badgeTone = {
  emerald: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
  blue: 'bg-blue-100 dark:bg-sky-950/60 text-blue-700 dark:text-sky-300 border border-blue-200 dark:border-sky-800',
  amber: 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700',
  slate: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700',
}

export const exportDatasets = [
  {
    id: 'sales',
    title: 'Sales Summary & Revenue',
    description: 'Period breakdown, order counts, gross revenue, net revenue, and average order value',
    badge: { text: 'Recommended', tone: 'emerald' },
    defaultChecked: true,
    columns: ['Period', 'Orders Summary', 'Gross Revenue (PHP)'],
    sumColumns: ['Gross Revenue (PHP)'],
    toRows: (data) => {
      const series = Array.isArray(data?.weeklySales) ? data.weeklySales : []
      if (series.length > 0) {
        return series.map((w) => [w.label, w.tag || 'Period sales', Number(w.revenue) || 0])
      }
      return [
        [
          data?.period?.label || 'Selected Period',
          `${data?.kpis?.completedOrders ?? 0} completed orders`,
          Number(data?.kpis?.grossRevenue) || 0,
        ],
      ]
    },
  },
  {
    id: 'kpis',
    title: 'Executive KPI & Financial Overview',
    description: 'Gross revenue, net earnings, completed orders, average order value, conversion rate',
    badge: { text: (data) => `${data?.kpis?.completedOrders ?? 0} Orders`, tone: 'blue' },
    defaultChecked: true,
    columns: ['Metric', 'Period', 'Value'],
    sumColumns: [],
    toRows: (data) => {
      const kpis = data?.kpis || {}
      const period = data?.period?.label || 'Selected Period'
      return [
        ['Gross Revenue (PHP)', period, Number(kpis.grossRevenue || 0).toFixed(2)],
        ['Net Earnings (PHP)', period, Number(kpis.netRevenue ?? kpis.grossRevenue ?? 0).toFixed(2)],
        ['Completed Orders', period, Number(kpis.completedOrders || 0)],
        ['Average Order Value (PHP)', period, Number(kpis.avgOrderValue || 0).toFixed(2)],
        ['Pending Orders', period, Number(kpis.pendingOrders || 0)],
        ['Conversion Rate (%)', period, Number(kpis.conversionRatePct || 0).toFixed(1)],
      ]
    },
  },
  {
    id: 'inventory',
    title: 'Product Performance & Stock Status',
    description: 'Top-performing products, units sold, estimated margin, revenue, and stock level',
    badge: { text: 'Stock Alerts', tone: 'amber' },
    defaultChecked: true,
    columns: ['Product', 'Units Sold', 'Margin %', 'Revenue (PHP)', 'Stock Status'],
    sumColumns: ['Units Sold', 'Revenue (PHP)'],
    toRows: (data) => {
      const products = Array.isArray(data?.topProducts) ? data.topProducts : []
      return products.map((p) => [
        p.name || 'Unnamed Product',
        Number(p.sold) || 0,
        p.marginPct != null ? Number(p.marginPct) : 'N/A',
        Number(p.revenue) || 0,
        p.stockLabel || 'Available',
      ])
    },
  },
  {
    id: 'traffic',
    title: 'Buyer Traffic & Acquisition Channels',
    description: 'Store visits by campus QR codes, student org links, and booth discovery',
    badge: { text: 'Analytics Only', tone: 'slate' },
    defaultChecked: false,
    columns: ['Channel', 'Visits', 'Share %'],
    sumColumns: ['Visits'],
    toRows: (data) => {
      const channels = Array.isArray(data?.traffic?.channels) ? data.traffic.channels : []
      const total = Number(data?.traffic?.total) || 1
      return channels.map((c) => [
        c.label || 'Direct',
        Number(c.visits) || 0,
        +(((Number(c.visits) || 0) / total) * 100).toFixed(1),
      ])
    },
  },
]
