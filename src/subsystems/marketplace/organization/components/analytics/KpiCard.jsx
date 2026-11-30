export default function KpiCard({ 
  label, 
  value, 
  valueClass = 'text-slate-900 dark:text-white',
  delta, 
  deltaNote, 
  footerLabel, 
  footerValue,
  hasComparison = true
}) {
  const numericDelta = Number(delta ?? 0);
  const isPositive = numericDelta > 0;
  const isNeutral = numericDelta === 0;
  const numericValue = typeof value === 'string' && value !== '—' ? parseFloat(value.replace(/[^0-9.-]/g, '')) : null;

  // Determine what to show for delta
  let deltaDisplay = null;
  let deltaColor = 'text-slate-500 dark:text-slate-400';
  
  if (value === '—') {
    // No delta for placeholder values
    deltaDisplay = null;
  } else if (!hasComparison) {
    // No prior data case
    if (numericValue && numericValue > 0) {
      deltaDisplay = 'New';
      deltaColor = 'text-slate-500 dark:text-slate-400';
    } else {
      deltaDisplay = 'No prior data';
      deltaColor = 'text-slate-500 dark:text-slate-400';
    }
  } else {
    // Has comparison - show percentage
    const deltaSymbol = isNeutral ? '' : isPositive ? '↑ +' : '↓ ';
    deltaDisplay = `${deltaSymbol}${Math.abs(numericDelta)}%`;
    deltaColor = isNeutral
      ? 'text-slate-500 dark:text-slate-400'
      : isPositive
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-rose-600 dark:text-rose-400';
  }

  return (
    <div className="bg-white dark:bg-slate-900/90 p-5 rounded-lg border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between h-full">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </span>
        </div>

        <div className={`mt-3 text-2xl font-extrabold tracking-tight leading-tight ${valueClass}`}>
          {value}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5 min-h-[22px]">
          {deltaDisplay && (
            <>
              <span className={`text-[11px] font-semibold ${deltaColor}`}>
                {deltaDisplay}
              </span>
              {deltaNote && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">{deltaNote}</span>
              )}
            </>
          )}
        </div>
      </div>

      {footerLabel && (
        <div className="mt-4 pt-3 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400 truncate">{footerLabel}</span>
          <span className="font-bold text-slate-800 dark:text-slate-100 shrink-0">{footerValue}</span>
        </div>
      )}
    </div>
  );
}
