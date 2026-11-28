import useIsMobile from "../../../../hooks/useIsMobile.js";
import MB_StoresPage from "../MobileUI/MB_StoresPage.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import { useToast } from "../../../../components/toast";
import { getProducts, getStore } from "../../../marketplace/api.js";
import apiClient, { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent Seller",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];
const ALL_CATEGORY_OPTION = [{ id: null, name: "All Categories" }];
const PAGE_SIZE = 8;
const storeMetaCache = new Map();

function groupByStore(items, extraStoreMap = storeMetaCache) {
  const map = new Map();
  for (const p of items) {
    const store = p.store || {};
    const storeId = p.storeId || store.id;
    if (!storeId) continue;
    const cachedMeta = extraStoreMap.get(storeId);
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
        pickupLocation: store.pickupLocation ?? cachedMeta?.pickupLocation ?? "QCU Campus Pickup",
        initials: storeName
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase(),
        products: [],
        category: typeof p.category === "string" ? p.category : p.category?.name ?? "",
        minPrice: Number(p.price) || 0,
      });
    }
    const entry = map.get(storeId);
    entry.products.push(p);
    const pPrice = Number(p.price) || 0;
    if (pPrice > 0 && (entry.minPrice === 0 || pPrice < entry.minPrice)) {
      entry.minPrice = pPrice;
    }
  }
  return Array.from(map.values());
}

async function fetchCategories() {
  const res = await apiClient.get("/marketplace/categories");
  return res.data;
}

function StoresDesktop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const urlQuery = searchParams.get("search") || "";
  const urlCategory = searchParams.get("category") || "";

  const [stores, setStores] = useState([]);
  const [categories, setCategories] = useState(ALL_CATEGORY_OPTION);
  const [selectedCategoryName, setSelectedCategoryName] = useState(urlCategory);
  const [sellerType, setSellerType] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [openBadge, setOpenBadge] = useState(null);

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

  const loadStores = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);

      const filters = { limit: 50 };
      if (urlQuery) filters.search = urlQuery;
      if (activeCategoryObj?.id) {
        filters.categoryId = activeCategoryObj.id;
      }
      if (sellerType) filters.sellerType = sellerType;

      try {
        const data = await getProducts(filters);
        const items = Array.isArray(data?.items) ? data.items : [];

        let filteredItems = items;
        if (selectedCategoryName && !activeCategoryObj?.id) {
          const catLower = selectedCategoryName.toLowerCase();
          filteredItems = items.filter((p) => {
            const name = typeof p.category === "string" ? p.category : p.category?.name || "";
            return name.toLowerCase().includes(catLower);
          });
        }

        const uniqueStoreIds = Array.from(
          new Set(filteredItems.map((p) => p.storeId || p.store?.id).filter(Boolean))
        );
        const missingIds = uniqueStoreIds.filter((sid) => !storeMetaCache.has(sid));
        if (missingIds.length > 0) {
          await Promise.allSettled(
            missingIds.map(async (sid) => {
              const sRes = await getStore(sid);
              const sData = sRes?.data || sRes;
              if (sData?.id) {
                storeMetaCache.set(sData.id, sData);
              }
            })
          );
        }

        setStores(groupByStore(filteredItems));
      } catch (err) {
        if (!background) {
          if (silent) {
            toast.error(getErrorMessage(err, "Could not refresh campus sellers."));
          } else {
            setStores([]);
            toast.error(getErrorMessage(err, "Could not load campus sellers."));
          }
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [urlQuery, activeCategoryObj, selectedCategoryName, sellerType, toast]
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
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const totalPages = Math.max(1, Math.ceil(stores.length / PAGE_SIZE));
  const paginatedStores = useMemo(
    () => stores.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [stores, page]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Campus Sellers
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Explore verified QCU student organizations, enterprises, and independent seller profiles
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
            to="/marketplace"
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-amber-400/40 bg-sky-50 dark:bg-amber-400/10 px-3.5 py-2 text-xs font-semibold text-[#0369A1] dark:text-amber-300 shadow-sm transition hover:bg-sky-100 dark:hover:bg-amber-400/20"
          >
            <Icon name="bag" className="h-3.5 w-3.5" />
            <span>Browse Products</span>
          </Link>

          <button
            type="button"
            onClick={() => loadStores({ silent: true })}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm transition hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing…" : "Refresh"}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-5">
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
                    ? "bg-[#0284C7] text-white shadow-sm dark:bg-amber-400 dark:text-slate-950"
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
              {stores.length} verified campus {stores.length === 1 ? "store" : "stores"}
            </span>
          </div>

          {stores.length === 0 ? (
            <EmptyState
              variant="search"
              title="No stores match those filters"
              description="Try clearing your search term or selecting a different category or seller type."
              action={
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950 shadow-sm transition hover:opacity-90"
                >
                  Reset Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {paginatedStores.map((s) => (
                  <article
                    key={s.id}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:border-[#8ACFF8] dark:hover:border-amber-400/60 hover:shadow-[0_12px_24px_-4px_rgba(2,132,199,0.12)]"
                  >
                    <div className="relative h-28 overflow-hidden bg-[#0F2756]">
                      {s.bannerUrl && (
                        <img
                          src={s.bannerUrl}
                          alt=""
                          className="h-full w-full object-cover opacity-85 transition duration-300 group-hover:scale-105"
                        />
                      )}
                    </div>
                    <div className="relative px-5 pb-4 pt-9 flex-1 flex flex-col">
                      <div className="absolute -top-7 left-5 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-4 border-white dark:border-slate-900 bg-sky-100 dark:bg-slate-800 text-sm font-bold text-sky-700 dark:text-amber-300 shadow-sm">
                        {s.logoUrl ? (
                          <img src={s.logoUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          s.initials
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                          <Link
                            to={`/stores/${s.id}`}
                            className="after:absolute after:inset-0 focus:outline-none focus-visible:underline"
                          >
                            {s.name}
                          </Link>
                        </h2>
                        <button
                          type="button"
                          aria-label={`Verified seller badge for ${s.name}`}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setOpenBadge(openBadge === s.id ? null : s.id);
                          }}
                          className="relative z-10 flex shrink-0 items-center rounded-full p-0.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <VerifiedSeal className="h-4 w-4" />
                          {openBadge === s.id && (
                            <span className="absolute right-0 top-6 z-20 w-44 rounded-lg bg-slate-900 dark:bg-slate-800 px-2.5 py-1.5 text-[10px] font-medium text-white shadow-xl border border-slate-700">
                              Verified QCU campus seller
                            </span>
                          )}
                        </button>
                      </div>

                      <p className="mt-1.5 line-clamp-2 min-h-[2.25rem] text-xs text-slate-500 dark:text-slate-400">
                        {s.description || s.category || "Verified student store"}
                      </p>

                      <div className="mt-auto pt-4">
                        <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <span className="truncate pr-2">
                            {SELLER_TYPE_LABELS[s.sellerType] ?? s.sellerType} · {s.products.length} {s.products.length === 1 ? "item" : "items"}
                          </span>
                          <span className="shrink-0 text-slate-800 dark:text-amber-300 font-bold">
                            from ₱{Number(s.minPrice).toLocaleString("en-PH")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
                totalItems={stores.length}
                pageSize={PAGE_SIZE}
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function StoresPage() {
  return useIsMobile() ? <MB_StoresPage /> : <StoresDesktop />;
}

