import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import { useToast } from "../../../../components/toast";
import { useAuth } from "../../../../hooks/useAuth";
import { useCart } from "../../../../lib/CartContext.jsx";
import { PRODUCT_SORT } from "../../../../lib/constants.js";
import { getCategories, getProducts } from "../../../marketplace/api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../lib/productPlaceholder.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { buildMarketplaceCategories, resolveProductCategoryName } from "../../../../lib/categories.js";
import Lightbox from "../../components/MarketPage/Lightbox.jsx";
import ProductDetailModal from "../../components/MarketPage/ProductDetailModal.jsx";
import { buildBuyNowCheckoutState, clampPurchaseQuantity } from "../../components/MarketPage/marketplaceHelpers.js";
import { galleryFor } from "../../components/MarketPage/ProductArt.jsx";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];

function MobileProductThumb({ product, onOpenGallery }) {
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

  return (
    <div>
      <div className="relative h-28 w-full overflow-hidden">
        <img
          src={src}
          alt={product.name}
          onError={() => setFailedMap((prev) => ({ ...prev, [safeIndex]: true }))}
          className="h-28 w-full object-cover"
        />
        {images.length > 1 && (
          <button
            type="button"
            aria-label={`View all ${images.length} photos of ${product.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpenGallery?.(product, safeIndex);
            }}
            className="absolute bottom-1.5 right-1.5 rounded-full bg-slate-900/75 px-1.5 py-0.5 text-[9px] font-bold text-white"
          >
            {safeIndex + 1}/{images.length}
          </button>
        )}
      </div>
      {images.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-2 py-1.5 no-scrollbar">
          {images.map((url, idx) => {
            const isSelected = idx === safeIndex;
            const thumbSrc = failedMap[idx]
              ? makeProductSvg(product.name, "#0F2756", "#0284C7")
              : url;
            return (
              <button
                key={`${product.id}-mthumb-${idx}`}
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
                className={`h-8 w-8 shrink-0 overflow-hidden rounded-md border-2 transition ${
                  isSelected
                    ? "border-[#0284C7] dark:border-amber-400"
                    : "border-transparent opacity-70"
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

export default function MB_MarketPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const { add } = useCart();

  const urlSearch = searchParams.get("search") || "";
  const urlCategory = searchParams.get("category") || "";

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(() => buildMarketplaceCategories());
  const [page, setPage] = useState(1);
  const [paginationMeta, setPaginationMeta] = useState({ total: 0, totalPages: 1 });
  const [sellerType, setSellerType] = useState(null);
  const [query, setQuery] = useState(urlSearch);
  const [debouncedQuery, setDebouncedQuery] = useState(urlSearch);
  const [sort, setSort] = useState(PRODUCT_SORT.NEWEST);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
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
    getCategories()
      .then((res) => {
        const list = res?.data ?? [];
        setCategories(buildMarketplaceCategories(list));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setQuery(urlSearch);
    setDebouncedQuery(urlSearch);
    setPage(1);
  }, [urlSearch, urlCategory]);

  const debounceRef = useRef(null);
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const activeCategoryObj = urlCategory
    ? categories.find(
        (c) =>
          c.id &&
          (c.name?.toLowerCase() === urlCategory.toLowerCase() ||
            c.slug?.toLowerCase() === urlCategory.toLowerCase())
      )
    : null;

  const loadProducts = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);

      const filters = { page, limit: 12, sort };
      if (debouncedQuery) filters.search = debouncedQuery;
      if (activeCategoryObj?.id) filters.categoryId = activeCategoryObj.id;
      if (sellerType) filters.sellerType = sellerType;

      try {
        const data = await getProducts(filters);
        const items = Array.isArray(data?.items) ? data.items : [];
        const serverPag = data?.pagination || {};
        let filtered = items.filter((p) => {
          if (p.approvalStatus && p.approvalStatus !== "VERIFIED") return false;
          if (p.isAvailable === false) return false;
          if (typeof p.stockQuantity === "number" && p.stockQuantity <= 0) return false;
          return true;
        });
        if (urlCategory && !activeCategoryObj?.id) {
          const lower = urlCategory.toLowerCase();
          filtered = filtered.filter((p) => {
            const c = resolveProductCategoryName(p, "");
            return c.toLowerCase().includes(lower);
          });
          setProducts(filtered);
          setPaginationMeta({
            total: filtered.length,
            totalPages: 1,
          });
        } else {
          setProducts(filtered);
          setPaginationMeta({
            total: Number(serverPag.total ?? filtered.length),
            totalPages: Math.max(1, Number(serverPag.totalPages ?? 1)),
          });
        }
      } catch (err) {
        if (!background) {
          if (silent) {
            toast.error(getErrorMessage(err, "Could not refresh products."));
          } else {
            setProducts([]);
            setPaginationMeta({ total: 0, totalPages: 1 });
            toast.error(getErrorMessage(err, "Could not load products."));
          }
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [page, debouncedQuery, urlCategory, activeCategoryObj, sellerType, sort, toast]
  );

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useLiveSync(
    () => loadProducts({ silent: true, background: true }),
    { topics: ["products", "verifications", "orders"], intervalMs: 8000 }
  );

  const handleAddToCart = async (product, _event, quantity = 1) => {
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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
          Marketplace
        </h1>
        <div className="flex items-center gap-1.5">
          <Link
            to="/stores"
            className="inline-flex items-center gap-1 rounded-full border border-sky-200 dark:border-amber-400/40 bg-sky-50 dark:bg-amber-400/10 px-3 py-1.5 text-[11px] font-semibold text-[#0369A1] dark:text-amber-300"
          >
            <Icon name="storefront" className="h-3.5 w-3.5" />
            <span>Sellers</span>
          </Link>
          <button
            type="button"
            onClick={() => loadProducts({ silent: true })}
            disabled={loading || refreshing}
            aria-label="Refresh products"
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
          >
            <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search approved products"
          aria-label="Search approved products"
          className="w-full rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-2.5 pl-10 pr-9 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              if (urlSearch) setSearchParams({}, { replace: true });
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <Icon name="x" className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div
        className="flex gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-1"
        role="group"
        aria-label="Seller type"
      >
        {SELLER_TYPE_ENUMS.map((enumVal) => {
          const selected = sellerType === enumVal;
          return (
            <button
              key={enumVal}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                setSellerType(selected ? null : enumVal);
                setPage(1);
              }}
              className={`flex-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition ${
                selected
                  ? "bg-[#0284C7] text-white shadow-sm dark:bg-amber-400 dark:text-slate-950"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {SELLER_TYPE_LABELS[enumVal]}
            </button>
          );
        })}
      </div>

      {categories.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Product categories">
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete("category");
              setSearchParams(next, { replace: true });
              setPage(1);
            }}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              !urlCategory
                ? "bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950"
                : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => {
            const lowerCat = urlCategory.toLowerCase();
            const selected =
              lowerCat === cat.name?.toLowerCase() ||
              Boolean(cat.slug && lowerCat === cat.slug.toLowerCase());
            return (
              <button
                key={cat.id || cat.slug || cat.name}
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  if (selected) next.delete("category");
                  else next.set("category", cat.name);
                  setSearchParams(next, { replace: true });
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  selected
                    ? "bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950"
                    : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-[11px]">
        <span className="flex items-center gap-1.5 font-semibold text-[#0284C7] dark:text-amber-400">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500 dark:bg-amber-400" />
          {loading
            ? "Loading products…"
            : `${paginationMeta.total} approved ${paginationMeta.total === 1 ? "product" : "products"}`}
        </span>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300"
        >
          <option value={PRODUCT_SORT.NEWEST}>Newest</option>
          <option value={PRODUCT_SORT.PRICE_ASC}>Price ↑</option>
          <option value={PRODUCT_SORT.PRICE_DESC}>Price ↓</option>
        </select>
      </div>

      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-2" />
      ) : products.length === 0 ? (
        <EmptyState
          variant="search"
          title="No approved products found"
          description="Try clearing your search or seller-type filter."
          action={
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSellerType(null);
                setSearchParams({}, { replace: true });
              }}
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
            >
              Reset
            </button>
          }
        />
      ) : (
        <>
        <div className="grid grid-cols-2 gap-3">
          {products.map((p) => {
            const storeId = p.storeId || p.store?.id;
            const storeName = p.store?.name || "Campus Store";
            const isClosed = p.store?.isOpen === false;
            const stockQty = Number(p.stockQuantity ?? 0);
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
                className="flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:border-[#8ACFF8] dark:hover:border-amber-400/60 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
              >
                <div className="relative bg-slate-100 dark:bg-slate-800">
                  <MobileProductThumb
                    product={p}
                    onOpenGallery={(prod, idx) =>
                      setZoomState({ product: prod, initialIndex: idx })
                    }
                  />
                  <span className="absolute right-2 top-2 rounded-full bg-slate-900/75 px-2 py-0.5 text-[9px] font-bold text-white">
                    {isClosed ? "Closed" : `${stockQty} left`}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-3">
                  <h2 className="line-clamp-1 text-xs font-bold text-slate-900 dark:text-slate-100">
                    {p.name}
                  </h2>
                  {storeId ? (
                    <Link
                      to={`/stores/${storeId}`}
                      onClick={(e) => e.stopPropagation()}
                      className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0369A1] dark:text-sky-400"
                    >
                      <VerifiedSeal className="h-3 w-3 shrink-0" />
                      <span className="truncate">{storeName}</span>
                    </Link>
                  ) : (
                    <span className="mt-0.5 truncate text-[10px] text-slate-500">{storeName}</span>
                  )}
                  <div className="mt-auto pt-2.5">
                    <div className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-amber-300">
                      ₱{Number(p.price || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={addingId === p.id || isClosed || stockQty <= 0}
                        aria-label={`Add ${p.name} to cart`}
                        title="Add to Cart"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAddToCart(p, e);
                        }}
                        className="flex h-8 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 text-[#0369A1] dark:text-sky-300 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Icon name="cart" className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={addingId === p.id || isClosed || stockQty <= 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleProductCheckout(p, 1);
                        }}
                        className="h-8 flex-1 rounded-full bg-[#0284C7] dark:bg-amber-400 px-2 text-[11px] font-bold text-white dark:text-slate-950 shadow-sm transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Buy Now
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {paginationMeta.totalPages > 1 && (
          <Pagination
            page={page}
            totalPages={paginationMeta.totalPages}
            onPageChange={setPage}
            totalItems={paginationMeta.total}
            pageSize={12}
          />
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
