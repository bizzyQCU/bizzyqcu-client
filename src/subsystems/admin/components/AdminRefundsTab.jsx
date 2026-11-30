import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw } from "lucide-react";
import { getAdminRefunds, resolveAdminRefund } from "../api";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonTableRows } from "../../../components/Skeleton.jsx";
import { REFUND_STATUS_LABELS } from "../../../lib/constants.js";
import { resolveMediaUrl } from "../../../lib/mediaUrl.js";
import { emitLiveSync } from "../../../lib/liveSync.js";
import useLiveSync from "../../../hooks/useLiveSync.js";
import AdminModal from "./AdminModal.jsx";
import {
  ActiveFilterChips,
  DateRangeSelect,
  FilterBar,
  FilterMenu,
} from "../../../components/filters";

const STATUS_BADGE = {
  REQUESTED: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  SELLER_APPROVED: "bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  SELLER_REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  APPROVED: "bg-sky-50 text-[#0369A1] border-sky-200",
  REJECTED: "bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300",
  PROCESSED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
};

const RESOLVABLE = ["REQUESTED", "SELLER_APPROVED", "SELLER_REJECTED", "APPROVED"];

export default function AdminRefundsTab() {
  const toast = useToast();
  const [refunds, setRefunds] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateRange, setDateRange] = useState({ preset: "all", from: "", to: "" });
  const [sortOrder, setSortOrder] = useState("newest");
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(null);

  const [decision, setDecision] = useState("APPROVE");
  const [approvedAmount, setApprovedAmount] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [restoreStock, setRestoreStock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const fetchRefunds = useCallback(
    async (page = 1, { background = false } = {}) => {
      if (!background) setLoading(true);
      try {
        const res = await getAdminRefunds({
          page,
          limit: 10,
          status: statusFilter || undefined,
          search: debouncedSearch || undefined,
          from: dateRange.from || undefined,
          to: dateRange.to || undefined,
          sort: sortOrder || undefined,
        });
        const rows = res?.items || res?.data || [];
        setRefunds(Array.isArray(rows) ? rows : []);
        setPagination(res?.pagination || { page, limit: 10, total: rows.length, totalPages: 1 });
      } catch (err) {
        if (!background) {
          toast.error(err?.apiMessage || "Could not load refund queue.");
        }
      } finally {
        if (!background) setLoading(false);
      }
    },
    [statusFilter, debouncedSearch, dateRange.from, dateRange.to, sortOrder, toast]
  );

  const resetRefundFilters = useCallback(() => {
    setStatusFilter("");
    setSearchTerm("");
    setDebouncedSearch("");
    setDateRange({ preset: "all", from: "", to: "" });
    setSortOrder("newest");
  }, []);

  const activeChips = useMemo(() => {
    const list = [];
    if (statusFilter) {
      list.push({
        key: "status",
        label: `Status: ${REFUND_STATUS_LABELS[statusFilter] || statusFilter}`,
        onRemove: () => setStatusFilter(""),
      });
    }
    if (debouncedSearch) {
      list.push({
        key: "search",
        label: `Search: "${debouncedSearch}"`,
        onRemove: () => {
          setSearchTerm("");
          setDebouncedSearch("");
        },
      });
    }
    if (dateRange.from || dateRange.to) {
      list.push({
        key: "date",
        label: `Date: ${dateRange.from || "…"} → ${dateRange.to || "…"}`,
        onRemove: () => setDateRange({ preset: "all", from: "", to: "" }),
      });
    }
    return list;
  }, [statusFilter, debouncedSearch, dateRange]);

  useEffect(() => {
    fetchRefunds(1);
  }, [fetchRefunds]);

  useLiveSync(
    () => fetchRefunds(pagination.page || 1, { background: true }),
    { topics: ["orders"], intervalMs: 8000 }
  );

  const openResolveModal = (refund) => {
    const balance = Math.max(
      0,
      Number(refund.order?.payment?.amount ?? 0) - Number(refund.order?.payment?.refundedAmount ?? 0)
    );
    const initialAmt = Math.min(balance, Number(refund.requestedAmount ?? balance));
    setResolving(refund);
    setDecision("APPROVE");
    setApprovedAmount(initialAmt.toFixed(2));
    setAdminNote("");
    setRestoreStock(Boolean(refund.restoreStock));
    setErrorMsg("");
  };

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    if (!adminNote || adminNote.trim().length < 5) {
      setErrorMsg("Admin note must be at least 5 characters.");
      return;
    }
    setSubmitting(true);
    setErrorMsg("");
    try {
      await resolveAdminRefund(resolving.id, {
        decision,
        ...(decision === "APPROVE" ? { approvedAmount: Number(approvedAmount) } : {}),
        adminNote: adminNote.trim(),
        restoreStock: decision === "APPROVE" ? restoreStock : false,
      });
      emitLiveSync("orders", { orderId: resolving.orderId, action: "refund_resolved" });
      toast.success(`Refund #${resolving.id.slice(0, 8)} ${decision === "APPROVE" ? "processed" : "rejected"}.`);
      setResolving(null);
      fetchRefunds(pagination.page || 1);
    } catch (err) {
      setErrorMsg(err?.apiMessage || err?.message || "Failed to resolve refund request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "", label: "All Requests" },
            { id: "REQUESTED", label: "Awaiting Seller" },
            { id: "SELLER_APPROVED", label: "Seller Approved" },
            { id: "SELLER_REJECTED", label: "Seller Declined" },
            { id: "PROCESSED", label: "Processed" },
            { id: "REJECTED", label: "Rejected" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                statusFilter === opt.id
                  ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-700"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => fetchRefunds(pagination.page || 1)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <FilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        onClearSearch={() => {
          setSearchTerm("");
          setDebouncedSearch("");
        }}
        searchPlaceholder="Search order #, buyer name, QCU ID, store, or refund reason..."
        searchLabel="Search refund requests"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort refund requests"
            value={sortOrder}
            options={[
              { value: "newest", label: "Newest First" },
              { value: "oldest", label: "Oldest First" },
              { value: "amount_desc", label: "Amount: High to Low" },
              { value: "amount_asc", label: "Amount: Low to High" },
            ]}
            onChange={setSortOrder}
            align="right"
          />
        }
      >
        <DateRangeSelect
          preset={dateRange.preset}
          from={dateRange.from}
          to={dateRange.to}
          onChange={setDateRange}
          align="left"
        />
      </FilterBar>

      <ActiveFilterChips
        chips={activeChips}
        totalCount={loading ? undefined : pagination.total}
        resultLabel={pagination.total === 1 ? "refund request" : "refund requests"}
        onClearAll={resetRefundFilters}
      />

      {loading ? (
        <SkeletonTableRows rows={4} />
      ) : refunds.length === 0 ? (
        <EmptyState
          variant="complaints"
          title={activeChips.length > 0 ? "No refund requests match your filters" : "No refund requests in queue"}
          description="Buyer full or partial refund requests appear here for Admin verification and processing."
          action={
            activeChips.length > 0 && (
              <button
                type="button"
                onClick={resetRefundFilters}
                className="px-5 py-2 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-3.5">
          {refunds.map((r) => {
            const balance = Math.max(
              0,
              Number(r.order?.payment?.amount ?? 0) - Number(r.order?.payment?.refundedAmount ?? 0)
            );
            return (
              <article
                key={r.id}
                className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-sky-50 dark:bg-slate-950 text-[#0284C7] dark:text-amber-300 font-bold border border-sky-200 dark:border-amber-500/20">
                      Order #{r.order?.orderNumber || "—"}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${STATUS_BADGE[r.status] || ""}`}>
                      {REFUND_STATUS_LABELS[r.status] || r.status}
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {r.type} · Requested ₱{Number(r.requestedAmount ?? 0).toFixed(2)}
                    </span>
                  </div>
                  <time className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(r.createdAt).toLocaleString()}
                  </time>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 dark:bg-slate-950/70 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Buyer: </span>
                    <strong className="text-slate-900 dark:text-white">{r.buyer?.fullName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Store: </span>
                    <strong className="text-slate-900 dark:text-white">{r.store?.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Refundable Balance: </span>
                    <strong className="text-slate-900 dark:text-white">₱{balance.toFixed(2)}</strong>
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300">
                  <strong>{String(r.reasonCategory || "").replace(/_/g, " ")}:</strong> {r.description}
                </p>

                {Array.isArray(r.evidenceUrls) && r.evidenceUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {r.evidenceUrls.map((url, idx) => (
                      <a
                        key={url}
                        href={resolveMediaUrl(url)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-[#0284C7] dark:text-sky-300 hover:underline"
                      >
                        <span>Evidence {idx + 1}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                )}

                {r.sellerNote && (
                  <p className="rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">
                    <strong>Seller Decision Note:</strong> {r.sellerNote}
                  </p>
                )}
                {r.adminNote && (
                  <p className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
                    <strong>Admin Note:</strong> {r.adminNote}
                    {r.approvedAmount != null ? ` (Approved ₱${Number(r.approvedAmount).toFixed(2)})` : ""}
                  </p>
                )}

                {RESOLVABLE.includes(r.status) && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => openResolveModal(r)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:text-slate-950 text-white shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Resolve Refund</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.total}
        pageSize={pagination.limit || 10}
        onPageChange={(nextPage) => fetchRefunds(nextPage)}
      />

      <AdminModal
        open={Boolean(resolving)}
        onClose={() => setResolving(null)}
        label="Resolve Refund Request"
        size="lg"
        panelClassName="p-6 space-y-4"
      >
        {resolving && (
          <>
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              Resolve Refund — Order #{resolving.order?.orderNumber}
            </h3>

            <form onSubmit={handleResolveSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: "APPROVE", label: "Approve & Process Refund" },
                  { id: "REJECT", label: "Reject Refund" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDecision(opt.id)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-extrabold border ${
                      decision === opt.id
                        ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 border-transparent"
                        : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {decision === "APPROVE" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Approved Refund Amount (₱)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={Math.max(
                        0.01,
                        Number(resolving.order?.payment?.amount ?? 0) -
                          Number(resolving.order?.payment?.refundedAmount ?? 0)
                      )}
                      required
                      value={approvedAmount}
                      onChange={(e) => setApprovedAmount(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={restoreStock}
                      onChange={(e) => setRestoreStock(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#0284C7]"
                    />
                    <span>Restore order inventory (full refunds only)</span>
                  </label>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Admin Resolution Note (min 5 chars)
                </label>
                <textarea
                  rows={3}
                  required
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Record verification and payout notes..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-white"
                />
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                  {errorMsg}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setResolving(null)}
                  className="px-4 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full text-xs font-extrabold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:text-slate-950 text-white"
                >
                  {submitting ? "Saving…" : "Confirm Resolution"}
                </button>
              </div>
            </form>
          </>
        )}
      </AdminModal>
    </div>
  );
}
