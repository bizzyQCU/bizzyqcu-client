import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Info, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { getDuplicates, reopenDispute } from "../api";
import { useToast } from "../../../components/toast";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonCard } from "../../../components/Skeleton.jsx";
import { DEMO_ADMIN_DUPLICATES } from "../../../lib/demoData.js";

const STATUS_BADGE = {
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

export default function DuplicatesTab() {
  const toast = useToast();
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenError, setReopenError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadDuplicates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDuplicates();
      const rows = res?.items || res?.data || [];
      if (rows.length === 0) {
        setClusters(DEMO_ADMIN_DUPLICATES);
        setUsingDemo(true);
      } else {
        setClusters(rows);
        setUsingDemo(false);
      }
    } catch (err) {
      setClusters(DEMO_ADMIN_DUPLICATES);
      setUsingDemo(true);
      toast.error(err?.apiMessage || "Could not run live duplicate scan. Showing sample duplicate cluster.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDuplicates();
  }, [loadDuplicates]);

  useEffect(() => {
    if (!reopenTarget) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setReopenTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reopenTarget]);

  const filteredClusters = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return clusters;
    return clusters.filter((c) =>
      (c.users || []).some(
        (u) =>
          u.fullName?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.qcuIdNumber?.toLowerCase().includes(q)
      )
    );
  }, [clusters, searchTerm]);

  const handleConfirmReopen = async (e) => {
    e.preventDefault();
    if (!reopenReason || reopenReason.trim().length < 5) {
      setReopenError("Please enter a brief explanation (at least 5 characters).");
      return;
    }
    setSubmitting(true);
    setReopenError("");
    try {
      if (!usingDemo) {
        await reopenDispute(reopenTarget.id, reopenReason.trim());
      }
      setClusters((prev) =>
        prev.map((c) => ({
          ...c,
          users: (c.users || []).map((u) =>
            u.id === reopenTarget.id ? { ...u, verificationStatus: "PENDING" } : u
          ),
        }))
      );
      toast.success(`${reopenTarget.fullName} returned to PENDING in the Verification Queue.`);
      setReopenTarget(null);
      setReopenReason("");
      if (!usingDemo) loadDuplicates();
    } catch (err) {
      const msg = err?.apiMessage || err?.message || "Failed to reopen verification status.";
      setReopenError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Duplicate Account Scan
            </h2>
            {usingDemo && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-amber-500/15 text-[#0284C7] dark:text-amber-300 border border-sky-200 dark:border-amber-500/30">
                Sample Scan
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Detects accounts sharing identity signals (names, email aliases, or IDs) so admins can catch duplicate signups—or reopen rejected accounts back into the Verification Queue if cleared.
          </p>
        </div>

        <button
          type="button"
          onClick={loadDuplicates}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Rescan Accounts</span>
        </button>
      </div>

      {/* Explainer & Search */}
      <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 text-[#0284C7] dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-slate-900 dark:text-white">How Reopen Verification works:</strong> Accounts previously marked{" "}
            <span className="text-rose-600 dark:text-rose-300 font-bold">REJECTED</span> during a duplicate review can be returned to{" "}
            <span className="text-amber-600 dark:text-amber-300 font-bold">PENDING</span> for a second inspection.
          </span>
        </div>

        <div className="relative min-w-[220px] lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search duplicate clusters"
            placeholder="Search name, email, QCU ID…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950/80 text-sm text-slate-900 dark:text-white placeholder-slate-400 pl-9 pr-8 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filteredClusters.length === 0 ? (
        <EmptyState
          variant="duplicates"
          title="No duplicate registration clusters"
          description={
            searchTerm
              ? "No flagged accounts matched your search filter."
              : "All active QCU accounts appear unique with no overlapping identity signals."
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredClusters.map((cluster, idx) => (
            <section
              key={idx}
              className="bg-white/95 dark:bg-slate-900/85 p-5 sm:p-6 rounded-2xl border border-rose-200 dark:border-rose-500/30 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0" aria-hidden="true" />
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    Potential Duplicate Cluster #{idx + 1}
                  </h3>
                </div>
                <span className="text-xs bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 px-3 py-1 rounded-full font-bold">
                  Signals: {(cluster.signals || []).join(", ") || "Matching account details"}
                </span>
              </div>

              <div className="grid gap-3">
                {(cluster.users || []).map((user) => {
                  const status = user.verificationStatus || "PENDING";
                  const canReopen = status === "REJECTED";
                  return (
                    <div
                      key={user.id}
                      className="bg-slate-50/90 dark:bg-slate-950/70 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white text-sm">{user.fullName}</span>
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${STATUS_BADGE[status] || STATUS_BADGE.PENDING}`}>
                            {status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 break-all">
                          {user.email} • <span className="font-mono font-bold text-[#0284C7] dark:text-amber-300">{user.qcuIdNumber}</span>
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!canReopen}
                        onClick={() => {
                          setReopenTarget(user);
                          setReopenReason("");
                          setReopenError("");
                        }}
                        title={
                          canReopen
                            ? "Return rejected account to PENDING review queue"
                            : "Only REJECTED accounts can be reopened"
                        }
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-colors shrink-0 ${
                          canReopen
                            ? "bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 shadow-sm"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-700 cursor-not-allowed"
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{canReopen ? "Reopen Verification" : "Not Rejected"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Reopen Modal */}
      {reopenTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reopen-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm animate-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setReopenTarget(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 id="reopen-modal-title" className="text-lg font-black text-slate-900 dark:text-white">
                  Reopen Rejected Account
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {reopenTarget.fullName} ({reopenTarget.qcuIdNumber})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setReopenTarget(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleConfirmReopen} className="space-y-4">
              <div>
                <label
                  htmlFor="reopen-reason-input"
                  className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-1.5"
                >
                  Reason for Reopening <span className="text-[#0284C7] dark:text-amber-400">*</span>
                </label>
                <textarea
                  id="reopen-reason-input"
                  rows={3}
                  required
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="e.g. Student presented valid physical QCU ID confirming distinct enrollment…"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder-slate-400 p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                />
              </div>

              {reopenError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-red-950/40 border border-rose-200 dark:border-red-500/40 text-xs text-rose-700 dark:text-red-300">
                  {reopenError}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReopenTarget(null)}
                  className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-xs font-extrabold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 disabled:opacity-50"
                >
                  {submitting ? "Reopening…" : "Move Back to Pending"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
