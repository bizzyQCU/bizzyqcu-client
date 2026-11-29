import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Shield, ShoppingCart, X, Search } from 'lucide-react';
import darkLogoImage from '../subsystems/auth/assets/bizzyqcu-logo.png';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../lib/CartContext.jsx';
import { useToast } from './toast';
import ThemeToggleButton from './ThemeToggleButton.jsx';
import ConfirmDialog from '../subsystems/orders/components/Dialogs/ConfirmDialog.jsx';
import { destinationFor } from '../subsystems/auth/utils/sellerRedirect.js';
import './Navbar.css';

const PUBLIC_LINKS = [
  { label: 'MARKETPLACE', to: '/marketplace', isRoute: true },
  { label: 'CATEGORIES', to: '/#products' },
  { label: 'HOW IT WORKS', to: '/#how-it-works' },
  { label: 'FOR SELLERS', to: '/#enterprises' },
  { label: 'FAQ', to: '/#faq' },
];

const MINIMAL_NAV_PATHS = new Set(['/', '/privacy', '/privacy-policy', '/contact-admin', '/support', '/complaints']);

export default function Navbar({ sticky = false, scrollContainerRef = null }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAuthenticated, isAdmin, isSeller, logout } = useAuth();
  const { count } = useCart();
  const { pathname } = useLocation();
  const isMinimalNav = MINIMAL_NAV_PATHS.has(pathname);
  const visibleLinks = isMinimalNav
    ? PUBLIC_LINKS.filter((l) => l.to !== '/marketplace')
    : PUBLIC_LINKS;
  const headerRef = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSignOut = async () => {
    setConfirmSignOut(false);
    await logout();
    toast.info('Signed out of BizzyQCU.');
    navigate(isSeller ? '/seller-login-form' : '/login', { replace: true });
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!isMinimalNav) {
      setIsScrolled(false);
      return undefined;
    }

    const scrollEl = scrollContainerRef?.current || headerRef.current?.closest('.overflow-y-auto') || null;
    const updateScrolled = () => {
      const top = scrollEl ? scrollEl.scrollTop : window.scrollY;
      setIsScrolled(top > 14);
    };

    updateScrolled();
    if (scrollEl) scrollEl.addEventListener('scroll', updateScrolled, { passive: true });
    window.addEventListener('scroll', updateScrolled, { passive: true });

    return () => {
      if (scrollEl) scrollEl.removeEventListener('scroll', updateScrolled);
      window.removeEventListener('scroll', updateScrolled);
    };
  }, [isMinimalNav, pathname, scrollContainerRef]);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/marketplace?search=${encodeURIComponent(q)}` : '/marketplace');
  };

  return (
    <header
      ref={headerRef}
      className={
        isMinimalNav
          ? `${sticky ? 'sticky top-0' : 'relative'} w-full z-50 nav-shrink-host`
          : `${sticky ? 'sticky top-0' : 'relative'} w-full pt-3 sm:pt-4 px-4 sm:px-6 lg:px-10 z-50`
      }
    >
      <ConfirmDialog
        open={confirmSignOut}
        title="Are you sure you want to log out?"
        message="You will be signed out of your BizzyQCU account and will need to log in again."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        tone="danger"
        icon="logout"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={handleSignOut}
      />
      <nav
        aria-label="Primary navigation"
        className={
          isMinimalNav
            ? `nav-shrink${isScrolled ? ' is-scrolled' : ''}`
            : 'max-w-7xl mx-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl md:rounded-full px-4 py-2.5 sm:px-6 sm:py-2.5 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_8px_28px_-6px_rgba(0,0,0,0.5)] flex items-center justify-between gap-3 transition-colors duration-200'
        }
      >
        {isMinimalNav && <span aria-hidden="true" className="nav-shrink-bg" />}
        <div className={`flex items-center gap-2.5 shrink-0${isMinimalNav ? ' nav-shrink-left' : ''}`}>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
          </button>

          <Link to="/" className="flex items-center gap-2 group" aria-label="BizzyQCU home">
            <img
              src="/logo-clear.png"
              alt="BizzyQCU"
              className="h-8 sm:h-9 w-auto object-contain dark:hidden"
            />
            <img
              src={darkLogoImage}
              alt="BizzyQCU"
              className="hidden dark:block h-8 sm:h-9 w-auto object-contain"
            />
          </Link>
        </div>

        {/* Desktop Links */}
        <div className="hidden lg:flex items-center space-x-6 text-xs font-extrabold tracking-wider">
          {visibleLinks.map((l) =>
            l.isRoute ? (
              <NavLink
                key={l.label}
                to={l.to}
                className={({ isActive }) =>
                  `transition-colors hover:text-[#0369A1] dark:hover:text-amber-300 ${
                    isActive
                      ? 'text-[#0369A1] dark:text-amber-400 border-b-2 border-[#0369A1] dark:border-amber-400 pb-0.5'
                      : 'text-slate-700 dark:text-slate-300'
                  }`
                }
              >
                {l.label}
              </NavLink>
            ) : (
              <Link
                key={l.label}
                to={l.to}
                className="text-slate-700 dark:text-slate-300 hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors whitespace-nowrap"
              >
                {l.label}
              </Link>
            )
          )}

          <NavLink
            to="/contact-admin"
            className={({ isActive }) =>
              `transition-colors inline-flex items-center gap-1.5 whitespace-nowrap ${
                isActive
                  ? 'text-amber-800 dark:text-amber-400 border-b-2 border-amber-700 dark:border-amber-400 pb-0.5'
                  : 'text-amber-800 dark:text-amber-400 hover:text-amber-950 dark:hover:text-amber-300 font-bold'
              }`
            }
          >
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            <span>SUPPORT</span>
          </NavLink>
        </div>

        {/* Search & Utility Controls */}
        <div className={`flex items-center gap-2 sm:gap-3 shrink-0${isMinimalNav ? ' nav-shrink-right' : ''}`}>
          {!isMinimalNav && (
            <form onSubmit={handleSearch} className="hidden md:flex relative w-44 xl:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campus items…"
                aria-label="Search marketplace items"
                className="w-full rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0369A1]/40 dark:focus:ring-amber-400/40"
              />
            </form>
          )}

          <ThemeToggleButton />

          {!isMinimalNav && isAuthenticated && !isSeller && (
            <button
              type="button"
              aria-label={`Cart (${count} items)`}
              onClick={() => navigate('/cart')}
              className="relative p-2 rounded-full text-[#103D84] dark:text-slate-200 hover:text-[#0369A1] dark:hover:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0369A1] dark:focus-visible:ring-amber-400"
            >
              <ShoppingCart className="w-5 h-5" aria-hidden="true" />
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-[#0369A1] dark:bg-amber-400 text-white dark:text-slate-950 text-[10px] font-black min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                  {count}
                </span>
              )}
            </button>
          )}

          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(isAdmin ? '/admin' : isSeller ? destinationFor(user) : '/account')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-extrabold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
              >
                <span>{isAdmin ? 'Admin' : isSeller ? 'Seller Portal' : 'Account'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmSignOut(true)}
                aria-label="Log out"
                title="Log out"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors whitespace-nowrap"
              >
                Log In
              </Link>
              <Link
                to="/signup"
                className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </nav>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div
          className={`lg:hidden ${
            isMinimalNav ? 'mx-3 sm:mx-6 mt-4' : 'mt-2 max-w-7xl mx-auto'
          } rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 shadow-xl space-y-3 animate-fade-in`}
        >
          {!isMinimalNav && (
            <form onSubmit={handleSearch} className="relative md:hidden">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products or campus stores…"
                aria-label="Search marketplace items"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-xs text-slate-800 dark:text-slate-100"
              />
            </form>
          )}

          <div className="flex flex-col space-y-1 text-xs font-bold">
            {visibleLinks.map((l) => (
              <Link
                key={l.label}
                to={l.to}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 hover:text-[#0369A1] dark:hover:text-amber-300 transition-colors"
              >
                {l.label}
              </Link>
            ))}
            <Link
              to="/contact-admin"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-xl text-amber-800 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800 flex items-center gap-2"
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>SUPPORT &amp; CONTACT ADMIN</span>
            </Link>
            <Link
              to="/privacy"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              PRIVACY POLICY
            </Link>
            {isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setConfirmSignOut(true);
                }}
                className="px-3 py-2.5 rounded-xl text-left text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>LOG OUT</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
