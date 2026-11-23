import { lazy, Suspense } from 'react';

const BarChart = lazy(() => import('./BarChart.jsx'));

const sellerHighlights = [
  { icon: 'bar_chart', label: 'Real-Time Store Analytics' },
  { icon: 'storefront', label: 'Verified Seller Portal' },
];

export default function SellerShowcase() {
  return (
    <section className="hidden lg:flex flex-col items-center text-center" aria-label="Seller Portal Overview">
      <h2 className="text-4xl xl:text-[44px] font-black tracking-tight leading-[1.1] text-slate-900 dark:text-white">
        Grow your venture
        <span className="block shine-text">right on campus.</span>
      </h2>
      <p className="mt-3 max-w-md text-base text-slate-600 dark:text-slate-300/90 leading-relaxed">
        Track store sales, manage product inventory, and fulfill fellow QCUians&apos; orders in one place.
      </p>

      <div className="relative w-full max-w-[440px] aspect-[4/3]">
        <Suspense fallback={null}>
          <BarChart />
        </Suspense>
      </div>

      <ul className="flex flex-wrap items-center justify-center gap-3">
        {sellerHighlights.map((h) => (
          <li
            key={h.label}
            className="flex items-center gap-2 pl-2 pr-4 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200 hover:border-[#8ACFF8] dark:border-white/10 dark:hover:border-amber-400/40 shadow-sm transition-colors"
          >
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-[#8ACFF8]/25 border border-[#8ACFF8] text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/30 dark:text-amber-400">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {h.icon}
              </span>
            </span>
            <span className="text-sm font-semibold text-slate-800 dark:text-white/90">{h.label}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

