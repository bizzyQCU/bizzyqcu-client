import { fmt } from "../../../shared/utils/dates";

export default function DateField({
  label,
  dotClass,
  value,
  active = false,
  badge,
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${dotClass}`} />
          {label}
        </label>
        {badge && (
          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
            {badge}
          </span>
        )}
      </div>
      <div className="relative flex items-center">
        <input
          readOnly
          type="text"
          aria-label={label}
          value={value ? fmt(value) : ""}
          placeholder="Select a date"
          className={`w-full pl-3.5 pr-10 py-2.5 text-xs font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-950 rounded-lg shadow-sm cursor-default focus:outline-none ${
            active
              ? "border border-[#0284C7] dark:border-amber-400 ring-2 ring-sky-100 dark:ring-amber-400/20"
              : "border border-slate-300 dark:border-slate-700"
          }`}
        />
        <div className="absolute right-3 pointer-events-none text-[#0284C7] dark:text-amber-400">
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
              d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
