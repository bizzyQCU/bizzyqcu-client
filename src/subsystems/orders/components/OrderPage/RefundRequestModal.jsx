import { useEffect, useState } from "react";
import ModalShell from "../Dialogs/ModalShell.jsx";
import Icon from "../../../../components/Icon.jsx";
import { uploadMultipleFiles } from "../../../marketplace/api.js";

const REASON_OPTIONS = [
  { value: "ITEM_NOT_RECEIVED", label: "Item not received" },
  { value: "DAMAGED_OR_DEFECTIVE", label: "Damaged or defective item" },
  { value: "WRONG_ITEM", label: "Wrong item delivered" },
  { value: "MISSING_ITEMS", label: "Missing items from order" },
  { value: "QUALITY_NOT_AS_DESCRIBED", label: "Quality not as described" },
  { value: "OVERCHARGED", label: "Overcharged / billing issue" },
  { value: "OTHER", label: "Other issue" },
];

export default function RefundRequestModal({
  open,
  order,
  submitting = false,
  onCancel,
  onSubmit,
}) {
  const paymentAmount = Number(order?.payment?.amount ?? order?.totalAmount ?? 0);
  const alreadyRefunded = Number(order?.payment?.refundedAmount ?? 0);
  const maxRefundable = Math.max(0, Number((paymentAmount - alreadyRefunded).toFixed(2)));

  const [type, setType] = useState("FULL");
  const [requestedAmount, setRequestedAmount] = useState("");
  const [reasonCategory, setReasonCategory] = useState("DAMAGED_OR_DEFECTIVE");
  const [description, setDescription] = useState("");
  const [evidenceUrls, setEvidenceUrls] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setType("FULL");
      setRequestedAmount(maxRefundable > 0 ? maxRefundable.toFixed(2) : "");
      setReasonCategory("DAMAGED_OR_DEFECTIVE");
      setDescription("");
      setEvidenceUrls([]);
      setError("");
    }
  }, [open, maxRefundable]);

  async function handleFileSelect(e) {
    const files = Array.from(e.target.files || []).slice(0, 5);
    if (!files.length) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadMultipleFiles(files, "refunds");
      const urls = (Array.isArray(uploaded) ? uploaded : [])
        .map((u) => (typeof u === "string" ? u : u?.url || u?.secure_url))
        .filter(Boolean);
      setEvidenceUrls((prev) => Array.from(new Set([...prev, ...urls])).slice(0, 6));
    } catch {
      setError("Could not upload evidence photo(s). Please try again.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmedDesc = description.trim();
    if (trimmedDesc.length < 10) {
      setError("Please describe the issue in at least 10 characters.");
      return;
    }
    const amt = type === "FULL" ? maxRefundable : Number(requestedAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > maxRefundable) {
      setError(`Refund amount must be between ₱0.01 and ₱${maxRefundable.toFixed(2)}.`);
      return;
    }
    setError("");
    onSubmit?.({
      type,
      requestedAmount: Number(amt.toFixed(2)),
      reasonCategory,
      description: trimmedDesc,
      evidenceUrls,
    });
  }

  return (
    <ModalShell
      open={open}
      onClose={submitting || uploading ? undefined : onCancel}
      label={`Request refund for order #${order?.orderNumber || ""}`}
      panelClassName="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Request Refund — Order #{order?.orderNumber}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Refundable balance: <strong className="text-slate-800 dark:text-slate-200">₱{maxRefundable.toFixed(2)}</strong>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {[
            { id: "FULL", label: `Full Refund (₱${maxRefundable.toFixed(2)})` },
            { id: "PARTIAL", label: "Partial Refund" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setType(opt.id);
                if (opt.id === "FULL") setRequestedAmount(maxRefundable.toFixed(2));
              }}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                type === opt.id
                  ? "border-[#0284C7] dark:border-amber-400 bg-sky-50 dark:bg-amber-400/10 text-[#0369A1] dark:text-amber-300"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {type === "PARTIAL" && (
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              Requested Amount (₱)
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              max={maxRefundable}
              required
              value={requestedAmount}
              onChange={(e) => setRequestedAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Reason Category
          </label>
          <select
            value={reasonCategory}
            onChange={(e) => setReasonCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100"
          >
            {REASON_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Issue Details
          </label>
          <textarea
            rows={3}
            required
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened so the seller and QCU Admin can review your request..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
            Photo Evidence (Optional, up to 6)
          </label>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={uploading || evidenceUrls.length >= 6}
            onChange={handleFileSelect}
            className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0369A1] hover:file:bg-sky-100"
          />
          {uploading && (
            <p className="mt-1 text-[11px] text-sky-600 dark:text-amber-300">Uploading evidence photos…</p>
          )}
          {evidenceUrls.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {evidenceUrls.map((url, idx) => (
                <span
                  key={url}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-200"
                >
                  Photo {idx + 1}
                  <button
                    type="button"
                    onClick={() => setEvidenceUrls((prev) => prev.filter((u) => u !== url))}
                    className="text-rose-500 hover:text-rose-700 font-bold"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex items-stretch gap-2.5 pt-1">
          <button
            type="button"
            disabled={submitting || uploading}
            onClick={onCancel}
            className="flex-auto inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2.5 px-4 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || uploading || maxRefundable <= 0}
            className="flex-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 px-4 text-xs sm:text-sm font-semibold text-white shadow-sm disabled:opacity-60"
          >
            <Icon name="refresh" className="h-4 w-4" />
            <span>{submitting ? "Submitting…" : "Submit Refund Request"}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
