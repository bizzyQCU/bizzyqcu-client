export default function KpiCard({ 
  label, 
  icon, 
  iconClass, 
  value, 
  valueClass = 'text-slate-900',
  delta, 
  deltaNote, 
  footerLabel, 
  footerValue 
}) {
  const numericDelta = Number(delta ?? 0);
  const isPositive = numericDelta > 0;
  const isNeutral = numericDelta === 0;

  const deltaStyles = isNeutral
    ? 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800'
    : isPositive
    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15'
    : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15';

  const deltaSymbol = isNeutral ? '' : isPositive ? '↑ +' : '↓ ';

  return (
    <div className="bg-white dark:bg-slate-900/90 p-5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </span>
          <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconClass}`}>
            {icon}
          </span>
        </div>

        <div className={`mt-3 text-2xl font-extrabold tracking-tight leading-tight ${valueClass}`}>
          {value}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 min-h-[22px]">
          <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${deltaStyles}`}>
            {deltaSymbol}{Math.abs(numericDelta)}%
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">{deltaNote}</span>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400 truncate">{footerLabel}</span>
        <span className="font-bold text-slate-800 dark:text-slate-100 shrink-0">{footerValue}</span>
      </div>
    </div>
  );
}
