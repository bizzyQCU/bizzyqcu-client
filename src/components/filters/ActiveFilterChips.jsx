import { X } from "lucide-react";

/**
 * Displays live result count alongside dismissible chips for every active filter + a Clear All button.
 */
export default function ActiveFilterChips({
  chips = [],
  totalCount,
  resultLabel = "results",
  onClearAll,
  className = "",
}) {
  if (chips.length === 0 && totalCount === undefined) return null;

  return (
    <div className={`flex flex-wrap items-center justify-between gap-2.5 text-xs ${className}`}>
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        {chips.map((chip) => (
          <span
            key={chip.key}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-amber-500/40 bg-sky-50 dark:bg-amber-500/10 px-3 py-1 text-xs font-semibold text-[#0369A1] dark:text-amber-300"
          >
            <span className="truncate max-w-[220px]">{chip.label}</span>
            <button
              type="button"
              aria-label={`Remove ${chip.label} filter`}
              onClick={chip.onRemove}
              className="rounded-full p-0.5 hover:bg-sky-200/70 dark:hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
            >
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          </span>
        ))}

        {chips.length > 0 && onClearAll && (
          <button
            type="button"
            onClick={onClearAll}
            className="px-2.5 py-1 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
          >
            Clear all
          </button>
        )}
      </div>

      {typeof totalCount === "number" && (
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          {totalCount.toLocaleString()} {resultLabel}
        </span>
      )}
    </div>
  );
}
