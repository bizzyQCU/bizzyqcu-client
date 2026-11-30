import React, { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  AlertTriangle,
  Package,
  CheckCircle2,
  Clock,
  Check,
  RotateCw,
} from "lucide-react";
import { SkeletonGrid } from "../../../../../components/Skeleton.jsx";
import EmptyState from "../../../../../components/EmptyState.jsx";
import { resolveMediaUrl } from "../../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../../lib/productPlaceholder.js";
import ProductDetailsModal from "./ProductDetailsModal";
import { useSellerBrand } from "../../../shared/SellerBrandContext.jsx";
import ConfirmDialog from "../../../../orders/components/Dialogs/ConfirmDialog.jsx";
import ModalShell from "../../../../orders/components/Dialogs/ModalShell.jsx";
import {
  ActiveFilterChips,
  FilterBar,
  FilterMenu,
  PriceRangeControl,
} from "../../../../../components/filters";
import {
  getCategoryOptionValue,
  isPerishableProduct,
  PERISHABLE_BADGE_LABEL,
  resolveProductCategoryName,
} from "../../../../../lib/categories.js";

const APPROVAL_OPTIONS = [
  { value: "APPROVED", label: "Approved / Verified" },
  { value: "PENDING", label: "Pending Approval" },
  { value: "REJECTED", label: "Rejected" },
];

const AVAILABILITY_OPTIONS = [
  { value: "AVAILABLE", label: "Available" },
  { value: "UNAVAILABLE", label: "Unavailable / Paused" },
];

const STOCK_LEVEL_OPTIONS = [
  { value: "IN_STOCK", label: "In Stock (6+)" },
  { value: "LOW_STOCK", label: "Low Stock (1–5)" },
  { value: "OUT_OF_STOCK", label: "Out of Stock (0)" },
];

const PRODUCT_SORT_OPTIONS = [
  { value: "newest", label: "Newest to Oldest" },
  { value: "oldest", label: "Oldest to Newest" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "stock_asc", label: "Stock: Low to High" },
  { value: "stock_desc", label: "Stock: High to Low" },
];

// Helper for subtle stock level indicators and effects
const getStockDetails = (quantity) => {
  const qty = Number(quantity) || 0;
  if (qty <= 0) {
    return {
      status: "OUT_OF_STOCK",
      label: "Out of Stock",
      dotClass: "bg-rose-500",
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200/80",
      cardBorder: "border-slate-200 hover:border-rose-300",
    };
  }
  if (qty <= 5) {
    return {
      status: "LOW_STOCK",
      label: "Low Stock",
      dotClass: "bg-amber-500",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
      cardBorder: "border-slate-200 hover:border-amber-300",
    };
  }
  return {
    status: "IN_STOCK",
    label: "In Stock",
    dotClass: "bg-emerald-500",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    cardBorder: "border-slate-200 hover:border-sky-300",
  };
};

export default function ProductList({
  paginatedProducts = [],
  totalItems = 0,
  currentPage = 1,
  totalPages = 1,
  startIndex = 0,
  endIndex = 0,
  onPageChange,

  // Metrics
  metrics = { total: 0, active: 0, pending: 0, stockAlerts: 0 },

  // Search
  searchTerm = "",
  setSearchTerm,

  // Filter
  appliedFilters = {
    categories: [],
    approvalStatuses: [],
    availabilities: [],
    stockLevels: [],
  },
  activeFiltersCount = 0,
  applyFilters,
  clearAllFilters,

  // Sorting
  sortBy = "newest",
  setSortBy,

  // Actions
  onAddProduct,
  onEditProduct,
  deleteProduct,
  onToggleAvailability,

  // Backend Integration Props
  categories = [],
  loading = false,
  error = null,
  onRefresh,
}) {
  const [imageErrors, setImageErrors] = useState({});
  const [deletingProduct, setDeletingProduct] = useState(null);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [selectedProductDetails, setSelectedProductDetails] = useState(null);

  // Local state for filter modal before applying
  const brand = useSellerBrand();
  const [draftFilters, setDraftFilters] = useState(appliedFilters);

  // Sync draft filters when modal opens
  useEffect(() => {
    if (isFilterModalOpen) {
      setDraftFilters(appliedFilters);
    }
  }, [isFilterModalOpen, appliedFilters]);

  const handleImageError = (id) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  const handleConfirmDelete = async () => {
    if (deletingProduct) {
      const targetId = deletingProduct.id;
      setDeletingProduct(null);
      try {
        await deleteProduct(targetId);
      } catch {
        // Error toast already triggered in useProducts
      }
    }
  };

  // Toggle selection within draft filters
  const toggleFilter = (group, value) => {
    setDraftFilters((prev) => {
      const current = prev[group] || [];
      const exists = current.includes(value);
      const next = exists
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [group]: next };
    });
  };

  const handleApplyFilterModal = () => {
    applyFilters(draftFilters);
    setIsFilterModalOpen(false);
  };

  const handleClearAllModal = () => {
    const emptyFilters = {
      categories: [],
      approvalStatuses: [],
      availabilities: [],
      stockLevels: [],
      minPrice: "",
      maxPrice: "",
    };
    setDraftFilters(emptyFilters);
    applyFilters(emptyFilters);
    setIsFilterModalOpen(false);
  };

  const categoryMenuOptions = useMemo(
    () =>
      (categories || []).map((cat) => ({
        value: getCategoryOptionValue(cat),
        label: cat.name,
      })),
    [categories]
  );

  const activeChips = useMemo(() => {
    const chips = [];
    if (searchTerm && searchTerm.trim()) {
      chips.push({
        key: "search",
        label: `Search: "${searchTerm.trim()}"`,
        onRemove: () => setSearchTerm(""),
      });
    }
    (appliedFilters.categories || []).forEach((catVal) => {
      const match = categoryMenuOptions.find((o) => String(o.value) === String(catVal));
      chips.push({
        key: `cat-${catVal}`,
        label: `Category: ${match?.label || catVal}`,
        onRemove: () =>
          applyFilters({
            ...appliedFilters,
            categories: appliedFilters.categories.filter((c) => c !== catVal),
          }),
      });
    });
    (appliedFilters.approvalStatuses || []).forEach((st) => {
      const label = APPROVAL_OPTIONS.find((o) => o.value === st)?.label || st;
      chips.push({
        key: `st-${st}`,
        label: `Approval: ${label}`,
        onRemove: () =>
          applyFilters({
            ...appliedFilters,
            approvalStatuses: appliedFilters.approvalStatuses.filter((v) => v !== st),
          }),
      });
    });
    (appliedFilters.availabilities || []).forEach((av) => {
      const label = AVAILABILITY_OPTIONS.find((o) => o.value === av)?.label || av;
      chips.push({
        key: `av-${av}`,
        label: `Availability: ${label}`,
        onRemove: () =>
          applyFilters({
            ...appliedFilters,
            availabilities: appliedFilters.availabilities.filter((v) => v !== av),
          }),
      });
    });
    (appliedFilters.stockLevels || []).forEach((sl) => {
      const label = STOCK_LEVEL_OPTIONS.find((o) => o.value === sl)?.label || sl;
      chips.push({
        key: `sl-${sl}`,
        label: `Stock: ${label}`,
        onRemove: () =>
          applyFilters({
            ...appliedFilters,
            stockLevels: appliedFilters.stockLevels.filter((v) => v !== sl),
          }),
      });
    });
    if (appliedFilters.minPrice || appliedFilters.maxPrice) {
      const priceLabel =
        appliedFilters.minPrice && appliedFilters.maxPrice
          ? `₱${appliedFilters.minPrice} – ₱${appliedFilters.maxPrice}`
          : appliedFilters.minPrice
            ? `₱${appliedFilters.minPrice}+`
            : `Up to ₱${appliedFilters.maxPrice}`;
      chips.push({
        key: "price",
        label: `Price: ${priceLabel}`,
        onRemove: () =>
          applyFilters({
            ...appliedFilters,
            minPrice: "",
            maxPrice: "",
          }),
      });
    }
    return chips;
  }, [searchTerm, setSearchTerm, appliedFilters, applyFilters, categoryMenuOptions]);

  return (
    <div className="space-y-6">
      {/* ================= 1. HEADING & ADD PRODUCT ACTION ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Products
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {brand.productsSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50"
            >
              <RotateCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          )}
          <button
            type="button"
            onClick={onAddProduct}
            className="flex items-center space-x-2 px-4 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold rounded-lg shadow-sm transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* ================= 2. FOUR OVERVIEW CARDS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Products */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm font-medium text-slate-600">
              Total Products
            </span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900">{metrics.total}</div>
          <p className="text-xs text-slate-500 mt-1">{brand.totalListingsCaption}</p>
        </div>

        {/* Active for Sale */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm font-medium text-slate-600">
              Active for Sale
            </span>
            <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#0284C7] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-[#0284C7]">{metrics.active}</div>
          <p className="text-xs text-slate-500 mt-1">Available for campus buyers</p>
        </div>

        {/* Pending Approval */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm font-medium text-slate-600">
              Pending Approval
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-amber-600">{metrics.pending}</div>
          <p className="text-xs text-slate-500 mt-1">Awaiting admin review</p>
        </div>

        {/* Stock Alerts */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs sm:text-sm font-medium text-slate-600">
              Stock Alerts
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-rose-600">{metrics.stockAlerts}</div>
          <p className="text-xs text-slate-500 mt-1">Low stock or out of stock</p>
        </div>
      </div>

      {/* ================= 3. SEARCH, FILTER, AND SORTING TOOLBAR ================= */}
      <FilterBar
        searchValue={searchTerm}
        onSearchChange={setSearchTerm}
        onClearSearch={() => setSearchTerm("")}
        searchPlaceholder="Search products by name, description, or category..."
        searchLabel="Search seller products"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort seller products"
            value={sortBy}
            options={PRODUCT_SORT_OPTIONS}
            onChange={setSortBy}
            align="right"
          />
        }
        rightActions={
          <button
            type="button"
            onClick={() => setIsFilterModalOpen(true)}
            className={`h-10 inline-flex items-center justify-center gap-2 px-3.5 border rounded-xl text-xs font-bold transition-colors shrink-0 ${
              activeFiltersCount > 0
                ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1]"
                : "border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>All Filters</span>
            {activeFiltersCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#0284C7] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {activeFiltersCount}
              </span>
            )}
          </button>
        }
      >
        <FilterMenu
          multiple
          label="Category"
          ariaLabel="Filter by product category"
          value={appliedFilters.categories}
          options={categoryMenuOptions}
          onChange={(categories) => applyFilters({ ...appliedFilters, categories })}
        />

        <FilterMenu
          multiple
          label="Approval"
          ariaLabel="Filter by approval status"
          value={appliedFilters.approvalStatuses}
          options={APPROVAL_OPTIONS}
          onChange={(approvalStatuses) => applyFilters({ ...appliedFilters, approvalStatuses })}
        />

        <FilterMenu
          multiple
          label="Availability"
          ariaLabel="Filter by product availability"
          value={appliedFilters.availabilities}
          options={AVAILABILITY_OPTIONS}
          onChange={(availabilities) => applyFilters({ ...appliedFilters, availabilities })}
        />

        <FilterMenu
          multiple
          label="Stock Level"
          ariaLabel="Filter by stock level"
          value={appliedFilters.stockLevels}
          options={STOCK_LEVEL_OPTIONS}
          onChange={(stockLevels) => applyFilters({ ...appliedFilters, stockLevels })}
        />

        <PriceRangeControl
          minPrice={appliedFilters.minPrice || ""}
          maxPrice={appliedFilters.maxPrice || ""}
          onApply={({ minPrice, maxPrice }) =>
            applyFilters({ ...appliedFilters, minPrice, maxPrice })
          }
        />
      </FilterBar>

      <ActiveFilterChips
        chips={activeChips}
        totalCount={loading ? undefined : totalItems}
        resultLabel={totalItems === 1 ? "product" : "products"}
        onClearAll={clearAllFilters}
      />

      {/* Backend Error Banner with Retry */}
      {error && !loading && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between text-sm shadow-xs">
          <div className="flex items-center space-x-2 text-rose-800">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Loading State Skeleton */}
      {loading && <SkeletonGrid count={6} />}

      {/* ================= 4. EMPTY STATE ================= */}
      {!loading && paginatedProducts.length === 0 && (
        <EmptyState
          variant="products"
          title={searchTerm || activeFiltersCount > 0 ? "No products found" : "No products listed yet"}
          description={
            searchTerm || activeFiltersCount > 0
              ? "No products match your current search, filter selections, or sorting criteria."
              : brand.emptyProductsDesc
          }
          action={
            searchTerm || activeFiltersCount > 0 ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center space-x-1.5 px-4 py-2 border border-slate-300 rounded-lg bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 shadow-sm transition-colors"
              >
                <X className="w-4 h-4" />
                <span>Reset Search &amp; Filters</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddProduct}
                className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Your First Product</span>
              </button>
            )
          }
        />
      )}

      {/* ================= 5. RESPONSIVE PRODUCT CARD GRID ================= */}
      {/* 3 cols desktop (lg:grid-cols-3), 2 cols tablet (md:grid-cols-2), 1 col mobile */}
      {!loading && paginatedProducts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginatedProducts.map((product) => {
            const rawUrl = product.imageUrls?.[0];
            const resolvedUrl =
              !imageErrors[product.id] && rawUrl
                ? resolveMediaUrl(rawUrl) || rawUrl
                : makeProductSvg(product.name, "#0F2756", "#0284C7");
            const stockDetails = getStockDetails(product.stockQuantity);

            return (
              <article
                key={product.id}
                className={`product-card bg-white rounded-2xl border ${stockDetails.cardBorder} p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-full`}
              >
                <button
                  type="button"
                  aria-label={`View details for ${product.name}`}
                  onClick={() => setSelectedProductDetails(product)}
                  className="text-left flex-1 flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 rounded-xl"
                >
                {/* Product Image Container with Overlay Badges */}
                <div className="relative w-full aspect-[4/3] rounded-xl bg-slate-50 overflow-hidden flex items-center justify-center border border-slate-100">
                  {/* Availability Badge (Upper-Left) */}
                  <div className="absolute top-2.5 left-2.5 z-10">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                        product.isAvailable
                          ? "bg-sky-100 text-sky-600"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {product.isAvailable ? "AVAILABLE" : "UNAVAILABLE"}
                    </span>
                  </div>

                  {/* Approval Status Badge (Upper-Right) */}
                  <div className="absolute top-2.5 right-2.5 z-10">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase border ${
                        product.approvalStatus === "APPROVED" ||
                        product.approvalStatus === "VERIFIED"
                          ? "bg-white text-sky-600 border-sky-200 shadow-xs"
                          : product.approvalStatus === "PENDING"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {product.approvalStatus === "APPROVED" ||
                      product.approvalStatus === "VERIFIED"
                        ? "APPROVED"
                        : product.approvalStatus === "PENDING"
                        ? "PENDING"
                        : "REJECTED"}
                    </span>
                  </div>

                  {/* Image with branded SVG fallback */}
                  <img
                    src={resolvedUrl}
                    alt={product.name}
                    onError={() => handleImageError(product.id)}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Card Content Details */}
                <div className="flex-1 flex flex-col justify-between mt-3">
                  <div>
                    {/* Category Pill */}
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className="inline-block text-[10px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md">
                        {resolveProductCategoryName(product, "Campus Item")}
                      </span>
                      {isPerishableProduct(product) && (
                        <span className="inline-block text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                          {PERISHABLE_BADGE_LABEL}
                        </span>
                      )}
                    </div>

                    {/* Product Name */}
                    <h3
                      className="font-bold text-slate-900 text-base leading-snug line-clamp-1"
                      title={product.name}
                    >
                      {product.name}
                    </h3>

                    {/* Short Description */}
                    <p
                      className="text-xs text-slate-500 line-clamp-2 mt-1 leading-relaxed"
                      title={product.description}
                    >
                      {product.description}
                    </p>
                  </div>

                  {/* Unit Price & Stock Row with subtle stock indicator */}
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100/70">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Price
                      </span>
                      <span className="text-lg font-bold text-slate-900 leading-tight">
                        ₱{Number(product.price).toFixed(2)}
                      </span>
                    </div>

                    <div className="flex flex-col items-end">
                      <span
                        className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${stockDetails.badgeClass} transition-colors`}
                        title={`${stockDetails.label}: ${product.stockQuantity} units`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${stockDetails.dotClass}`} />
                        <span>{stockDetails.label}</span>
                        <span className="font-normal text-[10px] text-slate-500 ml-0.5">
                          ({product.stockQuantity})
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
                </button>

                {/* Edit, Availability Toggle & Delete Action Buttons */}
                <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onEditProduct(product)}
                    className="flex items-center justify-center space-x-1 py-2 px-2 border border-sky-300 rounded-lg text-sky-600 text-xs font-semibold hover:bg-sky-50 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    <span>Edit</span>
                  </button>
                  {onToggleAvailability && (
                    <button
                      type="button"
                      onClick={() => onToggleAvailability(product.id, !product.isAvailable)}
                      className={`flex items-center justify-center py-2 px-2 border rounded-lg text-xs font-semibold transition-colors ${
                        product.isAvailable
                          ? "border-amber-300 text-amber-700 hover:bg-amber-50"
                          : "border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                      }`}
                    >
                      <span>{product.isAvailable ? "Pause" : "Activate"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeletingProduct(product)}
                    className="flex items-center justify-center space-x-1 py-2 px-2 border border-rose-300 rounded-lg text-rose-600 text-xs font-semibold hover:bg-rose-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span>Delete</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ================= 6. DYNAMIC PAGINATION ================= */}
      {totalItems > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <span className="text-xs sm:text-sm text-slate-500">
            Showing <strong className="text-slate-800">{startIndex + 1}–{endIndex}</strong> of{" "}
            <strong className="text-slate-800">{totalItems}</strong> products
          </span>

          <div className="flex items-center space-x-1">
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              title="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => onPageChange(pageNum)}
                className={`w-9 h-9 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                  pageNum === currentPage
                    ? "bg-[#0284C7] text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 border border-transparent"
                }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              title="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ================= 7. FILTER PRODUCTS MODAL ================= */}
      <ModalShell
        open={Boolean(isFilterModalOpen)}
        onClose={() => setIsFilterModalOpen(false)}
        label="Filter Products"
        overlayClassName="bg-slate-900/50 backdrop-blur-sm"
        panelClassName="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
      >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <SlidersHorizontal className="w-5 h-5 text-[#0284C7]" />
                <h3 className="text-lg font-bold text-slate-900">Filter Products</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                aria-label="Close filter modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body: Filter Groups */}
            <div className="px-6 py-5 overflow-y-auto space-y-6 flex-1 text-sm">
              {/* Group 1: PRODUCT CATEGORY */}
              <div>
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Product Category
                </span>
                <div className="space-y-2">
                  {categories && categories.length > 0 ? (
                    categories.map((cat) => {
                      const catValue = getCategoryOptionValue(cat);
                      const isSelected = draftFilters.categories.includes(catValue);
                      return (
                        <label
                          key={catValue}
                          className="flex items-center space-x-3 cursor-pointer text-slate-700 hover:text-slate-900"
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleFilter("categories", catValue)}
                            className="w-4 h-4 rounded border-slate-300 text-[#0284C7] focus:ring-sky-500 cursor-pointer"
                          />
                          <span>{cat.name}</span>
                        </label>
                      );
                    })
                  ) : (
                    <p className="text-xs text-slate-400">No categories loaded yet.</p>
                  )}
                </div>
              </div>

              {/* Group 2: APPROVAL STATUS */}
              <div className="border-t border-slate-100 pt-4">
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Approval Status
                </span>
                <div className="space-y-2">
                  {[
                    { key: "APPROVED", label: "Approved / Verified" },
                    { key: "PENDING", label: "Pending Approval" },
                    { key: "REJECTED", label: "Rejected" },
                  ].map((status) => {
                    const isSelected = draftFilters.approvalStatuses.includes(status.key);
                    return (
                      <label
                        key={status.key}
                        className="flex items-center space-x-3 cursor-pointer text-slate-700 hover:text-slate-900"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleFilter("approvalStatuses", status.key)}
                          className="w-4 h-4 rounded border-slate-300 text-[#0284C7] focus:ring-sky-500 cursor-pointer"
                        />
                        <span>{status.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Group 3: AVAILABILITY */}
              <div className="border-t border-slate-100 pt-4">
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Availability
                </span>
                <div className="space-y-2">
                  {[
                    { key: "AVAILABLE", label: "Available" },
                    { key: "UNAVAILABLE", label: "Unavailable / Paused" },
                  ].map((avail) => {
                    const isSelected = draftFilters.availabilities.includes(avail.key);
                    return (
                      <label
                        key={avail.key}
                        className="flex items-center space-x-3 cursor-pointer text-slate-700 hover:text-slate-900"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleFilter("availabilities", avail.key)}
                          className="w-4 h-4 rounded border-slate-300 text-[#0284C7] focus:ring-sky-500 cursor-pointer"
                        />
                        <span>{avail.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Group 4: STOCK LEVEL */}
              <div className="border-t border-slate-100 pt-4">
                <span className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Stock Level
                </span>
                <div className="space-y-2">
                  {[
                    { key: "IN_STOCK", label: "In Stock" },
                    { key: "LOW_STOCK", label: "Low Stock" },
                    { key: "OUT_OF_STOCK", label: "Out of Stock" },
                  ].map((stock) => {
                    const isSelected = draftFilters.stockLevels.includes(stock.key);
                    return (
                      <label
                        key={stock.key}
                        className="flex items-center space-x-3 cursor-pointer text-slate-700 hover:text-slate-900"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleFilter("stockLevels", stock.key)}
                          className="w-4 h-4 rounded border-slate-300 text-[#0284C7] focus:ring-sky-500 cursor-pointer"
                        />
                        <span>{stock.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Actions: Clear all, Cancel, Apply Filters */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <button
                type="button"
                onClick={handleClearAllModal}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors"
              >
                Clear all
              </button>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setIsFilterModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleApplyFilterModal}
                  className="px-5 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-lg text-sm font-semibold shadow-sm transition-colors"
                >
                  Apply Filters
                </button>
              </div>
            </div>
      </ModalShell>

      {/* ================= 8. DELETE CONFIRMATION MODAL ================= */}
      <ConfirmDialog
        open={Boolean(deletingProduct)}
        title={deletingProduct ? `Delete "${deletingProduct.name}"?` : "Delete product?"}
        message={brand.deleteCatalogNote}
        confirmLabel="Delete Product"
        tone="danger"
        icon="trash"
        onCancel={() => setDeletingProduct(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* ================= 9. PRODUCT DETAILS MODAL ================= */}
      {selectedProductDetails && (
        <ProductDetailsModal
          product={selectedProductDetails}
          onClose={() => setSelectedProductDetails(null)}
          onEditProduct={(productToEdit) => {
            setSelectedProductDetails(null);
            onEditProduct(productToEdit);
          }}
          onToggleAvailability={onToggleAvailability}
        />
      )}
    </div>
  );
}
