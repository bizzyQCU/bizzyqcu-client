import useIsMobile from "../../../../hooks/useIsMobile.js";
import MB_MarketPage from "../MobileUI/MB_MarketPage.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import Lightbox from "../../components/MarketPage/Lightbox.jsx";
import { galleryFor } from "../../components/MarketPage/ProductArt.jsx";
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

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent Seller",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];
const ALL_CATEGORY_OPTION = [{ id: null, name: "All Categories" }];
const PAGE_SIZE = 12;

function ProductImage({ product, onZoom }) {
  const [imgErr, setImgErr] = useState(false);
  const rawFirst = Array.isArray(product.imageUrls) ? product.imageUrls[0] : null;
  const src =
    !imgErr && rawFirst
      ? resolveMediaUrl(rawFirst) || rawFirst
      : makeProductSvg(product.name, "#0F2756", "#0284C7");

  return (
    <button
      type="button"
      onClick={onZoom}
      aria-label={`Preview photos of ${product.name}`}
      className="relative block h-44 w-full overflow-hidden bg-slate-100 dark:bg-slate-800 focus:outline-none"
    >
      <img
        src={src}
        alt={product.name}
        onError={() => setImgErr(true)}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
      />
    </button>
  );
}

async function fetchCategories() {
  const res = await apiClient.get("/marketplace/categories");
  return res.data;
}

function MarketDesktop() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const { add } = useCart();

  const urlQuery = searchParams.get("search") || "";
  const urlCategory = searchParams.get("category") || "";

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(ALL_CATEGORY_OPTION);
  const [selectedCategoryName, setSelectedCategoryName] = useState(urlCategory);
  const [sellerType, setSellerType] = useState(null);
  const [sort, setSort] = useState(PRODUCT_SORT.NEWEST);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingId, setAddingId] = useState(null);
  const [zoomProduct, setZoomProduct] = useState(null);

  useEffect(() => {
    setSelectedCategoryName(urlCategory);
    setPage(1);
  }, [urlCategory, urlQuery]);

  useEffect(() => {
    fetchCategories()
      .then((data) => {
        const list = data?.data ?? [];
        if (Array.isArray(list) && list.length > 0) {
          setCategories([...ALL_CATEGORY_OPTION, ...list]);
        }
      })
      .catch(() => {});
  }, []);

  const activeCategoryObj = useMemo(() => {
    if (!selectedCategoryName) return null;
    const lower = selectedCategoryName.toLowerCase();
    return (
      categories.find(
        (c) => c.id && (c.name.toLowerCase() === lower || c.slug?.toLowerCase() === lower)
      ) || null
    );
  }, [categories, selectedCategoryName]);

  const loadProducts = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);

      const filters = { limit: 50, sort };
      if (urlQuery) filters.search = urlQuery;
      if (activeCategoryObj?.id) {
        filters.categoryId = activeCategoryObj.id;
      }
      if (sellerType) filters.sellerType = sellerType;

      try {
        const data = await getProducts(filters);
        const rawItems = Array.isArray(data?.items) ? data.items : [];

        // Keep only admin-approved, available, in-stock products
        let approved = rawItems.filter((p) => {
          if (p.approvalStatus && p.approvalStatus !== "VERIFIED") return false;
          if (p.isAvailable === false) return false;
          if (typeof p.stockQuantity === "number" && p.stockQuantity <= 0) return false;
          return true;
        });

        if (selectedCategoryName && !activeCategoryObj?.id) {
          const catLower = selectedCategoryName.toLowerCase();
          approved = approved.filter((p) => {
            const name = typeof p.category === "string" ? p.category : p.category?.name || "";
            return name.toLowerCase().includes(catLower);
          });
        }

        setProducts(approved);
      } catch (err) {
        if (!background) {
          if (silent) {
            toast.error(getErrorMessage(err, "Could not refresh marketplace."));
          } else {
            setProducts([]);
            toast.error(getErrorMessage(err, "Could not load marketplace products."));
          }
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [urlQuery, activeCategoryObj, selectedCategoryName, sellerType, sort, toast]
  );

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useLiveSync(
    () => loadProducts({ silent: true, background: true }),
    { topics: ["products", "verifications", "orders"], intervalMs: 8000 }
  );

  const handleCategoryClick = (cat) => {
    const next = new URLSearchParams(searchParams);
    if (!cat.id) {
      next.delete("category");
    } else {
      next.set("category", cat.name);
    }
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const clearAllFilters = () => {
    setSellerType(null);
    setSort(PRODUCT_SORT.NEWEST);
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const handleAddToCart = async (product, event) => {
    if (!isAuthenticated) {
      toast.info("Please sign in to add items to your cart.");
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }

    if (product.store?.isOpen === false) {
      toast.warning(`${product.store?.name || "This store"} is currently closed.`);
      return;
    }

    const triggerEl = event?.currentTarget;
    setAddingId(product.id);
    try {
      const ok = await add({
        id: product.id,
        productId: product.id,
        storeId: product.storeId || product.store?.id,
        seller: product.store?.name || "Campus Store",
        name: product.name,
        price: Number(product.price) || 0,
        imageUrls: product.imageUrls || [],
        stockQuantity: product.stockQuantity,
        qty: 1,
      });
      if (ok) {
        if (triggerEl) flyToCart(triggerEl);
        toast.success(`Added ${product.name} to cart.`);
      }
    } finally {
      setAddingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(products.length / PAGE_SIZE));
  const paginatedProducts = useMemo(
    () => products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [products, page]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Marketplace
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Browse admin-approved products from verified QCU campus sellers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {urlQuery && (
            <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 dark:border-amber-500/40 bg-sky-50 dark:bg-amber-500/10 px-3.5 py-1.5 text-xs font-semibold text-sky-800 dark:text-amber-300">
              <span>Search: &ldquo;{urlQuery}&rdquo;</span>
              <button
                type="button"
                aria-label="Clear search filter"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.delete("search");
                  setSearchParams(next, { replace: true });
                }}
                className="rounded-full p-0.5 hover:bg-sky-200/70 dark:hover:bg-amber-400/20"
              >
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </span>
          )}

          <Link
            to="/stores"
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-amber-400/40 bg-sky-50 dark:bg-amber-400/10 px-3.5 py-2 text-xs font-semibold text-[#0369A1] dark:text-amber-300 shadow-sm transition hover:bg-sky-100 dark:hover:bg-amber-400/20"
          >
            <Icon name="storefront" className="h-3.5 w-3.5" />
            <span>Browse Sellers</span>
          </Link>

          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm focus:border-sky-500 focus:outline-none"
          >
            <option value={PRODUCT_SORT.NEWEST}>Newest</option>
            <option value={PRODUCT_SORT.PRICE_ASC}>Price: Low to High</option>
            <option value={PRODUCT_SORT.PRICE_DESC}>Price: High to Low</option>
          </select>

          <button
            type="button"
            onClick={() => loadProducts({ silent: true })}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm transition hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-5">
        {/* Category pills */}
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => {
            const selected =
              (!c.id && !selectedCategoryName) ||
              (c.id && selectedCategoryName.toLowerCase() === c.name.toLowerCase());
            return (
              <button
                key={c.id ?? "all"}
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

        {/* Seller-type toggle */}
        <div className="flex flex-wrap gap-1 rounded-full border border-sky-200 dark:border-slate-700 bg-sky-100/80 dark:bg-slate-900 p-1">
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
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  selected
                    ? "bg-[#0369A1] text-white shadow-sm dark:bg-amber-400 dark:text-slate-950"
                    : "text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800"
                }`}
              >
                {SELLER_TYPE_LABELS[enumVal]}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <SkeletonGrid count={8} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
      ) : (
        <>
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {products.length} approved campus {products.length === 1 ? "product" : "products"} available
            </span>
          </div>

          {products.length === 0 ? (
            <EmptyState
              variant="search"
              title="No approved products match those filters"
              description="Try clearing your search term or selecting a different category or seller type."
              action={
                <button
                  type="button"
                  onClick={clearAllFilters}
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
                  const categoryName = typeof p.category === "string" ? p.category : p.category?.name || "Campus Item";
                  const rawSellerType = p.store?.sellerProfile?.sellerType || p.store?.sellerType;
                  const sellerTypeLabel = SELLER_TYPE_LABELS[rawSellerType] || "";
                  const stockQty = Number(p.stockQuantity ?? 0);
                  const isStoreClosed = p.store?.isOpen === false;
                  const isBusy = addingId === p.id;

                  return (
                    <article
                      key={p.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:border-[#8ACFF8] dark:hover:border-amber-400/60 hover:shadow-[0_12px_24px_-4px_rgba(2,132,199,0.12)]"
                    >
                      <div className="relative">
                        <ProductImage product={p} onZoom={() => setZoomProduct(p)} />
                        <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/95 dark:bg-slate-900/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 shadow-sm border border-slate-200/80 dark:border-slate-700">
                          {categoryName}
                        </span>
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
                        <p className="mt-1 line-clamp-2 min-h-[2rem] text-xs text-slate-500 dark:text-slate-400">
                          {p.description || "Verified campus marketplace item."}
                        </p>

                        <div className="mt-3 flex items-center justify-between gap-2 text-[11px]">
                          {storeId ? (
                            <Link
                              to={`/stores/${storeId}`}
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
                          <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                            <span className="text-base font-extrabold text-slate-900 dark:text-amber-300">
                              ₱{Number(p.price || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy || isStoreClosed || stockQty <= 0}
                              onClick={(e) => handleAddToCart(p, e)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 px-3.5 py-1.5 text-xs font-bold text-white dark:text-slate-950 shadow-sm transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Icon name="cart" className="h-3.5 w-3.5" />
                              <span>{isBusy ? "Adding…" : "Add to Cart"}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                totalItems={products.length}
                pageSize={PAGE_SIZE}
              />
            </>
          )}
        </>
      )}

      <Lightbox
        key={zoomProduct?.id}
        open={Boolean(zoomProduct)}
        onClose={() => setZoomProduct(null)}
        title={zoomProduct?.name}
        images={zoomProduct ? galleryFor(zoomProduct.id, zoomProduct.imageUrls, zoomProduct.name) : []}
      />
    </div>
  );
}

export default function MarketPage() {
  return useIsMobile() ? <MB_MarketPage /> : <MarketDesktop />;
}
