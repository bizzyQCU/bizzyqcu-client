import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CATEGORY_OPTION,
  BUYER_CATEGORY_LINKS,
  MARKETPLACE_CATEGORIES,
  buildMarketplaceCategories,
  buildMarketplaceCategoryOptions,
  clearProductCategoryOverride,
  getCategoryOptionValue,
  getDisplayCategoryName,
  getProductCategoryOverride,
  isQaTestCategory,
  resolveProductCategoryName,
  resolveStoreCategories,
  setProductCategoryOverride,
} from '../src/lib/categories.js';

function withMockLocalStorage(fn) {
  const original = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
  try {
    fn(store);
  } finally {
    if (original === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = original;
    }
  }
}

describe('Marketplace Categories & QA Category Filtering', () => {
  it('defines the 4 canonical dropdown categories and buyer navigation links', () => {
    assert.deepStrictEqual(
      MARKETPLACE_CATEGORIES.map((c) => c.name),
      [
        'Food & Beverages',
        'Apparel & Uniforms',
        'Academic & Stationery',
        'Tech & Accessories',
      ]
    );

    assert.deepStrictEqual(BUYER_CATEGORY_LINKS, [
      { label: 'All Categories', to: '/marketplace' },
      { label: 'Food & Beverages', to: '/marketplace?category=Food%20%26%20Beverages' },
      { label: 'Apparel & Uniforms', to: '/marketplace?category=Apparel%20%26%20Uniforms' },
      { label: 'Academic & Stationery', to: '/marketplace?category=Academic%20%26%20Stationery' },
      { label: 'Tech & Accessories', to: '/marketplace?category=Tech%20%26%20Accessories' },
    ]);
  });

  it('detects QA Test Category variants and ignores legitimate categories', () => {
    assert.strictEqual(isQaTestCategory('QA Test Category'), true);
    assert.strictEqual(isQaTestCategory('QA TEST CATEGORY'), true);
    assert.strictEqual(isQaTestCategory('qa-test-category'), true);
    assert.strictEqual(isQaTestCategory({ name: 'QA Test Category', slug: 'qa-test-category' }), true);
    assert.strictEqual(isQaTestCategory({ name: 'Other', slug: 'qa_test' }), true);

    assert.strictEqual(isQaTestCategory('Food & Beverages'), false);
    assert.strictEqual(isQaTestCategory('Apparel & Uniforms'), false);
    assert.strictEqual(isQaTestCategory({ name: 'Tech & Accessories', slug: 'tech-accessories' }), false);
    assert.strictEqual(isQaTestCategory(''), false);
    assert.strictEqual(isQaTestCategory(null), false);
  });

  it('removes QA Test Category, keeps All Categories + 4 canonical categories, and merges backend UUIDs', () => {
    const apiCategories = [
      { id: 'uuid-qa', name: 'QA Test Category', slug: 'qa-test-category' },
      { id: 'uuid-food', name: 'Food & Beverages', slug: 'food-beverages' },
      { id: 'uuid-tech', name: 'Tech & Accessories', slug: 'tech-accessories' },
      { id: 'uuid-events', name: 'Event Tickets & Merch', slug: 'event-tickets-merch' },
      { id: 'uuid-food-dup', name: 'food & beverages', slug: 'food-beverages' },
    ];

    const options = buildMarketplaceCategoryOptions(apiCategories);
    assert.strictEqual(options[0], ALL_CATEGORY_OPTION);
    assert.strictEqual(options[0].isAll, true);

    assert.deepStrictEqual(options.slice(1), [
      { id: 'uuid-food', name: 'Food & Beverages', slug: 'food-beverages', isAll: false },
      { id: null, name: 'Apparel & Uniforms', slug: 'apparel-uniforms', isAll: false },
      { id: null, name: 'Academic & Stationery', slug: 'academic-stationery', isAll: false },
      { id: 'uuid-tech', name: 'Tech & Accessories', slug: 'tech-accessories', isAll: false },
      { id: 'uuid-events', name: 'Event Tickets & Merch', slug: 'event-tickets-merch', isAll: false },
    ]);

    const onlyQa = buildMarketplaceCategories([
      { id: 'uuid-qa', name: 'QA Test Category', slug: 'qa-test-category' },
    ]);
    assert.strictEqual(onlyQa.length, 4);
    assert.strictEqual(onlyQa.some((c) => isQaTestCategory(c)), false);
  });

  it('masks QA Test Category display names with fallback and preserves valid names', () => {
    assert.strictEqual(getDisplayCategoryName('QA Test Category'), 'Campus Item');
    assert.strictEqual(
      getDisplayCategoryName({ name: 'QA Test Category', slug: 'qa-test-category' }, ''),
      ''
    );
    assert.strictEqual(getDisplayCategoryName(null), 'Campus Item');
    assert.strictEqual(getDisplayCategoryName({ name: 'Food & Beverages' }), 'Food & Beverages');
    assert.strictEqual(getDisplayCategoryName('  Tech & Accessories  '), 'Tech & Accessories');
  });

  it('returns stable option values preferring id, then slug, then name', () => {
    assert.strictEqual(getCategoryOptionValue({ id: 'uuid-1', slug: 'food', name: 'Food' }), 'uuid-1');
    assert.strictEqual(getCategoryOptionValue({ id: null, slug: 'food-beverages', name: 'Food & Beverages' }), 'food-beverages');
    assert.strictEqual(getCategoryOptionValue({ name: 'Custom' }), 'Custom');
    assert.strictEqual(getCategoryOptionValue('Direct'), 'Direct');
    assert.strictEqual(getCategoryOptionValue(null), '');
  });

  it('persists and resolves seller-assigned category overrides across seller and buyer views', () => {
    withMockLocalStorage(() => {
      setProductCategoryOverride('prod-1', 'Food & Beverages');
      setProductCategoryOverride('prod-qa', 'QA Test Category');

      assert.strictEqual(getProductCategoryOverride('prod-1'), 'Food & Beverages');
      assert.strictEqual(getProductCategoryOverride('prod-qa'), '');

      // Seller override takes effect when backend product still carries QA Test Category or empty category
      assert.strictEqual(
        resolveProductCategoryName({
          id: 'prod-1',
          category: { id: 'qa-id', name: 'QA Test Category', slug: 'qa-test-category' },
        }),
        'Food & Beverages'
      );

      // Real non-QA backend category always takes precedence over stale local override
      assert.strictEqual(
        resolveProductCategoryName({
          id: 'prod-1',
          category: { id: 'real-id', name: 'Tech & Accessories', slug: 'tech-accessories' },
        }),
        'Tech & Accessories'
      );

      // Clearing removes the override and falls back cleanly
      clearProductCategoryOverride('prod-1');
      assert.strictEqual(getProductCategoryOverride('prod-1'), '');
      assert.strictEqual(
        resolveProductCategoryName({
          id: 'prod-1',
          category: { id: 'qa-id', name: 'QA Test Category' },
        }),
        'Campus Item'
      );
    });
  });

  it('resolves store categories excluding QA Test Category and including product overrides', () => {
    withMockLocalStorage(() => {
      setProductCategoryOverride('p-100', 'Food & Beverages');
      setProductCategoryOverride('p-200', 'Apparel & Uniforms');

      const resolved = resolveStoreCategories({
        categories: ['QA Test Category', 'Tech & Accessories'],
        products: [
          { id: 'p-100', category: { name: 'QA Test Category' } },
          { id: 'p-200', category: null },
          { id: 'p-300', category: { name: 'Tech & Accessories' } },
        ],
      });

      assert.deepStrictEqual(resolved, [
        'Tech & Accessories',
        'Food & Beverages',
        'Apparel & Uniforms',
      ]);
    });
  });

  it('automatically classifies Food & Beverages products as perishable', async () => {
    const { isPerishableCategory, isPerishableProduct } = await import('../src/lib/categories.js');

    assert.strictEqual(isPerishableCategory({ name: 'Food & Beverages', slug: 'food-beverages' }), true);
    assert.strictEqual(isPerishableCategory('Food and Beverages'), true);
    assert.strictEqual(isPerishableCategory('food-beverages'), true);
    assert.strictEqual(isPerishableCategory({ name: 'Tech & Accessories', slug: 'tech-accessories' }), false);
    assert.strictEqual(isPerishableCategory(null), false);

    assert.strictEqual(
      isPerishableProduct({ id: 'p1', category: { name: 'Food & Beverages', slug: 'food-beverages' } }),
      true
    );
    assert.strictEqual(
      isPerishableProduct({ id: 'p2', isPerishable: true, category: { name: 'Other' } }),
      true
    );
    assert.strictEqual(
      isPerishableProduct({ id: 'p3', category: { name: 'Academic & Stationery', slug: 'academic-stationery' } }),
      false
    );
  });
});
