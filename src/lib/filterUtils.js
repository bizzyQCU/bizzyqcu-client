/**
 * Pure helper functions for URL-synchronized filter state, date presets, and price range validation.
 */

function toLocalYmd(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseFilterSearchParams(searchParams, defaults = {}) {
  const result = {};
  for (const [key, def] of Object.entries(defaults)) {
    const raw = searchParams.get(key);
    if (typeof def === "number") {
      const parsed = raw !== null ? parseInt(raw, 10) : NaN;
      result[key] = Number.isFinite(parsed) && parsed >= 1 ? parsed : def;
    } else if (typeof def === "boolean") {
      result[key] = raw === null ? def : raw === "true" || raw === "1";
    } else if (Array.isArray(def)) {
      result[key] = raw ? raw.split(",").map((s) => s.trim()).filter(Boolean) : [...def];
    } else {
      result[key] = raw !== null ? raw : def;
    }
  }
  return result;
}

export function buildUpdatedSearchParams(
  currentParams,
  defaults = {},
  patch = {},
  { pageKey = "page" } = {}
) {
  const next = new URLSearchParams(currentParams);
  let hasNonPageChange = false;

  for (const [key, value] of Object.entries(patch)) {
    if (key !== pageKey) hasNonPageChange = true;
    const def = defaults[key];

    if (Array.isArray(def)) {
      const cleaned = Array.isArray(value) ? value.map(String).filter(Boolean) : [];
      if (cleaned.length === 0) next.delete(key);
      else next.set(key, cleaned.join(","));
    } else if (typeof def === "boolean") {
      const boolVal = Boolean(value);
      if (boolVal === def) next.delete(key);
      else next.set(key, String(boolVal));
    } else if (typeof def === "number") {
      const numVal = Number(value);
      if (!Number.isFinite(numVal) || numVal === def || (key === pageKey && numVal <= 1)) {
        next.delete(key);
      } else {
        next.set(key, String(numVal));
      }
    } else {
      const strVal = value === null || value === undefined ? "" : String(value);
      if (!strVal || strVal === def) next.delete(key);
      else next.set(key, strVal);
    }
  }

  if (hasNonPageChange && !(pageKey in patch) && pageKey in defaults) {
    next.delete(pageKey);
  }

  return next;
}

export function computeDatePresetRange(preset, referenceDate = new Date()) {
  const ref = new Date(referenceDate);
  ref.setHours(12, 0, 0, 0);
  const to = toLocalYmd(ref);

  if (preset === "today") {
    return { preset: "today", from: to, to };
  }
  if (preset === "7d") {
    const start = new Date(ref);
    start.setDate(ref.getDate() - 6);
    return { preset: "7d", from: toLocalYmd(start), to };
  }
  if (preset === "30d") {
    const start = new Date(ref);
    start.setDate(ref.getDate() - 29);
    return { preset: "30d", from: toLocalYmd(start), to };
  }
  if (preset === "90d") {
    const start = new Date(ref);
    start.setDate(ref.getDate() - 89);
    return { preset: "90d", from: toLocalYmd(start), to };
  }
  return { preset: "all", from: "", to: "" };
}

export function validatePriceRange(minRaw, maxRaw) {
  const minStr = String(minRaw ?? "").trim();
  const maxStr = String(maxRaw ?? "").trim();

  if (minStr !== "") {
    const min = Number(minStr);
    if (!Number.isFinite(min) || min < 0) {
      return { valid: false, error: "Minimum price must be 0 or higher." };
    }
  }
  if (maxStr !== "") {
    const max = Number(maxStr);
    if (!Number.isFinite(max) || max < 0) {
      return { valid: false, error: "Maximum price must be 0 or higher." };
    }
  }
  if (minStr !== "" && maxStr !== "" && Number(minStr) > Number(maxStr)) {
    return { valid: false, error: "Min price cannot exceed max price." };
  }
  return { valid: true, error: null };
}

export function countActiveFilters(values = {}, defaults = {}, { ignoreKeys = ["page", "sort"] } = {}) {
  const ignored = new Set(ignoreKeys);
  let count = 0;
  for (const [key, def] of Object.entries(defaults)) {
    if (ignored.has(key)) continue;
    const cur = values[key];
    if (Array.isArray(def)) {
      if (Array.isArray(cur) && cur.length > 0) count += 1;
    } else if (typeof def === "boolean") {
      if (Boolean(cur) !== def) count += 1;
    } else if (String(cur ?? "") !== String(def ?? "")) {
      count += 1;
    }
  }
  return count;
}

/**
 * Pure helper for filtering & sorting a store's approved product catalog client-side.
 */
export function filterAndSortStoreProducts(
  products = [],
  { search = "", category = "", minPrice = "", maxPrice = "", inStockOnly = false, sort = "newest" } = {},
  resolveCategoryName = (p) => p?.category?.name || p?.categoryName || ""
) {
  const q = String(search || "").trim().toLowerCase();
  const catLower = String(category || "").trim().toLowerCase();
  const minVal = String(minPrice ?? "").trim() !== "" ? Number(minPrice) : null;
  const maxVal = String(maxPrice ?? "").trim() !== "" ? Number(maxPrice) : null;

  const filtered = products.filter((p) => {
    const catName = String(resolveCategoryName(p) || "");
    if (q) {
      const nameMatch = String(p?.name || "").toLowerCase().includes(q);
      const descMatch = String(p?.description || "").toLowerCase().includes(q);
      const catMatch = catName.toLowerCase().includes(q);
      if (!nameMatch && !descMatch && !catMatch) return false;
    }
    if (catLower && catName.toLowerCase() !== catLower) return false;
    const priceNum = Number(p?.price ?? 0);
    if (minVal !== null && Number.isFinite(minVal) && priceNum < minVal) return false;
    if (maxVal !== null && Number.isFinite(maxVal) && priceNum > maxVal) return false;
    if (inStockOnly && typeof p?.stockQuantity === "number" && p.stockQuantity <= 0) return false;
    return true;
  });

  const sorted = [...filtered];
  if (sort === "price_asc") {
    sorted.sort((a, b) => Number(a?.price ?? 0) - Number(b?.price ?? 0));
  } else if (sort === "price_desc") {
    sorted.sort((a, b) => Number(b?.price ?? 0) - Number(a?.price ?? 0));
  } else if (sort === "name_asc") {
    sorted.sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || "")));
  } else if (sort === "newest") {
    sorted.sort((a, b) => {
      const tA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tB - tA;
    });
  }
  return sorted;
}

/**
 * Pure helper for filtering & sorting mapped buyer/seller orders by search, paymentMethod,
 * deliveryMethod, inclusive local date range (from/to YYYY-MM-DD), and sort order.
 */
export function filterAndSortOrders(
  orders = [],
  {
    search = "",
    paymentMethod = "",
    paymentStatus = "",
    deliveryMethod = "",
    from = "",
    to = "",
    sort = "newest",
  } = {},
  categoryMatch = () => true
) {
  const q = String(search || "").trim().toLowerCase();
  const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : null;
  const toMs = to ? new Date(`${to}T23:59:59.999`).getTime() : null;

  const filtered = orders.filter((o) => {
    if (typeof categoryMatch === "function" && !categoryMatch(o)) return false;
    if (q) {
      const hay = `${o?.orderNumber || ""} ${o?.seller || ""} ${o?.buyerName || ""} ${o?.studentId || ""} ${o?.status || ""} ${o?.itemNames || ""} ${o?.itemsSummary || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (paymentMethod && String(o?.paymentMethod || "").toUpperCase() !== String(paymentMethod).toUpperCase()) {
      return false;
    }
    if (paymentStatus && String(o?.paymentStatusRaw || o?.paymentStatus || "").toUpperCase() !== String(paymentStatus).toUpperCase()) {
      return false;
    }
    if (deliveryMethod) {
      const rawDeliv = o?.deliveryMethod || (String(o?.fulfillment || "").toLowerCase().includes("room") ? "ROOM_TO_ROOM" : "PICKUP");
      if (String(rawDeliv).toUpperCase() !== String(deliveryMethod).toUpperCase()) return false;
    }
    if (fromMs !== null || toMs !== null) {
      const createdMs = o?.createdAt ? new Date(o.createdAt).getTime() : NaN;
      if (!Number.isFinite(createdMs)) return false;
      if (fromMs !== null && createdMs < fromMs) return false;
      if (toMs !== null && createdMs > toMs) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === "amount_desc") return Number(b?.total ?? 0) - Number(a?.total ?? 0);
    if (sort === "amount_asc") return Number(a?.total ?? 0) - Number(b?.total ?? 0);
    const tA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
    return sort === "oldest" ? tA - tB : tB - tA;
  });
  return sorted;
}
