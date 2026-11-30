import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Camera,
  Check,
  CreditCard,
  ExternalLink,
  FileCheck2,
  FileText,
  IdCard,
  ImageOff,
  Mail,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Search,
  Store,
  X,
  ZoomIn,
} from "lucide-react";
import {
  getPendingVerifications,
  approveUserVerification,
  rejectUserVerification,
  approveSellerVerification,
  rejectSellerVerification,
  approveStore,
  rejectStore,
  approveProduct,
  rejectProduct,
  reviewSellerPaymongo,
} from "../api";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonGrid } from "../../../components/Skeleton.jsx";
import ConfirmDialog from "../../orders/components/Dialogs/ConfirmDialog.jsx";
import { isPdfUrl, resolveMediaUrl } from "../../../lib/mediaUrl.js";
import { emitLiveSync } from "../../../lib/liveSync.js";
import useLiveSync from "../../../hooks/useLiveSync.js";
import AdminModal from "./AdminModal.jsx";
import { ActiveFilterChips, FilterBar, FilterMenu } from "../../../components/filters";

function MediaViewer({ url, alt, label, className = "", onInspect }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaUrl(url);
  const isPdf = isPdfUrl(resolved);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  const content = !resolved ? (
    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-3 text-center text-slate-400">
      <ImageOff className="w-6 h-6 text-slate-400 dark:text-slate-500" aria-hidden="true" />
      <span className="text-xs font-medium">No file uploaded</span>
    </div>
  ) : isPdf ? (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center bg-slate-50 dark:bg-slate-900">
      <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-amber-400/15 border border-sky-200 dark:border-amber-400/30 text-[#0284C7] dark:text-amber-300 flex items-center justify-center">
        <FileText className="w-5 h-5" aria-hidden="true" />
      </div>
      <span className="text-xs font-bold text-slate-900 dark:text-white">PDF Document Attached</span>
      <span className="text-[11px] text-[#0284C7] dark:text-amber-300 font-semibold">Click to preview or open</span>
    </div>
  ) : failed ? (
    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-3 text-center text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-900/80">
      <ImageOff className="w-6 h-6 text-rose-500 dark:text-rose-400" aria-hidden="true" />
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Preview unavailable</span>
      <span className="text-[11px] text-slate-500 dark:text-slate-400">Click to open raw link</span>
    </div>
  ) : (
    <img
      src={resolved}
      alt={alt}
      onError={() => setFailed(true)}
      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
    />
  );

  return (
    <button
      type="button"
      onClick={() => onInspect?.(resolved)}
      aria-label={`Inspect ${label || alt}`}
      className={`group relative w-full rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-[#0284C7] dark:hover:border-amber-400 transition-all shadow-sm text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${className}`}
    >
      {content}
      {label && (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-2.5 py-2">
          <span className="text-xs font-bold text-white drop-shadow">{label}</span>
        </div>
      )}
      {resolved && (
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity bg-black/75 text-white px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1">
          <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Inspect</span>
        </div>
      )}
    </button>
  );
}

const QUEUE_TABS = [
  { id: "user", label: "ID & Selfie", icon: IdCard },
  { id: "seller", label: "Seller Endorsements", icon: FileCheck2 },
  { id: "store", label: "Store Profiles", icon: Store },
  { id: "product", label: "Product Approvals", icon: Package },
  { id: "paymongo", label: "PayMongo Payouts", icon: CreditCard },
];

export default function VerificationTab() {
  const toast = useToast();
  const [activeQueue, setActiveQueue] = useState("user");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sellerTypeFilter, setSellerTypeFilter] = useState("");
  const [memberTypeFilter, setMemberTypeFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("oldest");
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [queueCounts, setQueueCounts] = useState({
    user: 0,
    seller: 0,
    store: 0,
    product: 0,
    paymongo: 0,
  });

  const [inspectModal, setInspectModal] = useState(null);
  const [rejectionModal, setRejectionModal] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [submittingReject, setSubmittingReject] = useState(false);
  const [rejectionError, setRejectionError] = useState("");
  const [processingId, setProcessingId] = useState(null);
  const [confirmApprove, setConfirmApprove] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const loadQueueCounts = useCallback(async () => {
    const results = await Promise.allSettled(
      QUEUE_TABS.map((tab) => getPendingVerifications({ type: tab.id, page: 1, limit: 1 }))
    );
    setQueueCounts((prev) => {
      const next = { ...prev };
      QUEUE_TABS.forEach((tab, idx) => {
        const result = results[idx];
        if (result.status === "fulfilled") {
          const payload = result.value || {};
          const rows = payload.items || payload.data || [];
          next[tab.id] = Number(
            payload.pagination?.total ?? (Array.isArray(rows) ? rows.length : 0)
          );
        }
      });
      return next;
    });
  }, []);

  const loadQueue = useCallback(
    async (
      queueType = activeQueue,
      page = 1,
      {
        background = false,
        search = debouncedSearch,
        sellerType = sellerTypeFilter,
        memberType = memberTypeFilter,
        sort = sortOrder,
      } = {}
    ) => {
      if (!background) setLoading(true);
      try {
        const q = String(search || "").trim();
        const isFiltered = Boolean(q || sellerType || memberType);
        const res = await getPendingVerifications({
          type: queueType,
          page,
          limit: 12,
          ...(q ? { search: q } : {}),
          ...(sellerType && ["seller", "store", "paymongo", "product"].includes(queueType) ? { sellerType } : {}),
          ...(memberType && queueType === "user" ? { memberType } : {}),
          sort,
        });
        const rows = res.items || res.data || [];
        const safeRows = Array.isArray(rows) ? rows : [];
        const nextPagination = res.pagination || {
          page,
          limit: 12,
          total: safeRows.length,
          totalPages: 1,
        };
        setItems(safeRows);
        setPagination(nextPagination);
        setQueueCounts((prev) => ({
          ...prev,
          [queueType]: isFiltered ? prev[queueType] : Number(nextPagination.total ?? safeRows.length),
        }));
      } catch (err) {
        if (!background) {
          setItems([]);
          setPagination({ page: 1, limit: 12, total: 0, totalPages: 1 });
          toast.error(err?.apiMessage || "Could not load verification queue.");
        }
      } finally {
        if (!background) setLoading(false);
      }
    },
    [activeQueue, debouncedSearch, sellerTypeFilter, memberTypeFilter, sortOrder, toast]
  );

  useEffect(() => {
    loadQueueCounts();
  }, [loadQueueCounts]);

  useEffect(() => {
    loadQueue(activeQueue, 1);
  }, [activeQueue, debouncedSearch, sellerTypeFilter, memberTypeFilter, sortOrder, loadQueue]);

  useLiveSync(
    () => {
      loadQueue(activeQueue, pagination.page || 1, { background: true });
      loadQueueCounts();
    },
    { topics: ["verifications", "products"], intervalMs: 8000 }
  );

  // Server already filters and paginates; avoid double-filtering a single page on the client
  const filteredItems = items;

  const resetQueueFilters = useCallback(() => {
    setSearchTerm("");
    setDebouncedSearch("");
    setSellerTypeFilter("");
    setMemberTypeFilter("");
    setSortOrder("oldest");
  }, []);

  const activeChips = useMemo(() => {
    const list = [];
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
    if (memberTypeFilter && activeQueue === "user") {
      list.push({
        key: "memberType",
        label: `Member: ${memberTypeFilter}`,
        onRemove: () => setMemberTypeFilter(""),
      });
    }
    if (sellerTypeFilter && ["seller", "store", "paymongo", "product"].includes(activeQueue)) {
      const labels = {
        STUDENT_ENTERPRISE: "Enterprise",
        RECOGNIZED_ORGANIZATION: "Organization",
        INDEPENDENT_SELLER: "Independent Seller",
      };
      list.push({
        key: "sellerType",
        label: `Seller Type: ${labels[sellerTypeFilter] || sellerTypeFilter}`,
        onRemove: () => setSellerTypeFilter(""),
      });
    }
    return list;
  }, [debouncedSearch, memberTypeFilter, sellerTypeFilter, activeQueue]);

  const handleApprove = async (id, type = activeQueue) => {
    setConfirmApprove(null);
    setProcessingId(id);
    try {
      if (type === "user") await approveUserVerification(id);
      else if (type === "seller") await approveSellerVerification(id);
      else if (type === "store") await approveStore(id);
      else if (type === "product") await approveProduct(id);
      else if (type === "paymongo") {
        const target = items.find((i) => i.id === id);
        await reviewSellerPaymongo(id, {
          isPaymongoVerified: true,
          paymongoSubAccountId: target?.paymongoSubAccountId,
        });
      }

      setItems((prev) => prev.filter((item) => item.id !== id));
      setPagination((prev) => ({
        ...prev,
        total: Math.max(0, (prev.total || 1) - 1),
      }));
      setQueueCounts((prev) => ({
        ...prev,
        [type]: Math.max(0, (prev[type] || 1) - 1),
      }));
      loadQueueCounts();
      if (inspectModal?.data?.id === id) setInspectModal(null);
      emitLiveSync("verifications", { type, id, status: "VERIFIED" });
      if (type === "product" || type === "store") {
        emitLiveSync("products", { type, id, status: "VERIFIED" });
      }
      toast.success("Approved successfully!");
    } catch (err) {
      toast.error(err?.apiMessage || err?.message || "Failed to approve item.");
    } finally {
      setProcessingId(null);
    }
  };

  const openRejectDialog = (item, type = activeQueue) => {
    const name = item.fullName || item.name || item.user?.fullName || `Record #${item.id.slice(0, 8)}`;
    setRejectionModal({ id: item.id, name, type });
    setRejectionReason("");
    setRejectionError("");
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectionReason || rejectionReason.trim().length < 5) {
      setRejectionError("Rejection reason must be at least 5 characters.");
      return;
    }
    setSubmittingReject(true);
    setRejectionError("");
    try {
      const { id, type } = rejectionModal;
      if (type === "user") await rejectUserVerification(id, rejectionReason.trim());
      else if (type === "seller") await rejectSellerVerification(id, rejectionReason.trim());
      else if (type === "store") await rejectStore(id, rejectionReason.trim());
      else if (type === "product") await rejectProduct(id, rejectionReason.trim());

      setItems((prev) => prev.filter((item) => item.id !== id));
      setPagination((prev) => ({
        ...prev,
        total: Math.max(0, (prev.total || 1) - 1),
      }));
      setQueueCounts((prev) => ({
        ...prev,
        [type]: Math.max(0, (prev[type] || 1) - 1),
      }));
      loadQueueCounts();
      if (inspectModal?.data?.id === id) setInspectModal(null);
      setRejectionModal(null);
      emitLiveSync("verifications", { type, id, status: "REJECTED" });
      if (type === "product" || type === "store") {
        emitLiveSync("products", { type, id, status: "REJECTED" });
      }
      toast.info("Item rejected and applicant notified.");
    } catch (err) {
      const msg = err?.apiMessage || err?.message || "Failed to reject item.";
      setRejectionError(msg);
      toast.error(msg);
    } finally {
      setSubmittingReject(false);
    }
  };

  const renderLightboxMedia = (rawUrl, alt) => {
    const resolved = resolveMediaUrl(rawUrl);
    if (!resolved) {
      return (
        <div className="h-64 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400 gap-2">
          <ImageOff className="w-8 h-8 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          <span className="text-xs">No document URL available</span>
        </div>
      );
    }
    if (isPdfUrl(resolved)) {
      return (
        <div className="w-full space-y-3">
          <iframe
            src={resolved}
            title={alt}
            className="w-full h-[55vh] rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
          />
          <div className="text-right">
            <a
              href={resolved}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7] dark:text-amber-300 hover:underline"
            >
              <span>Open PDF in New Tab</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      );
    }
    return <img src={resolved} alt={alt} className="max-h-[60vh] max-w-full object-contain mx-auto" />;
  };

  return (
    <div className="space-y-6">
      {/* Filter, Search & Refresh Toolbar */}
      <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1.5 flex-wrap"
          role="tablist"
          aria-label="Verification queues"
        >
          {QUEUE_TABS.map((tab) => {
            const isActive = activeQueue === tab.id;
            const count = isActive
              ? (pagination.total ?? queueCounts[tab.id] ?? items.length)
              : (queueCounts[tab.id] ?? 0);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveQueue(tab.id)}
                className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-extrabold transition-colors inline-flex items-center gap-1.5 ${
                  isActive
                    ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-700 hover:text-[#0369A1] dark:hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] leading-none font-mono font-bold transition-colors ${
                    isActive
                      ? "bg-white/20 dark:bg-slate-950 text-white dark:text-amber-300"
                      : count > 0
                        ? "bg-[#0284C7]/15 dark:bg-amber-400/20 text-[#0369A1] dark:text-amber-300"
                        : "bg-slate-200/80 dark:bg-slate-700 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            loadQueue(activeQueue, pagination.page || 1);
            loadQueueCounts();
          }}
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 transition-colors disabled:opacity-50 shrink-0 whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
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
        searchPlaceholder="Search applicant name, email, QCU ID, or store..."
        searchLabel="Search pending verification items"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort verification queue"
            value={sortOrder}
            options={[
              { value: "oldest", label: "Longest Waiting First" },
              { value: "newest", label: "Newest First" },
            ]}
            onChange={setSortOrder}
            align="right"
          />
        }
      >
        {activeQueue === "user" && (
          <FilterMenu
            label="Member Type"
            ariaLabel="Filter by member type"
            value={memberTypeFilter}
            options={[
              { value: "", label: "All Member Types" },
              { value: "STUDENT", label: "Student" },
              { value: "FACULTY", label: "Faculty" },
              { value: "STAFF", label: "Staff" },
            ]}
            onChange={setMemberTypeFilter}
          />
        )}

        {["seller", "store", "paymongo"].includes(activeQueue) && (
          <FilterMenu
            label="Seller Type"
            ariaLabel="Filter by seller type"
            value={sellerTypeFilter}
            options={[
              { value: "", label: "All Seller Types" },
              { value: "STUDENT_ENTERPRISE", label: "Student Enterprise" },
              { value: "RECOGNIZED_ORGANIZATION", label: "Recognized Organization" },
              { value: "INDEPENDENT_SELLER", label: "Independent Seller" },
            ]}
            onChange={setSellerTypeFilter}
          />
        )}
      </FilterBar>

      <ActiveFilterChips
        chips={activeChips}
        totalCount={loading ? undefined : pagination.total}
        resultLabel={pagination.total === 1 ? "pending item" : "pending items"}
        onClearAll={resetQueueFilters}
      />

      {/* Content */}
      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-1 md:grid-cols-2" />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          variant="verification"
          title="Verification queue is clear"
          description={
            activeChips.length > 0
              ? "No pending applicants match your active filters."
              : `No items awaiting review in ${QUEUE_TABS.find((t) => t.id === activeQueue)?.label}.`
          }
          action={
            activeChips.length > 0 && (
              <button
                type="button"
                onClick={resetQueueFilters}
                className="px-5 py-2 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {activeQueue === "user" &&
            filteredItems.map((user) => (
              <article
                key={user.id}
                className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{user.fullName}</h3>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                      <span className="font-mono text-[#0284C7] dark:text-amber-300 font-bold">{user.qcuIdNumber}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600 dark:text-slate-300 font-semibold">{user.memberType || user.role || "STUDENT"}</span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-2.5 py-0.5 rounded-full font-bold shrink-0">
                    PENDING
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <MediaViewer
                    url={user.qcuIdPhotoUrl}
                    alt={`${user.fullName} QCU ID Card`}
                    label="QCU ID Photo"
                    className="aspect-[4/3]"
                    onInspect={() =>
                      setInspectModal({
                        subtitle: "Identity Verification Inspection",
                        title: `Side-by-Side Comparison • ${user.fullName}`,
                        type: "user",
                        data: user,
                      })
                    }
                  />
                  <MediaViewer
                    url={user.liveSelfieUrl}
                    alt={`${user.fullName} Live Camera Selfie`}
                    label="Live Selfie"
                    className="aspect-[4/3]"
                    onInspect={() =>
                      setInspectModal({
                        subtitle: "Identity Verification Inspection",
                        title: `Side-by-Side Comparison • ${user.fullName}`,
                        type: "user",
                        data: user,
                      })
                    }
                  />
                </div>

                <div className="bg-slate-50/90 dark:bg-slate-950/70 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                  <span>Confirm face on QCU ID matches live camera selfie.</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInspectModal({
                        subtitle: "Identity Verification Inspection",
                        title: `Side-by-Side Comparison • ${user.fullName}`,
                        type: "user",
                        data: user,
                      })
                    }
                    className="text-[#0284C7] dark:text-amber-300 font-extrabold hover:underline inline-flex items-center gap-1"
                  >
                    <span>Compare Side-by-Side</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={processingId === user.id}
                    onClick={() =>
                      setConfirmApprove({
                        id: user.id,
                        type: "user",
                        name: user.fullName || user.qcuIdNumber || "student",
                      })
                    }
                    className="flex-1 py-2.5 px-3 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{processingId === user.id ? "Approving…" : "Approve Student"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={processingId === user.id}
                    onClick={() => openRejectDialog(user, "user")}
                    className="py-2.5 px-4 rounded-full bg-rose-50 hover:bg-rose-600 dark:bg-rose-600/20 dark:hover:bg-rose-600 text-rose-700 hover:text-white dark:text-rose-300 dark:hover:text-white border border-rose-200 dark:border-rose-500/40 font-extrabold text-xs transition-colors disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}

          {activeQueue === "seller" &&
            filteredItems.map((seller) => (
              <article
                key={seller.id}
                className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                      {seller.store?.name || seller.businessOrOrgName || seller.user?.fullName || "Seller Applicant"}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {seller.user?.fullName ? `${seller.user.fullName} • ` : ""}
                      {seller.user?.qcuIdNumber || seller.user?.email || ""}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="inline-block text-[11px] font-bold text-[#0284C7] dark:text-amber-300 bg-sky-50 dark:bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-sky-200 dark:border-amber-500/30">
                        {seller.sellerType}
                      </span>
                      {seller.store && (
                        <span className="inline-block text-[11px] font-bold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30">
                          Updated Info Re-verification
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-2.5 py-0.5 rounded-full font-bold shrink-0">
                    PENDING SELLER
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 p-3 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Email</span>
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {seller.user?.email || "—"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Contact</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">
                      {seller.user?.contactNumber || seller.store?.contactNumber || "Not provided"}
                    </span>
                  </div>
                  {seller.updatedAt && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Last Modified</span>
                      <span>{new Date(seller.updatedAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                    Endorsement &amp; Identity Files
                  </div>
                  <div className={`grid gap-2.5 ${seller.user?.qcuIdPhotoUrl || seller.user?.liveSelfieUrl ? "grid-cols-3" : "grid-cols-1"}`}>
                    <MediaViewer
                      url={seller.supportingDocumentUrl}
                      alt="Seller endorsement document"
                      label="Endorsement"
                      className={seller.user?.qcuIdPhotoUrl ? "aspect-[4/3]" : "h-40"}
                      onInspect={() =>
                        setInspectModal({
                          subtitle: "Seller Endorsement Inspection",
                          title: seller.businessOrOrgName || seller.user?.fullName || "Seller Applicant",
                          type: "seller",
                          data: seller,
                        })
                      }
                    />
                    {seller.user?.qcuIdPhotoUrl && (
                      <MediaViewer
                        url={seller.user.qcuIdPhotoUrl}
                        alt="Applicant QCU ID"
                        label="QCU ID"
                        className="aspect-[4/3]"
                        onInspect={() =>
                          setInspectModal({
                            subtitle: "Seller Endorsement Inspection",
                            title: seller.businessOrOrgName || seller.user?.fullName || "Seller Applicant",
                            type: "seller",
                            data: seller,
                          })
                        }
                      />
                    )}
                    {seller.user?.liveSelfieUrl && (
                      <MediaViewer
                        url={seller.user.liveSelfieUrl}
                        alt="Applicant Live Selfie"
                        label="Selfie"
                        className="aspect-[4/3]"
                        onInspect={() =>
                          setInspectModal({
                            subtitle: "Seller Endorsement Inspection",
                            title: seller.businessOrOrgName || seller.user?.fullName || "Seller Applicant",
                            type: "seller",
                            data: seller,
                          })
                        }
                      />
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={processingId === seller.id}
                    onClick={() =>
                      setConfirmApprove({
                        id: seller.id,
                        type: "seller",
                        name: seller.businessOrOrgName || seller.user?.fullName || "seller",
                      })
                    }
                    className="flex-1 py-2.5 px-3 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{processingId === seller.id ? "Approving…" : "Approve Seller"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={processingId === seller.id}
                    onClick={() => openRejectDialog(seller, "seller")}
                    className="py-2.5 px-4 rounded-full bg-rose-50 hover:bg-rose-600 dark:bg-rose-600/20 dark:hover:bg-rose-600 text-rose-700 hover:text-white dark:text-rose-300 dark:hover:text-white border border-rose-200 dark:border-rose-500/40 font-extrabold text-xs transition-colors disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}

          {activeQueue === "store" &&
            filteredItems.map((store) => {
              const sellerVerified = store.sellerProfile?.verificationStatus === "VERIFIED";
              const storeOwner = store.sellerProfile?.user;
              const storeContact = store.contactNumber || storeOwner?.contactNumber;
              return (
              <article
                key={store.id}
                className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{store.name}</h3>
                    <span className="text-[11px] font-mono text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-2.5 py-0.5 rounded-full font-bold shrink-0">
                      PENDING STORE
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{store.description}</p>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0284C7] dark:text-amber-300 mt-2">
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pickup: {store.pickupLocation || "Campus Lobby"}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60 p-3 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Seller Owner</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {storeOwner?.fullName || "Seller"} ({storeOwner?.qcuIdNumber || "Verified"})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Email &amp; Contact</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {storeOwner?.email || "—"} {storeContact ? `• ${storeContact}` : ""}
                    </span>
                  </div>
                  {store.updatedAt && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Last Modified</span>
                      <span>{new Date(store.updatedAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {!sellerVerified && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    Approve Seller Endorsement first before approving this store profile.
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <MediaViewer
                    url={store.logoUrl}
                    alt={`${store.name} Logo`}
                    label="Store Logo"
                    className="h-28"
                    onInspect={(resolved) =>
                      resolved &&
                      setInspectModal({
                        subtitle: "Store Profile Inspection",
                        title: `${store.name} — Store Logo`,
                        type: "image",
                        data: { url: resolved },
                      })
                    }
                  />
                  <MediaViewer
                    url={store.bannerUrl}
                    alt={`${store.name} Banner`}
                    label="Store Banner"
                    className="h-28"
                    onInspect={(resolved) =>
                      resolved &&
                      setInspectModal({
                        subtitle: "Store Profile Inspection",
                        title: `${store.name} — Store Banner`,
                        type: "image",
                        data: { url: resolved },
                      })
                    }
                  />
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={processingId === store.id || !sellerVerified}
                    title={!sellerVerified ? "Approve the Seller Endorsement first" : undefined}
                    onClick={() =>
                      setConfirmApprove({
                        id: store.id,
                        type: "store",
                        name: store.name || "store",
                      })
                    }
                    className="flex-1 py-2.5 px-3 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs shadow-sm disabled:opacity-50"
                  >
                    {processingId === store.id ? "Approving…" : "Approve Store"}
                  </button>
                  <button
                    type="button"
                    disabled={processingId === store.id}
                    onClick={() => openRejectDialog(store, "store")}
                    className="py-2.5 px-4 rounded-full bg-rose-50 hover:bg-rose-600 dark:bg-rose-600/20 dark:hover:bg-rose-600 text-rose-700 hover:text-white dark:text-rose-300 dark:hover:text-white border border-rose-200 dark:border-rose-500/40 font-extrabold text-xs disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </article>
              );
            })}

          {activeQueue === "paymongo" &&
            filteredItems.map((seller) => (
              <article
                key={seller.id}
                className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                      {seller.store?.name || seller.user?.fullName || "Campus Seller"}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs">
                      <span className="font-mono text-[#0369A1] dark:text-amber-300 font-bold">
                        {seller.user?.qcuIdNumber || "Verified Seller"}
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600 dark:text-slate-300 font-semibold">
                        {seller.user?.fullName}
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-[11px] font-bold text-[#0369A1] dark:text-sky-300">
                    {seller.sellerType}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Payout Reference</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                      {seller.paymongoSubAccountId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-600 dark:text-slate-400">Seller Email</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {seller.user?.email}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={processingId === seller.id}
                    onClick={() =>
                      setConfirmApprove({
                        id: seller.id,
                        type: "paymongo",
                        name: `${seller.store?.name || seller.user?.fullName || "seller"} PayMongo Payout`,
                      })
                    }
                    className="flex-1 py-2.5 px-3 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs shadow-sm transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>{processingId === seller.id ? "Enabling…" : "Approve PayMongo GCash"}</span>
                  </button>
                </div>
              </article>
            ))}

          {activeQueue === "product" &&
            filteredItems.map((product) => (
              <article
                key={product.id}
                className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4"
              >
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-extrabold text-base text-slate-900 dark:text-white">{product.name}</h3>
                    <span className="text-base font-black text-[#0284C7] dark:text-amber-300 shrink-0">
                      ₱{Number(product.price || 0).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">{product.description}</p>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                    Store: <span className="text-slate-900 dark:text-white font-bold">{product.store?.name || "Campus Store"}</span> • Stock: {product.stockQuantity ?? 0}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400 uppercase font-bold">Product Photos</span>
                  {product.imageUrls?.length ? (
                    <div className="grid grid-cols-3 gap-2">
                      {product.imageUrls.map((url, i) => (
                        <MediaViewer
                          key={i}
                          url={url}
                          alt={`${product.name} photo ${i + 1}`}
                          className="aspect-square"
                          onInspect={(resolved) =>
                            resolved &&
                            setInspectModal({
                              subtitle: "Product Listing Inspection",
                              title: `${product.name} — Photo ${i + 1}`,
                              type: "image",
                              data: { url: resolved },
                            })
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="h-24 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                      No product images submitted
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    disabled={processingId === product.id}
                    onClick={() =>
                      setConfirmApprove({
                        id: product.id,
                        type: "product",
                        name: product.name || "product",
                      })
                    }
                    className="flex-1 py-2.5 px-3 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-extrabold text-xs shadow-sm disabled:opacity-50"
                  >
                    {processingId === product.id ? "Approving…" : "Approve Product"}
                  </button>
                  <button
                    type="button"
                    disabled={processingId === product.id}
                    onClick={() => openRejectDialog(product, "product")}
                    className="py-2.5 px-4 rounded-full bg-rose-50 hover:bg-rose-600 dark:bg-rose-600/20 dark:hover:bg-rose-600 text-rose-700 hover:text-white dark:text-rose-300 dark:hover:text-white border border-rose-200 dark:border-rose-500/40 font-extrabold text-xs disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}
        </div>
      )}

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.total}
        pageSize={pagination.limit || 12}
        onPageChange={(nextPage) => loadQueue(activeQueue, nextPage)}
      />

      {/* Lightbox Modal */}
      <AdminModal
        open={Boolean(inspectModal)}
        onClose={() => setInspectModal(null)}
        maxWidth="max-w-4xl"
        titleId="inspect-modal-title"
        subtitle={inspectModal?.subtitle || ""}
        title={inspectModal?.title || ""}
        footer={
          inspectModal?.type === "user" ? (
            <>
              <button
                type="button"
                disabled={processingId === inspectModal.data.id}
                onClick={() => openRejectDialog(inspectModal.data, "user")}
                className="px-5 py-2 rounded-full bg-rose-50 hover:bg-rose-600 dark:bg-rose-600/20 text-rose-700 hover:text-white dark:text-rose-300 dark:hover:bg-rose-600 dark:hover:text-white border border-rose-200 dark:border-rose-500/40 text-xs font-extrabold disabled:opacity-50"
              >
                Reject Applicant
              </button>
              <button
                type="button"
                disabled={processingId === inspectModal.data.id}
                onClick={() =>
                  setConfirmApprove({
                    id: inspectModal.data.id,
                    type: "user",
                    name: inspectModal.data.fullName || inspectModal.data.qcuIdNumber || "student",
                  })
                }
                className="px-6 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs font-extrabold shadow-sm disabled:opacity-50"
              >
                {processingId === inspectModal.data.id ? "Approving…" : "Confirm & Approve Identity"}
              </button>
            </>
          ) : inspectModal?.type === "seller" ? (
            <>
              {inspectModal.data.supportingDocumentUrl && (
                <a
                  href={resolveMediaUrl(inspectModal.data.supportingDocumentUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] dark:text-amber-300 hover:underline mr-auto"
                >
                  <span>Open Document in New Tab</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                disabled={processingId === inspectModal.data.id}
                onClick={() => openRejectDialog(inspectModal.data, "seller")}
                className="px-5 py-2 rounded-full bg-rose-50 hover:bg-rose-600 dark:bg-rose-600/20 text-rose-700 hover:text-white dark:text-rose-300 dark:hover:bg-rose-600 dark:hover:text-white border border-rose-200 dark:border-rose-500/40 text-xs font-extrabold disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={processingId === inspectModal.data.id}
                onClick={() =>
                  setConfirmApprove({
                    id: inspectModal.data.id,
                    type: "seller",
                    name: inspectModal.data.businessOrOrgName || inspectModal.data.user?.fullName || "seller",
                  })
                }
                className="px-6 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-xs font-extrabold disabled:opacity-50"
              >
                {processingId === inspectModal.data.id ? "Approving…" : "Approve Seller"}
              </button>
            </>
          ) : inspectModal?.type === "image" ? (
            <button
              type="button"
              onClick={() => setInspectModal(null)}
              className="px-5 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Close
            </button>
          ) : null
        }
      >
        {inspectModal?.type === "user" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0284C7] dark:text-amber-300 uppercase tracking-wider">
                    <IdCard className="w-4 h-4" aria-hidden="true" /> QCU Student / Faculty ID
                  </span>
                  {inspectModal.data.qcuIdPhotoUrl && (
                    <a
                      href={resolveMediaUrl(inspectModal.data.qcuIdPhotoUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline text-xs inline-flex items-center gap-1"
                    >
                      Open Raw <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <div className="rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2 flex items-center justify-center min-h-[220px]">
                  {renderLightboxMedia(inspectModal.data.qcuIdPhotoUrl, "QCU ID Card")}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0369A1] dark:text-sky-300 uppercase tracking-wider">
                    <Camera className="w-4 h-4" aria-hidden="true" /> Live Camera Selfie
                  </span>
                  {inspectModal.data.liveSelfieUrl && (
                    <a
                      href={resolveMediaUrl(inspectModal.data.liveSelfieUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline text-xs inline-flex items-center gap-1"
                    >
                      Open Raw <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <div className="rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2 flex items-center justify-center min-h-[220px]">
                  {renderLightboxMedia(inspectModal.data.liveSelfieUrl, "Live Camera Selfie")}
                </div>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Full Name</span>
                <span className="font-bold text-slate-900 dark:text-white text-sm">{inspectModal.data.fullName}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">QCU ID Number</span>
                <span className="font-mono text-[#0284C7] dark:text-amber-300 font-bold">{inspectModal.data.qcuIdNumber}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Member Type</span>
                <span className="font-semibold text-slate-900 dark:text-white">{inspectModal.data.memberType || "STUDENT"}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400 block">Submitted</span>
                <span className="text-slate-700 dark:text-slate-200">{new Date(inspectModal.data.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        )}

        {inspectModal?.type === "seller" && (
          <div className="space-y-4">
            <div className="rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-center">
              {renderLightboxMedia(inspectModal.data.supportingDocumentUrl, "Seller Endorsement Document")}
            </div>

            {(inspectModal.data.user?.qcuIdPhotoUrl || inspectModal.data.user?.liveSelfieUrl) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {inspectModal.data.user.qcuIdPhotoUrl && (
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2">
                    <p className="text-xs font-bold text-[#0284C7] dark:text-amber-300 mb-1.5">Applicant QCU ID</p>
                    {renderLightboxMedia(inspectModal.data.user.qcuIdPhotoUrl, "Applicant QCU ID")}
                  </div>
                )}
                {inspectModal.data.user.liveSelfieUrl && (
                  <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2">
                    <p className="text-xs font-bold text-[#0369A1] dark:text-sky-300 mb-1.5">Applicant Live Selfie</p>
                    {renderLightboxMedia(inspectModal.data.user.liveSelfieUrl, "Applicant Live Selfie")}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {inspectModal?.type === "image" && (
          <div className="rounded-2xl overflow-hidden bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-center">
            {renderLightboxMedia(inspectModal.data.url, inspectModal.title)}
          </div>
        )}
      </AdminModal>

      {/* Rejection Modal */}
      <AdminModal
        open={Boolean(rejectionModal)}
        onClose={() => setRejectionModal(null)}
        closeDisabled={submittingReject}
        maxWidth="max-w-md"
        titleId="reject-modal-title"
        title="Reject Verification"
        subtitle={rejectionModal?.name || ""}
        footer={
          rejectionModal && (
            <>
              <button
                type="button"
                disabled={submittingReject}
                onClick={() => setRejectionModal(null)}
                className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="verification-reject-form"
                disabled={submittingReject}
                className="px-5 py-2 rounded-full text-xs font-extrabold bg-rose-600 hover:bg-rose-500 text-white disabled:opacity-50"
              >
                {submittingReject ? "Rejecting…" : "Confirm Rejection"}
              </button>
            </>
          )
        }
      >
        {rejectionModal && (
          <form id="verification-reject-form" onSubmit={handleConfirmReject} className="space-y-4">
            <div>
              <label
                htmlFor="rejection-reason-input"
                className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-1.5"
              >
                Rejection Reason <span className="text-rose-500 dark:text-rose-400">*</span>
              </label>
              <textarea
                id="rejection-reason-input"
                rows={4}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain clearly why the document was rejected so the applicant can resubmit (min 5 chars)…"
                className="w-full bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder-slate-400 p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-rose-500"
              />
            </div>

            {rejectionError && (
              <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-red-950/40 border border-rose-200 dark:border-red-500/40 text-xs text-rose-700 dark:text-red-300">
                {rejectionError}
              </div>
            )}
          </form>
        )}
      </AdminModal>

      <ConfirmDialog
        open={Boolean(confirmApprove)}
        title={`Approve ${confirmApprove?.name || "record"}?`}
        message="This will grant verified marketplace access to this applicant or listing."
        confirmLabel="Approve"
        tone="success"
        loading={Boolean(confirmApprove && processingId === confirmApprove.id)}
        onCancel={() => setConfirmApprove(null)}
        onConfirm={() => confirmApprove && handleApprove(confirmApprove.id, confirmApprove.type)}
      />
    </div>
  );
}
