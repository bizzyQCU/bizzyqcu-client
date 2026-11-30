import { useCallback, useState } from 'react';
import { RotateCw } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import SellerTopBar from '../components/SellerTopBar';
import { useToast } from '../../../../components/toast';
import {
  ConfirmStockModal,
  InventoryFilters,
  InventoryTable,
  SummaryCards,
  useInventory,
} from '../components/inventory';
import '../components/inventory/inventory-design/inventory.css';

/**
 * Inventory Management page — Seller Portal.
 */
export default function Inventory() {
  const inv = useInventory();
  const toast = useToast();

  const [pending, setPending] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  const requestSave = useCallback((product, proposedStock) => {
    setSaveError(null);
    setPending({ product, proposedStock });
  }, []);

  const closeModal = useCallback(() => {
    setPending(null);
    setSaveError(null);
  }, []);

  const confirmSave = async () => {
    if (!pending) return;
    setSaving(true);
    setSaveError(null);
    try {
      await inv.saveStock(pending.product.id, pending.proposedStock);
      toast.success(`${pending.product.name} stock updated to ${pending.proposedStock}.`);
      setPending(null);
    } catch (err) {
      const msg = err.apiMessage || err.message || 'Could not save the stock change. Please try again.';
      setSaveError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] font-sans text-slate-900 antialiased">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <SellerTopBar
          storeName={inv.storeInfo.name || undefined}
          storeLocation={inv.storeInfo.location || undefined}
        />

        <main className="flex-1 space-y-4 px-4 py-6 sm:px-8 max-w-7xl w-full mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-[22px] font-bold tracking-tight text-slate-900">
                Inventory Management
              </h1>
              <p className="mt-0.5 text-[12.5px] text-slate-500">
                Monitor product stock levels and adjust inventory quantities across your store.
              </p>
            </div>
            <button
              type="button"
              onClick={inv.reload}
              disabled={inv.loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCw className={`h-3.5 w-3.5 ${inv.loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          <SummaryCards summary={inv.summary} />

          <InventoryFilters
            search={inv.search}
            onSearchChange={inv.setSearch}
            category={inv.category}
            onCategoryChange={inv.setCategory}
            categories={inv.categories}
            stockStatus={inv.stockStatus}
            onStockStatusChange={inv.setStockStatus}
            verification={inv.verification}
            onVerificationChange={inv.setVerification}
            availability={inv.availability}
            onAvailabilityChange={inv.setAvailability}
            sortKey={inv.sortKey}
            onSortChange={inv.setSortKey}
            totalResults={inv.loading ? undefined : inv.totalResults}
            onResetFilters={inv.resetFilters}
          />

          <InventoryTable
            products={inv.pageItems}
            loading={inv.loading}
            error={inv.error}
            onRetry={inv.reload}
            drafts={inv.drafts}
            onDraftChange={inv.setDraft}
            onDiscard={inv.discardDraft}
            onRequestSave={requestSave}
            onClearFilters={inv.resetFilters}
            pagination={{
              page: inv.page,
              totalPages: inv.totalPages,
              totalResults: inv.totalResults,
              pageSize: inv.pageSize,
              onPageChange: inv.setPage,
            }}
          />
        </main>
      </div>

      <ConfirmStockModal
        open={Boolean(pending)}
        product={pending?.product}
        proposedStock={pending?.proposedStock}
        saving={saving}
        error={saveError}
        onCancel={closeModal}
        onConfirm={confirmSave}
      />
    </div>
  );
}
