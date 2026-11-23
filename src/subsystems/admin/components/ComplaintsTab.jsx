import { useEffect, useState, useCallback } from "react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  Image as ImageIcon,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { getComplaints, resolveComplaint } from "../api";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonTableRows } from "../../../components/Skeleton.jsx";
import { resolveMediaUrl } from "../../../lib/mediaUrl.js";
import { DEMO_ADMIN_COMPLAINTS } from "../../../lib/demoData.js";

const STATUS_CONFIG = {
  OPEN: {
    label: "Open Ticket",
    bg: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    dot: "bg-amber-500 dark:bg-amber-400",
  },
  UNDER_REVIEW: {
    label: "Under Review",
    bg: "bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    dot: "bg-[#0284C7] dark:bg-sky-400",
  },
  RESOLVED: {
    label: "Resolved",
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    dot: "bg-emerald-500 dark:bg-emerald-400",
  },
  DISMISSED: {
    label: "Dismissed",
    bg: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
    dot: "bg-slate-400",
  },
};

export default function ComplaintsTab() {
  const toast = useToast();
  const [complaints, setComplaints] = useState([]);
  const [summaryCounts, setSummaryCounts] = useState({ total: 0, OPEN: 0, UNDER_REVIEW: 0, RESOLVED: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(false);

  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [resolvingComplaint, setResolvingComplaint] = useState(null);

  const [resolutionStatus, setResolutionStatus] = useState("RESOLVED");
  const [resolutionNote, setResolutionNote] = useState("");
  const [submittingResolution, setSubmittingResolution] = useState(false);
  const [resolutionError, setResolutionError] = useState("");
  const [brokenImages, setBrokenImages] = useState({});

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const fetchSummaryCounts = useCallback(async () => {
    try {
      const [allRes, openRes, reviewRes, resolvedRes] = await Promise.all([
        getComplaints({ page: 1, limit: 1 }),
        getComplaints({ page: 1, limit: 1, status: "OPEN" }),
        getComplaints({ page: 1, limit: 1, status: "UNDER_REVIEW" }),
        getComplaints({ page: 1, limit: 1, status: "RESOLVED" }),
      ]);
      setSummaryCounts({
        total: allRes?.pagination?.total ?? (allRes?.items || allRes?.data || []).length,
        OPEN: openRes?.pagination?.total ?? 0,
        UNDER_REVIEW: reviewRes?.pagination?.total ?? 0,
        RESOLVED: resolvedRes?.pagination?.total ?? 0,
      });
    } catch {
      // Handled by main fetch fallback
    }
  }, []);

  const fetchComplaintsList = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const res = await getComplaints({
          page,
          limit: 10,
          status: statusFilter || undefined,
          search: debouncedSearch || undefined,
        });
        const rows = res.items || res.data || [];
        if (rows.length === 0 && !statusFilter && !debouncedSearch && page === 1) {
          setComplaints(DEMO_ADMIN_COMPLAINTS);
          setSummaryCounts({
            total: DEMO_ADMIN_COMPLAINTS.length,
            OPEN: DEMO_ADMIN_COMPLAINTS.filter((c) => c.status === "OPEN").length,
            UNDER_REVIEW: DEMO_ADMIN_COMPLAINTS.filter((c) => c.status === "UNDER_REVIEW").length,
            RESOLVED: DEMO_ADMIN_COMPLAINTS.filter((c) => c.status === "RESOLVED").length,
          });
          setPagination({ page: 1, limit: 10, total: DEMO_ADMIN_COMPLAINTS.length, totalPages: 1 });
          setUsingDemo(true);
        } else {
          setComplaints(rows);
          setPagination(res.pagination || { page, limit: 10, total: rows.length, totalPages: 1 });
          setUsingDemo(false);
        }
      } catch (err) {
        toast.error(err?.apiMessage || "Could not load complaints from server. Showing sample disputes.");
        const filteredDemo = DEMO_ADMIN_COMPLAINTS.filter((c) => {
          const matchStatus = !statusFilter || c.status === statusFilter;
          const q = debouncedSearch.toLowerCase();
          const matchSearch =
            !q ||
            c.subject.toLowerCase().includes(q) ||
            c.description.toLowerCase().includes(q) ||
            c.complainant?.fullName?.toLowerCase().includes(q) ||
            c.order?.orderNumber?.toLowerCase().includes(q);
          return matchStatus && matchSearch;
        });
        setComplaints(filteredDemo);
        setPagination({ page: 1, limit: 10, total: filteredDemo.length, totalPages: 1 });
        setSummaryCounts({
          total: DEMO_ADMIN_COMPLAINTS.length,
          OPEN: DEMO_ADMIN_COMPLAINTS.filter((c) => c.status === "OPEN").length,
          UNDER_REVIEW: DEMO_ADMIN_COMPLAINTS.filter((c) => c.status === "UNDER_REVIEW").length,
          RESOLVED: DEMO_ADMIN_COMPLAINTS.filter((c) => c.status === "RESOLVED").length,
        });
        setUsingDemo(true);
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, debouncedSearch, toast]
  );

  useEffect(() => {
    fetchComplaintsList(1);
  }, [fetchComplaintsList]);

  useEffect(() => {
    fetchSummaryCounts();
  }, [fetchSummaryCounts]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        if (resolvingComplaint) setResolvingComplaint(null);
        else if (selectedComplaint) setSelectedComplaint(null);
      }
    };
    if (resolvingComplaint || selectedComplaint) {
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    return undefined;
  }, [resolvingComplaint, selectedComplaint]);

  const handleOpenResolveModal = (complaint) => {
    setResolvingComplaint(complaint);
    setResolutionStatus(complaint.status === "OPEN" ? "UNDER_REVIEW" : "RESOLVED");
    setResolutionNote(complaint.adminResolutionNote || "");
    setResolutionError("");
  };

  const handleSaveResolution = async (e) => {
    e.preventDefault();
    if (!resolutionNote || resolutionNote.trim().length < 5) {
      setResolutionError("Resolution note must be at least 5 characters.");
      return;
    }
    setSubmittingResolution(true);
    setResolutionError("");
    try {
      if (!usingDemo) {
        await resolveComplaint(resolvingComplaint.id, resolutionStatus, resolutionNote.trim());
      }
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === resolvingComplaint.id
            ? { ...c, status: resolutionStatus, adminResolutionNote: resolutionNote.trim() }
            : c
        )
      );
      if (selectedComplaint?.id === resolvingComplaint.id) {
        setSelectedComplaint((prev) => ({
          ...prev,
          status: resolutionStatus,
          adminResolutionNote: resolutionNote.trim(),
        }));
      }
      toast.success(`Ticket #${resolvingComplaint.id.slice(0, 8)} updated to ${resolutionStatus.replace("_", " ")}.`);
      setResolvingComplaint(null);
      if (!usingDemo) fetchSummaryCounts();
    } catch (err) {
      const msg = err?.apiMessage || err?.message || "Failed to update complaint status.";
      setResolutionError(msg);
      toast.error(msg);
    } finally {
      setSubmittingResolution(false);
    }
  };

  const handleRefresh = () => {
    fetchComplaintsList(pagination.page || 1);
    fetchSummaryCounts();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Complaints &amp; Dispute Review
            </h2>
            {usingDemo && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-amber-500/15 text-[#0284C7] dark:text-amber-300 border border-sky-200 dark:border-amber-500/30">
                Sample Data
              </span>
            )}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Review buyer and seller disputes submitted through the Support Desk and record official resolutions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Accurate Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Total Tickets</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{summaryCounts.total}</div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-extrabold">
            All
          </span>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/85 border border-amber-200 dark:border-amber-500/30 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-amber-700 dark:text-amber-300 font-semibold">Open / Pending</div>
            <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5">{summaryCounts.OPEN}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/30 text-amber-600 dark:text-amber-400 flex items-center justify-center text-sm font-black">
            !
          </div>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/85 border border-sky-200 dark:border-sky-500/30 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-[#0369A1] dark:text-sky-300 font-semibold">Under Review</div>
            <div className="text-2xl font-black text-[#0284C7] dark:text-sky-400 mt-0.5">{summaryCounts.UNDER_REVIEW}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/85 border border-emerald-200 dark:border-emerald-500/30 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">Resolved</div>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{summaryCounts.RESOLVED}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter by complaint status">
          {[
            { id: "", label: "All Tickets" },
            { id: "OPEN", label: "Open" },
            { id: "UNDER_REVIEW", label: "Under Review" },
            { id: "RESOLVED", label: "Resolved" },
            { id: "DISMISSED", label: "Dismissed" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStatusFilter(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                statusFilter === item.id
                  ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-700 hover:text-[#0369A1] dark:hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search complaints by subject, complainant, or order number"
            placeholder="Search tickets, names, order #…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950/80 text-sm text-slate-900 dark:text-white placeholder-slate-400 pl-9 pr-9 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400 focus:ring-2 focus:ring-[#0284C7]/20 dark:focus:ring-amber-400/20"
          />
          {searchTerm && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Complaints List */}
      {loading ? (
        <SkeletonTableRows rows={4} />
      ) : complaints.length === 0 ? (
        <EmptyState
          variant="complaints"
          title="No complaints match your view"
          description={
            searchTerm || statusFilter
              ? "Try clearing your search term or switching the status filter."
              : "No customer dispute tickets are currently open."
          }
          action={
            (searchTerm || statusFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("");
                }}
                className="px-5 py-2 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-3.5">
          {complaints.map((c) => {
            const statusConfig = STATUS_CONFIG[c.status] || STATUS_CONFIG.OPEN;
            return (
              <article
                key={c.id}
                className="bg-white/95 dark:bg-slate-900/85 hover:border-[#8ACFF8] dark:hover:border-amber-400/40 transition-all p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-sky-50 dark:bg-slate-950 text-[#0284C7] dark:text-amber-300 font-bold border border-sky-200 dark:border-amber-500/20">
                      #{c.id.slice(0, 8)}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusConfig.bg}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
                      {statusConfig.label}
                    </span>
                    {c.evidenceUrls?.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30 border px-2.5 py-0.5 rounded-full">
                        <ImageIcon className="w-3 h-3" aria-hidden="true" />
                        <span>{c.evidenceUrls.length} Evidence</span>
                      </span>
                    )}
                  </div>
                  <time className="text-xs text-slate-500 dark:text-slate-400">
                    {new Date(c.createdAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </div>

                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">{c.subject}</h3>
                  <p className="text-slate-600 dark:text-slate-300 text-sm mt-1 line-clamp-2 leading-relaxed">{c.description}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50/90 dark:bg-slate-950/70 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-500 dark:text-slate-400">Complainant:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{c.complainant?.fullName || "Campus User"}</span>
                    {c.complainant?.qcuIdNumber && (
                      <span className="text-[#0284C7] dark:text-amber-300 font-mono font-semibold">({c.complainant.qcuIdNumber})</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
                    <span className="text-slate-500 dark:text-slate-400">Order:</span>
                    {c.order ? (
                      <span className="font-mono text-[#0284C7] dark:text-amber-300 font-bold">
                        {c.order.orderNumber}
                        {c.order.totalAmount != null ? ` • ₱${Number(c.order.totalAmount).toFixed(2)}` : ""}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic">General inquiry</span>
                    )}
                  </div>
                </div>

                {c.adminResolutionNote && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 border-l-2 border-emerald-500 px-3.5 py-2.5 rounded-r-xl text-xs text-emerald-800 dark:text-emerald-200">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">Resolution Note: </span>
                    {c.adminResolutionNote}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedComplaint(c)}
                    className="px-4 py-1.5 rounded-full text-xs font-bold bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    View Details
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenResolveModal(c)}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-extrabold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 shadow-sm transition-colors"
                  >
                    <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Review / Update Status</span>
                  </button>
                </div>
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
        onPageChange={(nextPage) => fetchComplaintsList(nextPage)}
      />

      {/* Detail Modal */}
      {selectedComplaint && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="complaint-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm animate-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedComplaint(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="text-xs font-mono text-[#0284C7] dark:text-amber-400 uppercase tracking-wider font-bold">
                  Complaint #{selectedComplaint.id.slice(0, 8)}
                </span>
                <h3 id="complaint-detail-title" className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1">
                  {selectedComplaint.subject}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close detail dialog"
                onClick={() => setSelectedComplaint(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-sm">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Complainant Profile</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Name: </span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedComplaint.complainant?.fullName || "Campus User"}</span>
                </div>
                <div className="break-all">
                  <span className="text-slate-500 dark:text-slate-400">Email: </span>
                  <span className="text-slate-800 dark:text-white">{selectedComplaint.complainant?.email || "—"}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">QCU ID: </span>
                  <span className="font-mono text-[#0284C7] dark:text-amber-300 font-bold">
                    {selectedComplaint.complainant?.qcuIdNumber || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Role: </span>
                  <span className="text-slate-800 dark:text-white font-semibold">
                    {selectedComplaint.complainant?.role || "BUYER"} ({selectedComplaint.complainant?.memberType || "STUDENT"})
                  </span>
                </div>
              </div>
            </div>

            {selectedComplaint.order && (
              <div className="bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-sm">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Referenced Order</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Order #: </span>
                    <span className="font-mono text-[#0284C7] dark:text-amber-300 font-bold">{selectedComplaint.order.orderNumber}</span>
                  </div>
                  {selectedComplaint.order.totalAmount != null && (
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">Total Amount: </span>
                      <span className="font-bold text-slate-900 dark:text-white">₱{Number(selectedComplaint.order.totalAmount).toFixed(2)}</span>
                    </div>
                  )}
                  {selectedComplaint.order.orderStatus && (
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">Status: </span>
                      <span className="text-slate-900 dark:text-white font-semibold">{selectedComplaint.order.orderStatus}</span>
                    </div>
                  )}
                  {selectedComplaint.order.store && (
                    <div>
                      <span className="text-slate-500 dark:text-slate-400">Store: </span>
                      <span className="text-slate-900 dark:text-white">{selectedComplaint.order.store.name}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Full Statement</div>
              <div className="bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {selectedComplaint.description}
              </div>
            </div>

            {selectedComplaint.evidenceUrls?.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Submitted Evidence ({selectedComplaint.evidenceUrls.length})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {selectedComplaint.evidenceUrls.map((rawUrl, idx) => {
                    const url = resolveMediaUrl(rawUrl);
                    const brokenKey = `${selectedComplaint.id}-${idx}`;
                    return (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative block aspect-video rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-[#0284C7] dark:hover:border-amber-400 transition-colors"
                      >
                        {brokenImages[brokenKey] ? (
                          <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center text-xs text-slate-500 dark:text-slate-400 gap-1">
                            <ExternalLink className="w-4 h-4 text-[#0284C7] dark:text-amber-400" aria-hidden="true" />
                            <span>Open Evidence Link</span>
                          </div>
                        ) : (
                          <img
                            src={url}
                            alt={`Evidence ${idx + 1}`}
                            onError={() => setBrokenImages((prev) => ({ ...prev, [brokenKey]: true }))}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        )}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedComplaint.adminResolutionNote && (
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/40 p-4 rounded-2xl space-y-1 text-sm">
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  Resolution Decision ({selectedComplaint.status})
                </div>
                <p className="text-emerald-800 dark:text-emerald-200 leading-relaxed">{selectedComplaint.adminResolutionNote}</p>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleOpenResolveModal(selectedComplaint)}
                className="px-5 py-2 rounded-full text-xs font-extrabold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 shadow-sm"
              >
                Update Resolution Status
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resolution Modal */}
      {resolvingComplaint && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resolve-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm animate-fade-in"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setResolvingComplaint(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl p-6 space-y-4">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 id="resolve-modal-title" className="text-lg font-black text-slate-900 dark:text-white">
                  Update Complaint Status
                </h3>
                <p className="text-xs text-[#0284C7] dark:text-amber-400 font-mono font-bold mt-0.5">
                  Ticket #{resolvingComplaint.id.slice(0, 8)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close resolution modal"
                onClick={() => setResolvingComplaint(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveResolution} className="space-y-4">
              <div>
                <span className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-2">
                  New Status
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {
                      id: "UNDER_REVIEW",
                      label: "Under Review",
                      color: "border-[#0284C7] text-[#0369A1] bg-sky-50 dark:border-sky-500 dark:text-sky-300 dark:bg-sky-500/15",
                    },
                    {
                      id: "RESOLVED",
                      label: "Resolved",
                      color: "border-emerald-500 text-emerald-700 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-500/15",
                    },
                    {
                      id: "DISMISSED",
                      label: "Dismissed",
                      color: "border-slate-400 text-slate-700 bg-slate-100 dark:border-slate-500 dark:text-slate-300 dark:bg-slate-500/15",
                    },
                  ].map((s) => (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => setResolutionStatus(s.id)}
                      className={`p-2.5 rounded-xl border text-xs font-extrabold transition-all text-center ${
                        resolutionStatus === s.id
                          ? `${s.color} ring-2 ring-[#0284C7] dark:ring-amber-400`
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-resolution-note"
                  className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-1.5"
                >
                  Admin Resolution Note <span className="text-[#0284C7] dark:text-amber-400">*</span>
                </label>
                <textarea
                  id="admin-resolution-note"
                  rows={4}
                  required
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  placeholder="Document investigation findings, corrective actions, or resolution summary (min 5 chars)…"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder-slate-400 p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                />
                <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mt-1">
                  <span>Minimum 5 characters</span>
                  <span>{resolutionNote.length} characters</span>
                </div>
              </div>

              {resolutionError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-red-950/40 border border-rose-200 dark:border-red-500/40 text-xs text-rose-700 dark:text-red-300">
                  {resolutionError}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setResolvingComplaint(null)}
                  className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingResolution}
                  className="px-5 py-2 rounded-full text-xs font-extrabold bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 shadow-sm disabled:opacity-50"
                >
                  {submittingResolution ? "Saving…" : "Save Resolution"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
