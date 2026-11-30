import useIsMobile from "../../../../hooks/useIsMobile.js";
import MB_StoresPage from "../MobileUI/MB_StoresPage.jsx";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import Pagination from "../../../../components/Pagination.jsx";
import { useToast } from "../../../../components/toast";
import { getStores } from "../../../marketplace/api.js";
import apiClient, { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { useFilterParams } from "../../../../hooks/useFilterParams.js";
import { buildMarketplaceCategoryOptions, resolveStoreCategories } from "../../../../lib/categories.js";
import { ActiveFilterChips, FilterBar, FilterMenu } from "../../../../components/filters";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent Seller",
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
const PAGE_SIZE = 8;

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
      pickupLocation: s.pickupLocation || "QCU Campus Pickup",
      isOpen: s.isOpen !== false,
      approvalStatus: s.approvalStatus || "VERIFIED",
      initials: storeName
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase(),
      productCount: Number(s.productCount ?? s.products?.length ?? 0),
      category: resolveStoreCategories(s).join(", "),
      minPrice: Number(s.minPrice ?? 0),
    };
  });
}

async function fetchCategories() {
  const res = await apiClient.get("/marketplace/categories");
  return res.data;
}

function StoresDesktop() {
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
  const [paginationMeta, setPaginationMeta] = useState({ total: 0, totalPages: 1 });
  const [categories, setCategories] = useState(() => buildMarketplaceCategoryOptions());
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [openBadge, setOpenBadge] = useState(null);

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

  const loadStores = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (values.category && !categoriesLoaded) return;
      if (!silent && !background) setLoading(true);

      const filters = {
        page: values.page,
        limit: PAGE_SIZE,
        sort: values.sort,
      };
      if (values.search) filters.search = values.search;
      if (activeCategoryObj?.id) {
        filters.categoryId = activeCategoryObj.id;
      }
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
          setStores([]);
          setPaginationMeta({ total: 0, totalPages: 1 });
          toast.error(getErrorMessage(err, "Could not load campus sellers."));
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

  const totalPages = paginationMeta.totalPages;
  const totalItems = paginationMeta.total;
  const paginatedStores = stores;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Campus Sellers
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Explore verified QCU student organizations, enterprises, and independent seller profiles
          </p>
        </div>
      </div>

      <FilterBar
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        onClearSearch={clearSearch}
        searchPlaceholder="Search campus sellers by store name or description..."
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
          Open Now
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

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-4" role="group" aria-label="Store categories">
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
            resultLabel={totalItems === 1 ? "verified campus store" : "verified campus stores"}
            onClearAll={resetFilters}
          />

          {stores.length === 0 ? (
            <EmptyState
              variant="search"
              title="No stores match those filters"
              description="Try clearing your search term or selecting a different category or seller type."
              action={
                <button
                  type="button"
                  onClick={resetFilters}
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
                      {!s.isOpen && (
                        <span className="absolute right-2.5 top-2.5 rounded-full bg-rose-600/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm">
                          Closed
                        </span>
                      )}
                    </div>
                    <div className="pointer-events-none absolute top-[5.25rem] left-5 z-10 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-4 border-white dark:border-slate-900 bg-sky-100 dark:bg-slate-800 text-sm font-bold text-sky-700 dark:text-amber-300 shadow-sm">
                      {s.logoUrl ? (
                        <img src={s.logoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        s.initials
                      )}
                    </div>
                    <div className="px-5 pb-4 pt-9 flex-1 flex flex-col">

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
                            {SELLER_TYPE_LABELS[s.sellerType] ?? s.sellerType} · {s.productCount} {s.productCount === 1 ? "item" : "items"}
                          </span>
                          <span className="shrink-0 text-slate-800 dark:text-amber-300 font-bold">
                            {s.minPrice > 0 ? `from ₱${Number(s.minPrice).toLocaleString("en-PH")}` : "No items yet"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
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
    </div>
  );
}

export default function StoresPage() {
  return useIsMobile() ? <MB_StoresPage /> : <StoresDesktop />;
}

