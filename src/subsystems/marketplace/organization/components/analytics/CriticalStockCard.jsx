import { Link } from 'react-router-dom';
import { useSellerBrand } from '../../../shared/SellerBrandContext.jsx';

export default function CriticalStockCard({ isCritical, productName, unitsLeft, note }) {
  const brand = useSellerBrand();
  // If isCritical is explicitly provided, use it. Otherwise, infer:
  // if productName is specified and not "All Products In Stock", or unitsLeft > 0, it's critical.
  const critical = isCritical !== undefined
    ? Boolean(isCritical)
    : Boolean(unitsLeft > 0 || (unitsLeft === 0 && productName && productName !== 'All Products In Stock'));
  const isHealthy = !critical;

  return (
    <div
      className={`${
        isHealthy
          ? 'bg-emerald-50/50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30'
          : 'bg-amber-50/50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30'
      } p-5 rounded-xl border shadow-sm flex flex-col justify-between h-full`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs font-semibold uppercase tracking-wide ${
              isHealthy ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'
            }`}
          >
            {isHealthy ? 'Inventory Health' : 'Critical Stock Alert'}
          </span>
          <span
            className={`w-8 h-8 ${
              isHealthy ? 'bg-emerald-100 dark:bg-emerald-500/20' : 'bg-amber-100 dark:bg-amber-500/20'
            } rounded-lg flex items-center justify-center shrink-0`}
          >
            <svg
              className={`w-4 h-4 ${isHealthy ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              {isHealthy ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              )}
            </svg>
          </span>
        </div>

        <div
          className={`mt-3 text-lg font-extrabold tracking-tight leading-snug truncate ${
            isHealthy ? 'text-emerald-900 dark:text-emerald-100' : 'text-amber-900 dark:text-amber-100'
          }`}
          title={productName || (isHealthy ? 'All Products In Stock' : 'Low Stock Warning')}
        >
          {productName || (isHealthy ? 'All Products In Stock' : 'Low Stock Warning')}
        </div>

        <div className="mt-2 flex items-center gap-1.5 min-h-[22px]">
          <span
            className={`inline-block text-[11px] font-semibold px-1.5 py-0.5 rounded ${
              isHealthy
                ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20'
                : 'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-500/20'
            }`}
          >
            {isHealthy
              ? 'No urgent stockouts'
              : unitsLeft === 0
                ? 'Out of stock'
                : `Only ${unitsLeft} unit${unitsLeft === 1 ? '' : 's'} remaining`}
          </span>
        </div>
      </div>

      <div
        className={`mt-4 pt-3 border-t ${
          isHealthy ? 'border-emerald-200/80 dark:border-emerald-500/30' : 'border-amber-200/80 dark:border-amber-500/30'
        } flex items-center justify-between gap-2 text-xs`}
      >
        <span className={`truncate ${isHealthy ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
          {note || (isHealthy ? 'Healthy inventory levels' : 'Low stock')}
        </span>
        <Link
          to={`${brand.basePrefix}/inventory`}
          className={`font-bold shrink-0 ${
            isHealthy
              ? 'text-emerald-900 dark:text-emerald-200 hover:text-emerald-800'
              : 'text-amber-900 dark:text-amber-200 hover:text-amber-800'
          } hover:underline`}
        >
          {isHealthy ? 'View Inventory →' : 'Restock Now →'}
        </Link>
      </div>
    </div>
  );
}
