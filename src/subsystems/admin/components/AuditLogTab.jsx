import { useCallback, useEffect, useState } from "react";
import { CreditCard, ExternalLink, RefreshCw, ScrollText, Search, X } from "lucide-react";
import { getAuditLogs, getTransactionLogs, getTransactionById } from "../api";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonTableRows } from "../../../components/Skeleton.jsx";
import { DEMO_ADMIN_AUDIT_LOGS, DEMO_ADMIN_TRANSACTIONS } from "../../../lib/demoData.js";

const SUBSYSTEM_CONFIG = {
  AUTH: {
    label: "Authentication",
    bg: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30",
  },
  MARKETPLACE: {
    label: "Marketplace",
    bg: "bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
  },
  ORDERS: {
    label: "Orders & Payments",
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  ADMIN: {
    label: "Administration",
    bg: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
};

const ACTION_COLORS = {
  APPROVED_USER: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  USER_VERIFICATION_APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  REJECTED_USER: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  APPROVED_STORE: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  REJECTED_STORE: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  APPROVED_PRODUCT: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  REJECTED_PRODUCT: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  RESOLVED_COMPLAINT: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  DISMISSED_COMPLAINT: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
  REVIEWED_COMPLAINT: "bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
  DISPUTE_REOPENED: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
};

export default function AuditLogTab() {
  const toast = useToast();
  const [activeView, setActiveView] = useState("audit");

  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [usingDemoLogs, setUsingDemoLogs] = useState(false);
  const [subsystemFilter, setSubsystemFilter] = useState("");
  const [actionSearch, setActionSearch] = useState("");
  const [debouncedAction, setDebouncedAction] = useState("");
  const [auditPagination, setAuditPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [selectedAuditLog, setSelectedAuditLog] = useState(null);
  const [showRawAuditJson, setShowRawAuditJson] = useState(false);

  const [transactions, setTransactions] = useState([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [usingDemoTx, setUsingDemoTx] = useState(false);
  const [txStatusFilter, setTxStatusFilter] = useState("");
  const [txMethodFilter, setTxMethodFilter] = useState("");
  const [txSearch, setTxSearch] = useState("");
  const [debouncedTxSearch, setDebouncedTxSearch] = useState("");
  const [txPagination, setTxPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [selectedTx, setSelectedTx] = useState(null);
  const [inspectingTxId, setInspectingTxId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedAction(actionSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [actionSearch]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedTxSearch(txSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [txSearch]);

  const fetchAuditLogs = useCallback(
    async (page = 1) => {
      setLoadingLogs(true);
      try {
        const res = await getAuditLogs({
          page,
          limit: 15,
          subsystem: subsystemFilter || undefined,
          action: debouncedAction || undefined,
        });
        const rows = res.items || res.data || [];
        if (rows.length === 0 && !subsystemFilter && !debouncedAction && page === 1) {
          setLogs(DEMO_ADMIN_AUDIT_LOGS);
          setAuditPagination({ page: 1, limit: 15, total: DEMO_ADMIN_AUDIT_LOGS.length, totalPages: 1 });
          setUsingDemoLogs(true);
        } else {
          setLogs(rows);
          setAuditPagination(res.pagination || { page, limit: 15, total: rows.length, totalPages: 1 });
          setUsingDemoLogs(false);
        }
      } catch (err) {
        toast.error(err?.apiMessage || "Could not load audit trail. Showing sample logs.");
        const filtered = DEMO_ADMIN_AUDIT_LOGS.filter((l) => {
          const matchSub = !subsystemFilter || l.subsystem === subsystemFilter;
          const matchAct = !debouncedAction || l.action.toLowerCase().includes(debouncedAction.toLowerCase());
          return matchSub && matchAct;
        });
        setLogs(filtered);
        setAuditPagination({ page: 1, limit: 15, total: filtered.length, totalPages: 1 });
        setUsingDemoLogs(true);
      } finally {
        setLoadingLogs(false);
      }
    },
    [subsystemFilter, debouncedAction, toast]
  );

  const fetchTransactions = useCallback(
    async (page = 1) => {
      setLoadingTx(true);
      try {
        const res = await getTransactionLogs({
          page,
          limit: 15,
          status: txStatusFilter || undefined,
          method: txMethodFilter || undefined,
          search: debouncedTxSearch || undefined,
        });
        const rows = res.items || res.data || [];
        if (rows.length === 0 && !txStatusFilter && !txMethodFilter && !debouncedTxSearch && page === 1) {
          setTransactions(DEMO_ADMIN_TRANSACTIONS);
          setTxPagination({ page: 1, limit: 15, total: DEMO_ADMIN_TRANSACTIONS.length, totalPages: 1 });
          setUsingDemoTx(true);
        } else {
          setTransactions(rows);
          setTxPagination(res.pagination || { page, limit: 15, total: rows.length, totalPages: 1 });
          setUsingDemoTx(false);
        }
      } catch (err) {
        toast.error(err?.apiMessage || "Could not load transaction ledger. Showing sample records.");
        const filtered = DEMO_ADMIN_TRANSACTIONS.filter((t) => {
          const mSt = !txStatusFilter || t.status === txStatusFilter;
          const mMe = !txMethodFilter || t.method === txMethodFilter;
          const q = debouncedTxSearch.toLowerCase();
          const mQ = !q || t.order?.orderNumber?.toLowerCase().includes(q) || t.paymongoCheckoutId?.toLowerCase().includes(q);
          return mSt && mMe && mQ;
        });
        setTransactions(filtered);
        setTxPagination({ page: 1, limit: 15, total: filtered.length, totalPages: 1 });
        setUsingDemoTx(true);
      } finally {
        setLoadingTx(false);
      }
    },
    [txStatusFilter, txMethodFilter, debouncedTxSearch, toast]
  );

  useEffect(() => {
    if (activeView === "audit") fetchAuditLogs(1);
    else fetchTransactions(1);
  }, [activeView, fetchAuditLogs, fetchTransactions]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setSelectedAuditLog(null);
        setSelectedTx(null);
      }
    };
    if (selectedAuditLog || selectedTx) {
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    return undefined;
  }, [selectedAuditLog, selectedTx]);

  const handleInspectTx = async (tx) => {
    if (usingDemoTx) {
      setSelectedTx(tx);
      return;
    }
    setInspectingTxId(tx.id);
    try {
      const res = await getTransactionById(tx.id);
      setSelectedTx(res.data || res);
    } catch (err) {
      toast.error(err?.apiMessage || "Failed to load transaction webhook details.");
    } finally {
      setInspectingTxId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {activeView === "audit" ? "System Activity Audit Trail" : "Payment & Webhook Ledger"}
            </h2>
            {((activeView === "audit" && usingDemoLogs) || (activeView === "transactions" && usingDemoTx)) && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-amber-500/15 text-[#0284C7] dark:text-amber-300 border border-sky-200 dark:border-amber-500/30">
                Sample Data
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {activeView === "audit"
              ? "Read-only governance log tracking identity reviews, dispute resolutions, and security actions."
              : "Monitors PayMongo GCash checkout intents, webhook settlement confirmations, and cash orders."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-full border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setActiveView("audit")}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all inline-flex items-center gap-2 ${
                activeView === "audit"
                  ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Audit Logs</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("transactions")}
              className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all inline-flex items-center gap-2 ${
                activeView === "transactions"
                  ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Transactions &amp; PayMongo</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => (activeView === "audit" ? fetchAuditLogs(auditPagination.page) : fetchTransactions(txPagination.page))}
            disabled={loadingLogs || loadingTx}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs || loadingTx ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Audit Logs View */}
      {activeView === "audit" && (
        <div className="space-y-4">
          <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: "", label: "All Areas" },
                { id: "AUTH", label: "Authentication" },
                { id: "MARKETPLACE", label: "Marketplace" },
                { id: "ORDERS", label: "Orders & Pay" },
                { id: "ADMIN", label: "Administration" },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSubsystemFilter(s.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                    subsystemFilter === s.id
                      ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-700 hover:text-[#0369A1] dark:hover:text-white"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px] lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                aria-label="Filter audit logs by action"
                placeholder="Filter by action…"
                value={actionSearch}
                onChange={(e) => setActionSearch(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-950/80 text-sm text-slate-900 dark:text-white placeholder-slate-400 pl-9 pr-8 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
              />
              {actionSearch && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setActionSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {loadingLogs ? (
            <SkeletonTableRows rows={5} />
          ) : logs.length === 0 ? (
            <EmptyState
              variant="default"
              title="No audit events found"
              description="Adjust your area or action search filter to view recorded platform events."
            />
          ) : (
            <div className="bg-white/95 dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-950/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-xs font-bold">
                    <tr>
                      <th className="p-4">Actor</th>
                      <th className="p-4">Area</th>
                      <th className="p-4">Action</th>
                      <th className="p-4">Target</th>
                      <th className="p-4">IP Address</th>
                      <th className="p-4">Timestamp</th>
                      <th className="p-4 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                    {logs.map((log) => {
                      const subStyle = SUBSYSTEM_CONFIG[log.subsystem] || {
                        label: log.subsystem,
                        bg: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
                      };
                      const actionStyle =
                        ACTION_COLORS[log.action] ||
                        "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700";
                      return (
                        <tr key={log.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-slate-900 dark:text-white">{log.actor?.fullName || "System"}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {log.actor?.qcuIdNumber || log.actor?.email || "Automated"}
                            </div>
                          </td>
                          <td className="p-4">
                            <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap ${subStyle.bg}`}>
                              {subStyle.label}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold border whitespace-nowrap ${actionStyle}`}>
                              {log.action}
                            </span>
                          </td>
                          <td className="p-4 font-mono text-xs font-semibold text-[#0284C7] dark:text-amber-300">
                            {log.targetId ? `${log.targetId.slice(0, 12)}` : "—"}
                          </td>
                          <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">{log.ipAddress || "—"}</td>
                          <td className="p-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleString("en-US", {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="p-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setShowRawAuditJson(false);
                                setSelectedAuditLog(log);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#0284C7] dark:text-amber-300 text-xs font-bold border border-slate-200 dark:border-slate-700"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <Pagination
            page={auditPagination.page}
            totalPages={auditPagination.totalPages}
            totalItems={auditPagination.total}
            pageSize={auditPagination.limit || 15}
            onPageChange={(p) => fetchAuditLogs(p)}
          />
        </div>
      )}

      {/* Transactions View */}
      {activeView === "transactions" && (
        <div className="space-y-4">
          <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by payment status"
                value={txStatusFilter}
                onChange={(e) => setTxStatusFilter(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
              >
                <option value="">All Statuses</option>
                <option value="PAID">PAID</option>
                <option value="PENDING">PENDING</option>
                <option value="FAILED">FAILED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>

              <select
                aria-label="Filter by payment method"
                value={txMethodFilter}
                onChange={(e) => setTxMethodFilter(e.target.value)}
                className="bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-900 dark:text-white px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
              >
                <option value="">All Methods</option>
                <option value="GCASH_PAYMONGO">GCash (PayMongo)</option>
                <option value="CASH">Cash on Hand</option>
              </select>
            </div>

            <div className="relative min-w-[220px] sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                aria-label="Search by order number or PayMongo checkout ID"
                placeholder="Search order # or PayMongo ID…"
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-950/80 text-sm text-slate-900 dark:text-white placeholder-slate-400 pl-9 pr-8 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
              />
              {txSearch && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setTxSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {loadingTx ? (
            <SkeletonTableRows rows={5} />
          ) : transactions.length === 0 ? (
            <EmptyState
              variant="orders"
              title="No transactions found"
              description="Adjust your status, method, or search filters to locate payment records."
            />
          ) : (
            <div className="bg-white/95 dark:bg-slate-900/85 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-950/80 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 uppercase tracking-wider text-xs font-bold">
                    <tr>
                      <th className="p-4">Order &amp; Store</th>
                      <th className="p-4">Buyer</th>
                      <th className="p-4">Amount</th>
                      <th className="p-4">Method</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">PayMongo ID</th>
                      <th className="p-4 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-sky-50/40 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="p-4">
                          <div className="font-mono font-bold text-[#0284C7] dark:text-amber-300">{tx.order?.orderNumber || "—"}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{tx.order?.store?.name || "Campus Store"}</div>
                        </td>
                        <td className="p-4">
                          <div className="font-bold text-slate-900 dark:text-white">{tx.order?.buyer?.fullName || "Buyer"}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">{tx.order?.buyer?.email || "—"}</div>
                        </td>
                        <td className="p-4 font-black text-slate-900 dark:text-white">₱{Number(tx.amount || 0).toFixed(2)}</td>
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold border whitespace-nowrap ${
                              tx.method === "GCASH_PAYMONGO"
                                ? "bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                            }`}
                          >
                            {tx.method === "GCASH_PAYMONGO" ? "GCash (PayMongo)" : "Cash"}
                          </span>
                        </td>
                        <td className="p-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                              tx.status === "PAID"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30"
                                : tx.status === "PENDING"
                                ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30"
                                : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30"
                            }`}
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td className="p-4 font-mono text-xs text-[#0369A1] dark:text-sky-300">
                          {tx.paymongoCheckoutId ? `${tx.paymongoCheckoutId.slice(0, 14)}…` : "—"}
                        </td>
                        <td className="p-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleInspectTx(tx)}
                            disabled={inspectingTxId === tx.id}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#0284C7] dark:text-amber-300 text-xs font-bold border border-slate-200 dark:border-slate-700 disabled:opacity-50"
                          >
                            <span>{inspectingTxId === tx.id ? "Loading…" : "Inspect"}</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <Pagination
            page={txPagination.page}
            totalPages={txPagination.totalPages}
            totalItems={txPagination.total}
            pageSize={txPagination.limit || 15}
            onPageChange={(p) => fetchTransactions(p)}
          />
        </div>
      )}

      {/* Audit Log Inspection Modal */}
      {selectedAuditLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm animate-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedAuditLog(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="text-xs font-mono text-[#0284C7] dark:text-amber-400 uppercase font-bold">
                  Audit Event #{selectedAuditLog.id.slice(0, 8)}
                </span>
                <h3 id="audit-modal-title" className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                  {selectedAuditLog.action}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close audit detail dialog"
                onClick={() => setSelectedAuditLog(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Actor</span>
                <p className="font-bold text-slate-900 dark:text-white">{selectedAuditLog.actor?.fullName || "System"}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Area</span>
                <p className="font-bold text-[#0284C7] dark:text-amber-300">
                  {SUBSYSTEM_CONFIG[selectedAuditLog.subsystem]?.label || selectedAuditLog.subsystem}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Target ID</span>
                <p className="font-mono text-slate-700 dark:text-slate-200 break-all">{selectedAuditLog.targetId || "—"}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">IP Address</span>
                <p className="font-mono text-slate-700 dark:text-slate-200">{selectedAuditLog.ipAddress || "—"}</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">Event Details</span>
                <button
                  type="button"
                  onClick={() => setShowRawAuditJson((v) => !v)}
                  className="text-xs font-bold text-[#0284C7] dark:text-amber-300 hover:underline"
                >
                  {showRawAuditJson ? "Formatted View" : "Raw JSON"}
                </button>
              </div>
              {showRawAuditJson ? (
                <pre className="bg-slate-900 text-emerald-300 font-mono text-xs p-4 rounded-2xl border border-slate-800 overflow-x-auto max-h-60">
                  {JSON.stringify(selectedAuditLog.details || {}, null, 2)}
                </pre>
              ) : (
                <dl className="bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                  {Object.entries(selectedAuditLog.details || {}).length === 0 ? (
                    <p className="text-slate-500 dark:text-slate-400">No additional metadata recorded.</p>
                  ) : (
                    Object.entries(selectedAuditLog.details || {}).map(([k, v]) => (
                      <div key={k} className="py-2 first:pt-0 last:pb-0 flex justify-between gap-4">
                        <dt className="text-slate-500 dark:text-slate-400 font-mono">{k}</dt>
                        <dd className="text-slate-900 dark:text-white font-bold text-right break-all">
                          {typeof v === "object" ? JSON.stringify(v) : String(v)}
                        </dd>
                      </div>
                    ))
                  )}
                </dl>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedAuditLog(null)}
                className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Inspection Modal */}
      {selectedTx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tx-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm animate-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedTx(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="text-xs font-mono text-[#0284C7] dark:text-amber-400 uppercase font-bold">
                  Payment Record #{selectedTx.id.slice(0, 8)}
                </span>
                <h3 id="tx-modal-title" className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                  Order {selectedTx.order?.orderNumber || "—"} • ₱{Number(selectedTx.amount || 0).toFixed(2)}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close transaction dialog"
                onClick={() => setSelectedTx(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Payment Method</span>
                <p className="font-bold text-slate-900 dark:text-white">{selectedTx.method}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Status</span>
                <p className="font-bold text-emerald-600 dark:text-emerald-400">{selectedTx.status}</p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">PayMongo Checkout ID</span>
                <p className="font-mono text-[#0369A1] dark:text-sky-300 break-all">
                  {selectedTx.paymongoCheckoutId || "Not applicable (Cash)"}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Seller Settlement Account</span>
                <p className="font-mono text-[#0284C7] dark:text-amber-300 break-all">
                  {selectedTx.sellerSubAccountId || "Standard Settlement"}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                <span>PayMongo Webhook Event</span>
                {selectedTx.webhookPayload && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono text-[11px]">Webhook Received</span>
                )}
              </div>
              {selectedTx.webhookPayload ? (
                <pre className="bg-slate-900 text-sky-300 font-mono text-xs p-4 rounded-2xl border border-slate-800 overflow-x-auto max-h-72">
                  {JSON.stringify(selectedTx.webhookPayload, null, 2)}
                </pre>
              ) : (
                <div className="bg-slate-50 dark:bg-slate-950/80 text-slate-500 dark:text-slate-400 text-xs p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                  No gateway webhook recorded (Cash order or awaiting PayMongo confirmation).
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
