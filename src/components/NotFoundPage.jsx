import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Compass, Home, LifeBuoy, ShoppingBag } from 'lucide-react';
import { useGlobalTheme } from '../lib/theme.js';

export default function NotFoundPage() {
  const navigate = useNavigate();
  useGlobalTheme();

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-[#F8FAFC] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 relative overflow-hidden">
      {/* Subtle background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] sm:w-[520px] h-[320px] rounded-full bg-[#8ACFF8]/25 dark:bg-amber-500/10 blur-[110px]"
      />

      <div className="relative z-10 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-8 sm:p-10 text-center shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] dark:shadow-2xl">
        {/* Custom vector illustration */}
        <div className="mx-auto w-24 h-24 rounded-3xl bg-sky-50 dark:bg-amber-400/10 border border-sky-200 dark:border-amber-400/30 flex items-center justify-center text-[#0284C7] dark:text-amber-400 mb-5">
          <Compass className="w-11 h-11" aria-hidden="true" />
        </div>

        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-sky-100 text-[#0369A1] dark:bg-amber-400/15 dark:text-amber-300 border border-sky-200 dark:border-amber-400/30">
          Error 404
        </span>

        <h1 className="mt-4 text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Page Not Found
        </h1>
        <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          We couldn&apos;t find that campus page or storefront link. It may have moved or the URL might have a typo.
        </p>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Go Back</span>
          </button>

          <Link
            to="/marketplace"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-sm font-extrabold shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            <span>Browse Marketplace</span>
          </Link>
        </div>

        <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#0284C7] dark:hover:text-amber-300 transition-colors">
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Landing Home</span>
          </Link>
          <Link to="/contact-admin" className="inline-flex items-center gap-1.5 hover:text-[#0284C7] dark:hover:text-amber-300 transition-colors">
            <LifeBuoy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Contact Support</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
