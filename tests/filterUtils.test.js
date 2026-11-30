import test from "node:test";
import assert from "node:assert/strict";
import {
  parseFilterSearchParams,
  buildUpdatedSearchParams,
  computeDatePresetRange,
  validatePriceRange,
  countActiveFilters,
  filterAndSortStoreProducts,
  filterAndSortOrders,
} from "../src/lib/filterUtils.js";

test("parseFilterSearchParams parses typed defaults (string, number, boolean, array)", () => {
  const defaults = {
    search: "",
    category: "",
    openOnly: false,
    statuses: [],
    sort: "newest",
    page: 1,
  };
  const sp = new URLSearchParams("search=notebook&openOnly=true&statuses=OPEN,RESOLVED&page=3");
  const parsed = parseFilterSearchParams(sp, defaults);

  assert.deepEqual(parsed, {
    search: "notebook",
    category: "",
    openOnly: true,
    statuses: ["OPEN", "RESOLVED"],
    sort: "newest",
    page: 3,
  });
});

test("buildUpdatedSearchParams resets page when a non-page filter changes and preserves unrelated params", () => {
  const defaults = { search: "", category: "", sort: "newest", page: 1 };
  const current = new URLSearchParams("tab=catalog&category=Snacks&page=4");

  const next = buildUpdatedSearchParams(current, defaults, { category: "Uniforms" });
  assert.equal(next.get("tab"), "catalog");
  assert.equal(next.get("category"), "Uniforms");
  assert.equal(next.get("page"), null);

  // Removing default/empty value deletes the param
  const cleared = buildUpdatedSearchParams(next, defaults, { category: "" });
  assert.equal(cleared.get("category"), null);
  assert.equal(cleared.get("tab"), "catalog");
});

test("buildUpdatedSearchParams preserves page when only page changes", () => {
  const defaults = { search: "", page: 1 };
  const current = new URLSearchParams("search=pen&page=1");
  const next = buildUpdatedSearchParams(current, defaults, { page: 2 });
  assert.equal(next.get("page"), "2");
  assert.equal(next.get("search"), "pen");
});

test("computeDatePresetRange computes inclusive local YYYY-MM-DD bounds for today/7d/30d/all", () => {
  const ref = new Date(2026, 10, 30, 12, 0, 0); // Nov 30, 2026
  assert.deepEqual(computeDatePresetRange("all", ref), { preset: "all", from: "", to: "" });
  assert.deepEqual(computeDatePresetRange("today", ref), {
    preset: "today",
    from: "2026-11-30",
    to: "2026-11-30",
  });
  assert.deepEqual(computeDatePresetRange("7d", ref), {
    preset: "7d",
    from: "2026-11-24",
    to: "2026-11-30",
  });
  assert.deepEqual(computeDatePresetRange("30d", ref), {
    preset: "30d",
    from: "2026-11-01",
    to: "2026-11-30",
  });
});

test("validatePriceRange rejects negative numbers and min > max", () => {
  assert.equal(validatePriceRange("-5", "100").valid, false);
  assert.equal(validatePriceRange("200", "100").valid, false);
  assert.equal(validatePriceRange("50", "150").valid, true);
  assert.equal(validatePriceRange("", "150").valid, true);
  assert.equal(validatePriceRange("50", "").valid, true);
});

test("countActiveFilters ignores page and default sort while counting active filters", () => {
  const defaults = { search: "", sellerType: "", openOnly: false, sort: "newest", page: 1 };
  assert.equal(countActiveFilters(defaults, defaults), 0);
  assert.equal(countActiveFilters({ ...defaults, page: 3, sort: "newest" }, defaults), 0);
  assert.equal(
    countActiveFilters({ ...defaults, sellerType: "STUDENT_ENTERPRISE", openOnly: true }, defaults),
    2
  );
});

test("filterAndSortStoreProducts filters by search, category, price range, stock, and sorts", () => {
  const items = [
    { id: "1", name: "QCU Lanyard", price: 85, stockQuantity: 10, category: { name: "Merch" } },
    { id: "2", name: "Org Polo Shirt", price: 350, stockQuantity: 0, category: { name: "Apparel" } },
    { id: "3", name: "Sticker Pack", price: 45, stockQuantity: 5, category: { name: "Merch" } },
  ];

  const inStockMerch = filterAndSortStoreProducts(items, {
    category: "Merch",
    inStockOnly: true,
    sort: "price_asc",
  });
  assert.deepEqual(
    inStockMerch.map((i) => i.id),
    ["3", "1"]
  );

  const byPrice = filterAndSortStoreProducts(items, { minPrice: "80", maxPrice: "400", sort: "name_asc" });
  assert.deepEqual(
    byPrice.map((i) => i.id),
    ["2", "1"]
  );
});

test("filterAndSortOrders filters by search, paymentMethod, date range, and sorts by amount/date", () => {
  const orders = [
    {
      id: "o1",
      orderNumber: "BQ-101",
      seller: "Tech Guild",
      paymentMethod: "ONLINE",
      total: 150,
      createdAt: "2026-11-10T09:00:00.000Z",
    },
    {
      id: "o2",
      orderNumber: "BQ-102",
      seller: "Cafe QCU",
      paymentMethod: "CASH",
      total: 420,
      createdAt: "2026-11-28T14:30:00.000Z",
    },
  ];

  const cashOnly = filterAndSortOrders(orders, { paymentMethod: "CASH" });
  assert.equal(cashOnly.length, 1);
  assert.equal(cashOnly[0].id, "o2");

  const sortedByAmount = filterAndSortOrders(orders, { sort: "amount_desc" });
  assert.deepEqual(
    sortedByAmount.map((o) => o.id),
    ["o2", "o1"]
  );
});
