import { Search, X } from "lucide-react";

/**
 * Unified toolbar container for search inputs, filter controls, sort menus, and actions.
 */
export default function FilterBar({
  searchValue,
  onSearchChange,
  onClearSearch,
  searchPlaceholder = "Search...",
  searchLabel = "Search",
  hideSearch = false,
  children,
  sortControl,
  rightActions,
  className = "",
}) {
  return (
    <div
      className={`bg-white/95 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-0">
        {!hideSearch && (
          <div className="relative flex-1 min-w-[210px] sm:max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchLabel}
              className="w-full h-10 bg-slate-50 dark:bg-slate-950/85 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pl-9 pr-9 rounded-xl border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400 focus:ring-2 focus:ring-[#0284C7]/20 dark:focus:ring-amber-400/20 transition-colors"
            />
            {Boolean(searchValue) && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => (onClearSearch ? onClearSearch() : onSearchChange?.(""))}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>

      {(sortControl || rightActions) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {sortControl}
          {rightActions}
        </div>
      )}
    </div>
  );
}
