import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  getModalStackIndex,
  isTopModal,
  registerModal,
  unregisterModal,
} from "../../../../../lib/modalStack.js";
import { getSellerAnalytics } from "../../../api";
import { exportDatasets } from "../../../shared/data/exportDatasets";
import { buildExport, downloadText, formatBytes } from "../../../shared/utils/csv";
import { fmtRange, toISODate } from "../../../shared/utils/dates";
import { events } from "../../../shared/data/academicCalendar";
import { useScrollLock } from "../../../shared/hooks/useScrollLock";
import { useSellerBrand } from "../../../shared/SellerBrandContext.jsx";
import { useToast } from "../../../../../components/toast";
import DatasetOption from "./DatasetOption";
import DateRangeModal from "../date-range/DateRangeModal";

const FORMATS = {
  csv: {
    label: "Comma (, .csv)",
    delimiter: ",",
    ext: "csv",
    mime: "text/csv",
  },
  tsv: {
    label: "Tab (.tsv)",
    delimiter: "\t",
    ext: "tsv",
    mime: "text/tab-separated-values",
  },
};

export default function ExportCsvModal({
  data,
  appliedRange,
  org,
  user,
  onClose,
}) {
  const reactId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [zIndex, setZIndex] = useState(60);

  useScrollLock(true);

  useEffect(() => {
    const stackIdx = registerModal(reactId);
    setZIndex(60 + stackIdx * 2);
    const onKey = (e) => {
      if (e.key === "Escape" && isTopModal(reactId)) {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unregisterModal(reactId);
    };
  }, [reactId]);
  const toast = useToast();
  const brand = useSellerBrand();

  const [selected, setSelected] = useState(
    () =>
      new Set(exportDatasets.filter((d) => d.defaultChecked).map((d) => d.id)),
  );
  const [format, setFormat] = useState("csv");
  const [includeHeader, setIncludeHeader] = useState(true);
  const [includeTotals, setIncludeTotals] = useState(true);
  const [range, setRange] = useState({
    start: appliedRange.start,
    end: appliedRange.end,
    presetId: appliedRange.presetId,
  });
  const [pickingRange, setPickingRange] = useState(false);
  const [exportData, setExportData] = useState(data);
  const [loadingRange, setLoadingRange] = useState(false);

  const appliedStartStr = toISODate(appliedRange.start);
  const appliedEndStr = toISODate(appliedRange.end);
  const rangeStartStr = toISODate(range.start);
  const rangeEndStr = toISODate(range.end);

  useEffect(() => {
    if (rangeStartStr === appliedStartStr && rangeEndStr === appliedEndStr) {
      setExportData(data);
      setLoadingRange(false);
      return undefined;
    }
    let cancelled = false;
    setLoadingRange(true);
    getSellerAnalytics({ start: rangeStartStr, end: rangeEndStr })
      .then((res) => {
        if (cancelled) return;
        const payload = res?.data || res;
        if (payload?.kpis) {
          setExportData({
            ...payload,
            topProducts: Array.isArray(payload.topProducts) ? payload.topProducts : [],
          });
        } else {
          setExportData(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Could not load analytics for the chosen date range.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRange(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rangeStartStr, rangeEndStr, appliedStartStr, appliedEndStr, data, toast]);

  // Esc closes this modal only when the child date modal isn't open
  useEffect(() => {
    if (pickingRange) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pickingRange, onClose]);

  const chosen = exportDatasets.filter((d) => selected.has(d.id));
  const fmtCfg = FORMATS[format];

  const toggle = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const allSelected = selected.size === exportDatasets.length;

  const text = useMemo(
    () =>
      buildExport({
        datasets: chosen,
        data: exportData,
        delimiter: fmtCfg.delimiter,
        includeHeader,
        includeTotals,
        range,
        org,
        user,
        entityLabel: brand.csvEntityLabel,
        signatureLabel: brand.csvSignatureLabel,
      }),
    [chosen, exportData, fmtCfg, includeHeader, includeTotals, range, org, user, brand.csvEntityLabel, brand.csvSignatureLabel],
  );
  const rowCount = chosen.reduce((n, d) => n + d.toRows(exportData).length, 0);
  const size = useMemo(() => new Blob([text]).size, [text]);

  const touchedEvents = events.filter(
    (e) => e.start <= range.end && e.end >= range.start,
  );

  const download = () => {
    if (chosen.length === 0) {
      toast.warning("Select at least one dataset to export.");
      return;
    }
    const name = `${brand.reportFilePrefix}_${toISODate(range.start)}_to_${toISODate(range.end)}.${fmtCfg.ext}`;
    downloadText(text, name, fmtCfg.mime);
    toast.success(`Exported ${name}`);
    onClose();
  };

  const computedZ = Math.max(zIndex, 60 + getModalStackIndex(reactId) * 2);
  const modalNode = (
      <div
        id="export-csv-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-headline"
        style={{ zIndex: computedZ }}
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        className="fixed inset-0 flex items-center justify-center p-4 sm:p-6 bg-slate-950/65 backdrop-blur-[6px] modal-overlay"
      >
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-[620px] max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain flex flex-col modal-spring">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-amber-500/15 text-[#0284C7] dark:text-amber-400 border border-sky-100 dark:border-amber-400/30 flex items-center justify-center shrink-0 shadow-sm mt-0.5">
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
              </div>
              <div>
                <h3
                  id="modal-headline"
                  className="text-lg font-bold text-slate-900 dark:text-white tracking-tight"
                >
                  Export CSV Report
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {brand.exportSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close modal"
              onClick={onClose}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-2"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-6 max-h-[calc(85vh-130px)] overflow-y-auto">
            {/* 1. Datasets */}
            <section>
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  1. Select Datasets to Export
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    setSelected(
                      allSelected
                        ? new Set()
                        : new Set(exportDatasets.map((d) => d.id)),
                    )
                  }
                  className="text-xs text-[#0284C7] font-semibold hover:text-[#0369A1] hover:underline"
                >
                  {allSelected ? "Clear All" : "Select All"}
                </button>
              </div>
              <div className="space-y-2.5">
                {exportDatasets.map((d) => (
                  <DatasetOption
                    key={d.id}
                    dataset={d}
                    data={data}
                    checked={selected.has(d.id)}
                    onToggle={toggle}
                  />
                ))}
              </div>
            </section>

            {/* 2. Date range */}
            <section>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                2. Date Range Scope
              </h4>
              <div className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-sm shrink-0">
                    <svg
                      className="w-4 h-4 text-slate-600 dark:text-slate-300"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                        {fmtRange(range.start, range.end)}
                      </span>
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-50 dark:bg-amber-500/15 text-[#0369A1] dark:text-amber-300 border border-sky-200 dark:border-amber-400/30">
                        Active
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {rangeLabel(range)}
                      {touchedEvents.length > 0 &&
                        ` • ${touchedEvents.map((e) => e.label).join(", ")} included`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingRange(true)}
                  className="shrink-0 text-xs font-semibold text-[#0284C7] dark:text-amber-300 hover:text-[#0369A1] px-3 py-1.5 rounded-lg border border-[#0284C7]/30 dark:border-amber-400/40 bg-white dark:bg-slate-900 transition-all shadow-sm"
                >
                  Change
                </button>
              </div>
            </section>

            {/* 3. Format */}
            <section>
              <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                3. Export Configuration &amp; Formatting
              </h4>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40 space-y-3.5">
                <fieldset className="flex items-center justify-between">
                  <legend className="sr-only">File delimiter</legend>
                  <span
                    className="text-xs font-semibold text-slate-700 dark:text-slate-200"
                    aria-hidden="true"
                  >
                    File Delimiter
                  </span>
                  <div className="flex items-center gap-3">
                    {Object.entries(FORMATS).map(([key, f]) => (
                      <label
                        key={key}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                          format === key
                            ? "text-slate-800 dark:text-white"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                        }`}
                      >
                        <input
                          type="radio"
                          name="csv-delimiter"
                          value={key}
                          checked={format === key}
                          onChange={() => setFormat(key)}
                          className="w-3.5 h-3.5 accent-[#0284C7] dark:accent-amber-400"
                        />
                        <span>{f.label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <ToggleRow
                  checked={includeHeader}
                  onChange={setIncludeHeader}
                  title={brand.exportHeaderTitle}
                  hint={brand.exportHeaderHint}
                />
                <ToggleRow
                  checked={includeTotals}
                  onChange={setIncludeTotals}
                  title="Include summary totals row"
                  hint="Calculates subtotal and grand total summary lines at the end"
                />
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${chosen.length ? "bg-emerald-500 animate-pulse" : "bg-slate-300 dark:bg-slate-600"}`}
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {chosen.length ? (
                  <>
                    Estimated file size:{" "}
                    <strong className="text-slate-800 dark:text-slate-100 font-semibold">
                      {formatBytes(size)}
                    </strong>{" "}
                    · approx. {rowCount} rows ready
                  </>
                ) : (
                  "Select at least one dataset to export"
                )}
              </span>
            </div>
            <div className="flex items-center gap-2.5 justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={download}
                disabled={!chosen.length || loadingRange}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
                <span>
                  {loadingRange
                    ? "Loading range…"
                    : `Download ${format === "csv" ? "CSV" : "TSV"} Report (.${fmtCfg.ext})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
  );

  return (
    <>
      {typeof document !== "undefined" ? createPortal(modalNode, document.body) : modalNode}

      {/* Registered on top via modalStack so DateRangeModal overlays cleanly */}
      {pickingRange && (
        <DateRangeModal
          open
          applied={{ ...range, compare: false }}
          onApply={(r) =>
            setRange({ start: r.start, end: r.end, presetId: r.presetId })
          }
          onClose={() => setPickingRange(false)}
        />
      )}
    </>
  );
}

function ToggleRow({ checked, onChange, title, hint }) {
  return (
    <label className="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-start justify-between gap-3 cursor-pointer">
      <span className="min-w-0">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 block">
          {title}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">{hint}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-[#0284C7] dark:accent-amber-400 rounded border-slate-300 dark:border-slate-600 mt-0.5"
      />
    </label>
  );
}

/** "Monthly Cycle" only when the range is exactly one calendar month */
function rangeLabel({ start, end }) {
  const isFullMonth =
    start.getDate() === 1 &&
    end.getMonth() === start.getMonth() &&
    end.getFullYear() === start.getFullYear() &&
    new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate() ===
      end.getDate();
  return isFullMonth ? "Monthly Cycle" : "Custom Range";
}
