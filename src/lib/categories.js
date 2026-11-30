export const ALL_CATEGORY_OPTION = Object.freeze({
  id: null,
  name: "All Categories",
  slug: "all",
  isAll: true,
});

export const MARKETPLACE_CATEGORIES = Object.freeze([
  { name: "Food & Beverages", slug: "food-beverages" },
  { name: "Apparel & Uniforms", slug: "apparel-uniforms" },
  { name: "Academic & Stationery", slug: "academic-stationery" },
  { name: "Tech & Accessories", slug: "tech-accessories" },
]);

export const BUYER_CATEGORY_LINKS = Object.freeze([
  { label: "All Categories", to: "/marketplace" },
  ...MARKETPLACE_CATEGORIES.map((c) => ({
    label: c.name,
    to: `/marketplace?category=${encodeURIComponent(c.name)}`,
  })),
]);

function extractCategoryText(catOrName) {
  if (!catOrName) return "";
  if (typeof catOrName === "string") return catOrName;
  return catOrName.name || catOrName.slug || "";
}

/**
 * Returns true if the category object, name, or slug represents the QA Test Category.
 */
export function isQaTestCategory(catOrName) {
  const candidates =
    typeof catOrName === "object" && catOrName !== null
      ? [catOrName.name, catOrName.slug]
      : [extractCategoryText(catOrName)];

  return candidates.some((raw) => {
    if (!raw || typeof raw !== "string") return false;
    const normalized = raw.trim().toLowerCase().replace(/[-_]+/g, " ");
    return normalized === "qa test category" || /\bqa\s+test\b/.test(normalized);
  });
}

/**
 * Builds the canonical marketplace categories list, attaching real backend UUIDs
 * from GET /marketplace/categories when available and stripping any QA test categories.
 */
export function buildMarketplaceCategories(apiCategories = []) {
  const safeApiList = Array.isArray(apiCategories)
    ? apiCategories.filter((item) => item && !isQaTestCategory(item))
    : [];

  const matchedKeys = new Set();

  const canonicalEntries = MARKETPLACE_CATEGORIES.map((canonical) => {
    const canonName = canonical.name.toLowerCase();
    const canonSlug = canonical.slug.toLowerCase();

    const match = safeApiList.find((item) => {
      if (typeof item === "string") {
        return item.trim().toLowerCase() === canonName;
      }
      const itemName = item.name?.trim().toLowerCase();
      const itemSlug = item.slug?.trim().toLowerCase();
      return itemName === canonName || itemSlug === canonSlug;
    });

    matchedKeys.add(canonName);
    matchedKeys.add(canonSlug);

    if (match && typeof match === "object") {
      if (match.name) matchedKeys.add(match.name.trim().toLowerCase());
      if (match.slug) matchedKeys.add(match.slug.trim().toLowerCase());
      return {
        id: match.id ?? null,
        name: canonical.name,
        slug: match.slug || canonical.slug,
        isAll: false,
      };
    }

    return {
      id: null,
      name: canonical.name,
      slug: canonical.slug,
      isAll: false,
    };
  });

  const extraEntries = [];
  for (const item of safeApiList) {
    const rawName = typeof item === "string" ? item.trim() : item.name?.trim() || "";
    const rawSlug = typeof item === "object" ? item.slug?.trim() || "" : "";
    if (!rawName) continue;

    const nameKey = rawName.toLowerCase();
    const slugKey = rawSlug.toLowerCase();

    if (matchedKeys.has(nameKey) || (slugKey && matchedKeys.has(slugKey))) {
      continue;
    }

    matchedKeys.add(nameKey);
    if (slugKey) matchedKeys.add(slugKey);

    extraEntries.push({
      id: typeof item === "object" ? item.id ?? null : null,
      name: rawName,
      slug: rawSlug,
      isAll: false,
    });
  }

  return [...canonicalEntries, ...extraEntries];
}

/**
 * Prepends the "All Categories" pill option to buildMarketplaceCategories().
 */
export function buildMarketplaceCategoryOptions(apiCategories = []) {
  return [ALL_CATEGORY_OPTION, ...buildMarketplaceCategories(apiCategories)];
}

export const PRODUCT_CATEGORY_OVERRIDES_KEY = "bizzyqcu_product_category_map_v1";

/**
 * Returns a stable string value for <select> options and filter checkboxes,
 * using the backend UUID when present or falling back to slug/name.
 */
export function getCategoryOptionValue(cat) {
  if (!cat) return "";
  if (typeof cat === "string") return cat;
  return cat.id || cat.slug || cat.name || "";
}

/**
 * Reads the persisted productId -> categoryName overrides map safely.
 */
export function readProductCategoryOverrides() {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(PRODUCT_CATEGORY_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Returns a seller-assigned non-QA category override for a product, or "".
 */
export function getProductCategoryOverride(productId) {
  if (!productId) return "";
  const map = readProductCategoryOverrides();
  const value = map[String(productId)];
  if (!value || typeof value !== "string" || isQaTestCategory(value)) {
    return "";
  }
  return value.trim();
}

/**
 * Persists a seller-chosen category name for a product when the backend still
 * stores a QA placeholder category UUID.
 */
export function setProductCategoryOverride(productId, categoryName) {
  if (!productId || !categoryName || isQaTestCategory(categoryName)) return;
  if (typeof localStorage === "undefined") return;
  try {
    const map = readProductCategoryOverrides();
    map[String(productId)] = String(categoryName).trim();
    localStorage.setItem(PRODUCT_CATEGORY_OVERRIDES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Removes any local category override once the server stores a real category.
 */
export function clearProductCategoryOverride(productId) {
  if (!productId || typeof localStorage === "undefined") return;
  try {
    const map = readProductCategoryOverrides();
    const key = String(productId);
    if (key in map) {
      delete map[key];
      localStorage.setItem(PRODUCT_CATEGORY_OVERRIDES_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore storage write errors
  }
}

/**
 * Returns a clean display name for a product's category, masking QA test categories.
 */
export function getDisplayCategoryName(category, fallback = "Campus Item") {
  if (!category || isQaTestCategory(category)) {
    return fallback;
  }
  const name = typeof category === "string" ? category.trim() : category.name?.trim() || "";
  if (!name || isQaTestCategory(name)) {
    return fallback;
  }
  return name;
}

/**
 * Resolves a product's category display name: prefers any real non-QA category
 * from the server, then any seller-assigned local override, then fallback.
 */
export function resolveProductCategoryName(product, fallback = "Campus Item") {
  if (!product) return fallback;
  const serverName = getDisplayCategoryName(product.category || product.categoryName, "");
  if (serverName) {
    return serverName;
  }
  const overrideName = getProductCategoryOverride(product.id || product.productId);
  if (overrideName) {
    return overrideName;
  }
  return fallback;
}

/**
 * Resolves a store's non-QA display category names from store.categories
 * and any product-level seller category overrides.
 */
export function resolveStoreCategories(store) {
  if (!store) return [];
  const seen = new Set();
  const result = [];

  const addName = (name) => {
    const clean = typeof name === "string" ? name.trim() : "";
    if (!clean || isQaTestCategory(clean)) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  if (Array.isArray(store.categories)) {
    for (const c of store.categories) {
      addName(typeof c === "string" ? c : c?.name || "");
    }
  }

  if (Array.isArray(store.products)) {
    for (const p of store.products) {
      addName(resolveProductCategoryName(p, ""));
    }
  }

  return result;
}

export const PERISHABLE_BADGE_LABEL = "Perishable";
export const PERISHABLE_PRODUCT_NOTICE =
  "Food & Beverages items are automatically classified as perishable goods and cannot be cancelled once an order is placed.";
export const PERISHABLE_ORDER_NOTICE =
  "This order contains perishable goods (Food & Beverages) and cannot be cancelled once placed.";

/**
 * Returns true if the category object, name, or slug represents Food & Beverages,
 * which is automatically classified as perishable goods.
 */
export function isPerishableCategory(catOrName) {
  if (!catOrName) return false;
  const candidates =
    typeof catOrName === "object" && catOrName !== null
      ? [catOrName.name, catOrName.slug]
      : [extractCategoryText(catOrName)];

  return candidates.some((raw) => {
    if (!raw || typeof raw !== "string") return false;
    const normalized = raw
      .trim()
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[-_\s]+/g, " ");
    return normalized === "food and beverages" || normalized === "food beverages";
  });
}

/**
 * Returns true if a product is classified as perishable (explicitly flagged by
 * the server or belonging to the Food & Beverages category).
 */
export function isPerishableProduct(product) {
  if (!product) return false;
  if (product.isPerishable === true) return true;
  if (isPerishableCategory(product.category || product.categoryName)) return true;
  const resolved = resolveProductCategoryName(product, "");
  return isPerishableCategory(resolved);
}
