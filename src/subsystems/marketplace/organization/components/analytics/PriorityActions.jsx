import { Link } from 'react-router-dom';
import { useSellerBrand } from '../../../shared/SellerBrandContext.jsx';

const KNOWN_SELLER_PREFIXES = ['/seller/org', '/seller/enterprise', '/seller/individual', '/seller'];

function resolvePrefixPath(to, basePrefix) {
  if (!to) return basePrefix;
  const matched = KNOWN_SELLER_PREFIXES.find((p) => to.startsWith(p));
  if (matched) {
    return `${basePrefix}${to.slice(matched.length)}`;
  }
  if (to.startsWith('/')) {
    return `${basePrefix}${to}`;
  }
  return to;
}

const SEVERITY_STYLES = {
  urgent: {
    container: 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30',
    icon: 'text-amber-600 dark:text-amber-400',
    title: 'text-amber-900 dark:text-amber-200',
  },
  info: {
    container: 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/60',
    icon: 'text-sky-600 dark:text-sky-400',
    title: 'text-sky-900 dark:text-sky-200',
  },
};

const BUTTON_STYLES = {
  primary: 'bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-amber-400 dark:text-slate-950 dark:hover:bg-amber-300',
  secondary: 'bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700',
};

export default function PriorityActions({ actions = [], nextReview, onGenerateReport }) {
  const brand = useSellerBrand();
  const basePrefix = brand.basePrefix;

  return (
    <div className="bg-white dark:bg-slate-900/90 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Priority Actions</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Inventory &amp; sales priorities requiring attention</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 px-2 py-1 rounded">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Action Queue
          </span>
        </div>

        <div className="space-y-3">
          {actions.map((action) => {
            const styles = SEVERITY_STYLES[action.severity] || SEVERITY_STYLES.info;
            return (
              <div key={action.id} className={`${styles.container} border rounded-lg p-4`}>
                <div className="flex items-start gap-3">
                  {action.severity === 'urgent' ? (
                    <svg className={`w-5 h-5 ${styles.icon} shrink-0 mt-0.5`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                  ) : (
                    <svg className={`w-5 h-5 ${styles.icon} shrink-0 mt-0.5`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  <div className="flex-1">
                    <h4 className={`text-sm font-bold ${styles.title}`}>{action.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{action.body}</p>
                    <Link
                      to={resolvePrefixPath(action.to, basePrefix)}
                      className={`inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${BUTTON_STYLES[action.variant] || BUTTON_STYLES.secondary}`}
                    >
                      {action.cta}
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-500 dark:text-slate-400">
          Latest review: <strong className="text-slate-900 dark:text-slate-100">{nextReview}</strong>
        </span>
        <button
          type="button"
          onClick={onGenerateReport}
          className="text-[#0284C7] dark:text-amber-400 hover:text-[#0369A1] font-semibold hover:underline"
        >
          {brand.reportActionLabel} →
        </button>
      </div>
    </div>
  );
}
