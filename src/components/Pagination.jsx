import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

function buildPageList(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis-left');
  for (let p = left; p <= right; p++) pages.push(p);
  if (right < total - 1) pages.push('ellipsis-right');
  pages.push(total);
  return pages;
}

export default function Pagination({
  page = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  dark = false,
  className = '',
}) {
  const safeTotal = Math.max(1, Number(totalPages) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safeTotal);

  if (safeTotal <= 1 && (!totalItems || totalItems <= pageSize)) {
    return null;
  }

  const startItem = totalItems > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endItem = totalItems > 0 ? Math.min(safePage * pageSize, totalItems) : 0;
  const pages = buildPageList(safePage, safeTotal);

  const btnBase = dark
    ? 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800';

  const activeCls = dark
    ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold'
    : 'bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 border-[#0284C7] dark:border-amber-400 font-bold';

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 ${className}`}
    >
      <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
        {totalItems > 0
          ? `Showing ${startItem}–${endItem} of ${totalItems} results`
          : `Page ${safePage} of ${safeTotal}`}
      </p>

      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${btnBase}`}
        >
          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {pages.map((entry, idx) => {
          if (typeof entry !== 'number') {
            return (
              <span
                key={`${entry}-${idx}`}
                className={`px-2 py-1 text-xs ${dark ? 'text-slate-500' : 'text-slate-400 dark:text-slate-500'}`}
                aria-hidden="true"
              >
                …
              </span>
            );
          }

          const isCurrent = entry === safePage;
          return (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-label={`Page ${entry}`}
              aria-current={isCurrent ? 'page' : undefined}
              className={`min-w-[32px] h-8 px-2 rounded-lg border text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
                isCurrent ? activeCls : btnBase
              }`}
            >
              {entry}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= safeTotal}
          aria-label="Next page"
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${btnBase}`}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
