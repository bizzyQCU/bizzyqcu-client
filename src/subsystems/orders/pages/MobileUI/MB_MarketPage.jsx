import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { getProducts } from "../../../marketplace/api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { DEMO_PRODUCTS } from "../../../../lib/demoData.js";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];

function groupByStore(items) {
  const map = new Map();
  for (const p of items) {
    const store = p.store || {};
    const storeId = p.storeId || store.id;
    if (!storeId) continue;
    const storeName = store.name || "Campus Store";
    if (!map.has(storeId)) {
      map.set(storeId, {
        id: storeId,
        name: storeName,
        description: store.description ?? "",
        bannerUrl: store.bannerUrl ? resolveMediaUrl(store.bannerUrl) : null,
        logoUrl: store.logoUrl ? resolveMediaUrl(store.logoUrl) : null,
        sellerType: store.sellerProfile?.sellerType ?? store.sellerType ?? "STUDENT_ENTERPRISE",
        initials: storeName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase(),
        products: [],
        category: typeof p.category === "string" ? p.category : p.category?.name ?? "",
      });
    }
    map.get(storeId).products.push(p);
  }
  return Array.from(map.values());
}

export default function MB_MarketPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const urlSearch = searchParams.get("search") || "";
  const urlCategory = searchParams.get("category") || "";

  const [stores, setStores] = useState([]);
  const [sellerType, setSellerType] = useState(null);
  const [query, setQuery] = useState(urlSearch);
  const [debouncedQuery, setDebouncedQuery] = useState(urlSearch);
  const [sortAZ, setSortAZ] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [usingDemo, setUsingDemo] = useState(false);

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

  const loadStores = useCallback(
    async ({ silent = false } = {}) => {
      if (silent) setRefreshing(true);
      else setLoading(true);

      const filters = { limit: 48 };
      if (debouncedQuery) filters.search = debouncedQuery;
      if (sellerType) filters.sellerType = sellerType;

      try {
        const data = await getProducts(filters);
        const items = Array.isArray(data?.items) ? data.items : [];
        if (items.length > 0) {
          let filtered = items;
          if (urlCategory) {
            const lower = urlCategory.toLowerCase();
            filtered = items.filter((p) => {
              const c = typeof p.category === "string" ? p.category : p.category?.name || "";
              return c.toLowerCase().includes(lower);
            });
          }
          const grouped = groupByStore(filtered);
          setStores(sortAZ ? [...grouped].sort((a, b) => a.name.localeCompare(b.name)) : grouped);
          setUsingDemo(false);
          return;
        }
        if (!debouncedQuery && !urlCategory && !sellerType) {
          const grouped = groupByStore(DEMO_PRODUCTS);
          setStores(sortAZ ? [...grouped].sort((a, b) => a.name.localeCompare(b.name)) : grouped);
          setUsingDemo(true);
        } else {
          setStores([]);
          setUsingDemo(false);
        }
      } catch (err) {
        if (silent) {
          toast.error(getErrorMessage(err, "Could not refresh stores."));
        }
        const q = debouncedQuery.trim().toLowerCase();
        const cat = urlCategory.trim().toLowerCase();
        const matched = DEMO_PRODUCTS.filter((p) => {
          const matchQ =
            !q ||
            p.name.toLowerCase().includes(q) ||
            (p.store?.name || "").toLowerCase().includes(q);
          const matchCat = !cat || (p.category || "").toLowerCase().includes(cat);
          return matchQ && matchCat;
        });
        const grouped = groupByStore(matched);
        setStores(sortAZ ? [...grouped].sort((a, b) => a.name.localeCompare(b.name)) : grouped);
        setUsingDemo(true);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [debouncedQuery, urlCategory, sellerType, sortAZ, toast]
  );

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">Marketplace</h1>
        <button
          type="button"
          onClick={() => loadStores({ silent: true })}
          disabled={loading || refreshing}
          aria-label="Refresh stores"
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
        >
          <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {usingDemo && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
          Showing sample QCU stores while live listings are unavailable.
        </div>
      )}

      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search sellers and products"
          aria-label="Search sellers and products"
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
          {loading ? "Loading sellers…" : `${stores.length} verified campus ${stores.length === 1 ? "seller" : "sellers"}`}
        </span>
        <button
          type="button"
          onClick={() => setSortAZ((v) => !v)}
          className="flex items-center gap-1 font-semibold text-[#0284C7] dark:text-amber-400"
        >
          <Icon name="chevronDown" className="h-3 w-3" />
          {sortAZ ? "Sorted A–Z" : "Sort A–Z"}
        </button>
      </div>

      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-2" />
      ) : stores.length === 0 ? (
        <EmptyState
          variant="search"
          title="No sellers found"
          description="Try another search query or reset filters."
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {stores.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => navigate(`/stores/${s.id}`)}
              className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-left shadow-sm transition active:scale-[0.98]"
            >
              <div className="relative h-20 bg-gradient-to-br from-[#0F2756] to-[#0284C7]">
                {s.bannerUrl && (
                  <img src={s.bannerUrl} alt="" className="h-full w-full object-cover opacity-85" />
                )}
                <span className="absolute -bottom-5 left-3 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-white dark:border-slate-900 bg-sky-100 dark:bg-slate-800 text-xs font-bold text-sky-700 dark:text-amber-300 shadow-sm">
                  {s.logoUrl ? (
                    <img src={s.logoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    s.initials
                  )}
                </span>
              </div>
              <div className="px-3 pb-3 pt-7">
                <div className="flex items-start gap-1">
                  <h2 className="line-clamp-2 text-xs font-bold leading-snug text-slate-900 dark:text-slate-100">{s.name}</h2>
                  <VerifiedSeal className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                </div>
                <p className="mt-2 border-t border-slate-100 dark:border-slate-800 pt-2 text-[9px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {SELLER_TYPE_LABELS[s.sellerType] ?? s.category}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
