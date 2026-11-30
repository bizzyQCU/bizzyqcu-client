import React, { useState, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, SlidersHorizontal } from 'lucide-react';
import { getCategories } from '../../../api';
import { MARKETPLACE_CATEGORIES, buildMarketplaceCategories } from '../../../../../lib/categories.js';
import {
  getModalStackIndex,
  isTopModal,
  registerModal,
  unregisterModal,
} from '../../../../../lib/modalStack.js';
import { useScrollLock } from '../../../shared/hooks/useScrollLock.js';

const DEFAULT_CATEGORIES = MARKETPLACE_CATEGORIES.map((c) => c.name);

const ORDER_STATUSES = [
  'Pending Payment',
  'Pending Confirmation',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Completed',
  'Cancelled',
  'Rejected',
  'Expired',
  'Failed',
];

const PAYMENT_STATUSES = [
  'Paid',
  'Pending',
  'Partially Refunded',
  'Refunded',
  'Failed',
  'Cancelled',
  'Expired',
];

const DEFAULT_FILTERS = {
  selectedCategories: [],
  selectedStatuses: [],
  selectedPaymentStatuses: [],
};

export default function FilterModal({ isOpen, onClose, onApply, initialFilters }) {
  const reactId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [zIndex, setZIndex] = useState(60);
  const [localFilters, setLocalFilters] = useState(DEFAULT_FILTERS);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);

  useScrollLock(isOpen);

  useEffect(() => {
    getCategories()
      .then((res) => {
        const rows = res?.items || res?.data || res || [];
        const names = buildMarketplaceCategories(Array.isArray(rows) ? rows : []).map((c) => c.name);
        if (names.length > 0) setCategories(names);
      })
      .catch(() => {});
  }, []);

  // Sync with initialFilters whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setLocalFilters(initialFilters ?? DEFAULT_FILTERS);
    }
  }, [isOpen, initialFilters]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const stackIdx = registerModal(reactId);
    setZIndex(60 + stackIdx * 2);
    const onKey = (e) => {
      if (e.key === 'Escape' && isTopModal(reactId)) {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      unregisterModal(reactId);
    };
  }, [isOpen, reactId]);

  if (!isOpen || typeof document === 'undefined') return null;

  const computedZ = Math.max(zIndex, 60 + getModalStackIndex(reactId) * 2);

  function toggle(key, value) {
    setLocalFilters((prev) => {
      const list = prev[key];
      return {
        ...prev,
        [key]: list.includes(value)
          ? list.filter((v) => v !== value)
          : [...list, value],
      };
    });
  }

  function clearAll() {
    setLocalFilters(DEFAULT_FILTERS);
  }

  function handleApply() {
    onApply(localFilters);
    onClose();
  }

  const totalActive =
    localFilters.selectedCategories.length +
    localFilters.selectedStatuses.length +
    localFilters.selectedPaymentStatuses.length;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filter Orders"
      style={{ zIndex: computedZ }}
      className="fixed inset-0 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm p-4 modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 w-full max-w-md rounded-2xl shadow-2xl flex flex-col max-h-[min(90vh,calc(100dvh-2rem))] overflow-hidden modal-spring">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-500 dark:text-amber-400" />
            <h2 className="font-bold text-slate-900 dark:text-white text-base">Filter Orders</h2>
            {totalActive > 0 && (
              <span className="ml-1 inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-[10px] font-bold">
                {totalActive}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            aria-label="Close filter modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-6 overflow-y-auto overscroll-contain flex-1">
          <section>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Product Category
            </p>
            <div className="space-y-2">
              {categories.map((cat) => (
                <label key={cat} className="flex items-center space-x-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={localFilters.selectedCategories.includes(cat)}
                    onChange={() => toggle('selectedCategories', cat)}
                    className="w-4 h-4 rounded accent-[#0284C7] dark:accent-amber-400 cursor-pointer"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                    {cat}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          <section>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Order Status
            </p>
            <div className="space-y-2">
              {ORDER_STATUSES.map((status) => (
                <label key={status} className="flex items-center space-x-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={localFilters.selectedStatuses.includes(status)}
                    onChange={() => toggle('selectedStatuses', status)}
                    className="w-4 h-4 rounded accent-[#0284C7] dark:accent-amber-400 cursor-pointer"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                    {status}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          <section>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Payment Status
            </p>
            <div className="space-y-2">
              {PAYMENT_STATUSES.map((status) => (
                <label key={status} className="flex items-center space-x-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={localFilters.selectedPaymentStatuses.includes(status)}
                    onChange={() => toggle('selectedPaymentStatuses', status)}
                    className="w-4 h-4 rounded accent-[#0284C7] dark:accent-amber-400 cursor-pointer"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                    {status}
                  </span>
                </label>
              ))}
            </div>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={clearAll}
            className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-medium underline underline-offset-2 transition-colors"
          >
            Clear all
          </button>
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-2 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors"
            >
              Apply Filters{totalActive > 0 ? ` (${totalActive})` : ''}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
