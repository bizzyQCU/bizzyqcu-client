import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Eye,
  FolderPlus,
  ImageOff,
  Package,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Store,
  Trash2,
  X,
} from "lucide-react";
import {
  createAdminCategory,
  deleteAdminCategory,
  deleteAdminProduct,
  getAdminCategories,
  getAdminProducts,
  moderateProduct,
  updateAdminCategory,
} from "../api";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonGrid } from "../../../components/Skeleton.jsx";
import ConfirmDialog from "../../orders/components/Dialogs/ConfirmDialog.jsx";
import { resolveMediaUrl } from "../../../lib/mediaUrl.js";
import { emitLiveSync } from "../../../lib/liveSync.js";
import useLiveSync from "../../../hooks/useLiveSync.js";
import AdminModal from "./AdminModal.jsx";

const STATUS_TABS = [
  { id: "", label: "All Products" },
  { id: "PENDING", label: "Pending" },
  { id: "VERIFIED", label: "Verified" },
  { id: "REJECTED", label: "Rejected" },
];

const STATUS_BADGE = {
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

export default function ProductControlsTab() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [inspectProduct, setInspectProduct] = useState(null);
  const [confirmApprove, setConfirmApprove] = useState(null);
  const [confirmReset, setConfirmReset] = useState(null);
  const [reasonModal, setReasonModal] = useState(null); // { product, mode: 'REJECT' | 'DELETE' }
  const [reasonInput, setReasonInput] = useState("");
  const [formError, setFormError] = useState("");
  const [processingId, setProcessingId] = useState(null);

  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCat, setEditingCat] = useState(null);
  const [catBusy, setCatBusy] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoadingCategories(true);
    try {
      const res = await getAdminCategories();
      const rows = res?.data || res || [];
      setCategories(Array.isArray(rows) ? rows : []);
    } catch (err) {
      toast.error(err?.apiMessage || "Could not load categories.");
    } finally {
      setLoadingCategories(false);
    }
  }, [toast]);

  const handleOpenCategories = () => {
    setShowCategoriesModal(true);
    loadCategories();
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    const name = newCategoryName.trim();
    if (name.length < 3) {
      toast.error("Category name must be at least 3 characters.");
      return;
    }
    setCatBusy(true);
    try {
      await createAdminCategory(name);
      setNewCategoryName("");
      toast.success(`Category "${name}" created.`);
      await loadCategories();
      emitLiveSync("products", { reason: "category_created" });
    } catch (err) {
      toast.error(err?.apiMessage || "Failed to create category.");
    } finally {
      setCatBusy(false);
    }
  };

  const handleSaveCategory = async (catId) => {
    const name = String(editingCat?.name || "").trim();
    if (name.length < 3) {
      toast.error("Category name must be at least 3 characters.");
      return;
    }
    setCatBusy(true);
    try {
      await updateAdminCategory(catId, name);
      setEditingCat(null);
      toast.success("Category updated.");
      await loadCategories();
      emitLiveSync("products", { reason: "category_updated" });
    } catch (err) {
      toast.error(err?.apiMessage || "Failed to update category.");
    } finally {
      setCatBusy(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    setCatBusy(true);
    try {
      await deleteAdminCategory(cat.id);
      toast.success(`Category "${cat.name}" deleted.`);
      await loadCategories();
      emitLiveSync("products", { reason: "category_deleted" });
    } catch (err) {
      toast.error(err?.apiMessage || "Cannot delete category (it may still have products).");
    } finally {
      setCatBusy(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const fetchProducts = useCallback(
    async (page = 1, { background = false } = {}) => {
      if (!background) setLoading(true);
      try {
        const res = await getAdminProducts({
          page,
          limit: 12,
          approvalStatus: statusFilter || undefined,
          search: debouncedSearch || undefined,
        });
        const rows = res?.items || res?.data || [];
        setProducts(Array.isArray(rows) ? rows : []);
        setPagination(res?.pagination || { page, limit: 12, total: rows.length, totalPages: 1 });
      } catch (err) {
        if (!background) {
          setProducts([]);
          setPagination({ page: 1, limit: 12, total: 0, totalPages: 1 });
          toast.error(err?.apiMessage || "Could not load products.");
        }
      } finally {
        if (!background) setLoading(false);
      }
    },
    [statusFilter, debouncedSearch, toast]
  );

  useEffect(() => {
    fetchProducts(1);
  }, [fetchProducts]);

  useLiveSync(
    () => fetchProducts(pagination.page || 1, { background: true }),
    { topics: ["products", "verifications"], intervalMs: 10000 }
  );

  const handleStatusChange = async (product, status, reason) => {
    setProcessingId(product.id);
    setConfirmApprove(null);
    setConfirmReset(null);
    try {
      const res = await moderateProduct(product.id, {
        status,
        ...(reason ? { reason } : {}),
      });
      const updated = res?.data;
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id
            ? {
                ...p,
                approvalStatus: updated?.approvalStatus || status,
                rejectionReason:
                  status === "REJECTED" ? reason : null,
              }
            : p
        )
      );
      if (inspectProduct?.id === product.id) {
        setInspectProduct((prev) => ({
          ...prev,
          approvalStatus: updated?.approvalStatus || status,
          rejectionReason: status === "REJECTED" ? reason : null,
        }));
      }
      emitLiveSync("products", { productId: product.id, status });
      emitLiveSync("verifications", { type: "product", id: product.id, status });
      toast.success(`"${product.name}" updated to ${status}.`);
      fetchProducts(pagination.page || 1, { background: true });
    } catch (err) {
      toast.error(err?.apiMessage || err?.message || "Failed to update product status.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReasonSubmit = async (e) => {
    e.preventDefault();
    if (!reasonModal) return;
    const trimmed = reasonInput.trim();
    if (trimmed.length < 5) {
      setFormError("Please enter a reason (at least 5 characters).");
      return;
    }

    setProcessingId(reasonModal.product.id);
    setFormError("");
    try {
      if (reasonModal.mode === "DELETE") {
        await deleteAdminProduct(reasonModal.product.id, trimmed);
        setProducts((prev) => prev.filter((p) => p.id !== reasonModal.product.id));
        if (inspectProduct?.id === reasonModal.product.id) {
          setInspectProduct(null);
        }
        toast.success(`Product "${reasonModal.product.name}" deleted.`);
      } else {
        await moderateProduct(reasonModal.product.id, {
          status: "REJECTED",
          reason: trimmed,
        });
        toast.info(`Product "${reasonModal.product.name}" rejected/removed from catalog.`);
      }

      emitLiveSync("products", { productId: reasonModal.product.id });
      emitLiveSync("verifications", { type: "product", id: reasonModal.product.id });
      setReasonModal(null);
      fetchProducts(pagination.page || 1, { background: true });
    } catch (err) {
      const msg = err?.apiMessage || err?.message || "Action failed.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <ConfirmDialog
        open={Boolean(confirmApprove)}
        title={`Approve "${confirmApprove?.name}"?`}
        message="This product will become visible to buyers in the public campus marketplace."
        confirmLabel="Approve Product"
        tone="success"
        loading={Boolean(confirmApprove && processingId === confirmApprove.id)}
        onCancel={() => setConfirmApprove(null)}
        onConfirm={() => confirmApprove && handleStatusChange(confirmApprove, "VERIFIED")}
      />

      <ConfirmDialog
        open={Boolean(confirmReset)}
        title={`Move "${confirmReset?.name}" back to PENDING?`}
        message="This hides the product from buyers until it is reviewed and approved again."
        confirmLabel="Set to Pending"
        tone="warning"
        loading={Boolean(confirmReset && processingId === confirmReset.id)}
        onCancel={() => setConfirmReset(null)}
        onConfirm={() => confirmReset && handleStatusChange(confirmReset, "PENDING")}
      />

      {/* Filter & Search Toolbar */}
      <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Product status filter">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id || "all"}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                statusFilter === tab.id
                  ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 lg:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search products by name, store, or category"
              placeholder="Search products, stores, categories…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-950/80 text-sm text-slate-900 dark:text-white placeholder-slate-400 pl-9 pr-8 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenCategories}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-sky-200 dark:border-amber-400/30 bg-sky-50 hover:bg-sky-100 dark:bg-amber-400/15 dark:hover:bg-amber-400/25 text-xs font-bold text-[#0369A1] dark:text-amber-300 shrink-0"
          >
            <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Categories</span>
          </button>

          <button
            type="button"
            onClick={() => fetchProducts(pagination.page || 1)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-1 md:grid-cols-2" />
      ) : products.length === 0 ? (
        <EmptyState
          variant="verification"
          title="No products found"
          description={
            searchTerm || statusFilter
              ? "No products matched your current filter."
              : "No marketplace products have been listed yet."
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {products.map((product) => {
            const thumb = resolveMediaUrl(product.imageUrls?.[0]);
            const isSellerBanned = Boolean(product.store?.sellerProfile?.user?.isBanned);
            const storeVerified = product.store?.approvalStatus === "VERIFIED";
            const busy = processingId === product.id;

            return (
              <article
                key={product.id}
                className="bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => setInspectProduct(product)}
                      className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 shrink-0 flex items-center justify-center"
                      aria-label={`Review ${product.name}`}
                    >
                      {thumb ? (
                        <img src={thumb} alt={product.name} className="w-full h-full object-cover" />
                      ) : (
                        <ImageOff className="w-5 h-5 text-slate-400" aria-hidden="true" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-extrabold text-base text-slate-900 dark:text-white truncate">
                          {product.name}
                        </h3>
                        <span className="text-sm font-black text-[#0284C7] dark:text-amber-300 shrink-0">
                          ₱{Number(product.price || 0).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                            STATUS_BADGE[product.approvalStatus] || STATUS_BADGE.PENDING
                          }`}
                        >
                          {product.approvalStatus}
                        </span>
                        {product.category?.name && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {product.category.name}
                          </span>
                        )}
                        {!product.isAvailable && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            Hidden by Seller
                          </span>
                        )}
                        {isSellerBanned && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                            Seller Banned
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {product.description}
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-50/90 dark:bg-slate-950/70 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Store className="w-3.5 h-3.5 text-[#0284C7] dark:text-amber-300" aria-hidden="true" />
                      {product.store?.name || "Store"} ({product.store?.approvalStatus})
                    </span>
                    <span>
                      Stock: <strong className="text-slate-900 dark:text-white">{product.stockQuantity ?? 0}</strong> • Orders:{" "}
                      <strong className="text-slate-900 dark:text-white">{product._count?.orderItems ?? 0}</strong>
                    </span>
                  </div>

                  {product.approvalStatus === "REJECTED" && product.rejectionReason && (
                    <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 px-3 py-2 rounded-xl text-xs text-rose-800 dark:text-rose-200">
                      <span className="font-bold">Rejection Reason: </span>
                      {product.rejectionReason}
                    </div>
                  )}
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setInspectProduct(product)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Review</span>
                  </button>

                  {product.approvalStatus !== "VERIFIED" && (
                    <button
                      type="button"
                      disabled={busy || !storeVerified}
                      title={
                        storeVerified
                          ? "Approve product listing"
                          : "Store must be VERIFIED before approving products"
                      }
                      onClick={() => setConfirmApprove(product)}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Approve</span>
                    </button>
                  )}

                  {product.approvalStatus !== "REJECTED" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setReasonModal({ product, mode: "REJECT" });
                        setReasonInput("");
                        setFormError("");
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-slate-950 border border-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-400 dark:text-amber-300 dark:hover:text-slate-950 dark:border-amber-500/30 disabled:opacity-50"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{product.approvalStatus === "VERIFIED" ? "Take Down" : "Reject"}</span>
                    </button>
                  )}

                  {product.approvalStatus !== "PENDING" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmReset(product)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reopen</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setReasonModal({ product, mode: "DELETE" });
                      setReasonInput("");
                      setFormError("");
                    }}
                    className="ml-auto inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 dark:bg-rose-500/15 dark:hover:bg-rose-600 dark:text-rose-300 dark:hover:text-white dark:border-rose-500/30 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Delete</span>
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
        pageSize={pagination.limit || 12}
        onPageChange={(nextPage) => fetchProducts(nextPage)}
      />

      {/* Product Review Modal */}
      <AdminModal
        open={Boolean(inspectProduct)}
        onClose={() => setInspectProduct(null)}
        maxWidth="max-w-3xl"
        titleId="product-review-title"
        subtitle="Product Review & Moderation"
        title={inspectProduct?.name || ""}
        footer={
          inspectProduct && (
            <>
              <button
                type="button"
                onClick={() => setInspectProduct(null)}
                className="px-4 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                Close
              </button>
              {inspectProduct.approvalStatus !== "VERIFIED" && (
                <button
                  type="button"
                  disabled={inspectProduct.store?.approvalStatus !== "VERIFIED"}
                  onClick={() => setConfirmApprove(inspectProduct)}
                  className="px-5 py-2 rounded-full text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
                >
                  Approve
                </button>
              )}
              {inspectProduct.approvalStatus !== "REJECTED" && (
                <button
                  type="button"
                  onClick={() => {
                    setReasonModal({ product: inspectProduct, mode: "REJECT" });
                    setReasonInput("");
                    setFormError("");
                  }}
                  className="px-5 py-2 rounded-full text-xs font-extrabold bg-amber-500 hover:bg-amber-400 text-slate-950"
                >
                  {inspectProduct.approvalStatus === "VERIFIED" ? "Take Down" : "Reject"}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setReasonModal({ product: inspectProduct, mode: "DELETE" });
                  setReasonInput("");
                  setFormError("");
                }}
                className="px-5 py-2 rounded-full text-xs font-extrabold bg-rose-600 hover:bg-rose-500 text-white"
              >
                Delete Product
              </button>
            </>
          )
        }
      >
        {inspectProduct && (
          <>
            {inspectProduct.imageUrls?.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {inspectProduct.imageUrls.map((url, idx) => (
                  <a
                    key={idx}
                    href={resolveMediaUrl(url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block aspect-square rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700"
                  >
                    <img
                      src={resolveMediaUrl(url)}
                      alt={`${inspectProduct.name} ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </a>
                ))}
              </div>
            ) : (
              <div className="h-32 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-500">
                <Package className="w-4 h-4 mr-1.5" /> No product images uploaded
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <span className="text-slate-500 block">Price</span>
                <span className="font-black text-sm text-[#0284C7] dark:text-amber-300">
                  ₱{Number(inspectProduct.price || 0).toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Stock</span>
                <span className="font-bold text-slate-900 dark:text-white">{inspectProduct.stockQuantity ?? 0}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Status</span>
                <span className="font-bold text-slate-900 dark:text-white">{inspectProduct.approvalStatus}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Orders</span>
                <span className="font-bold text-slate-900 dark:text-white">{inspectProduct._count?.orderItems ?? 0}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block">Store</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {inspectProduct.store?.name} ({inspectProduct.store?.approvalStatus})
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 block">Seller</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {inspectProduct.store?.sellerProfile?.user?.fullName} (
                  {inspectProduct.store?.sellerProfile?.user?.qcuIdNumber})
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-bold uppercase text-slate-500 tracking-wider">Description</span>
              <p className="text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 whitespace-pre-wrap">
                {inspectProduct.description}
              </p>
            </div>
          </>
        )}
      </AdminModal>

      {/* Reject / Delete Reason Modal */}
      <AdminModal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        closeDisabled={Boolean(reasonModal && processingId === reasonModal.product.id)}
        maxWidth="max-w-md"
        titleId="product-reason-title"
        title={
          reasonModal?.mode === "DELETE"
            ? "Delete Product Listing"
            : "Reject / Take Down Product"
        }
        subtitle={reasonModal?.product?.name || ""}
        footer={
          reasonModal && (
            <>
              <button
                type="button"
                disabled={processingId === reasonModal.product.id}
                onClick={() => setReasonModal(null)}
                className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="product-reason-form"
                disabled={processingId === reasonModal.product.id}
                className={`px-5 py-2 rounded-full text-xs font-extrabold text-white disabled:opacity-50 ${
                  reasonModal.mode === "DELETE"
                    ? "bg-rose-600 hover:bg-rose-500"
                    : "bg-amber-600 hover:bg-amber-500"
                }`}
              >
                {processingId === reasonModal.product.id
                  ? "Processing…"
                  : reasonModal.mode === "DELETE"
                  ? "Delete Product"
                  : "Confirm Rejection"}
              </button>
            </>
          )
        }
      >
        {reasonModal && (
          <>
            {reasonModal.mode === "DELETE" && (reasonModal.product._count?.orderItems ?? 0) > 0 && (
              <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/30 p-3 rounded-xl">
                This product has {reasonModal.product._count.orderItems} order record(s). Deleting it will immediately remove it from all buyer catalogs, carts, and active store listings while preserving historical order receipts.
              </p>
            )}

            <form id="product-reason-form" onSubmit={handleReasonSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="product-reason-input"
                  className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-1.5"
                >
                  Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="product-reason-input"
                  rows={3}
                  required
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Provide a clear explanation for the seller (min 5 characters)…"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder-slate-400 p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-rose-500"
                />
              </div>

              {formError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-red-950/40 border border-rose-200 dark:border-red-500/40 text-xs text-rose-700 dark:text-red-300">
                  {formError}
                </div>
              )}
            </form>
          </>
        )}
      </AdminModal>

      {/* Category CRUD Modal */}
      <AdminModal
        open={showCategoriesModal}
        onClose={() => {
          setShowCategoriesModal(false);
          setEditingCat(null);
        }}
        title="Manage Marketplace Categories"
        subtitle="Create, rename, or remove product categories"
        size="md"
        panelClassName="p-6 space-y-4"
      >
        <form onSubmit={handleCreateCategory} className="flex items-center gap-2">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="New category name (min 3 chars)…"
            aria-label="New category name"
            className="flex-1 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder-slate-400 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
          />
          <button
            type="submit"
            disabled={catBusy}
            className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-xs font-extrabold text-white dark:text-slate-950 disabled:opacity-50"
          >
            Add
          </button>
        </form>

        {loadingCategories ? (
          <p className="py-4 text-center text-xs text-slate-500">Loading categories…</p>
        ) : categories.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">No categories found.</p>
        ) : (
          <ul className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
            {categories.map((cat) => {
              const isEditing = editingCat?.id === cat.id;
              return (
                <li key={cat.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        value={editingCat.name}
                        onChange={(e) => setEditingCat({ id: cat.id, name: e.target.value })}
                        className="flex-1 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
                      />
                      <button
                        type="button"
                        disabled={catBusy}
                        onClick={() => handleSaveCategory(cat.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCat(null)}
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">{cat.name}</p>
                        <p className="text-[10px] font-mono text-slate-400 truncate">{cat.slug}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit ${cat.name}`}
                          onClick={() => setEditingCat({ id: cat.id, name: cat.name })}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={catBusy}
                          aria-label={`Delete ${cat.name}`}
                          onClick={() => handleDeleteCategory(cat)}
                          className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </AdminModal>
    </div>
  );
}
