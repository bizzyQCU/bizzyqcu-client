import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  getModalStackIndex,
  isTopModal,
  registerModal,
  unregisterModal,
} from "../../../../../lib/modalStack.js";
import { useDraftRange } from "../../../shared/hooks/useDateRange";
import { useScrollLock } from "../../../shared/hooks/useScrollLock";
import { fmtRange, previousPeriod, fmt, startOfDay } from "../../../shared/utils/dates";
import { events, boothHours } from "../../../shared/data/academicCalendar";
import PresetList from "./PresetList";
import RangeCalendar from "./RangeCalendar";
import DateField from "./DateField";

const ICON_CLASSES =
  "w-10 h-10 rounded-xl bg-sky-50 dark:bg-amber-500/15 text-[#0284C7] dark:text-amber-400 border border-sky-100 dark:border-amber-400/30 flex items-center justify-center shrink-0 mt-0.5";
const BUTTON_BASE = "px-4 py-2 text-xs font-semibold rounded-lg shadow-sm transition-colors";

export default function DateRangeModal({ open, applied, onApply, onClose }) {
  const reactId = useId();
  const { draft, setDraft, viewMonth, setViewMonth, pickPreset, pickDay, days } = useDraftRange(applied);
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [zIndex, setZIndex] = useState(60);

  useScrollLock(open);

  useEffect(() => {
    if (!open) return undefined;
    const prevFocus = document.activeElement;
    const stackIdx = registerModal(reactId);
    setZIndex(60 + stackIdx * 2);

    const handleEscape = (e) => {
      if (e.key === "Escape" && isTopModal(reactId)) {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };
    window.addEventListener("keydown", handleEscape);
    const focusTimer = requestAnimationFrame(() => dialogRef.current?.focus());

    return () => {
      cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", handleEscape);
      unregisterModal(reactId);
      if (prevFocus && typeof prevFocus.focus === "function" && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [open, reactId]);

  if (!open || typeof document === "undefined") return null;

  const computedZ = Math.max(zIndex, 60 + getModalStackIndex(reactId) * 2);
  const complete = draft.start && draft.end;
  const prev = complete ? previousPeriod(draft.start, draft.end) : null;
  const overlapsEvent = complete && events.filter((e) => e.start <= draft.end && e.end >= draft.start);

  return createPortal(
    <div
      style={{ zIndex: computedZ }}
      className="fixed inset-0 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="date-modal-title"
        tabIndex={-1}
        className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-[880px] max-h-[min(95vh,calc(100dvh-2rem))] overflow-y-auto overscroll-contain flex flex-col outline-none modal-spring"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-start gap-3">
            <div className={ICON_CLASSES}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h3 id="date-modal-title" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Select Date Range
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Filter sales metrics, order transactions, and stock reports by academic period or custom dates.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 p-2 rounded-lg transition-colors ml-3"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:min-h-[440px]">
          <PresetList
            activeId={draft.presetId}
            onPick={pickPreset}
            onCustom={() => setDraft((d) => ({ ...d, presetId: "custom" }))}
            today={startOfDay(new Date())}
          />

          <div className="flex-1 p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <DateField label="Start Date" dotClass="bg-emerald-500" value={draft.start} />
              <DateField
                label="End Date"
                dotClass="bg-[#0284C7] dark:bg-amber-400"
                value={draft.end}
                active
                badge={days ? `${days} day${days > 1 ? "s" : ""} selected` : null}
              />
            </div>

            <RangeCalendar
              viewMonth={viewMonth}
              onMonthChange={setViewMonth}
              start={draft.start}
              end={draft.end}
              onPick={pickDay}
              events={events}
              boothHours={boothHours}
            />

            <label className="flex items-center gap-2.5 px-1 cursor-pointer">
              <input
                id="compareToggle"
                type="checkbox"
                checked={draft.compare}
                onChange={(e) => setDraft((d) => ({ ...d, compare: e.target.checked }))}
                className="w-4 h-4 accent-[#0284C7] dark:accent-amber-400 border-slate-300 dark:border-slate-600 rounded"
              />
              <span className="text-xs text-slate-700 dark:text-slate-200 font-medium select-none">
                Compare to previous period
                {prev && (
                  <span className="text-slate-400 dark:text-slate-500 font-normal ml-1.5">
                    ({fmt(prev.start)} – {fmt(prev.end)} • {days} days)
                  </span>
                )}
              </span>
            </label>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span className={`w-2.5 h-2.5 rounded-full ${complete ? "bg-emerald-500 animate-pulse" : "bg-slate-300 dark:bg-slate-600"}`} />
            {complete ? (
              <span>
                Selected:{" "}
                <strong className="text-slate-900 dark:text-white font-bold">
                  {fmtRange(draft.start, draft.end)}
                </strong>{" "}
                ({days} days)
                {overlapsEvent.length > 0 && (
                  <span className="text-[#0284C7] dark:text-amber-300 font-semibold">
                    {" "}• {overlapsEvent.map((e) => e.label).join(", ")} included
                  </span>
                )}
              </span>
            ) : (
              <span>Pick an end date to complete the range</span>
            )}
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className={`${BUTTON_BASE} text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800`}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!complete}
              onClick={() => {
                onApply(draft);
                onClose();
              }}
              className={`${BUTTON_BASE} text-white dark:text-slate-950 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 font-bold disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              Apply Date Filter
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
