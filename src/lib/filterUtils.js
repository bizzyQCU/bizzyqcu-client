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
