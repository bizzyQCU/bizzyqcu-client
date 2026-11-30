import Icon from "../../../../components/Icon.jsx";
import ModalShell from "./ModalShell.jsx";

const TONE_STYLES = {
  danger: {
    badge: "bg-rose-50 border-rose-200 text-rose-600 dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-400",
    button: "bg-rose-600 hover:bg-rose-700 text-white",
    defaultIcon: "alert",
  },
  warning: {
    badge: "bg-amber-50 border-amber-200 text-amber-600 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300",
    button: "bg-amber-500 hover:bg-amber-600 text-slate-950",
    defaultIcon: "alert",
  },
  success: {
    badge: "bg-emerald-50 border-emerald-200 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-500/30 dark:text-emerald-400",
    button: "bg-emerald-600 hover:bg-emerald-700 text-white",
    defaultIcon: "checkCircle",
  },
  primary: {
    badge: "bg-sky-50 border-sky-200 text-[#0284C7] dark:bg-amber-400/15 dark:border-amber-400/30 dark:text-amber-300",
    button: "bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950",
    defaultIcon: "info",
  },
};

// Minimalist confirmation dialog: icon badge, concise title & message, and two solid actions.
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  icon,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const style = TONE_STYLES[tone] || TONE_STYLES.primary;
  const resolvedIcon = icon || style.defaultIcon;

  return (
    <ModalShell
      open={open}
      onClose={loading ? undefined : onCancel}
      label={title}
      panelClassName="w-full max-w-[400px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 text-center shadow-xl"
    >
      <div className={`mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl border ${style.badge}`}>
        <Icon name={resolvedIcon} className="h-5 w-5" strokeWidth={2} />
      </div>

      <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">{title}</h2>
      {message && (
        <p className="mx-auto mt-1.5 max-w-[300px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {message}
        </p>
      )}

      <div className="mt-5 flex items-stretch gap-2.5 sm:gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          className="flex-auto min-w-0 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold leading-snug text-center text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-[0.98] disabled:opacity-60"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          autoFocus
          disabled={loading}
          onClick={onConfirm}
          className={`flex-auto min-w-0 inline-flex items-center justify-center rounded-xl py-2.5 px-3 sm:px-4 text-xs sm:text-sm font-semibold leading-snug text-center transition active:scale-[0.98] disabled:opacity-60 ${style.button}`}
        >
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}
