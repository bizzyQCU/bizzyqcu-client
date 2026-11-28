import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { getProducts, getStore } from "../../../marketplace/api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];
const storeMetaCache = new Map();

function groupByStore(items) {
  const map = new Map();
  for (const p of items) {
    const store = p.store || {};
    const storeId = p.storeId || store.id;
    if (!storeId) continue;
    const cachedMeta = storeMetaCache.get(storeId);
    const storeName = cachedMeta?.name || store.name || "Campus Store";
    const bannerRaw = store.bannerUrl || cachedMeta?.bannerUrl || null;
    const logoRaw = store.logoUrl || cachedMeta?.logoUrl || null;
    if (!map.has(storeId)) {
      map.set(storeId, {
        id: storeId,
        name: storeName,
        description: store.description ?? cachedMeta?.description ?? "",
        bannerUrl: bannerRaw ? resolveMediaUrl(bannerRaw) : null,
        logoUrl: logoRaw ? resolveMediaUrl(logoRaw) : null,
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

export default function MB_StoresPage() {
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
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);

      const filters = { limit: 50 };
      if (debouncedQuery) filters.search = debouncedQuery;
      if (sellerType) filters.sellerType = sellerType;

      try {
        const data = await getProducts(filters);
        const items = Array.isArray(data?.items) ? data.items : [];
        let filtered = items;
        if (urlCategory) {
          const lower = urlCategory.toLowerCase();
          filtered = items.filter((p) => {
            const c = typeof p.category === "string" ? p.category : p.category?.name || "";
            return c.toLowerCase().includes(lower);
          });
        }
        const uniqueStoreIds = Array.from(
          new Set(filtered.map((p) => p.storeId || p.store?.id).filter(Boolean))
        );
        const missingIds = uniqueStoreIds.filter((sid) => !storeMetaCache.has(sid));
        if (missingIds.length > 0) {
          await Promise.allSettled(
            missingIds.map(async (sid) => {
              const sRes = await getStore(sid);
              const sData = sRes?.data || sRes;
              if (sData?.id) storeMetaCache.set(sData.id, sData);
            })
          );
        }
        const grouped = groupByStore(filtered);
        setStores(sortAZ ? [...grouped].sort((a, b) => a.name.localeCompare(b.name)) : grouped);
      } catch (err) {
        if (!background) {
          if (silent) {
            toast.error(getErrorMessage(err, "Could not refresh sellers."));
          } else {
            setStores([]);
            toast.error(getErrorMessage(err, "Could not load sellers."));
          }
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [debouncedQuery, urlCategory, sellerType, sortAZ, toast]
  );

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  useLiveSync(
    () => {
      storeMetaCache.clear();
      loadStores({ silent: true, background: true });
    },
    { topics: ["products", "verifications", "orders"], intervalMs: 8000 }
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
          Campus Sellers
        </h1>
        <div className="flex items-center gap-1.5">
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-1 rounded-full border border-sky-200 dark:border-amber-400/40 bg-sky-50 dark:bg-amber-400/10 px-3 py-1.5 text-[11px] font-semibold text-[#0369A1] dark:text-amber-300"
          >
            <Icon name="bag" className="h-3.5 w-3.5" />
            <span>Products</span>
          </Link>
          <button
            type="button"
            onClick={() => loadStores({ silent: true })}
            disabled={loading || refreshing}
            aria-label="Refresh stores"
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
          placeholder="Search campus sellers"
          aria-label="Search campus sellers"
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
          className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
            sortAZ
              ? "border-sky-300 dark:border-amber-400/50 bg-sky-50 dark:bg-amber-400/15 text-[#0369A1] dark:text-amber-300"
              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
          }`}
        >
          {sortAZ ? "Sorted A–Z" : "Sort A–Z"}
        </button>
      </div>

      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-2" />
      ) : stores.length === 0 ? (
        <EmptyState
          variant="search"
          title="No sellers found"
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
          {stores.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => navigate(`/stores/${s.id}`)}
              className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-left shadow-sm transition active:scale-[0.98]"
            >
              <div className="relative h-20 w-full bg-[#0F2756]">
                {s.bannerUrl && (
                  <img src={s.bannerUrl} alt="" className="h-full w-full object-cover opacity-85" />
                )}
                <div className="absolute -bottom-5 left-3 flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 border-white dark:border-slate-900 bg-sky-100 dark:bg-slate-800 text-xs font-bold text-sky-700 dark:text-amber-300 shadow-sm">
                  {s.logoUrl ? (
                    <img src={s.logoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    s.initials
                  )}
                </div>
              </div>
              <div className="flex flex-1 flex-col px-3 pb-3 pt-6">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{s.name}</span>
                  <VerifiedSeal className="h-3.5 w-3.5 shrink-0" />
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                  {s.description || s.category || "Verified store"}
                </p>
                <div className="mt-auto pt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  {SELLER_TYPE_LABELS[s.sellerType] ?? s.sellerType} · {s.products.length} {s.products.length === 1 ? "item" : "items"}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

