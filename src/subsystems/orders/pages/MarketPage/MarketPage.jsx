import useIsMobile from "../../../../hooks/useIsMobile.js";
import MB_MarketPage from "../MobileUI/MB_MarketPage.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import { useToast } from "../../../../components/toast";
import { useAuth } from "../../../../hooks/useAuth";
import { useCart } from "../../../../lib/CartContext.jsx";
import { flyToCart } from "../../../../lib/flyToCart.js";
import { PRODUCT_SORT } from "../../../../lib/constants.js";
import { getProducts } from "../../../marketplace/api.js";
import apiClient, { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../lib/productPlaceholder.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { useFilterParams } from "../../../../hooks/useFilterParams.js";
import {
  buildMarketplaceCategoryOptions,
  isPerishableProduct,
  PERISHABLE_BADGE_LABEL,
  resolveProductCategoryName,
} from "../../../../lib/categories.js";
import { ActiveFilterChips, FilterBar, FilterMenu, PriceRangeControl } from "../../../../components/filters";
import Lightbox from "../../components/MarketPage/Lightbox.jsx";
import ProductDetailModal from "../../components/MarketPage/ProductDetailModal.jsx";
import { buildBuyNowCheckoutState, clampPurchaseQuantity } from "../../components/MarketPage/marketplaceHelpers.js";
import { galleryFor } from "../../components/MarketPage/ProductArt.jsx";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent Seller",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];
const SORT_OPTIONS = [
  { value: PRODUCT_SORT.NEWEST, label: "Newest" },
  { value: PRODUCT_SORT.PRICE_ASC, label: "Price: Low to High" },
  { value: PRODUCT_SORT.PRICE_DESC, label: "Price: High to Low" },
  { value: PRODUCT_SORT.NAME_ASC, label: "Name A–Z" },
];
const MARKET_FILTER_DEFAULTS = {
  search: "",
  category: "",
  sellerType: "",
  minPrice: "",
  maxPrice: "",
  openOnly: false,
  paymongoVerified: false,
  sort: PRODUCT_SORT.NEWEST,
  page: 1,
};
const PAGE_SIZE = 12;

function ProductImage({ product, onOpenGallery }) {
  const images = useMemo(
    () =>
      Array.isArray(product.imageUrls)
        ? product.imageUrls.map((u) => resolveMediaUrl(u) || u).filter(Boolean)
        : [],
    [product.imageUrls]
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedMap, setFailedMap] = useState({});

  useEffect(() => {
    setActiveIndex(0);
    setFailedMap({});
  }, [product.id]);

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;
  const currentUrl = images[safeIndex];
  const src =
    currentUrl && !failedMap[safeIndex]
      ? currentUrl
      : makeProductSvg(product.name, "#0F2756", "#0284C7");

  const stepImage = (e, delta) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + delta + images.length) % images.length);
  };

  return (
    <div>
      <div className="relative block h-44 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <img
          src={src}
          alt={product.name}
          onError={() => setFailedMap((prev) => ({ ...prev, [safeIndex]: true }))}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label={`Previous photo of ${product.name}`}
              onClick={(e) => stepImage(e, -1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/65 text-white opacity-90 shadow-sm transition hover:bg-slate-900/85"
            >
              <Icon name="chevronLeft" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`Next photo of ${product.name}`}
              onClick={(e) => stepImage(e, 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/65 text-white opacity-90 shadow-sm transition hover:bg-slate-900/85"
            >
              <Icon name="chevronRight" className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label={`View all ${images.length} photos of ${product.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onOpenGallery?.(product, safeIndex);
              }}
              className="absolute bottom-2 right-2 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm transition hover:bg-slate-900"
            >
              {safeIndex + 1}/{images.length}
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-2.5 py-2">
          {images.map((url, idx) => {
            const isSelected = idx === safeIndex;
            const thumbSrc = failedMap[idx]
              ? makeProductSvg(product.name, "#0F2756", "#0284C7")
              : url;
            return (
              <button
                key={`${product.id}-thumb-${idx}`}
                type="button"
                aria-label={`View photo ${idx + 1} of ${product.name}`}
                aria-pressed={isSelected}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isSelected) {
                    onOpenGallery?.(product, idx);
                  } else {
                    setActiveIndex(idx);
                  }
                }}
                className={`h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                  isSelected
                    ? "border-[#0284C7] dark:border-amber-400 shadow-sm"
                    : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <img
                  src={thumbSrc}
                  alt={`${product.name} photo ${idx + 1}`}
                  onError={() => setFailedMap((prev) => ({ ...prev, [idx]: true }))}
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

async function fetchCategories() {
  const res = await apiClient.get("/marketplace/categories");
  return res.data;
}

function MarketDesktop() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated, isAdmin } = useAuth();
  const { add } = useCart();

  const {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    setFilters,
    resetFilters,
  } = useFilterParams(MARKET_FILTER_DEFAULTS);

  const [products, setProducts] = useState([]);
  const [paginationMeta, setPaginationMeta] = useState({ total: 0, totalPages: 1 });
  const [categories, setCategories] = useState(() => buildMarketplaceCategoryOptions());
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [zoomState, setZoomState] = useState(null);

  const activeProduct = useMemo(
    () =>
      selectedProduct
        ? products.find((item) => item.id === selectedProduct.id) || selectedProduct
        : null,
    [products, selectedProduct]
  );

  useEffect(() => {
    fetchCategories()
      .then((data) => {
        const list = data?.data ?? [];
        setCategories(buildMarketplaceCategoryOptions(list));
      })
      .catch(() => {})
      .finally(() => setCategoriesLoaded(true));
  }, []);

  const activeCategoryObj = useMemo(() => {
    if (!values.category) return null;
    const lower = values.category.toLowerCase();
    return (
      categories.find(
        (c) => !c.isAll && c.id && (c.name.toLowerCase() === lower || c.slug?.toLowerCase() === lower)
      ) || null
    );
  }, [categories, values.category]);

  const loadProducts = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (values.category && !categoriesLoaded) return;
      if (!silent && !background) setLoading(true);

      const filters = {
        page: values.page,
        limit: PAGE_SIZE,
        sort: values.sort,
      };
      if (values.search) filters.search = values.search;
      if (activeCategoryObj?.id) filters.categoryId = activeCategoryObj.id;
      if (values.sellerType) filters.sellerType = values.sellerType;
      if (values.minPrice !== "") filters.minPrice = values.minPrice;
      if (values.maxPrice !== "") filters.maxPrice = values.maxPrice;
      if (values.openOnly) filters.openOnly = "true";
      if (values.paymongoVerified) filters.paymongoVerified = "true";

      try {
        const data = await getProducts(filters);
        const rawItems = Array.isArray(data?.items) ? data.items : [];
        const serverPag = data?.pagination || {};

        let approved = rawItems.filter((p) => {
          if (p.approvalStatus && p.approvalStatus !== "VERIFIED") return false;
          if (p.isAvailable === false) return false;
          if (typeof p.stockQuantity === "number" && p.stockQuantity <= 0) return false;
          return true;
        });

        if (values.category && !activeCategoryObj?.id) {
          const catLower = values.category.toLowerCase();
          approved = approved.filter((p) => {
            const name = resolveProductCategoryName(p, "");
            return name.toLowerCase().includes(catLower);
          });
          setProducts(approved);
          setPaginationMeta({
            total: approved.length,
            totalPages: 1,
          });
        } else {
          setProducts(approved);
          setPaginationMeta({
            total: Number(serverPag.total ?? approved.length),
            totalPages: Math.max(1, Number(serverPag.totalPages ?? 1)),
          });
        }
      } catch (err) {
        if (!background) {
          setProducts([]);
          setPaginationMeta({ total: 0, totalPages: 1 });
          toast.error(getErrorMessage(err, "Could not load marketplace products."));
        }
      } finally {
        if (!background) {
          setLoading(false);
        }
      }
    },
    [
      values.page,
      values.sort,
      values.search,
      values.category,
      values.sellerType,
      values.minPrice,
      values.maxPrice,
      values.openOnly,
      values.paymongoVerified,
      categoriesLoaded,
      activeCategoryObj,
      toast,
    ]
  );

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useLiveSync(
    () => loadProducts({ silent: true, background: true }),
    { topics: ["products", "verifications", "orders"], intervalMs: 8000 }
  );

  const handleCategoryClick = (cat) => {
    setFilter("category", cat.isAll ? "" : cat.name);
  };

  const activeChips = useMemo(() => {
    const list = [];
    if (values.search) {
      list.push({ key: "search", label: `Search: "${values.search}"`, onRemove: clearSearch });
    }
    if (values.category) {
      list.push({
        key: "category",
        label: `Category: ${values.category}`,
        onRemove: () => setFilter("category", ""),
      });
    }
    if (values.sellerType) {
      list.push({
        key: "sellerType",
        label: `Seller: ${SELLER_TYPE_LABELS[values.sellerType] || values.sellerType}`,
        onRemove: () => setFilter("sellerType", ""),
      });
    }
    if (values.minPrice !== "" || values.maxPrice !== "") {
      const priceLabel =
        values.minPrice !== "" && values.maxPrice !== ""
          ? `Price: ₱${values.minPrice} – ₱${values.maxPrice}`
          : values.minPrice !== ""
            ? `Price: ₱${values.minPrice}+`
            : `Price: Up to ₱${values.maxPrice}`;
      list.push({
        key: "price",
        label: priceLabel,
        onRemove: () => setFilters({ minPrice: "", maxPrice: "" }),
      });
    }
    if (values.openOnly) {
      list.push({
        key: "openOnly",
        label: "Open Stores Only",
        onRemove: () => setFilter("openOnly", false),
      });
    }
    if (values.paymongoVerified) {
      list.push({
        key: "paymongoVerified",
        label: "GCash Verified",
        onRemove: () => setFilter("paymongoVerified", false),
      });
    }
    return list;
  }, [values, clearSearch, setFilter, setFilters]);

  const handleAddToCart = async (product, event, quantity = 1) => {
    if (!isAuthenticated) {
      setSelectedProduct(null);
      toast.info("Please sign in to add items to your cart.");
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }

    if (product.store?.isOpen === false) {
      toast.warning(`${product.store?.name || "This store"} is currently closed.`);
      return;
    }

    const qty = clampPurchaseQuantity(quantity, product.stockQuantity);
    if (qty <= 0) {
      toast.warning(`${product.name} is currently out of stock.`);
      return;
    }

    const triggerEl = event?.currentTarget;
    setAddingId(product.id);
    try {
      const ok = await add({
        id: product.id,
        productId: product.id,
        storeId: product.storeId || product.store?.id,
        storeName: product.store?.name || "Campus Store",
        seller: product.store?.name || "Campus Store",
        storeOpen: product.store?.isOpen !== false,
        storeVerified:
          !product.store?.approvalStatus || product.store.approvalStatus === "VERIFIED",
        isAvailable: product.isAvailable !== false,
        name: product.name,
        price: Number(product.price) || 0,
        imageUrls: product.imageUrls || [],
        stockQuantity: product.stockQuantity,
        qty,
      });
      if (ok) {
        if (triggerEl) flyToCart(triggerEl);
        toast.success(`Added ${qty > 1 ? `${qty} × ` : ""}${product.name} to cart.`);
      }
    } finally {
      setAddingId(null);
    }
  };

  const handleOpenProduct = (product) => {
    if (typeof window !== "undefined" && window.getSelection?.()?.toString()) return;
    setSelectedProduct(product);
  };

  const handleProductCheckout = (product, quantity = 1) => {
    if (addingId === product.id) return;

    if (!isAuthenticated) {
      setSelectedProduct(null);
      toast.info("Please sign in to proceed to checkout.");
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }

    if (product.store?.isOpen === false) {
      toast.warning(`${product.store?.name || "This store"} is currently closed.`);
      return;
    }

    if (typeof product.stockQuantity === "number" && product.stockQuantity <= 0) {
      toast.warning(`${product.name} is currently out of stock.`);
      return;
    }

    setSelectedProduct(null);
    navigate("/checkout", {
      state: buildBuyNowCheckoutState(product, {
        quantity,
        from: location.pathname + location.search,
      }),
    });
  };

  const totalPages = paginationMeta.totalPages;
  const totalItems = paginationMeta.total;
  const paginatedProducts = products;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Marketplace
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Browse admin-approved products from verified QCU campus sellers
          </p>
        </div>
      </div>

      <FilterBar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        onClearSearch={clearSearch}
        searchPlaceholder="Search approved products, categories, or stores..."
        searchLabel="Search marketplace products"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort marketplace products"
            value={values.sort}
            options={SORT_OPTIONS}
            onChange={(nextSort) => setFilter("sort", nextSort)}
            align="right"
          />
        }
      >
        <FilterMenu
          label="Seller Type"
          ariaLabel="Filter by seller type"
          value={values.sellerType}
          options={[
            { value: "", label: "All Seller Types" },
            ...SELLER_TYPE_ENUMS.map((enumVal) => ({
              value: enumVal,
              label: SELLER_TYPE_LABELS[enumVal],
            })),
          ]}
          onChange={(val) => setFilter("sellerType", val)}
        />

        <PriceRangeControl
          minPrice={values.minPrice}
          maxPrice={values.maxPrice}
          onApply={({ minPrice, maxPrice }) => setFilters({ minPrice, maxPrice })}
        />

        <button
          type="button"
          aria-pressed={Boolean(values.openOnly)}
          onClick={() => setFilter("openOnly", !values.openOnly)}
          className={`h-10 inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
            values.openOnly
              ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          }`}
        >
          Open Stores Only
        </button>

        <button
          type="button"
          aria-pressed={Boolean(values.paymongoVerified)}
          onClick={() => setFilter("paymongoVerified", !values.paymongoVerified)}
          className={`h-10 inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
            values.paymongoVerified
              ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          }`}
        >
          GCash Verified
        </button>
      </FilterBar>

      {/* Category pills */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-4" role="group" aria-label="Product categories">
        {categories.map((c) => {
          const lowerSelected = String(values.category || "").toLowerCase();
          const selected = c.isAll
            ? !values.category
            : lowerSelected === c.name.toLowerCase() ||
              Boolean(c.slug && lowerSelected === c.slug.toLowerCase());
          return (
            <button
              key={c.id || c.slug || c.name}
              type="button"
              aria-pressed={Boolean(selected)}
              onClick={() => handleCategoryClick(c)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                selected
                  ? "bg-slate-900 text-white shadow-sm dark:bg-amber-400 dark:text-slate-950"
                  : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-sky-200 dark:hover:border-slate-700 hover:bg-sky-50 dark:hover:bg-slate-800"
              }`}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      {loading ? (
        <SkeletonGrid count={8} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
      ) : (
        <>
          <ActiveFilterChips
            chips={activeChips}
            totalCount={totalItems}
            resultLabel={totalItems === 1 ? "approved campus product" : "approved campus products"}
            onClearAll={resetFilters}
          />

          {products.length === 0 ? (
            <EmptyState
              variant="search"
              title="No approved products match those filters"
              description="Try clearing your search term or adjusting category, price, or store filters."
              action={
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 px-5 py-2 text-xs font-bold text-white dark:text-slate-950 shadow-sm transition"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {paginatedProducts.map((p) => {
                  const storeId = p.storeId || p.store?.id;
                  const storeName = p.store?.name || "Campus Store";
                  const categoryName = resolveProductCategoryName(p, "Campus Item");
                  const rawSellerType = p.store?.sellerProfile?.sellerType || p.store?.sellerType;
                  const sellerTypeLabel = SELLER_TYPE_LABELS[rawSellerType] || "";
                  const stockQty = Number(p.stockQuantity ?? 0);
                  const isStoreClosed = p.store?.isOpen === false;
                  const isBusy = addingId === p.id;

                  return (
                    <article
                      key={p.id}
                      tabIndex={0}
                      onClick={() => handleOpenProduct(p)}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          handleOpenProduct(p);
                        }
                      }}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:border-[#8ACFF8] dark:hover:border-amber-400/60 hover:shadow-[0_12px_24px_-4px_rgba(2,132,199,0.12)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
                    >
                      <div className="relative">
                        <ProductImage
                          product={p}
                          onOpenGallery={(prod, idx) =>
                            setZoomState({ product: prod, initialIndex: idx })
                          }
                        />
                        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-white/95 dark:bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 shadow-sm border border-slate-200/80 dark:border-slate-700">
                            {categoryName}
                          </span>
                          {isPerishableProduct(p) && (
                            <span
                              className="rounded-full bg-amber-50/95 dark:bg-amber-950/90 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300 shadow-sm border border-amber-200/90 dark:border-amber-800"
                              title="Perishable goods cannot be cancelled once ordered"
                            >
                              {PERISHABLE_BADGE_LABEL}
                            </span>
                          )}
                        </div>
                        <span
                          className={`pointer-events-none absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow-sm ${
                            isStoreClosed
                              ? "bg-slate-900/85 text-white"
                              : stockQty <= 5
                                ? "bg-amber-500 text-white"
                                : "bg-emerald-600/90 text-white"
                          }`}
                        >
                          {isStoreClosed
                            ? "Store Closed"
                            : stockQty <= 5
                              ? `${stockQty} left`
                              : `${stockQty} in stock`}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        <h2 className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-slate-100" title={p.name}>
                          {p.name}
                        </h2>
                        {p.reviewCount > 0 && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                            <Icon name="star" fill className="h-3.5 w-3.5 text-[#FFD444]" />
                            <span>{Number(p.averageRating || 0).toFixed(1)}</span>
                            <span className="font-normal text-slate-400 dark:text-slate-500">({p.reviewCount})</span>
                          </div>
                        )}
                        <p className="mt-1 line-clamp-2 min-h-[2rem] text-xs text-slate-500 dark:text-slate-400">
                          {p.description || "Verified campus marketplace item."}
                        </p>

                        <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                          {storeId ? (
                            <Link
                              to={`/stores/${storeId}`}
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex min-w-0 items-center gap-1 font-semibold text-[#0369A1] dark:text-sky-400 hover:underline"
                            >
                              <VerifiedSeal className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{storeName}</span>
                            </Link>
                          ) : (
                            <span className="inline-flex min-w-0 items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                              <VerifiedSeal className="h-3.5 w-3.5 shrink-0" />
                              <span className="truncate">{storeName}</span>
                            </span>
                          )}
                          {sellerTypeLabel && (
                            <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              {sellerTypeLabel}
                            </span>
                          )}
                        </div>

                        <div className="mt-auto pt-4">
                          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
                            <div className="text-base font-extrabold tabular-nums text-slate-900 dark:text-amber-300">
                              ₱{Number(p.price || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            {isAdmin ? (
                              <p className="mt-2 rounded-full border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3 py-1.5 text-center text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                                Admin view only
                              </p>
                            ) : (
                              <div className="mt-2.5 grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy || isStoreClosed || stockQty <= 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddToCart(p, e);
                                  }}
                                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-[11px] xl:text-xs font-bold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Icon name="cart" className="hidden xl:inline-block h-3.5 w-3.5 shrink-0" />
                                  <span>{isBusy ? "Adding…" : "Add to Cart"}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy || isStoreClosed || stockQty <= 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleProductCheckout(p, 1);
                                  }}
                                  className="inline-flex items-center justify-center whitespace-nowrap rounded-full bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 px-2.5 py-2 text-[11px] xl:text-xs font-bold text-white dark:text-slate-950 shadow-sm transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  Buy Now
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <Pagination
                page={values.page}
                totalPages={totalPages}
                onPageChange={(nextPage) => setFilter("page", nextPage)}
                totalItems={totalItems}
                pageSize={PAGE_SIZE}
              />
            </>
          )}
        </>
      )}

      <ProductDetailModal
        product={activeProduct}
        open={Boolean(activeProduct)}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleProductCheckout}
        onOpenGallery={(prod, idx) =>
          setZoomState({ product: prod, initialIndex: idx })
        }
        isAdding={Boolean(activeProduct && addingId === activeProduct.id)}
        lightboxOpen={Boolean(zoomState)}
      />

      <Lightbox
        key={zoomState ? `${zoomState.product.id}-${zoomState.initialIndex}` : "closed"}
        open={!!zoomState}
        onClose={() => setZoomState(null)}
        title={zoomState?.product?.name}
        initialIndex={zoomState?.initialIndex ?? 0}
        images={
          zoomState
            ? galleryFor(zoomState.product.id, zoomState.product.imageUrls, zoomState.product.name)
            : []
        }
      />
    </div>
  );
}

export default function MarketPage() {
  return useIsMobile() ? <MB_MarketPage /> : <MarketDesktop />;
}
