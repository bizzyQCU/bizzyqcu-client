import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Ban, Info, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { getDuplicates, rejectDuplicate, reopenDispute } from "../api";
import { useToast } from "../../../components/toast";
import EmptyState from "../../../components/EmptyState.jsx";
import Pagination from "../../../components/Pagination.jsx";
import { SkeletonCard } from "../../../components/Skeleton.jsx";
import { emitLiveSync } from "../../../lib/liveSync.js";
import AdminModal from "./AdminModal.jsx";
import { ActiveFilterChips, FilterBar, FilterMenu } from "../../../components/filters";

const STATUS_BADGE = {
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

export default function DuplicatesTab() {
  const toast = useToast();
  const [clusters, setClusters] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("signals_desc");
  const [reopenTarget, setReopenTarget] = useState(null);
  const [reopenReason, setReopenReason] = useState("");
  const [reopenError, setReopenError] = useState("");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadDuplicates = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await getDuplicates({ page, limit: 10 });
      const rows = res?.items || res?.data || [];
      const safeRows = Array.isArray(rows) ? rows : [];
      setClusters(safeRows);
      setPagination(res?.pagination || { page, limit: 10, total: safeRows.length, totalPages: 1 });
    } catch (err) {
      setClusters([]);
      setPagination({ page: 1, limit: 10, total: 0, totalPages: 1 });
      toast.error(err?.apiMessage || "Could not run live duplicate scan.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDuplicates(1);
  }, [loadDuplicates]);

  const filteredClusters = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = clusters.filter((c) => {
      const users = c.users || [];
      if (statusFilter) {
        const hasStatus = users.some(
          (u) => String(u.verificationStatus || "").toUpperCase() === statusFilter
        );
        if (!hasStatus) return false;
      }
      if (!q) return true;
      const signalMatch = (c.signals || []).join(" ").toLowerCase().includes(q);
      const userMatch = users.some(
        (u) =>
          u.fullName?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.qcuIdNumber?.toLowerCase().includes(q)
      );
      return signalMatch || userMatch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "users_desc") return (b.users?.length || 0) - (a.users?.length || 0);
      return (b.signals?.length || 0) - (a.signals?.length || 0);
    });
  }, [clusters, searchTerm, statusFilter, sortBy]);

  const resetDuplicateFilters = useCallback(() => {
    setSearchTerm("");
    setStatusFilter("");
    setSortBy("signals_desc");
  }, []);

  const activeChips = useMemo(() => {
    const list = [];
    if (searchTerm.trim()) {
      list.push({
        key: "search",
        label: `Search: "${searchTerm.trim()}"`,
        onRemove: () => setSearchTerm(""),
      });
    }
    if (statusFilter) {
      list.push({
        key: "status",
        label: `Contains: ${statusFilter}`,
        onRemove: () => setStatusFilter(""),
      });
    }
    return list;
  }, [searchTerm, statusFilter]);

  const handleConfirmReopen = async (e) => {
    e.preventDefault();
    if (!reopenReason || reopenReason.trim().length < 5) {
      setReopenError("Please enter a brief explanation (at least 5 characters).");
      return;
    }
    setSubmitting(true);
    setReopenError("");
    try {
      await reopenDispute(reopenTarget.id, reopenReason.trim());
      setClusters((prev) =>
        prev.map((c) => ({
          ...c,
          users: (c.users || []).map((u) =>
            u.id === reopenTarget.id ? { ...u, verificationStatus: "PENDING" } : u
          ),
        }))
      );
      emitLiveSync("verifications", { userId: reopenTarget.id });
      toast.success(`${reopenTarget.fullName} returned to PENDING in the Verification Queue.`);
      setReopenTarget(null);
      setReopenReason("");
      loadDuplicates(pagination.page || 1);
    } catch (err) {
      const msg = err?.apiMessage || err?.message || "Failed to reopen verification status.";
      setReopenError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectReason || rejectReason.trim().length < 5) {
      setRejectError("Please enter a rejection reason (at least 5 characters).");
      return;
    }
    setSubmitting(true);
    setRejectError("");
    try {
      await rejectDuplicate(rejectTarget.id, rejectReason.trim());
      setClusters((prev) =>
        prev.map((c) => ({
          ...c,
          users: (c.users || []).map((u) =>
            u.id === rejectTarget.id ? { ...u, verificationStatus: "REJECTED" } : u
          ),
        }))
      );
      emitLiveSync("verifications", { userId: rejectTarget.id });
      toast.success(`${rejectTarget.fullName} marked as REJECTED duplicate.`);
      setRejectTarget(null);
      setRejectReason("");
      loadDuplicates(pagination.page || 1);
    } catch (err) {
      const msg = err?.apiMessage || err?.message || "Failed to reject duplicate account.";
      setRejectError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Explainer, Search & Refresh */}
      <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 text-[#0284C7] dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-slate-900 dark:text-white">How Reopen Verification works:</strong> Accounts previously marked{" "}
            <span className="text-rose-600 dark:text-rose-300 font-bold">REJECTED</span> during a duplicate review can be returned to{" "}
            <span className="text-amber-600 dark:text-amber-300 font-bold">PENDING</span> for a second inspection.
          </span>
        </div>

        <button
          type="button"
          onClick={() => loadDuplicates(pagination.page || 1)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 transition-colors disabled:opacity-50 shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      <FilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        onClearSearch={() => setSearchTerm("")}
        searchPlaceholder="Search name, email, QCU ID, or identity signal..."
        searchLabel="Search duplicate clusters"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort duplicate clusters"
            value={sortBy}
            options={[
              { value: "signals_desc", label: "Most Identity Signals" },
              { value: "users_desc", label: "Largest Cluster" },
            ]}
            onChange={setSortBy}
            align="right"
          />
        }
      >
        <FilterMenu
          label="Account Status"
          ariaLabel="Filter duplicate clusters by account verification status"
          value={statusFilter}
          options={[
            { value: "", label: "All Clusters" },
            { value: "REJECTED", label: "Has Rejected Account" },
            { value: "PENDING", label: "Has Pending Account" },
            { value: "VERIFIED", label: "Has Verified Account" },
          ]}
          onChange={setStatusFilter}
        />
      </FilterBar>

      <ActiveFilterChips
        chips={activeChips}
        totalCount={loading ? undefined : filteredClusters.length}
        resultLabel={filteredClusters.length === 1 ? "duplicate cluster" : "duplicate clusters"}
        onClearAll={resetDuplicateFilters}
      />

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
            activeChips.length > 0
              ? "No flagged accounts matched your active filters."
              : "All active QCU accounts appear unique with no overlapping identity signals."
          }
          action={
            activeChips.length > 0 && (
              <button
                type="button"
                onClick={resetDuplicateFilters}
                className="px-5 py-2 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
              >
                Reset Filters
              </button>
            )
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

                      {canReopen ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReopenTarget(user);
                            setReopenReason("");
                            setReopenError("");
                          }}
                          title="Return rejected account to PENDING review queue"
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-colors shrink-0 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 shadow-sm"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reopen Verification</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRejectTarget(user);
                            setRejectReason("");
                            setRejectError("");
                          }}
                          title="Reject this duplicate registration"
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-colors shrink-0 bg-rose-600 hover:bg-rose-700 text-white shadow-sm"
                        >
                          <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reject Duplicate</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => loadDuplicates(nextPage)}
            totalItems={pagination.total}
            pageSize={pagination.limit}
          />
        </div>
      )}

      {/* Reopen Modal */}
      <AdminModal
        open={Boolean(reopenTarget)}
        onClose={() => setReopenTarget(null)}
        labelledBy="reopen-modal-title"
        size="md"
        panelClassName="p-6 space-y-4"
      >
        {reopenTarget && (
          <>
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
                  Reason for Reopening <span className="text-red-500 dark:text-red-400">*</span>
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
          </>
        )}
      </AdminModal>

      {/* Reject Duplicate Modal */}
      <AdminModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        labelledBy="reject-dup-modal-title"
        size="md"
        panelClassName="p-6 space-y-4"
      >
        {rejectTarget && (
          <>
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 id="reject-dup-modal-title" className="text-lg font-black text-slate-900 dark:text-white">
                  Reject Duplicate Account
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {rejectTarget.fullName} ({rejectTarget.qcuIdNumber})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setRejectTarget(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-4">
              <div>
                <label
                  htmlFor="reject-dup-reason-input"
                  className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-1.5"
                >
                  Rejection Reason <span className="text-red-500 dark:text-red-400">*</span>
                </label>
                <textarea
                  id="reject-dup-reason-input"
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Duplicate registration using identical QCU ID photo and name…"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder-slate-400 p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                />
              </div>

              {rejectError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-red-950/40 border border-rose-200 dark:border-red-500/40 text-xs text-rose-700 dark:text-rose-300">
                  {rejectError}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
                >
                  {submitting ? "Rejecting…" : "Confirm Reject Duplicate"}
                </button>
              </div>
            </form>
          </>
        )}
      </AdminModal>
    </div>
  );
}
