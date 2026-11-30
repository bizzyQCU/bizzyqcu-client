import { peso } from "../../../shared/utils/format";

const MAX_BAR_HEIGHT = 125;
const BAR_STYLES = [
  "bg-slate-200 hover:bg-slate-300",
  "bg-sky-300 hover:bg-sky-400",
  "bg-sky-400 hover:bg-sky-500",
];

export default function WeeklySalesChart({ weeks, projected }) {
  if (!weeks || weeks.length === 0) return null;
  const peakRevenue = Math.max(...weeks.map((w) => w?.revenue || 0));
  const hasSales = peakRevenue > 0;
  const peak = hasSales ? weeks.find((w) => (w?.revenue || 0) === peakRevenue) : null;
  const peakIndex = peak ? weeks.indexOf(peak) : -1;

  return (
    <div className="bg-white dark:bg-slate-900 p-5 rounded-lg border border-slate-200 dark:border-slate-800 lg:col-span-7">
      <div className="flex items-center justify-between mb-1">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Weekly sales trajectory</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Weekly store sales trends and momentum over time
          </p>
        </div>
        <div className="text-right">
          {hasSales ? (
            <>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Peak: Week {peakIndex + 1}</span>
              <span className="block text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">{peso(peakRevenue)}</span>
            </>
          ) : (
            <>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Peak: None</span>
              <span className="block text-[11px] text-slate-400">₱0.00</span>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 mb-4 h-44 w-full relative flex items-end">
        {/* Gridlines */}
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-25">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="border-b border-dashed border-slate-300 dark:border-slate-700 w-full" />
          ))}
          <div className="border-b border-slate-200 dark:border-slate-700 w-full" />
        </div>

        {/* Bars */}
        <div className="relative w-full h-full flex items-end justify-between px-6 z-10">
          {weeks.map((w, i) => {
            const isPeak = hasSales && w === peak;
            const revenue = w?.revenue || 0;
            const height = hasSales ? Math.max(4, Math.round((revenue / peakRevenue) * MAX_BAR_HEIGHT)) : 4;
            const barStyle = isPeak 
              ? "bg-[#0284C7] hover:bg-[#0369A1] shadow-md" 
              : hasSales
              ? BAR_STYLES[i % BAR_STYLES.length]
              : "bg-slate-200 dark:bg-slate-700";

            return (
              <div key={w.id} className="flex flex-col items-center gap-2 group">
                <div className={`text-[10px] font-semibold transition-opacity ${
                  isPeak ? "text-[#0284C7] dark:text-sky-400 font-bold" : "text-slate-500 dark:text-slate-400 opacity-0 group-hover:opacity-100"
                }`}>
                  {peso(revenue, 0)}
                </div>
                <div
                  className={`w-10 rounded-t transition-all ${barStyle}`}
                  style={{ height: `${height}px` }}
                  role="img"
                  aria-label={`${w.label}: ${peso(revenue)}`}
                />
                <div className="text-center">
                  <span className={`text-[11px] block ${isPeak ? "font-bold text-slate-900 dark:text-white" : "font-semibold text-slate-700 dark:text-slate-300"}`}>
                    {w.label}
                  </span>
                  <span className={`text-[10px] ${isPeak ? "font-semibold text-[#0284C7] dark:text-sky-400" : "text-slate-400"}`}>
                    {w.tag}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
