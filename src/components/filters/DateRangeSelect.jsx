import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronDown } from "lucide-react";
import { computeDatePresetRange } from "../../lib/filterUtils.js";

const DEFAULT_PRESETS = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "90d", label: "Last 90 Days" },
];

/**
 * Date range selector with quick presets (All Time, Today, 7D, 30D, 90D) and custom From/To dates.
 */
export default function DateRangeSelect({
  preset = "all",
  from = "",
  to = "",
  onChange,
  presets = DEFAULT_PRESETS,
  align = "right",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from || "");
  const [draftTo, setDraftTo] = useState(to || "");
  const [err, setErr] = useState("");
  const rootRef = useRef(null);

  useEffect(() => {
    setDraftFrom(from || "");
    setDraftTo(to || "");
    setErr("");
  }, [from, to, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const activePreset = presets.find((p) => p.id === preset);
  const isFiltered = Boolean(from || to || (preset && preset !== "all"));
  const buttonLabel =
    preset === "custom" && (from || to)
      ? `${from || "…"} → ${to || "…"}`
      : activePreset?.label || "Date Range";

  const handlePresetPick = (id) => {
    const next = computeDatePresetRange(id);
    onChange?.(next);
    setOpen(false);
  };

  const handleCustomApply = (e) => {
    e.preventDefault();
    if (draftFrom && draftTo && draftFrom > draftTo) {
      setErr("Start date cannot be after end date.");
      return;
    }
    setErr("");
    onChange?.({
      preset: draftFrom || draftTo ? "custom" : "all",
      from: draftFrom,
      to: draftTo,
    });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-label="Filter by date range"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`h-10 inline-flex items-center gap-2 px-3.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
          isFiltered
            ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        }`}
      >
        <Calendar className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
        <span>{buttonLabel}</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          className={`absolute ${align === "right" ? "right-0" : "left-0"} z-40 mt-1.5 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl space-y-3`}
        >
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetPick(p.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  preset === p.id
                    ? "bg-[#0284C7] text-white dark:bg-amber-400 dark:text-slate-950"
                    : "bg-slate-100 text-slate-700 hover:bg-sky-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleCustomApply} className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">From</span>
                <input
                  type="date"
                  value={draftFrom}
                  onChange={(e) => setDraftFrom(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">To</span>
                <input
                  type="date"
                  value={draftTo}
                  onChange={(e) => setDraftTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </label>
            </div>
            {err && <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{err}</p>}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handlePresetPick("all")}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                Reset
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-extrabold"
              >
                Apply
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
