import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import { useToast } from "../../../../components/toast";
import { getCategories, getStores } from "../../../marketplace/api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { useFilterParams } from "../../../../hooks/useFilterParams.js";
import { buildMarketplaceCategories, resolveStoreCategories } from "../../../../lib/categories.js";
import { ActiveFilterChips, FilterBar, FilterMenu } from "../../../../components/filters";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent",
};
const SELLER_TYPE_ENUMS = ["STUDENT_ENTERPRISE", "RECOGNIZED_ORGANIZATION", "INDEPENDENT_SELLER"];
const STORE_SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "products_desc", label: "Most Products" },
];
const STORE_FILTER_DEFAULTS = {
  search: "",
  category: "",
  sellerType: "",
  openOnly: false,
  paymongoVerified: false,
  sort: "newest",
  page: 1,
};

function mapServerStores(items = []) {
  return items.map((s) => {
    const storeName = s.name || "Campus Store";
    return {
      id: s.id,
      name: storeName,
      description: s.description || "",
      bannerUrl: s.bannerUrl ? resolveMediaUrl(s.bannerUrl) : null,
      logoUrl: s.logoUrl ? resolveMediaUrl(s.logoUrl) : null,
      sellerType: s.sellerProfile?.sellerType ?? s.sellerType ?? "STUDENT_ENTERPRISE",
      isOpen: s.isOpen !== false,
      initials: storeName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase(),
      productCount: Number(s.productCount ?? s.products?.length ?? 0),
      category: resolveStoreCategories(s).join(", "),
    };
  });
}

export default function MB_StoresPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    resetFilters,
  } = useFilterParams(STORE_FILTER_DEFAULTS);

  const [stores, setStores] = useState([]);
  const [categories, setCategories] = useState(() => buildMarketplaceCategories());
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [paginationMeta, setPaginationMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    getCategories()
      .then((res) => {
        const list = res?.data ?? [];
        setCategories(buildMarketplaceCategories(list));
      })
      .catch(() => {})
      .finally(() => setCategoriesLoaded(true));
  }, []);

  const activeCategoryObj = useMemo(() => {
    if (!values.category) return null;
    const lower = values.category.toLowerCase();
    return (
      categories.find(
        (c) =>
          c.id &&
          (c.name?.toLowerCase() === lower || c.slug?.toLowerCase() === lower)
      ) || null
    );
  }, [categories, values.category]);

  const loadStores = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (values.category && !categoriesLoaded) return;
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);

      const filters = { page: values.page, limit: 12, sort: values.sort };
      if (values.search) filters.search = values.search;
      if (activeCategoryObj?.id) filters.categoryId = activeCategoryObj.id;
      if (values.sellerType) filters.sellerType = values.sellerType;
      if (values.openOnly) filters.openOnly = "true";
      if (values.paymongoVerified) filters.paymongoVerified = "true";

      try {
        const data = await getStores(filters);
        const items = Array.isArray(data?.items) ? data.items : [];
        const serverPag = data?.pagination || {};
        let mapped = mapServerStores(items);
        if (values.category && !activeCategoryObj?.id) {
          const catLower = values.category.toLowerCase();
          mapped = mapped.filter((s) => s.category.toLowerCase().includes(catLower));
          setStores(mapped);
          setPaginationMeta({
            total: mapped.length,
            totalPages: 1,
          });
        } else {
          setStores(mapped);
          setPaginationMeta({
            total: Number(serverPag.total ?? mapped.length),
            totalPages: Math.max(1, Number(serverPag.totalPages ?? 1)),
          });
        }
      } catch (err) {
        if (!background) {
          if (silent) {
            toast.error(getErrorMessage(err, "Could not refresh sellers."));
          } else {
            setStores([]);
            setPaginationMeta({ total: 0, totalPages: 1 });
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
    [
      values.page,
      values.sort,
      values.search,
      values.category,
      values.sellerType,
      values.openOnly,
      values.paymongoVerified,
      categoriesLoaded,
      activeCategoryObj,
      toast,
    ]
  );

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  useLiveSync(
    () => {
      loadStores({ silent: true, background: true });
    },
    { topics: ["products", "verifications", "orders"], intervalMs: 8000 }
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
    if (values.sellerType) {
      list.push({
        key: "sellerType",
        label: `Seller: ${SELLER_TYPE_LABELS[values.sellerType] || values.sellerType}`,
        onRemove: () => setFilter("sellerType", ""),
      });
    }
    if (values.openOnly) {
      list.push({
        key: "openOnly",
        label: "Open Only",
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
  }, [values, clearSearch, setFilter]);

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

      <FilterBar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        onClearSearch={clearSearch}
        searchPlaceholder="Search campus sellers..."
        searchLabel="Search campus sellers"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort campus sellers"
            value={values.sort}
            options={STORE_SORT_OPTIONS}
            onChange={(nextSort) => setFilter("sort", nextSort)}
            align="right"
          />
        }
      >
        <button
          type="button"
          aria-pressed={Boolean(values.openOnly)}
          onClick={() => setFilter("openOnly", !values.openOnly)}
          className={`h-10 rounded-xl border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
            values.openOnly
              ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
              : "bg-white border-slate-200 text-slate-700 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200"
          }`}
        >
          Open Now
        </button>

        <button
          type="button"
          aria-pressed={Boolean(values.paymongoVerified)}
          onClick={() => setFilter("paymongoVerified", !values.paymongoVerified)}
          className={`h-10 rounded-xl border px-3 text-xs font-bold transition-colors whitespace-nowrap ${
            values.paymongoVerified
              ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
              : "bg-white border-slate-200 text-slate-700 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200"
          }`}
        >
          GCash Verified
        </button>
      </FilterBar>

      <div
        className="flex gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-1"
        role="group"
        aria-label="Seller type"
      >
        {SELLER_TYPE_ENUMS.map((enumVal) => {
          const selected = values.sellerType === enumVal;
          return (
            <button
              key={enumVal}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter("sellerType", selected ? "" : enumVal)}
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
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar" role="group" aria-label="Store categories">
          <button
            type="button"
            aria-pressed={!values.category}
            onClick={() => setFilter("category", "")}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              !values.category
                ? "bg-slate-900 text-white dark:bg-amber-400 dark:text-slate-950"
                : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => {
            const lowerCat = String(values.category || "").toLowerCase();
            const selected =
              lowerCat === cat.name?.toLowerCase() ||
              Boolean(cat.slug && lowerCat === cat.slug.toLowerCase());
            return (
              <button
                key={cat.id || cat.slug || cat.name}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter("category", selected ? "" : cat.name)}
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

      <ActiveFilterChips
        chips={activeChips}
        totalCount={loading ? undefined : paginationMeta.total}
        resultLabel={paginationMeta.total === 1 ? "seller" : "sellers"}
        onClearAll={resetFilters}
      />

      {loading ? (
        <SkeletonGrid count={4} columns="grid-cols-2" />
      ) : stores.length === 0 ? (
        <EmptyState
          variant="search"
          title="No sellers found"
          description="Try clearing your search or adjusting category or seller-type filters."
          action={
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <>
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
                {!s.isOpen && (
                  <span className="absolute right-2 top-2 rounded-full bg-rose-600/90 px-2 py-0.5 text-[9px] font-bold text-white">
                    Closed
                  </span>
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
                  {SELLER_TYPE_LABELS[s.sellerType] ?? s.sellerType} · {s.productCount} {s.productCount === 1 ? "item" : "items"}
                </div>
              </div>
            </button>
          ))}
        </div>
        {paginationMeta.totalPages > 1 && (
          <Pagination
            page={values.page}
            totalPages={paginationMeta.totalPages}
            onPageChange={(nextPage) => setFilter("page", nextPage)}
            totalItems={paginationMeta.total}
            pageSize={12}
          />
        )}
        </>
      )}
    </div>
  );
}

