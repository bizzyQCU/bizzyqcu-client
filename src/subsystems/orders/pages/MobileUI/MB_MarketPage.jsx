import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { useAuth } from "../../../../hooks/useAuth";
import { useCart } from "../../../../lib/CartContext.jsx";
import { PRODUCT_SORT } from "../../../../lib/constants.js";
import { getProducts } from "../../../marketplace/api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../lib/productPlaceholder.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];

function MobileProductThumb({ product }) {
  const [imgErr, setImgErr] = useState(false);
  const rawFirst = Array.isArray(product.imageUrls) ? product.imageUrls[0] : null;
  const src =
    !imgErr && rawFirst
      ? resolveMediaUrl(rawFirst) || rawFirst
      : makeProductSvg(product.name, "#0F2756", "#0284C7");

  return (
    <img
      src={src}
      alt={product.name}
      onError={() => setImgErr(true)}
      className="h-28 w-full object-cover"
    />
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
  const [sellerType, setSellerType] = useState(null);
  const [query, setQuery] = useState(urlSearch);
  const [debouncedQuery, setDebouncedQuery] = useState(urlSearch);
  const [sort, setSort] = useState(PRODUCT_SORT.NEWEST);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [addingId, setAddingId] = useState(null);

  useEffect(() => {
    setQuery(urlSearch);
    setDebouncedQuery(urlSearch);
  }, [urlSearch]);

  const debounceRef = useRef(null);
  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  const loadProducts = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);

      const filters = { limit: 50, sort };
      if (debouncedQuery) filters.search = debouncedQuery;
      if (sellerType) filters.sellerType = sellerType;

      try {
        const data = await getProducts(filters);
        const items = Array.isArray(data?.items) ? data.items : [];
        let filtered = items.filter((p) => {
          if (p.approvalStatus && p.approvalStatus !== "VERIFIED") return false;
          if (p.isAvailable === false) return false;
          if (typeof p.stockQuantity === "number" && p.stockQuantity <= 0) return false;
          return true;
        });
        if (urlCategory) {
          const lower = urlCategory.toLowerCase();
          filtered = filtered.filter((p) => {
            const c = typeof p.category === "string" ? p.category : p.category?.name || "";
            return c.toLowerCase().includes(lower);
          });
        }
        setProducts(filtered);
      } catch (err) {
        if (!background) {
          if (silent) {
            toast.error(getErrorMessage(err, "Could not refresh products."));
          } else {
            setProducts([]);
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
    [debouncedQuery, urlCategory, sellerType, sort, toast]
  );

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useLiveSync(
    () => loadProducts({ silent: true, background: true }),
    { topics: ["products", "verifications", "orders"], intervalMs: 8000 }
  );

  const handleAddToCart = async (product) => {
    if (!isAuthenticated) {
      toast.info("Please sign in to add items to your cart.");
      navigate("/login", { state: { from: location.pathname + location.search } });
      return;
    }
    if (product.store?.isOpen === false) {
      toast.warning(`${product.store?.name || "This store"} is currently closed.`);
      return;
    }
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
        toast.success(`Added ${product.name} to cart.`);
      }
    } finally {
      setAddingId(null);
    }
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
              onClick={() => setSellerType(selected ? null : enumVal)}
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

      <div className="flex items-center justify-between text-[11px]">
        <span className="flex items-center gap-1.5 font-semibold text-[#0284C7] dark:text-amber-400">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-500 dark:bg-amber-400" />
          {loading
            ? "Loading products…"
            : `${products.length} approved ${products.length === 1 ? "product" : "products"}`}
        </span>
        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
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
        <div className="grid grid-cols-2 gap-3">
          {products.map((p) => {
            const storeId = p.storeId || p.store?.id;
            const storeName = p.store?.name || "Campus Store";
            const isClosed = p.store?.isOpen === false;
            const stockQty = Number(p.stockQuantity ?? 0);
            return (
              <article
                key={p.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm"
              >
                <div className="relative bg-slate-100 dark:bg-slate-800">
                  <MobileProductThumb product={p} />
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
                      className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0369A1] dark:text-sky-400"
                    >
                      <VerifiedSeal className="h-3 w-3 shrink-0" />
                      <span className="truncate">{storeName}</span>
                    </Link>
                  ) : (
                    <span className="mt-0.5 truncate text-[10px] text-slate-500">{storeName}</span>
                  )}
                  <div className="mt-auto pt-2.5">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-amber-300">
                      ₱{Number(p.price || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <button
                      type="button"
                      disabled={addingId === p.id || isClosed || stockQty <= 0}
                      onClick={() => handleAddToCart(p)}
                      className="mt-2 w-full rounded-full bg-[#0284C7] dark:bg-amber-400 py-1.5 text-[11px] font-bold text-white dark:text-slate-950 disabled:opacity-50"
                    >
                      {addingId === p.id ? "Adding…" : "Add to Cart"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
