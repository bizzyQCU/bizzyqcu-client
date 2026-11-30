import { useState, useRef, useEffect } from "react";
import { useSellerBrand } from "../../../shared/SellerBrandContext.jsx";

export default function PageHeader({
  period,
  loading = false,
  onRefresh,
  onExport,
  onOpenDatePicker,
  onGenerateReport,
}) {
  const brand = useSellerBrand();
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const exportButtonRef = useRef(null);
  const exportMenuRef = useRef(null);
  
  const buttonBase =
    "inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors";

  useEffect(() => {
    if (!exportMenuOpen) return;
    
    const handleClickOutside = (e) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target) &&
        exportButtonRef.current &&
        !exportButtonRef.current.contains(e.target)
      ) {
        setExportMenuOpen(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [exportMenuOpen]);

  const handleExportOption = (action) => {
    setExportMenuOpen(false);
    action();
  };

  return (
    <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          Reports and analytics
        </h1>
      </div>
      <div className="flex items-center flex-wrap gap-2.5">
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className={`${buttonBase} text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50`}
        >
          <svg
            className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Refresh
        </button>

        <button
          type="button"
          onClick={onOpenDatePicker}
          aria-haspopup="dialog"
          className={`${buttonBase} gap-2 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800`}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          {period}
        </button>

        {onGenerateReport && onExport && (
          <div className="relative">
            <button
              ref={exportButtonRef}
              type="button"
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
              aria-haspopup="true"
              aria-expanded={exportMenuOpen}
              className={`${buttonBase} text-white dark:text-slate-950 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300`}
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                />
              </svg>
              Export
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            
            {exportMenuOpen && (
              <div
                ref={exportMenuRef}
                className="absolute right-0 top-full mt-1 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50"
              >
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => handleExportOption(onGenerateReport)}
                    className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-3"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                    <div>
                      <div className="font-semibold">Full report (HTML)</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Complete performance report</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportOption(onExport)}
                    className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-3"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                      />
                    </svg>
                    <div>
                      <div className="font-semibold">Data (CSV)</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">Raw data for analysis</div>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
