import { Link } from 'react-router-dom';
import darkLogoImage from '../subsystems/auth/assets/bizzyqcu-logo.png';
import { useAuth } from '../hooks/useAuth';

export default function Footer({ textClassName = 'text-slate-500 dark:text-slate-400', variant = 'compact' }) {
  const { isAdmin } = useAuth();
  const year = new Date().getFullYear();

  if (variant === 'full') {
    return (
      <footer className="w-full shrink-0 border-t border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="md:col-span-1 space-y-3">
              <Link to="/" className="inline-flex items-center gap-2">
                <img src="/logo-clear.png" alt="BizzyQCU" className="h-8 w-auto dark:hidden" />
                <img src={darkLogoImage} alt="BizzyQCU" className="hidden dark:block h-8 w-auto" />
              </Link>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed text-pretty">
                The verified campus marketplace of Quezon City University—connecting student buyers and student entrepreneurs in one trusted space.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Shop on Campus
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li><Link to="/marketplace" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Browse Marketplace</Link></li>
                <li><Link to="/#products" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Campus Categories</Link></li>
                <li><Link to="/orders" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Track Your Orders</Link></li>
                {!isAdmin && (
                  <li><Link to="/signup" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Create Buyer Account</Link></li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Sell at QCU
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                {!isAdmin && (
                  <li><Link to="/seller-signup" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Apply as a Seller</Link></li>
                )}
                <li><Link to="/seller-login-form" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Seller Portal Sign In</Link></li>
                <li><Link to="/#enterprises" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Seller Tiers</Link></li>
                <li><Link to="/#how-it-works" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">How It Works</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white mb-3">
                Trust &amp; Legal
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li><Link to="/privacy" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Privacy Policy (RA 10173)</Link></li>
                <li><Link to="/#faq" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Frequently Asked Questions</Link></li>
                <li><Link to="/contact-admin" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Support &amp; Dispute Desk</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            <p>© {year} BizzyQCU • Quezon City University Campus Marketplace</p>
            <div className="flex items-center gap-4">
              <Link to="/privacy" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Privacy Policy</Link>
              <Link to="/#faq" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">FAQ</Link>
              <Link to="/contact-admin" className="hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">Support</Link>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="w-full shrink-0 pb-3 pt-2 px-4 text-center">
      <div className={`max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs ${textClassName}`}>
        <span>© {year} BizzyQCU • Quezon City University</span>
        <span aria-hidden="true">•</span>
        <Link to="/privacy" className="hover:underline hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">
          Privacy Policy
        </Link>
        <Link to="/#faq" className="hover:underline hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">
          FAQ
        </Link>
        <Link to="/contact-admin" className="hover:underline hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors">
          Support
        </Link>
      </div>
    </footer>
  );
}
