import { useCallback, useEffect, useState } from "react";
import { RotateCw, CheckCircle2, XCircle, ExternalLink } from "lucide-react";
import {
  getSellerRefunds,
  submitSellerRefundDecision,
  getErrorMessage,
} from "../../../api";
import { useToast } from "../../../../../components/toast";
import { REFUND_STATUS_LABELS } from "../../../../../lib/constants.js";
import { emitLiveSync } from "../../../../../lib/liveSync.js";
import useLiveSync from "../../../../../hooks/useLiveSync.js";
import EmptyState from "../../../../../components/EmptyState.jsx";
import { SkeletonTableRows } from "../../../../../components/Skeleton.jsx";
import ModalShell from "../../../../orders/components/Dialogs/ModalShell.jsx";
import { resolveMediaUrl } from "../../../../../lib/mediaUrl.js";

const STATUS_BADGE = {
  REQUESTED: "bg-amber-50 text-amber-800 border-amber-200",
  SELLER_APPROVED: "bg-sky-50 text-sky-700 border-sky-200",
  SELLER_REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  APPROVED: "bg-sky-50 text-sky-700 border-sky-200",
  REJECTED: "bg-slate-100 text-slate-600 border-slate-300",
  PROCESSED: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function SellerRefundsTab() {
  const toast = useToast();
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [decisionModal, setDecisionModal] = useState(null);
  const [sellerNote, setSellerNote] = useState("");
  const [restoreStock, setRestoreStock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchRefunds = useCallback(
    async ({ background = false } = {}) => {
      if (!background) setLoading(true);
      try {
        const res = await getSellerRefunds({
          limit: 50,
          ...(statusFilter ? { status: statusFilter } : {}),
        });
        const list = res?.items || res?.data || [];
        setRefunds(Array.isArray(list) ? list : []);
      } catch (err) {
        if (!background) {
          toast.error(getErrorMessage(err, "Unable to fetch refund requests."));
        }
      } finally {
        if (!background) setLoading(false);
      }
    },
    [statusFilter, toast]
  );

  useEffect(() => {
    fetchRefunds();
  }, [fetchRefunds]);

  useLiveSync(
    useCallback(() => fetchRefunds({ background: true }), [fetchRefunds]),
    { topics: ["orders"], intervalMs: 8000 }
  );

  const openDecision = (refund, decision) => {
    setDecisionModal({ refund, decision });
    setSellerNote("");
    setRestoreStock(Boolean(refund.restoreStock));
    setErrorMsg("");
  };

  const handleSubmitDecision = async (e) => {
    e.preventDefault();
    if (!sellerNote || sellerNote.trim().length < 5) {
      setErrorMsg("Please enter a note of at least 5 characters.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      await submitSellerRefundDecision(decisionModal.refund.id, {
        decision: decisionModal.decision,
        sellerNote: sellerNote.trim(),
        restoreStock: decisionModal.decision === "APPROVE" ? restoreStock : false,
      });
      emitLiveSync("orders", { orderId: decisionModal.refund.orderId, action: "refund_seller_decision" });
      toast.success(
        decisionModal.decision === "APPROVE"
          ? "Refund approved and forwarded to Admin for processing."
          : "Refund declined and forwarded to Admin for mediation."
      );
      setDecisionModal(null);
      fetchRefunds();
    } catch (err) {
      setErrorMsg(getErrorMessage(err, "Failed to submit decision."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <ModalShell
        open={Boolean(decisionModal)}
        onClose={submitting ? undefined : () => setDecisionModal(null)}
        label="Refund Request Decision"
        panelClassName="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <form onSubmit={handleSubmitDecision} className="space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            {decisionModal?.decision === "APPROVE" ? "Approve Refund Request" : "Decline Refund Request"}
          </h3>
          <p className="text-xs text-slate-500">
            Order #{decisionModal?.refund?.order?.orderNumber} · Requested ₱
            {Number(decisionModal?.refund?.requestedAmount ?? 0).toFixed(2)}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Seller Note (min 5 characters)
            </label>
            <textarea
              rows={3}
              required
              value={sellerNote}
              onChange={(e) => setSellerNote(e.target.value)}
              placeholder="Explain your decision for the buyer and QCU Admin..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900"
            />
          </div>

          {decisionModal?.decision === "APPROVE" && decisionModal?.refund?.type === "FULL" && (
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={restoreStock}
                onChange={(e) => setRestoreStock(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0284C7]"
              />
              <span>Recommend restoring returned item inventory on full refund</span>
            </label>
          )}

          {errorMsg && (
            <p className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setDecisionModal(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-60 ${
                decisionModal?.decision === "APPROVE"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {submitting
                ? "Submitting…"
                : decisionModal?.decision === "APPROVE"
                  ? "Approve Request"
                  : "Decline Request"}
            </button>
          </div>
        </form>
      </ModalShell>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "", label: "All" },
            { id: "REQUESTED", label: "Pending Review" },
            { id: "SELLER_APPROVED", label: "Approved" },
            { id: "SELLER_REJECTED", label: "Declined" },
            { id: "PROCESSED", label: "Processed" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                statusFilter === opt.id
                  ? "bg-[#0284C7] text-white border-[#0284C7]"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => fetchRefunds()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 rounded-lg bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <SkeletonTableRows rows={4} columns={4} />
      ) : refunds.length === 0 ? (
        <EmptyState
          variant="orders"
          title="No refund requests"
          description="Buyer refund requests for your store orders will appear here."
        />
      ) : (
        <div className="space-y-3">
          {refunds.map((r) => (
            <article
              key={r.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0284C7]">
                    Order #{r.order?.orderNumber || "—"}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      STATUS_BADGE[r.status] || "bg-slate-100 text-slate-700 border-slate-200"
                    }`}
                  >
                    {REFUND_STATUS_LABELS[r.status] || r.status}
                  </span>
                  <span className="text-xs font-bold text-slate-900">
                    {r.type} · ₱{Number(r.approvedAmount ?? r.requestedAmount ?? 0).toFixed(2)}
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(r.createdAt).toLocaleString()}
                </span>
              </div>

              <div className="text-xs space-y-1">
                <p className="font-semibold text-slate-800">
                  Buyer: {r.buyer?.fullName || "QCU Buyer"} ({r.buyer?.qcuIdNumber || "—"}) · Reason:{" "}
                  {String(r.reasonCategory || "").replace(/_/g, " ")}
                </p>
                <p className="text-slate-600">{r.description}</p>
              </div>

              {Array.isArray(r.evidenceUrls) && r.evidenceUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {r.evidenceUrls.map((url, idx) => (
                    <a
                      key={url}
                      href={resolveMediaUrl(url)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#0284C7] hover:underline"
                    >
                      <span>Evidence {idx + 1}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
                </div>
              )}

              {r.sellerNote && (
                <p className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
                  <strong>Your Note:</strong> {r.sellerNote}
                </p>
              )}
              {r.adminNote && (
                <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                  <strong>Admin Resolution:</strong> {r.adminNote}
                </p>
              )}

              {r.status === "REQUESTED" && (
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openDecision(r, "REJECT")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Decline</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openDecision(r, "APPROVE")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Approve Refund</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
