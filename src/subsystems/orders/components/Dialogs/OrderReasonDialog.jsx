import { useEffect, useState } from "react";
import ModalShell from "./ModalShell.jsx";
import Icon from "../../../../components/Icon.jsx";

export const BUYER_CANCEL_REASONS = [
  "Changed mind / no longer needed",
  "Ordered wrong item or quantity",
  "Wrong delivery building or room",
  "Want to change payment method",
  "Other",
];

export const SELLER_CANCEL_REASONS = [
  "Item is out of stock",
  "Store closed early / unable to fulfill today",
  "Unable to deliver to requested campus location",
  "Duplicate or test order",
  "Other",
];

export default function OrderReasonDialog({
  open,
  title = "Cancel this order?",
  subtitle = "Please choose or describe a reason. This will be recorded on the order history.",
  reasons = BUYER_CANCEL_REASONS,
  confirmLabel = "Confirm Cancellation",
  tone = "danger",
  warningBanner = null,
  loading = false,
  onCancel,
  onConfirm,
}) {
  const [selected, setSelected] = useState(reasons[0] || "Other");
  const [customNote, setCustomNote] = useState("");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (open) {
      setSelected(reasons[0] || "Other");
      setCustomNote("");
      setValidationError("");
    }
  }, [open, reasons]);

  const isOther = selected === "Other";
  const resolvedReason = isOther
    ? customNote.trim()
    : customNote.trim()
      ? `${selected} — ${customNote.trim()}`
      : selected;

  function handleSubmit(e) {
    e.preventDefault();
    if (!resolvedReason || resolvedReason.length < 5) {
      setValidationError("Please provide a reason of at least 5 characters.");
      return;
    }
    if (resolvedReason.length > 300) {
      setValidationError("Reason must be 300 characters or fewer.");
      return;
    }
    setValidationError("");
    onConfirm?.(resolvedReason);
  }

  return (
    <ModalShell
      open={open}
      onClose={loading ? undefined : onCancel}
      label={title}
      panelClassName="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              tone === "danger"
                ? "bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
                : "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
            }`}
          >
            <Icon name="alert" className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
            {subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {warningBanner && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
            {warningBanner}
          </div>
        )}

        <fieldset className="space-y-2">
          <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Reason
          </legend>
          <div className="space-y-1.5">
            {reasons.map((option) => (
              <label
                key={option}
                className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  selected === option
                    ? "border-[#0284C7] dark:border-amber-400 bg-sky-50/70 dark:bg-amber-400/10 text-slate-900 dark:text-slate-100"
                    : "border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                <input
                  type="radio"
                  name="order-reason"
                  value={option}
                  checked={selected === option}
                  onChange={() => {
                    setSelected(option);
                    setValidationError("");
                  }}
                  className="h-3.5 w-3.5 accent-[#0284C7] dark:accent-amber-400"
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isOther ? "Specify reason (required)" : "Additional note (optional)"}
          </label>
          <textarea
            rows={2}
            maxLength={250}
            value={customNote}
            onChange={(e) => {
              setCustomNote(e.target.value);
              if (validationError) setValidationError("");
            }}
            placeholder={
              isOther
                ? "Explain why this order is being cancelled or declined..."
                : "Add helpful context for the other party..."
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-sky-500 dark:focus:border-amber-400 focus:outline-none"
          />
          {validationError && (
            <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
              {validationError}
            </p>
          )}
        </div>

        <div className="flex items-stretch gap-2.5 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="flex-auto min-w-0 inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 px-4 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60"
          >
            Keep Order
          </button>
          <button
            type="submit"
            disabled={loading}
            className={`flex-auto min-w-0 inline-flex items-center justify-center rounded-xl py-2.5 px-4 text-xs sm:text-sm font-semibold text-white shadow-sm transition disabled:opacity-60 ${
              tone === "danger"
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-[#0284C7] hover:bg-[#0369A1]"
            }`}
          >
            {loading ? "Saving..." : confirmLabel}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
