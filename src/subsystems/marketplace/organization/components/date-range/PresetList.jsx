import { quickPresets, academicPresets } from "../../../shared/data/datePresets";

const BADGE_STYLES = {
  slate: "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
  amber: "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30",
  indigo: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-800",
};

const PRESET_BASE = "w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors";
const PRESET_IDLE = `${PRESET_BASE} text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white`;
const PRESET_ACTIVE = `${PRESET_BASE} font-bold text-[#0284C7] dark:text-amber-300 bg-sky-50 dark:bg-amber-500/15 border border-sky-200 dark:border-amber-400/40`;

export default function PresetList({ activeId, onPick, onCustom, today }) {
  return (
    <div className="w-full md:w-64 bg-slate-50/70 dark:bg-slate-950 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between shrink-0">
      <div className="space-y-1">
        <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-2.5 py-1 mb-1">
          Academic &amp; Quick Presets
        </div>

        {quickPresets(today).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onPick(p)}
            className={activeId === p.id ? PRESET_ACTIVE : PRESET_IDLE}
          >
            <div className="flex items-center justify-between">
              <span>{p.label}</span>
              {activeId === p.id && (
                <span className="w-2 h-2 rounded-full bg-[#0284C7] dark:bg-amber-400" />
              )}
            </div>
          </button>
        ))}

        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 my-2" />

        {academicPresets.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onPick(p)}
            className={
              activeId === p.id
                ? PRESET_ACTIVE
                : `${PRESET_BASE} text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800`
            }
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">{p.label}</span>
              <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded shrink-0 ${BADGE_STYLES[p.tone]}`}>
                {p.badge}
              </span>
            </div>
          </button>
        ))}

        <button
          type="button"
          onClick={onCustom}
          className={activeId === "custom" ? PRESET_ACTIVE : PRESET_IDLE}
        >
          Custom Range...
        </button>
      </div>

      <div className="p-3 bg-gradient-to-b from-sky-50/80 to-sky-50/50 dark:from-amber-500/10 dark:to-amber-500/5 rounded-xl border border-sky-100 dark:border-amber-400/20 mt-3">
        <div className="text-[11px] font-semibold text-slate-800 dark:text-amber-300 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#0284C7] dark:bg-amber-400" /> QCU Academic Calendar
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
          Select any quick preset, academic term, or custom date range to analyze sales trends.
        </div>
      </div>
    </div>
  );
}
