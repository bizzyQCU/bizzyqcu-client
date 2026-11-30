import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchInventory,
  updateProductStock,
  fetchCategories,
  fetchStoreInfo,
} from './inventoryService';
import {
  PAGE_SIZE,
  STOCK_STATUS,
  clampStock,
  computeSummary,
  filterProducts,
  sortProducts,
} from './inventoryUtils';
import { emitLiveSync } from '../../../../../../lib/liveSync.js';
import useLiveSync from '../../../../../../hooks/useLiveSync.js';
import { useFilterParams } from '../../../../../../hooks/useFilterParams.js';

const INVENTORY_FILTER_DEFAULTS = {
  search: '',
  category: 'all',
  stockStatus: STOCK_STATUS.ALL,
  verification: 'all',
  availability: 'all',
  sort: 'newest',
  page: 1,
};

/**
 * All state + logic for the Inventory Management page.
 *
 * - `products`   : SAVED stock from the server. Stepper edits live in `drafts`
 *                  until confirmed, so rows don't jump while being adjusted.
 * - `categories` : string[] for the filter dropdown, loaded from the API.
 * - `storeInfo`  : { name, location } for the SellerTopBar, loaded from the API.
 *
 * Data comes from inventoryService.js which calls bizzyqcu-server.
 */
export default function useInventory() {
  const [products,   setProducts]   = useState([]);
  const [categories, setCategories] = useState([]);
  const [storeInfo,  setStoreInfo]  = useState({ name: '', location: '' });
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);

  const {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    resetFilters,
  } = useFilterParams(INVENTORY_FILTER_DEFAULTS);

  const search = searchInput;
  const setSearch = useCallback(
    (val) => {
      if (!val) clearSearch();
      else setSearchInput(val);
    },
    [clearSearch, setSearchInput]
  );
  const category = values.category || 'all';
  const setCategory = useCallback((val) => setFilter('category', val), [setFilter]);
  const stockStatus = values.stockStatus || STOCK_STATUS.ALL;
  const setStockStatus = useCallback((val) => setFilter('stockStatus', val), [setFilter]);
  const verification = values.verification || 'all';
  const setVerification = useCallback((val) => setFilter('verification', val), [setFilter]);
  const availability = values.availability || 'all';
  const setAvailability = useCallback((val) => setFilter('availability', val), [setFilter]);
  const sortKey = values.sort || 'newest';
  const setSortKey = useCallback((val) => setFilter('sort', val), [setFilter]);
  const page = values.page || 1;
  const setPage = useCallback((val) => setFilter('page', val), [setFilter]);

  const [drafts, setDrafts] = useState({});

  const load = useCallback(async ({ silent = false, background = false } = {}) => {
    if (!silent && !background) {
      setLoading(true);
    }
    if (!background) {
      setError(null);
    }
    try {
      // Load products, categories, and store info in parallel.
      const [fetchedProducts, fetchedCategories, fetchedStore] = await Promise.all([
        fetchInventory(),
        fetchCategories(),
        fetchStoreInfo(),
      ]);
      setProducts(fetchedProducts);
      setCategories(fetchedCategories);
      setStoreInfo(fetchedStore);
      setError(null);
    } catch (err) {
      if (!background) {
        setError(err.apiMessage || err.message || 'Failed to load inventory.');
      }
    } finally {
      if (!silent && !background) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useLiveSync(
    () => load({ silent: true, background: true }),
    { topics: ['products', 'orders', 'verifications'], intervalMs: 8000 }
  );

  const summary = useMemo(() => computeSummary(products), [products]);

  const visible = useMemo(
    () =>
      sortProducts(
        filterProducts(products, {
          search: values.search,
          category,
          stockStatus,
          verification,
          availability,
        }),
        sortKey
      ),
    [products, values.search, category, stockStatus, verification, availability, sortKey],
  );

  const totalPages  = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems   = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const setDraft = useCallback(
    (productId, value) => {
      const next = clampStock(value);
      setDrafts((prev) => {
        const saved = products.find((p) => p.id === productId)?.stock;
        const copy  = { ...prev };
        if (next === saved) delete copy[productId];
        else copy[productId] = next;
        return copy;
      });
    },
    [products],
  );

  const discardDraft = useCallback((productId) => {
    setDrafts((prev) => { const copy = { ...prev }; delete copy[productId]; return copy; });
  }, []);

  const saveStock = useCallback(async (productId, newStock) => {
    const updated = await updateProductStock(productId, newStock);
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...updated } : p)));
    setDrafts((prev)   => { const copy = { ...prev }; delete copy[productId]; return copy; });
    emitLiveSync('products', { productId });
    return updated;
  }, []);

  return {
    loading, error, reload: load, summary,
    // filters
    search, setSearch, category, setCategory,
    stockStatus, setStockStatus,
    verification, setVerification,
    availability, setAvailability,
    sortKey, setSortKey, resetFilters,
    // pagination
    page: currentPage, setPage, totalPages,
    totalResults: visible.length, pageSize: PAGE_SIZE, pageItems,
    // stock editing
    drafts, setDraft, discardDraft, saveStock,
    // metadata from API
    categories,
    storeInfo,
  };
}
