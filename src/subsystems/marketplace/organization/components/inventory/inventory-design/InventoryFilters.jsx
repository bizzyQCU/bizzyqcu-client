import { useMemo } from 'react';
import {
  ActiveFilterChips,
  FilterBar,
  FilterMenu,
} from '../../../../../../components/filters';
import {
  AVAILABILITY_OPTIONS,
  SORT_OPTIONS,
  STOCK_STATUS,
  STOCK_STATUS_OPTIONS,
  VERIFICATION_OPTIONS,
} from '../inventory-functions/inventoryUtils';

/** Search box + category / stock-status / approval / availability / sort menus + active filter chips. */
export default function InventoryFilters({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  categories = [],
  stockStatus,
  onStockStatusChange,
  verification = 'all',
  onVerificationChange,
  availability = 'all',
  onAvailabilityChange,
  sortKey,
  onSortChange,
  totalResults,
  onResetFilters,
}) {
  const categoryOptions = useMemo(
    () => [
      { value: 'all', label: 'All Categories' },
      ...categories.map((c) => ({ value: c, label: c })),
    ],
    [categories]
  );

  const activeChips = useMemo(() => {
    const list = [];
    if (search && search.trim()) {
      list.push({
        key: 'search',
        label: `Search: "${search.trim()}"`,
        onRemove: () => onSearchChange(''),
      });
    }
    if (category && category !== 'all') {
      list.push({
        key: 'category',
        label: `Category: ${category}`,
        onRemove: () => onCategoryChange('all'),
      });
    }
    if (stockStatus && stockStatus !== STOCK_STATUS.ALL) {
      const label = STOCK_STATUS_OPTIONS.find((o) => o.value === stockStatus)?.label || stockStatus;
      list.push({
        key: 'stockStatus',
        label: `Stock: ${label}`,
        onRemove: () => onStockStatusChange(STOCK_STATUS.ALL),
      });
    }
    if (verification && verification !== 'all' && onVerificationChange) {
      const label = VERIFICATION_OPTIONS.find((o) => o.value === verification)?.label || verification;
      list.push({
        key: 'verification',
        label: `Approval: ${label}`,
        onRemove: () => onVerificationChange('all'),
      });
    }
    if (availability && availability !== 'all' && onAvailabilityChange) {
      const label = AVAILABILITY_OPTIONS.find((o) => o.value === availability)?.label || availability;
      list.push({
        key: 'availability',
        label: `Availability: ${label}`,
        onRemove: () => onAvailabilityChange('all'),
      });
    }
    return list;
  }, [
    search,
    onSearchChange,
    category,
    onCategoryChange,
    stockStatus,
    onStockStatusChange,
    verification,
    onVerificationChange,
    availability,
    onAvailabilityChange,
  ]);

  return (
    <section aria-label="Filter inventory" className="space-y-2.5">
      <FilterBar
        searchValue={search}
        onSearchChange={onSearchChange}
        onClearSearch={() => onSearchChange('')}
        searchPlaceholder="Search by product name, SKU, or category..."
        searchLabel="Search inventory products"
        sortControl={
          <FilterMenu
            prefix="Sort:"
            label="Sort"
            ariaLabel="Sort products"
            value={sortKey}
            options={SORT_OPTIONS}
            onChange={onSortChange}
            align="right"
          />
        }
      >
        <FilterMenu
          label="Category"
          ariaLabel="Filter by category"
          value={category}
          options={categoryOptions}
          onChange={onCategoryChange}
        />

        <FilterMenu
          label="Stock Status"
          ariaLabel="Filter by stock status"
          value={stockStatus}
          options={STOCK_STATUS_OPTIONS}
          onChange={onStockStatusChange}
        />

        {onVerificationChange && (
          <FilterMenu
            label="Approval"
            ariaLabel="Filter by approval status"
            value={verification}
            options={VERIFICATION_OPTIONS}
            onChange={onVerificationChange}
          />
        )}

        {onAvailabilityChange && (
          <FilterMenu
            label="Availability"
            ariaLabel="Filter by product availability"
            value={availability}
            options={AVAILABILITY_OPTIONS}
            onChange={onAvailabilityChange}
          />
        )}
      </FilterBar>

      <ActiveFilterChips
        chips={activeChips}
        totalCount={totalResults}
        resultLabel={totalResults === 1 ? 'item' : 'items'}
        onClearAll={onResetFilters}
      />
    </section>
  );
}
