import { useCallback, useEffect, useMemo, useState } from "react";
import { CreditCard, ExternalLink, RefreshCw, ScrollText, Search, X } from "lucide-react";
import { getAuditLogs, getTransactionLogs, getTransactionById } from "../api";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonTableRows } from "../../../components/Skeleton.jsx";
import useLiveSync from "../../../hooks/useLiveSync.js";
import AdminModal from "./AdminModal.jsx";
import {
  ActiveFilterChips,
  DateRangeSelect,
  FilterBar,
  FilterMenu,
  PriceRangeControl,
} from "../../../components/filters";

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
  const [subsystemFilter, setSubsystemFilter] = useState("");
  const [actionSearch, setActionSearch] = useState("");
  const [debouncedAction, setDebouncedAction] = useState("");
  const [auditDateRange, setAuditDateRange] = useState({ preset: "all", from: "", to: "" });
  const [auditSort, setAuditSort] = useState("newest");
  const [auditPagination, setAuditPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [selectedAuditLog, setSelectedAuditLog] = useState(null);
  const [showRawAuditJson, setShowRawAuditJson] = useState(false);

  const [transactions, setTransactions] = useState([]);
  const [loadingTx, setLoadingTx] = useState(false);
  const [txStatusFilter, setTxStatusFilter] = useState("");
  const [txMethodFilter, setTxMethodFilter] = useState("");
  const [txSearch, setTxSearch] = useState("");
  const [debouncedTxSearch, setDebouncedTxSearch] = useState("");
  const [txDateRange, setTxDateRange] = useState({ preset: "all", from: "", to: "" });
  const [txAmountRange, setTxAmountRange] = useState({ minPrice: "", maxPrice: "" });
  const [txSort, setTxSort] = useState("newest");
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
    async (page = 1, { background = false } = {}) => {
      if (!background) setLoadingLogs(true);
      try {
        const res = await getAuditLogs({
          page,
          limit: 15,
          subsystem: subsystemFilter || undefined,
          action: debouncedAction || undefined,
          from: auditDateRange.from || undefined,
          to: auditDateRange.to || undefined,
          sort: auditSort || undefined,
        });
        const rows = res.items || res.data || [];
        setLogs(Array.isArray(rows) ? rows : []);
        setAuditPagination(res.pagination || { page, limit: 15, total: rows.length, totalPages: 1 });
      } catch (err) {
        if (!background) {
          setLogs([]);
          setAuditPagination({ page: 1, limit: 15, total: 0, totalPages: 1 });
          toast.error(err?.apiMessage || "Could not load audit trail.");
        }
      } finally {
        if (!background) setLoadingLogs(false);
      }
    },
    [subsystemFilter, debouncedAction, auditDateRange.from, auditDateRange.to, auditSort, toast]
  );

  const fetchTransactions = useCallback(
    async (page = 1, { background = false } = {}) => {
      if (!background) setLoadingTx(true);
      try {
        const res = await getTransactionLogs({
          page,
          limit: 15,
          status: txStatusFilter || undefined,
          method: txMethodFilter || undefined,
          search: debouncedTxSearch || undefined,
          from: txDateRange.from || undefined,
          to: txDateRange.to || undefined,
          minAmount: txAmountRange.minPrice || undefined,
          maxAmount: txAmountRange.maxPrice || undefined,
          sort: txSort || undefined,
        });
        const rows = res.items || res.data || [];
        setTransactions(Array.isArray(rows) ? rows : []);
        setTxPagination(res.pagination || { page, limit: 15, total: rows.length, totalPages: 1 });
      } catch (err) {
        if (!background) {
          setTransactions([]);
          setTxPagination({ page: 1, limit: 15, total: 0, totalPages: 1 });
          toast.error(err?.apiMessage || "Could not load transaction ledger.");
        }
      } finally {
        if (!background) setLoadingTx(false);
      }
    },
    [
      txStatusFilter,
      txMethodFilter,
      debouncedTxSearch,
      txDateRange.from,
      txDateRange.to,
      txAmountRange.minPrice,
      txAmountRange.maxPrice,
      txSort,
      toast,
    ]
  );

  const resetAuditFilters = useCallback(() => {
    setSubsystemFilter("");
    setActionSearch("");
    setDebouncedAction("");
    setAuditDateRange({ preset: "all", from: "", to: "" });
    setAuditSort("newest");
  }, []);

  const resetTxFilters = useCallback(() => {
    setTxStatusFilter("");
    setTxMethodFilter("");
    setTxSearch("");
    setDebouncedTxSearch("");
    setTxDateRange({ preset: "all", from: "", to: "" });
    setTxAmountRange({ minPrice: "", maxPrice: "" });
    setTxSort("newest");
  }, []);

  const auditChips = useMemo(() => {
    const list = [];
    if (subsystemFilter) {
      list.push({
        key: "subsystem",
        label: `Area: ${SUBSYSTEM_CONFIG[subsystemFilter]?.label || subsystemFilter}`,
        onRemove: () => setSubsystemFilter(""),
      });
    }
    if (debouncedAction) {
      list.push({
        key: "action",
        label: `Search: "${debouncedAction}"`,
        onRemove: () => {
          setActionSearch("");
          setDebouncedAction("");
        },
      });
    }
    if (auditDateRange.from || auditDateRange.to) {
      list.push({
        key: "date",
        label: `Date: ${auditDateRange.from || "…"} → ${auditDateRange.to || "…"}`,
        onRemove: () => setAuditDateRange({ preset: "all", from: "", to: "" }),
      });
    }
    return list;
  }, [subsystemFilter, debouncedAction, auditDateRange]);

  const txChips = useMemo(() => {
    const list = [];
    if (txStatusFilter) {
      list.push({
        key: "status",
        label: `Status: ${txStatusFilter}`,
        onRemove: () => setTxStatusFilter(""),
      });
    }
    if (txMethodFilter) {
      list.push({
        key: "method",
        label: `Method: ${txMethodFilter === "GCASH_PAYMONGO" ? "GCash (PayMongo)" : "Cash"}`,
        onRemove: () => setTxMethodFilter(""),
      });
    }
    if (debouncedTxSearch) {
      list.push({
        key: "search",
        label: `Search: "${debouncedTxSearch}"`,
        onRemove: () => {
          setTxSearch("");
          setDebouncedTxSearch("");
        },
      });
    }
    if (txAmountRange.minPrice || txAmountRange.maxPrice) {
      const amtLabel =
        txAmountRange.minPrice && txAmountRange.maxPrice
          ? `₱${txAmountRange.minPrice} – ₱${txAmountRange.maxPrice}`
          : txAmountRange.minPrice
            ? `₱${txAmountRange.minPrice}+`
            : `Up to ₱${txAmountRange.maxPrice}`;
      list.push({
        key: "amount",
        label: `Amount: ${amtLabel}`,
        onRemove: () => setTxAmountRange({ minPrice: "", maxPrice: "" }),
      });
    }
    if (txDateRange.from || txDateRange.to) {
      list.push({
        key: "date",
        label: `Date: ${txDateRange.from || "…"} → ${txDateRange.to || "…"}`,
        onRemove: () => setTxDateRange({ preset: "all", from: "", to: "" }),
      });
    }
    return list;
  }, [txStatusFilter, txMethodFilter, debouncedTxSearch, txAmountRange, txDateRange]);

  useEffect(() => {
    if (activeView === "audit") fetchAuditLogs(1);
    else fetchTransactions(1);
  }, [activeView, fetchAuditLogs, fetchTransactions]);

  useLiveSync(
    () => {
      if (activeView === "audit") fetchAuditLogs(auditPagination.page || 1, { background: true });
      else fetchTransactions(txPagination.page || 1, { background: true });
    },
    { topics: ["orders", "verifications", "complaints"], intervalMs: 10000 }
  );

  const handleInspectTx = async (tx) => {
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
    <div className="space-y-4">
      {/* View Switcher & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-full border border-slate-200 dark:border-slate-800 shadow-sm">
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
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 shadow-sm disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs || loadingTx ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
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
          </div>

          <FilterBar
            searchValue={actionSearch}
            onSearchChange={setActionSearch}
            onClearSearch={() => {
              setActionSearch("");
              setDebouncedAction("");
            }}
            searchPlaceholder="Search action code, actor name, QCU ID, or target ID..."
            searchLabel="Filter audit logs by action or actor"
            sortControl={
              <FilterMenu
                prefix="Sort:"
                label="Sort"
                ariaLabel="Sort audit logs"
                value={auditSort}
                options={[
                  { value: "newest", label: "Newest First" },
                  { value: "oldest", label: "Oldest First" },
                ]}
                onChange={setAuditSort}
                align="right"
              />
            }
          >
            <DateRangeSelect
              preset={auditDateRange.preset}
              from={auditDateRange.from}
              to={auditDateRange.to}
              onChange={setAuditDateRange}
              align="left"
            />
          </FilterBar>

          <ActiveFilterChips
            chips={auditChips}
            totalCount={loadingLogs ? undefined : auditPagination.total}
            resultLabel={auditPagination.total === 1 ? "audit event" : "audit events"}
            onClearAll={resetAuditFilters}
          />

          {loadingLogs ? (
            <SkeletonTableRows rows={5} />
          ) : logs.length === 0 ? (
            <EmptyState
              variant="default"
              title="No audit events found"
              description="Adjust your area, date range, or action search filter to view recorded platform events."
              action={
                auditChips.length > 0 && (
                  <button
                    type="button"
                    onClick={resetAuditFilters}
                    className="px-5 py-2 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
                  >
                    Reset Filters
                  </button>
                )
              }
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
                              year: "numeric",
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
          <FilterBar
            searchValue={txSearch}
            onSearchChange={setTxSearch}
            onClearSearch={() => {
              setTxSearch("");
              setDebouncedTxSearch("");
            }}
            searchPlaceholder="Search order #, buyer, store, or PayMongo ID..."
            searchLabel="Search by order number, buyer, store, or PayMongo checkout ID"
            sortControl={
              <FilterMenu
                prefix="Sort:"
                label="Sort"
                ariaLabel="Sort transactions"
                value={txSort}
                options={[
                  { value: "newest", label: "Newest First" },
                  { value: "oldest", label: "Oldest First" },
                  { value: "amount_desc", label: "Amount: High to Low" },
                  { value: "amount_asc", label: "Amount: Low to High" },
                ]}
                onChange={setTxSort}
                align="right"
              />
            }
          >
            <FilterMenu
              label="Payment Status"
              ariaLabel="Filter by payment status"
              value={txStatusFilter}
              options={[
                { value: "", label: "All Statuses" },
                { value: "PAID", label: "PAID" },
                { value: "PENDING", label: "PENDING" },
                { value: "PARTIALLY_REFUNDED", label: "PARTIALLY REFUNDED" },
                { value: "REFUNDED", label: "REFUNDED" },
                { value: "FAILED", label: "FAILED" },
                { value: "CANCELLED", label: "CANCELLED" },
              ]}
              onChange={setTxStatusFilter}
            />

            <FilterMenu
              label="Method"
              ariaLabel="Filter by payment method"
              value={txMethodFilter}
              options={[
                { value: "", label: "All Methods" },
                { value: "GCASH_PAYMONGO", label: "GCash (PayMongo)" },
                { value: "CASH", label: "Cash on Hand" },
              ]}
              onChange={setTxMethodFilter}
            />

            <PriceRangeControl
              label="Amount"
              minPrice={txAmountRange.minPrice}
              maxPrice={txAmountRange.maxPrice}
              onApply={setTxAmountRange}
            />

            <DateRangeSelect
              preset={txDateRange.preset}
              from={txDateRange.from}
              to={txDateRange.to}
              onChange={setTxDateRange}
              align="left"
            />
          </FilterBar>

          <ActiveFilterChips
            chips={txChips}
            totalCount={loadingTx ? undefined : txPagination.total}
            resultLabel={txPagination.total === 1 ? "transaction" : "transactions"}
            onClearAll={resetTxFilters}
          />

          {loadingTx ? (
            <SkeletonTableRows rows={5} />
          ) : transactions.length === 0 ? (
            <EmptyState
              variant="orders"
              title="No transactions found"
              description="Adjust your status, method, amount, date range, or search filters to locate payment records."
              action={
                txChips.length > 0 && (
                  <button
                    type="button"
                    onClick={resetTxFilters}
                    className="px-5 py-2 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
                  >
                    Reset Filters
                  </button>
                )
              }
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
                      <th className="p-4">Created / Paid</th>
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
                                : tx.status === "REFUNDED" || tx.status === "PARTIALLY_REFUNDED"
                                ? "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30"
                                : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/30"
                            }`}
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td className="p-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          <div>{tx.createdAt ? new Date(tx.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}</div>
                          {tx.paidAt && (
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                              Paid: {new Date(tx.paidAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </div>
                          )}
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
      <AdminModal
        open={Boolean(selectedAuditLog)}
        onClose={() => setSelectedAuditLog(null)}
        labelledBy="audit-modal-title"
        size="xl"
        panelClassName="p-6 space-y-4"
      >
        {selectedAuditLog && (
          <>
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
          </>
        )}
      </AdminModal>

      {/* Transaction Inspection Modal */}
      <AdminModal
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        labelledBy="tx-modal-title"
        size="2xl"
        panelClassName="p-6 space-y-4"
      >
        {selectedTx && (
          <>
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
                <p
                  className={`font-bold ${
                    selectedTx.status === "PAID"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : selectedTx.status === "PENDING"
                        ? "text-amber-600 dark:text-amber-400"
                        : selectedTx.status === "FAILED" || selectedTx.status === "CANCELLED"
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  {selectedTx.status}
                </p>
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
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Created At</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {selectedTx.createdAt ? new Date(selectedTx.createdAt).toLocaleString() : "—"}
                </p>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-xs">Paid At / Refunded</span>
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  {selectedTx.paidAt ? new Date(selectedTx.paidAt).toLocaleString() : "Unpaid"}
                  {Number(selectedTx.refundedAmount || 0) > 0
                    ? ` · Refunded ₱${Number(selectedTx.refundedAmount).toFixed(2)}`
                    : ""}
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
          </>
        )}
      </AdminModal>
    </div>
  );
}
