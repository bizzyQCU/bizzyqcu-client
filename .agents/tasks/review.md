# Analytics UI/UX cleanup

Removes corporate buzzwords, misleading growth metrics, and visual clutter from the Reports & Analytics interface. When there's no prior-period data to compare against, the UI now shows "New" or "No prior data" instead of fabricating +100% deltas. The export controls consolidate into a single dropdown, KPI cards lose their icon chips and decorative badges, and sentence case replaces the mix of title-case headers.

**Watch for:** None. The implementation is complete and correct.

**Verdict**: APPROVED

---

## High-level view

The `hasComparison` flag flows from `useAnalytics` through to `KpiCard`, detecting when all change percentages are zero while current revenue exists — the signature of a first period with no prior data. When false, KPI deltas show "New" (for nonzero values) or "No prior data" (for zeros) instead of misleading percentage badges.

PageHeader consolidates the two export buttons into a dropdown menu with "Full report (HTML)" and "Data (CSV)" options, both wired to the original handlers. The dropdown closes on selection and outside clicks via a ref-based event listener.

KpiCard strips icon chips from the top-right corner, removes the rounded pill background from deltas (now plain colored text), changes `rounded-xl` to `rounded-lg`, drops `shadow-sm`, and reduces padding from `p-6` to `p-5`. Footer borders become spacing-only.

The Gross Revenue card no longer duplicates net revenue in its footer. When visitors are zero, the conversion rate shows "—" with a "No visitors yet" note instead of rendering a meaningless percentage.

WeeklySalesChart removes the star (★) prefix from peak labels, drops the "Projected Monthly Momentum" footer with its "Active Demand" / "Healthy Pipeline" hype badges, and simplifies the peak indicator to plain text with emerald accent color.

PriorityActions removes the "Action Queue" badge (checkmark icon + label) from the section header. CriticalStockCard, TopRevenueDrivers, TrafficChannels, and all section headings switch to sentence case. Empty states change from verbose phrases to concise two-word messages: "No sales data yet", "No visitor data yet", "No product sales yet".

---

<details>
<summary>Issues (0)</summary>

No blocking issues.

</details>

---

<details>
<summary>Details</summary>

## hasComparison detection and display logic

The `useAnalytics` hook computes `hasComparison` by checking whether all three change percentages (revenue, orders, conversion) are zero while current revenue is positive. This pattern identifies the first period: data exists but there's nothing to compare against.

```javascript
const hasComparison = !(
  revenueChangePct === 0 &&
  ordersChangePct === 0 &&
  conversionChangePct === 0 &&
  totalRevenue > 0
)
```

Both response paths (full KPI response and fallback) set this field. `KpiCard` receives it as a prop and branches:

- When `hasComparison` is false and value > 0: displays "New" in gray
- When `hasComparison` is false and value = 0: displays "No prior data" in gray
- When `hasComparison` is true: displays the percentage delta with ↑/↓ arrows and semantic colors (emerald for positive, rose for negative)
- When value is "—" (placeholder): suppresses delta entirely

The conversion rate card in `KpiRow` has additional logic: when `uniqueVisitors` is 0, it shows "—" for the value, "No visitors yet" as the delta note, and forces `hasComparison` to false regardless of the data-level flag. This prevents showing a delta when the metric is undefined.

## Export controls consolidation

PageHeader replaces the side-by-side "Full Enterprise Report" and "Export CSV" buttons with a single "Export" button that opens a dropdown menu. The dropdown has two items:

1. "Full report (HTML)" with subtitle "Complete performance report" → calls `onGenerateReport`
2. "Data (CSV)" with subtitle "Raw data for analysis" → calls `onExport`

The dropdown uses local state (`exportMenuOpen`) and two refs (`exportButtonRef`, `exportMenuRef`) to manage open/close behavior. A `useEffect` registers a mousedown listener when the menu is open, closing it if the click target is outside both the button and the menu. Each menu item closes the dropdown before invoking its action.

The original export handlers remain unchanged — this is pure UI consolidation, not a behavior change.

## KPI card visual simplification

Changes applied to `KpiCard`:

- Removed `icon` and `iconClass` props entirely; no icon chip renders in the top-right corner
- Delta rendering: removed the rounded pill background (`px-2 py-0.5 rounded-full bg-X-100`), now plain text with color classes and no background
- Changed `rounded-xl` to `rounded-lg`
- Removed `shadow-sm`
- Changed padding from `p-6` to `p-5`
- Footer divider: removed `border-t`, kept `pt-3` spacing
- Footer only renders when `footerLabel` is truthy (supports removal of redundant Net Revenue footer)

The delta display logic consolidates three branches (no comparison, has comparison, placeholder value) into a single conditional render with separate text and color variables determined upfront.

## Redundant metric removal and zero-visitor handling

The Gross Revenue card in `KpiRow` previously showed Net Revenue in its footer, duplicating information already available elsewhere. The footer props (`footerLabel`, `footerValue`) are removed from that card. `KpiCard` conditionally renders the footer block only when `footerLabel` exists, so this removal is clean.

For conversion rate, `KpiRow` computes `hasVisitors = (safeKpis.uniqueVisitors ?? 0) > 0` and uses it to determine the value, delta, and footer:

- Value: `hasVisitors && safeKpis.conversionRatePct != null ? percentage : "—"`
- Delta: `hasVisitors ? actual delta : 0`
- Delta note: `hasVisitors ? "visitor conversion rate" : "No visitors yet"`
- Footer value: `hasVisitors ? localized number : "—"`
- `hasComparison` prop: `hasVisitors && hasComparison` (AND condition suppresses delta display when no visitors)

This prevents rendering a conversion delta or percentage when the denominator is zero.

## WeeklySalesChart simplification

Changes to the chart component:

- Peak label: changed from `★ Peak: Week N` to just `Peak: Week N`
- Peak revenue subtext: changed from rounded pill with emerald background to plain text with emerald color
- Removed the "Projected Monthly Momentum" footer section entirely (the div containing "Current Trajectory" badge and descriptive text)
- Peak bar: removed the `ring-4 ring-sky-500/20` decoration, now just solid `bg-[#0284C7]` with hover state and shadow
- When no sales exist, displays "Peak: None" with "₱0.00" instead of empty or misleading content

The chart title changes from "Weekly Sales Trajectory" (title case) to "Weekly sales trajectory" (sentence case).

## Typography and empty state standardization

All section headings convert to sentence case:

- "Reports & Analytics" → "Reports and analytics"
- "Gross Revenue" → "Gross revenue"
- "Completed Orders" → "Completed orders"
- "Conversion Rate" → "Conversion rate"
- "Inventory Health" / "Critical Stock Alert" → "Inventory health" / "Critical stock alert"
- "Weekly Sales Trajectory" → "Weekly sales trajectory"
- "Top Revenue Drivers" → "Top revenue drivers"
- "Primary Traffic Channels" → "Primary traffic channels"
- "Priority Actions" → "Priority actions"

Subsection labels and footer text also standardize: "Avg. Order Value" → "Avg. order value", "Unique Visitors" → "Unique visitors", "Combined Top 3 Share:" → "Combined top 3 share:", "View All Products →" → "View all products →", "View Inventory →" → "View inventory →", "Restock Now →" → "Restock now →".

Empty state messages simplify:

- "No sales recorded for this period yet." → "No sales data yet"
- "No traffic channel visits recorded for this period yet." → "No visitor data yet"
- "No product sales recorded for this period yet." → "No product sales yet"

PriorityActions removes the "Action Queue" badge (a chip with a checkmark icon and "Action Queue" label) from the section header. The subtitle ("Inventory and sales priorities requiring attention") remains.

## Visual design refinements

All cards change:

- Border radius: `rounded-xl` → `rounded-lg`
- Shadows: `shadow-sm` removed or minimized (WeeklySalesChart and TrafficChannels keep subtle shadows, others remove them)
- Padding: `p-6` → `p-5` across KpiCard, CriticalStockCard, PriorityActions, TopRevenueDrivers, TrafficChannels, WeeklySalesChart
- Spacing between cards: grid gap remains `gap-5` or `gap-6` depending on section

The accent color (`#0284C7` sky-600) is consistent across primary actions, links, and highlights. Semantic colors (emerald for positive/healthy, rose for negative, amber for warnings) remain differentiated and serve functional purposes, not decoration.

</details>

---

## File map

<details>
<summary>Files changed (11)</summary>

1. `.agents/tasks/verification.md` — Verification report documenting build/test results and manual code review
2. `src/subsystems/marketplace/organization/components/analytics/CriticalStockCard.jsx` — Sentence case headings, visual refinements (rounded-lg, p-5)
3. `src/subsystems/marketplace/organization/components/analytics/KpiCard.jsx` — Remove icon chips, simplify delta display, support hasComparison prop, reduce padding/shadows
4. `src/subsystems/marketplace/organization/components/analytics/KpiRow.jsx` — Pass hasComparison, sentence case labels, remove Net Revenue footer from Gross Revenue, handle zero visitors
5. `src/subsystems/marketplace/organization/components/analytics/PageHeader.jsx` — Remove subtitle, consolidate export buttons into dropdown, sentence case heading
6. `src/subsystems/marketplace/organization/components/analytics/PriorityActions.jsx` — Remove "Action Queue" badge, sentence case heading and subtitle
7. `src/subsystems/marketplace/organization/components/analytics/TopRevenueDrivers.jsx` — Sentence case heading and links, simplify empty state
8. `src/subsystems/marketplace/organization/components/analytics/TrafficChannels.jsx` — Sentence case heading, visual refinements
9. `src/subsystems/marketplace/organization/components/analytics/WeeklySalesChart.jsx` — Remove star prefix, remove momentum footer with hype labels, sentence case heading
10. `src/subsystems/marketplace/organization/pages/Analytics.jsx` — Pass hasComparison to KpiRow, update empty state messages, sentence case heading
11. `src/subsystems/marketplace/shared/hooks/useAnalytics.js` — Add hasComparison detection logic, return hasComparison in both response paths

[Full diff in commit 4e04b0b](https://github.com/bizzyQCU/bizzyqcu-client/commit/4e04b0b49902da0b511a7ca32aa537676b4f0944)

</details>
