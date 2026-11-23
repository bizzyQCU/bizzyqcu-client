import InventoryRow from './InventoryRow';
import Pagination from './Pagination';
import { SkeletonTableRows } from '../../../../../../components/Skeleton.jsx';
import EmptyState from '../../../../../../components/EmptyState.jsx';

const HEADERS = [
  { label: 'Product & SKU',         className: 'pl-4 sm:pl-5 pr-3 w-[48%]'  },
  { label: 'Base Price',            className: 'px-3 w-[15%]'               },
  { label: 'Stock / Quick Stepper', className: 'px-3 w-[19%]'               },
  { label: 'Admin Verification',    className: 'pl-3 pr-4 sm:pr-5 w-[18%]'  },
];

export default function InventoryTable({ products, loading, error, onRetry, drafts, onDraftChange, onDiscard, onRequestSave, onClearFilters, pagination }) {
  return (
    <section aria-label="Inventory list" className="relative z-10 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] table-fixed border-collapse text-left">
          <thead className="bg-slate-50/60 dark:bg-slate-800/60">
            <tr>
              {HEADERS.map((h) => (
                <th key={h.label} scope="col" className={`py-3 text-[10.5px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300 ${h.className}`}>
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr className="border-t border-slate-200 dark:border-slate-800">
                <td colSpan={4} className="p-4">
                  <SkeletonTableRows rows={5} columns={4} />
                </td>
              </tr>
            )}
            {!loading && error && (
              <StateRow>
                <span className="text-red-600 dark:text-rose-400">{error}</span>
                <button type="button" onClick={onRetry} className="font-medium text-[#0284C7] dark:text-amber-400 hover:underline">Try again</button>
              </StateRow>
            )}
            {!loading && !error && products.length === 0 && (
              <tr className="border-t border-slate-200 dark:border-slate-800">
                <td colSpan={4} className="p-6">
                  <EmptyState
                    variant="products"
                    title="No products match your filters"
                    description="Try clearing search or filter dropdown selections."
                    action={
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="rounded-full border border-slate-300 dark:border-slate-600 px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Clear all filters
                      </button>
                    }
                  />
                </td>
              </tr>
            )}
            {!loading && !error && products.map((p) => (
              <InventoryRow key={p.id} product={p} draftValue={drafts[p.id]} onDraftChange={onDraftChange} onDiscard={onDiscard} onRequestSave={onRequestSave} />
            ))}
          </tbody>
        </table>
      </div>
      {!loading && !error && <Pagination {...pagination} />}
    </section>
  );
}

function StateRow({ children }) {
  return (
    <tr className="border-t border-slate-200 dark:border-slate-800">
      <td colSpan={4} className="px-5 py-14">
        <div className="flex flex-col items-center justify-center gap-2 text-[13px] text-slate-500 dark:text-slate-400">{children}</div>
      </td>
    </tr>
  );
}
