import useIsMobile from "../../../../hooks/useIsMobile.js";
import MB_StorePage from "../MobileUI/MB_StorePage.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { flyToCart } from "../../../../lib/flyToCart.js";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import Lightbox from "../../components/MarketPage/Lightbox.jsx";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import ReviewsSection from "../../components/MarketPage/ReviewsSection.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { Skeleton, SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { useAuth } from "../../../../hooks/useAuth";
import { galleryFor } from "../../components/MarketPage/ProductArt.jsx";
import { useCart } from "../../../../lib/CartContext.jsx";
import { useMessages } from "../../../../lib/MessageContext.jsx";
import { PRODUCT_SORT } from "../../../../lib/constants.js";
import { getStore, getStoreBySlug } from "../../../marketplace/api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../lib/productPlaceholder.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { useFilterParams } from "../../../../hooks/useFilterParams.js";
import { filterAndSortStoreProducts } from "../../../../lib/filterUtils.js";
import { resolveProductCategoryName } from "../../../../lib/categories.js";
import { ActiveFilterChips, FilterBar, FilterMenu, PriceRangeControl } from "../../../../components/filters";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent Seller",
};
const STORE_PRODUCT_SORT_OPTIONS = [
  { value: PRODUCT_SORT.NEWEST, label: "Newest" },
  { value: PRODUCT_SORT.PRICE_ASC, label: "Price: Low to High" },
  { value: PRODUCT_SORT.PRICE_DESC, label: "Price: High to Low" },
  { value: PRODUCT_SORT.NAME_ASC, label: "Name A–Z" },
];
const STORE_PRODUCT_FILTER_DEFAULTS = {
  search: "",
  category: "",
  minPrice: "",
  maxPrice: "",
  inStockOnly: false,
  sort: PRODUCT_SORT.NEWEST,
};

function ProductThumb({ product, onClick }) {
  const [imgErr, setImgErr] = useState(false);
  const src =
    !imgErr && product.imageUrls?.[0]
      ? resolveMediaUrl(product.imageUrls[0]) || product.imageUrls[0]
      : makeProductSvg(product.name, "#0F2756", "#0284C7");

  return (
    <button
      type="button"
      aria-label={`View photos of ${product.name}`}
      onClick={onClick}
      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-sky-100 dark:border-slate-700 bg-sky-50 dark:bg-slate-800 transition hover:scale-105 hover:shadow-md active:scale-95"
    >
      <img
        src={src}
        alt={product.name}
        onError={() => setImgErr(true)}
        className="h-full w-full object-cover"
      />
    </button>
  );
}

function Stars({ value, size = "h-3.5 w-3.5" }) {
  return (
    <span className="inline-flex text-[#FFD444]" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" fill className={`${size} ${value >= n - 0.25 ? "" : "text-slate-200 dark:text-slate-700"}`} />
      ))}
    </span>
  );
}

function StoreDesktop() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated, isAdmin } = useAuth();
  const { add } = useCart();
  const { openSeller } = useMessages();

  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [zoomProduct, setZoomProduct] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    setFilters,
    resetFilters,
  } = useFilterParams(STORE_PRODUCT_FILTER_DEFAULTS);

  const loadStore = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);
      if (!background) setError(null);

      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id || ""));
        const data = isUuid ? await getStore(id) : await getStoreBySlug(id);
        setStore(data?.data || data || null);
      } catch (err) {
        if (!background) {
          const msg = getErrorMessage(err, "Unable to load store.");
          if (silent) toast.error(msg);
          else setError(msg);
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [id, toast]
  );

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  useLiveSync(
    () => loadStore({ silent: true, background: true }),
    { topics: ["products", "orders", "verifications"], intervalMs: 8000 }
  );

  const rawProducts = Array.isArray(store?.products) ? store.products : [];
  const allApprovedProducts = useMemo(
    () =>
      rawProducts.filter(
        (p) => p.isAvailable !== false && (!p.approvalStatus || p.approvalStatus === "VERIFIED")
      ),
    [rawProducts]
  );

  const storeCategories = useMemo(() => {
    const names = new Set();
    allApprovedProducts.forEach((p) => {
      const c = resolveProductCategoryName(p, "");
      if (c) names.add(c);
    });
    return Array.from(names);
  }, [allApprovedProducts]);

  const products = useMemo(
    () =>
      filterAndSortStoreProducts(allApprovedProducts, values, (p) =>
        resolveProductCategoryName(p, "")
      ),
    [allApprovedProducts, values]
  );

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
    if (values.minPrice !== "" || values.maxPrice !== "") {
      const priceLabel =
        values.minPrice !== "" && values.maxPrice !== ""
          ? `₱${values.minPrice} – ₱${values.maxPrice}`
          : values.minPrice !== ""
            ? `₱${values.minPrice}+`
            : `Up to ₱${values.maxPrice}`;
      list.push({
        key: "price",
        label: `Price: ${priceLabel}`,
        onRemove: () => setFilters({ minPrice: "", maxPrice: "" }),
      });
    }
    if (values.inStockOnly) {
      list.push({
        key: "inStockOnly",
        label: "In Stock Only",
        onRemove: () => setFilter("inStockOnly", false),
      });
    }
    return list;
  }, [values, clearSearch, setFilter, setFilters]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-60 w-full rounded-2xl" />
        <SkeletonGrid count={4} columns="grid-cols-1 sm:grid-cols-2" />
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="py-12">
        <EmptyState
          variant="products"
          title="Store not found"
          description={error || "This store may be unavailable or pending verification."}
          action={
            <Link
              to="/marketplace"
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
            >
              Back to Marketplace
            </Link>
          }
        />
      </div>
    );
  }

  const ratingAvg = Number(store.rating || 0);
  const ratingCount = Number(store.reviewCount || 0);
  const storeName = store.name || "Campus Store";
  const initials = storeName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const bannerSrc = store.bannerUrl ? resolveMediaUrl(store.bannerUrl) : null;
  const logoSrc = store.logoUrl ? resolveMediaUrl(store.logoUrl) : null;
  const storeVerified = !store.approvalStatus || store.approvalStatus === "VERIFIED";
  const storeIsOpen = store.isOpen !== false;
  const isPaymongoVerified = Boolean(store.sellerProfile?.isPaymongoVerified);

  function toCartItem(p) {
    return {
      id: p.id,
      productId: p.id,
      storeId: store.id,
      storeName: store.name,
      pickupLocation: store.pickupLocation || "Campus Pickup Counter",
      isPaymongoVerified,
      storeOpen: storeIsOpen,
      storeVerified,
      isAvailable: p.isAvailable !== false,
      title: p.name,
      name: p.name,
      meta: resolveProductCategoryName(p, ""),
      price: parseFloat(p.price),
      quantity: 1,
      qty: 1,
      stockQuantity: p.stockQuantity,
      imageUrls: Array.isArray(p.imageUrls) ? p.imageUrls.filter(Boolean) : [],
      imageUrl: p.imageUrls?.[0] || null,
    };
  }

  function handleMessageSeller() {
    if (!isAuthenticated) {
      toast.info("Please sign in to message this seller.");
      return;
    }
    openSeller({ key: `store-${store.id}`, name: store.name, initials });
  }

  async function handleAddToCart(p, triggerEl) {
    if (!isAuthenticated) {
      toast.info("Please sign in to add items to your cart.");
      return;
    }
    if (!storeIsOpen) {
      toast.warning("This store is temporarily closed for orders.");
      return;
    }
    const added = await add(toCartItem(p));
    if (!added) return;
    flyToCart(triggerEl);
    toast.success(`Added ${p.name} to cart.`);
  }

  function handleBuyNow(p) {
    if (!isAuthenticated) {
      toast.info("Please sign in to purchase items.");
      return;
    }
    if (!storeIsOpen) {
      toast.warning("This store is temporarily closed for orders.");
      return;
    }
    navigate("/checkout", {
      state: {
        items: [
          {
            id: p.id,
            productId: p.id,
            storeId: store.id,
            storeName: store.name,
            pickupLocation: store.pickupLocation || "Campus Pickup Counter",
            isPaymongoVerified,
            storeOpen: storeIsOpen,
            storeVerified,
            isAvailable: p.isAvailable !== false,
            name: p.name,
            description: p.description || "",
            price: parseFloat(p.price),
            quantity: 1,
            stockQuantity: p.stockQuantity,
            imageUrls: Array.isArray(p.imageUrls) ? p.imageUrls.filter(Boolean) : [],
            imageUrl: p.imageUrls?.[0] || null,
          },
        ],
        storeId: store.id,
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          Back to marketplace
        </Link>
        <button
          type="button"
          onClick={() => loadStore({ silent: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
        >
          <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh store</span>
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="relative h-44 bg-[#0F2756] sm:h-52">
          {bannerSrc && (
            <img src={bannerSrc} alt="" className="h-full w-full object-cover opacity-85" />
          )}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-6">
          <div className="flex items-start gap-5">
            <div className="relative z-10 -mt-10 flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-white dark:border-slate-900 bg-sky-100 dark:bg-slate-800 text-xl font-bold text-sky-700 dark:text-amber-300 shadow-md">
              {logoSrc ? (
                <img src={logoSrc} alt="" className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div className="pt-3">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
                  {store.name}
                </h1>
                {storeVerified && <VerifiedSeal className="h-5 w-5" />}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {store.description}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                  {SELLER_TYPE_LABELS[store.sellerProfile?.sellerType] ??
                    store.sellerProfile?.sellerType ??
                    "Campus Store"}
                </span>
                {store.pickupLocation && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Pickup: {store.pickupLocation}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 pt-4">
            <div className="flex items-center gap-2">
              <Stars value={ratingAvg} />
              <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {ratingCount > 0 ? ratingAvg.toFixed(1) : "New"}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                ({ratingCount} {ratingCount === 1 ? "rating" : "ratings"})
              </span>
            </div>
            {!isAdmin && (
              <button
                type="button"
                disabled={!isAuthenticated}
                title={!isAuthenticated ? "Sign in to message this seller" : undefined}
                onClick={handleMessageSeller}
                className="mt-1 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Message seller
              </button>
            )}
          </div>
        </div>
      </section>

      {!storeIsOpen && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
          This store is temporarily closed and not accepting new orders right now.
        </div>
      )}

      {!isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <span>
            Browsing as a guest. Sign in with your QCU account to add items to your cart, buy now, or message this seller.
          </span>
          <Link
            to="/login"
            state={{ from: location.pathname }}
            className="shrink-0 rounded-full bg-[#0284C7] dark:bg-amber-400 px-4 py-1.5 text-xs font-extrabold text-white dark:text-slate-950 transition hover:bg-[#0369A1] dark:hover:bg-amber-300"
          >
            Sign in
          </Link>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Products</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {products.length} of {allApprovedProducts.length} {allApprovedProducts.length === 1 ? "item" : "items"}
        </span>
      </div>

      {allApprovedProducts.length > 0 && (
        <div className="space-y-3">
          <FilterBar
            searchValue={searchInput}
            onSearchChange={setSearchInput}
            onClearSearch={clearSearch}
            searchPlaceholder={`Search ${store.name} products...`}
            searchLabel="Search store products"
            sortControl={
              <FilterMenu
                prefix="Sort:"
                label="Sort"
                ariaLabel="Sort store products"
                value={values.sort}
                options={STORE_PRODUCT_SORT_OPTIONS}
                onChange={(nextSort) => setFilter("sort", nextSort)}
                align="right"
              />
            }
          >
            <PriceRangeControl
              minPrice={values.minPrice}
              maxPrice={values.maxPrice}
              onApply={({ minPrice, maxPrice }) => setFilters({ minPrice, maxPrice })}
            />

            <button
              type="button"
              aria-pressed={Boolean(values.inStockOnly)}
              onClick={() => setFilter("inStockOnly", !values.inStockOnly)}
              className={`h-10 inline-flex items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
                values.inStockOnly
                  ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              In Stock Only
            </button>
          </FilterBar>

          {storeCategories.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Store product categories">
              <button
                type="button"
                aria-pressed={!values.category}
                onClick={() => setFilter("category", "")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  !values.category
                    ? "bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950"
                    : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800"
                }`}
              >
                All ({allApprovedProducts.length})
              </button>
              {storeCategories.map((catName) => {
                const selected = values.category.toLowerCase() === catName.toLowerCase();
                return (
                  <button
                    key={catName}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setFilter("category", selected ? "" : catName)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? "bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950"
                        : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    {catName}
                  </button>
                );
              })}
            </div>
          )}

          <ActiveFilterChips
            chips={activeChips}
            totalCount={products.length}
            resultLabel={products.length === 1 ? "item" : "items"}
            onClearAll={resetFilters}
          />
        </div>
      )}

      {allApprovedProducts.length === 0 ? (
        <EmptyState
          variant="products"
          title="No products listed yet"
          description="Check back soon or message the seller for custom campus orders."
        />
      ) : products.length === 0 ? (
        <EmptyState
          variant="search"
          title="No store products match your filters"
          description="Try clearing your search term or resetting price and stock filters."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950 shadow-sm transition"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {products.map((p) => {
            const outOfStock = typeof p.stockQuantity === "number" && p.stockQuantity <= 0;
            const catName = resolveProductCategoryName(p, "");
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ProductThumb product={p} onClick={() => setZoomProduct(p)} />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                      {p.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {catName}
                      {typeof p.stockQuantity === "number" && (
                        <span>
                          {catName ? " · " : ""}
                          {outOfStock ? "Out of stock" : `${p.stockQuantity} left`}
                        </span>
                      )}
                      {p.reviewCount > 0 && (
                        <span className="ml-2 inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-300">
                          ★ {Number(p.averageRating || 0).toFixed(1)} ({p.reviewCount})
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-amber-300">
                      ₱{Number(p.price).toLocaleString("en-PH")}
                    </p>
                  </div>
                </div>
                {!isAdmin && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={!isAuthenticated || outOfStock || !storeIsOpen}
                      title={!isAuthenticated ? "Sign in required" : !storeIsOpen ? "Store is closed" : undefined}
                      onClick={(e) => handleAddToCart(p, e.currentTarget)}
                      className="rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Add to cart
                    </button>
                    <button
                      type="button"
                      disabled={!isAuthenticated || outOfStock || !storeIsOpen}
                      title={!isAuthenticated ? "Sign in required" : !storeIsOpen ? "Store is closed" : undefined}
                      onClick={() => handleBuyNow(p)}
                      className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#0369A1] dark:hover:bg-amber-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Buy now
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ReviewsSection storeId={store.id} />

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.action();
          setConfirm(null);
        }}
      />

      <Lightbox
        key={zoomProduct?.id}
        open={!!zoomProduct}
        onClose={() => setZoomProduct(null)}
        title={zoomProduct?.name}
        images={
          zoomProduct
            ? galleryFor(zoomProduct.id, zoomProduct.imageUrls, zoomProduct.name)
            : []
        }
      />
    </div>
  );
}

export default function StorePage() {
  return useIsMobile() ? <MB_StorePage /> : <StoreDesktop />;
}
