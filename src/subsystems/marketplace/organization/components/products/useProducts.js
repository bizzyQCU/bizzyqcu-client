import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  getMyStore,
  getCategories,
  getSellerProducts,
  createProduct,
  updateProduct,
  deleteProduct as deleteSellerProduct,
  setProductAvailability,
  uploadMultipleFiles,
  getErrorMessage,
} from "../../../api";
import { toast } from "../../../../../components/toast";
import { useSellerBrand } from "../../../shared/SellerBrandContext.jsx";
import { resolveMediaUrl } from "../../../../../lib/mediaUrl.js";
import { emitLiveSync } from "../../../../../lib/liveSync.js";
import useLiveSync from "../../../../../hooks/useLiveSync.js";
import { useFilterParams } from "../../../../../hooks/useFilterParams.js";
import {
  buildMarketplaceCategories,
  clearProductCategoryOverride,
  getCategoryOptionValue,
  isQaTestCategory,
  resolveProductCategoryName,
  setProductCategoryOverride,
} from "../../../../../lib/categories.js";

const PAGE_SIZE = 9;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function findMatchingCategory(categoryList, categoryId, categoryName) {
  if (!Array.isArray(categoryList)) return null;
  const targetName = categoryName ? String(categoryName).toLowerCase() : "";
  return (
    categoryList.find(
      (c) =>
        getCategoryOptionValue(c) === categoryId ||
        (c.id && c.id === categoryId) ||
        (c.slug && c.slug === categoryId) ||
        (targetName && c.name?.toLowerCase() === targetName)
    ) || null
  );
}

const SELLER_PRODUCTS_FILTER_DEFAULTS = {
  search: "",
  categories: [],
  approvalStatuses: [],
  availabilities: [],
  stockLevels: [],
  minPrice: "",
  maxPrice: "",
  sort: "newest",
  page: 1,
};

/**
 * Normalises a raw product returned from the server into standard UI fields.
 */
function normaliseProduct(raw) {
  if (!raw) return null;
  return {
    id: raw.id,
    storeId: raw.storeId,
    categoryId: raw.categoryId || raw.category?.id || "",
    categoryName: resolveProductCategoryName(raw, "Campus Item"),
    name: raw.name || "Untitled Product",
    description: raw.description || "",
    price: Number(raw.price) || 0,
    stockQuantity: Number(raw.stockQuantity) || 0,
    imageUrls: Array.isArray(raw.imageUrls) ? raw.imageUrls : [],
    isAvailable: raw.isAvailable !== false,
    approvalStatus: raw.approvalStatus || "PENDING",
    rejectionReason: raw.rejectionReason || null,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function isAcceptedBackendImageUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/")
  );
}

function normaliseBackendImageUrl(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith("blob:")) return "";
  if (isAcceptedBackendImageUrl(trimmed)) return trimmed;
  const resolved = resolveMediaUrl(trimmed);
  return isAcceptedBackendImageUrl(resolved) ? resolved : "";
}

function extractUploadedUrls(uploadRes) {
  const rawList =
    (Array.isArray(uploadRes?.urls) && uploadRes.urls) ||
    (Array.isArray(uploadRes?.data) && uploadRes.data.map((d) => (typeof d === "string" ? d : d?.url))) ||
    (uploadRes?.url ? [uploadRes.url] : []);

  return rawList.map(normaliseBackendImageUrl).filter(Boolean);
}

export function useProducts() {
  const brand = useSellerBrand();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(() => buildMarketplaceCategories());
  const fallbackCategoryIdRef = useRef(null);
  const categoriesStatusRef = useRef("loading");
  const [storeInfo, setStoreInfo] = useState({
    id: null,
    name: brand.defaultStoreName,
    pickupLocation: brand.defaultPickupLocation,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  const {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    setFilters,
    resetFilters,
  } = useFilterParams(SELLER_PRODUCTS_FILTER_DEFAULTS);

  const searchTerm = searchInput;
  const appliedFilters = useMemo(
    () => ({
      categories: Array.isArray(values.categories) ? values.categories : [],
      approvalStatuses: Array.isArray(values.approvalStatuses) ? values.approvalStatuses : [],
      availabilities: Array.isArray(values.availabilities) ? values.availabilities : [],
      stockLevels: Array.isArray(values.stockLevels) ? values.stockLevels : [],
      minPrice: values.minPrice ?? "",
      maxPrice: values.maxPrice ?? "",
    }),
    [
      values.categories,
      values.approvalStatuses,
      values.availabilities,
      values.stockLevels,
      values.minPrice,
      values.maxPrice,
    ]
  );
  const sortBy = values.sort || "newest";
  const currentPage = values.page || 1;

  const fetchStoreInfo = useCallback(async () => {
    try {
      const res = await getMyStore();
      const store = res?.data || res;
      if (store && store.id) {
        setStoreInfo({
          id: store.id,
          name: store.name || brand.defaultStoreName,
          pickupLocation: store.pickupLocation || brand.defaultPickupLocation,
        });
        return store;
      }
    } catch {
      // Unregistered or pending store handled cleanly by storeInfo check on create
    }
    return null;
  }, [brand.defaultStoreName, brand.defaultPickupLocation]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await getCategories();
      const raw = res?.data ?? res?.items ?? res;
      const list = Array.isArray(raw) ? raw : [];
      const firstUuid = list.find((c) => UUID_RE.test(String(c?.id || "")))?.id || null;
      fallbackCategoryIdRef.current = firstUuid;
      categoriesStatusRef.current = firstUuid ? "ready" : "empty";
      const merged = buildMarketplaceCategories(list);
      setCategories(merged);
      return merged;
    } catch {
      categoriesStatusRef.current = "error";
      // Keep existing categories if request fails
    }
    return buildMarketplaceCategories();
  }, []);

  const fetchProducts = useCallback(async ({ silent = false, background = false } = {}) => {
    if (!silent && !background) {
      setLoading(true);
    }
    if (!background) {
      setError(null);
    }
    try {
      const res = await getSellerProducts({ limit: 100 });
      const rawList = res?.items || res?.data || [];
      const normalised = (Array.isArray(rawList) ? rawList : [])
        .map(normaliseProduct)
        .filter(Boolean);
      setProducts(normalised);
      setError(null);
    } catch (err) {
      if (!background) {
        const msg = getErrorMessage(err, "Unable to fetch seller products.");
        setError(msg);
        toast.error(msg);
      }
    } finally {
      if (!silent && !background) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchStoreInfo();
    fetchCategories();
    fetchProducts();
  }, [fetchStoreInfo, fetchCategories, fetchProducts]);

  // Real-time sync when admin approves/rejects products or buyer orders change stock
  useLiveSync(
    () => fetchProducts({ silent: true, background: true }),
    { topics: ["products", "verifications", "orders"], intervalMs: 8000 }
  );

  const metrics = useMemo(() => {
    const total = products.length;
    const active = products.filter(
      (p) =>
        p.isAvailable &&
        Number(p.stockQuantity) > 0 &&
        (p.approvalStatus === "APPROVED" || p.approvalStatus === "VERIFIED")
    ).length;
    const pending = products.filter((p) => p.approvalStatus === "PENDING").length;
    const stockAlerts = products.filter((p) => Number(p.stockQuantity) <= 5).length;

    return { total, active, pending, stockAlerts };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const minVal = String(appliedFilters.minPrice ?? "").trim() !== "" ? Number(appliedFilters.minPrice) : null;
    const maxVal = String(appliedFilters.maxPrice ?? "").trim() !== "" ? Number(appliedFilters.maxPrice) : null;

    return products
      .filter((product) => {
        if (values.search && values.search.trim()) {
          const query = values.search.trim().toLowerCase();
          const nameMatch = product.name?.toLowerCase().includes(query);
          const descMatch = product.description?.toLowerCase().includes(query);
          const catMatch = product.categoryName?.toLowerCase().includes(query);
          if (!nameMatch && !descMatch && !catMatch) return false;
        }

        if (appliedFilters.categories.length > 0) {
          const filterSet = new Set(
            appliedFilters.categories.map((v) => String(v || "").toLowerCase())
          );
          const prodCatObj = categories.find(
            (c) =>
              (c.id && c.id === product.categoryId) ||
              c.name?.toLowerCase() === String(product.categoryName || "").toLowerCase()
          );
          const matchCat =
            (product.categoryId && filterSet.has(String(product.categoryId).toLowerCase())) ||
            (product.categoryName && filterSet.has(String(product.categoryName).toLowerCase())) ||
            (prodCatObj &&
              (filterSet.has(getCategoryOptionValue(prodCatObj).toLowerCase()) ||
                (prodCatObj.slug && filterSet.has(prodCatObj.slug.toLowerCase())) ||
                (prodCatObj.name && filterSet.has(prodCatObj.name.toLowerCase()))));
          if (!matchCat) return false;
        }

        if (appliedFilters.approvalStatuses.length > 0) {
          const matchStatus = appliedFilters.approvalStatuses.some((st) => {
            if (st === "APPROVED" || st === "VERIFIED") {
              return (
                product.approvalStatus === "APPROVED" ||
                product.approvalStatus === "VERIFIED"
              );
            }
            return product.approvalStatus === st;
          });
          if (!matchStatus) return false;
        }

        if (appliedFilters.availabilities.length > 0) {
          const matchAvail = appliedFilters.availabilities.some((av) => {
            if (av === "AVAILABLE") return product.isAvailable === true;
            if (av === "UNAVAILABLE") return product.isAvailable === false;
            return false;
          });
          if (!matchAvail) return false;
        }

        if (appliedFilters.stockLevels.length > 0) {
          const qty = Number(product.stockQuantity) || 0;
          const matchStock = appliedFilters.stockLevels.some((lvl) => {
            if (lvl === "IN_STOCK") return qty > 5;
            if (lvl === "LOW_STOCK") return qty > 0 && qty <= 5;
            if (lvl === "OUT_OF_STOCK") return qty === 0;
            return false;
          });
          if (!matchStock) return false;
        }

        const priceNum = Number(product.price) || 0;
        if (minVal !== null && Number.isFinite(minVal) && priceNum < minVal) return false;
        if (maxVal !== null && Number.isFinite(maxVal) && priceNum > maxVal) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
        if (sortBy === "oldest") return new Date(a.createdAt) - new Date(b.createdAt);
        if (sortBy === "price_asc") return Number(a.price) - Number(b.price);
        if (sortBy === "price_desc") return Number(b.price) - Number(a.price);
        if (sortBy === "name_asc") return String(a.name || "").localeCompare(String(b.name || ""));
        if (sortBy === "stock_asc") return Number(a.stockQuantity) - Number(b.stockQuantity);
        if (sortBy === "stock_desc") return Number(b.stockQuantity) - Number(a.stockQuantity);
        return 0;
      });
  }, [products, categories, values.search, appliedFilters, sortBy]);

  const totalItems = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, totalItems);
  const paginatedProducts = useMemo(
    () => filteredProducts.slice(startIndex, endIndex),
    [filteredProducts, startIndex, endIndex]
  );

  const activeFiltersCount = useMemo(
    () =>
      appliedFilters.categories.length +
      appliedFilters.approvalStatuses.length +
      appliedFilters.availabilities.length +
      appliedFilters.stockLevels.length +
      (appliedFilters.minPrice !== "" || appliedFilters.maxPrice !== "" ? 1 : 0),
    [appliedFilters]
  );

  const applyFilters = useCallback(
    (newFilters) => {
      setFilters({
        categories: Array.isArray(newFilters.categories) ? newFilters.categories : [],
        approvalStatuses: Array.isArray(newFilters.approvalStatuses) ? newFilters.approvalStatuses : [],
        availabilities: Array.isArray(newFilters.availabilities) ? newFilters.availabilities : [],
        stockLevels: Array.isArray(newFilters.stockLevels) ? newFilters.stockLevels : [],
        minPrice: newFilters.minPrice ?? "",
        maxPrice: newFilters.maxPrice ?? "",
      });
    },
    [setFilters]
  );

  const clearAllFilters = useCallback(() => {
    resetFilters();
  }, [resetFilters]);

  const handleSetSearchTerm = useCallback(
    (val) => {
      if (!val) clearSearch();
      else setSearchInput(val);
    },
    [clearSearch, setSearchInput]
  );

  const handleSetSortBy = useCallback(
    (val) => {
      setFilter("sort", val);
    },
    [setFilter]
  );

  const handlePageChange = useCallback(
    (pageNumber) => {
      if (pageNumber >= 1 && pageNumber <= totalPages) {
        setFilter("page", pageNumber);
      }
    },
    [totalPages, setFilter]
  );

  // Add Product (uploads files to POST /upload/multiple, then calls POST /marketplace/products)
  const addProduct = useCallback(
    async (newProductData, imageFiles = []) => {
      setActionLoading(true);
      setActionError(null);
      try {
        let currentStoreId = storeInfo?.id;
        if (!currentStoreId) {
          const store = await fetchStoreInfo();
          currentStoreId = store?.id;
        }
        if (!currentStoreId) {
          throw new Error(
            "Store profile not found. Please complete store registration in Settings before adding products."
          );
        }

        const hasLoadedUuids = categories.some((c) => UUID_RE.test(String(c?.id || "")));
        let freshCats = hasLoadedUuids ? categories : await fetchCategories();
        let selectedCat = findMatchingCategory(
          freshCats,
          newProductData.categoryId,
          newProductData.categoryName
        );
        let hasRealCategoryUuid = UUID_RE.test(String(selectedCat?.id || ""));
        let resolvedCategoryId = hasRealCategoryUuid
          ? selectedCat.id
          : UUID_RE.test(String(newProductData.categoryId || ""))
            ? newProductData.categoryId
            : fallbackCategoryIdRef.current;

        if (!UUID_RE.test(String(resolvedCategoryId || "")) && hasLoadedUuids) {
          freshCats = await fetchCategories();
          selectedCat = findMatchingCategory(
            freshCats,
            newProductData.categoryId,
            newProductData.categoryName
          );
          hasRealCategoryUuid = UUID_RE.test(String(selectedCat?.id || ""));
          resolvedCategoryId = hasRealCategoryUuid
            ? selectedCat.id
            : UUID_RE.test(String(newProductData.categoryId || ""))
              ? newProductData.categoryId
              : fallbackCategoryIdRef.current;
        }

        const selectedCategoryName = selectedCat?.name || newProductData.categoryName || "";
        if (!UUID_RE.test(String(resolvedCategoryId || ""))) {
          if (categoriesStatusRef.current === "empty") {
            throw new Error(
              "No product categories exist on the server yet. Seed categories in the backend database and try again."
            );
          }
          throw new Error("Product categories are still loading or unavailable. Please try again.");
        }

        const filesToUpload = Array.isArray(imageFiles)
          ? imageFiles.filter((f) => f instanceof File || f instanceof Blob)
          : [];
        let uploadedUrls = [];
        if (filesToUpload.length > 0) {
          const uploadRes = await uploadMultipleFiles(filesToUpload, "products");
          uploadedUrls = extractUploadedUrls(uploadRes);
          if (uploadedUrls.length === 0) {
            throw new Error("Image upload succeeded without returning valid image URLs.");
          }
        }

        const existingUrls = Array.isArray(newProductData.imageUrls)
          ? newProductData.imageUrls.map(normaliseBackendImageUrl).filter(Boolean)
          : [];
        const backendImageUrls = uploadedUrls.length > 0 ? uploadedUrls : existingUrls;

        if (backendImageUrls.length === 0) {
          throw new Error("Please upload at least one valid product image.");
        }

        const payload = {
          storeId: currentStoreId,
          categoryId: resolvedCategoryId,
          name: newProductData.name.trim(),
          description: newProductData.description.trim(),
          price: parseFloat(newProductData.price),
          stockQuantity: parseInt(newProductData.stockQuantity, 10),
          imageUrls: backendImageUrls,
        };

        const res = await createProduct(payload);
        const createdRaw = res?.data || res;
        if (createdRaw?.id) {
          if (hasRealCategoryUuid) {
            clearProductCategoryOverride(createdRaw.id);
          } else if (selectedCategoryName && !isQaTestCategory(selectedCategoryName)) {
            setProductCategoryOverride(createdRaw.id, selectedCategoryName);
          }
        }
        const created = normaliseProduct({
          ...createdRaw,
          ...(selectedCategoryName && !isQaTestCategory(selectedCategoryName)
            ? { categoryName: selectedCategoryName }
            : {}),
        });

        if (newProductData.isAvailable === false) {
          try {
            await setProductAvailability(created.id, false);
            created.isAvailable = false;
          } catch {
            // Non-blocking: product was created
          }
        }

        setProducts((prev) => [created, ...prev]);
        setFilter("page", 1);
        emitLiveSync("products", { productId: created.id });
        emitLiveSync("verifications", { productId: created.id });
        toast.success(`Added "${created.name}" — sent to admin for approval.`);
        return created;
      } catch (err) {
        const msg = getErrorMessage(err);
        setActionError(msg);
        toast.error(msg);
        throw err;
      } finally {
        setActionLoading(false);
      }
    },
    [storeInfo?.id, categories, fetchStoreInfo, fetchCategories, setFilter]
  );

  // Edit Product (uploads any newly added files, merges with kept URLs, calls PATCH /marketplace/products/:id)
  const editProduct = useCallback(
    async (productId, updatedData, imageFiles = []) => {
      setActionLoading(true);
      setActionError(null);
      try {
        const rawImages = Array.isArray(updatedData.rawImages) ? updatedData.rawImages : [];
        const newFileEntries = rawImages.filter((img) => img?.file instanceof File || img?.file instanceof Blob);
        const filesToUpload =
          newFileEntries.length > 0
            ? newFileEntries.map((img) => img.file)
            : Array.isArray(imageFiles)
              ? imageFiles.filter((f) => f instanceof File || f instanceof Blob)
              : [];

        let uploadedUrls = [];
        if (filesToUpload.length > 0) {
          const uploadRes = await uploadMultipleFiles(filesToUpload, "products");
          uploadedUrls = extractUploadedUrls(uploadRes);
          if (uploadedUrls.length === 0) {
            throw new Error("Image upload failed to return valid image URLs.");
          }
        }

        let mergedImageUrls = [];
        if (rawImages.length > 0) {
          let uploadIdx = 0;
          mergedImageUrls = rawImages
            .map((img) => {
              if (img?.file instanceof File || img?.file instanceof Blob) {
                const nextUrl = uploadedUrls[uploadIdx] || "";
                uploadIdx += 1;
                return nextUrl;
              }
              return normaliseBackendImageUrl(img?.url);
            })
            .filter(Boolean);
        } else {
          mergedImageUrls = [
            ...uploadedUrls,
            ...(Array.isArray(updatedData.imageUrls)
              ? updatedData.imageUrls.map(normaliseBackendImageUrl).filter(Boolean)
              : []),
          ];
        }

        const selectedCat = findMatchingCategory(
          categories,
          updatedData.categoryId,
          updatedData.categoryName
        );
        const selectedCategoryName = selectedCat?.name || updatedData.categoryName || "";
        const hasRealCategoryUuid = UUID_RE.test(String(selectedCat?.id || ""));

        const payload = {};
        if (hasRealCategoryUuid) {
          payload.categoryId = selectedCat.id;
        } else if (
          UUID_RE.test(String(updatedData.categoryId || "")) &&
          !isQaTestCategory(selectedCategoryName)
        ) {
          payload.categoryId = updatedData.categoryId;
        }
        if (updatedData.name) payload.name = updatedData.name.trim();
        if (updatedData.description !== undefined) {
          payload.description = updatedData.description.trim();
        }
        if (updatedData.price !== undefined) {
          payload.price = parseFloat(updatedData.price);
        }
        if (updatedData.stockQuantity !== undefined) {
          payload.stockQuantity = parseInt(updatedData.stockQuantity, 10);
        }
        if (mergedImageUrls.length > 0) {
          payload.imageUrls = mergedImageUrls;
        }

        const res = await updateProduct(productId, payload);
        const updatedRaw = res?.data || res;

        let availabilityUpdated = true;
        if (updatedData.isAvailable !== undefined) {
          try {
            await setProductAvailability(productId, Boolean(updatedData.isAvailable));
          } catch {
            availabilityUpdated = false;
            toast.warning("Product details saved, but availability status could not be updated.");
          }
        }

        if (hasRealCategoryUuid) {
          clearProductCategoryOverride(productId);
        } else if (selectedCategoryName && !isQaTestCategory(selectedCategoryName)) {
          setProductCategoryOverride(productId, selectedCategoryName);
        }

        const nextProd = normaliseProduct({
          ...updatedRaw,
          ...(selectedCategoryName && !isQaTestCategory(selectedCategoryName)
            ? { categoryName: selectedCategoryName }
            : {}),
          isAvailable:
            availabilityUpdated && updatedData.isAvailable !== undefined
              ? Boolean(updatedData.isAvailable)
              : updatedRaw.isAvailable,
        });

        setProducts((prev) =>
          prev.map((item) => (item.id === productId ? { ...item, ...nextProd } : item))
        );
        emitLiveSync("products", { productId });
        emitLiveSync("verifications", { productId });
        toast.success("Product updated and resubmitted for approval.");
      } catch (err) {
        const msg = getErrorMessage(err);
        setActionError(msg);
        toast.error(msg);
        throw err;
      } finally {
        setActionLoading(false);
      }
    },
    [categories]
  );

  // Toggle Product Availability (PATCH /marketplace/products/:id/availability without resetting approval)
  const toggleAvailability = useCallback(async (productId, nextAvailable) => {
    const prevList = products;
    setProducts((list) =>
      list.map((item) =>
        item.id === productId ? { ...item, isAvailable: Boolean(nextAvailable) } : item
      )
    );
    try {
      await setProductAvailability(productId, Boolean(nextAvailable));
      emitLiveSync("products", { productId, isAvailable: Boolean(nextAvailable) });
      toast.success(
        nextAvailable
          ? "Product is now available in your store."
          : "Product paused (hidden from buyers without losing approval)."
      );
    } catch (err) {
      setProducts(prevList);
      const msg = getErrorMessage(err, "Unable to update product availability.");
      toast.error(msg);
      throw err;
    }
  }, [products]);

  // Delete Product (calls DELETE /marketplace/products/:id)
  const deleteProduct = useCallback(async (productId) => {
    setActionLoading(true);
    setActionError(null);
    try {
      await deleteSellerProduct(productId);
      setProducts((prev) => prev.filter((item) => item.id !== productId));
      emitLiveSync("products", { productId });
      emitLiveSync("verifications", { productId });
      toast.success("Product deleted.");
    } catch (err) {
      const msg = getErrorMessage(err);
      setActionError(msg);
      toast.error(msg);
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, []);

  return {
    products,
    filteredProducts,
    paginatedProducts,
    categories,
    storeInfo,
    loading,
    error,
    actionLoading,
    actionError,
    fetchProducts,
    metrics,
    searchTerm,
    setSearchTerm: handleSetSearchTerm,
    appliedFilters,
    activeFiltersCount,
    applyFilters,
    clearAllFilters,
    sortBy,
    setSortBy: handleSetSortBy,
    currentPage: safePage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    onPageChange: handlePageChange,
    addProduct,
    editProduct,
    deleteProduct,
    toggleAvailability,
  };
}
