import { badgeTone } from "../../../shared/data/exportDatasets";

export default function DatasetOption({ dataset, data, checked, onToggle }) {
  const badgeText =
    typeof dataset.badge.text === "function"
      ? dataset.badge.text(data)
      : dataset.badge.text;

  return (
    <label
      className={`group relative flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
        checked
          ? "border-sky-200 dark:border-amber-400/50 bg-sky-50/40 dark:bg-amber-500/10 hover:bg-sky-50/70 dark:hover:bg-amber-500/15"
          : "border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50/70 dark:hover:bg-slate-800/60"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={() => onToggle(dataset.id)}
        className="mt-0.5 w-4 h-4 accent-[#0284C7] dark:accent-amber-400 rounded border-slate-300 dark:border-slate-600"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs font-bold transition-colors ${
              checked
                ? "text-slate-900 dark:text-amber-300"
                : "text-slate-800 dark:text-slate-100"
            }`}
          >
            {dataset.title}
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${badgeTone[dataset.badge.tone]}`}
          >
            {badgeText}
          </span>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
          {dataset.description}
        </p>
      </div>
    </label>
  );
}
