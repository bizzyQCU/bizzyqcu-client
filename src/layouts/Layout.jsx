import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import Footer from '../components/Footer.jsx';
import { useGlobalTheme } from '../lib/theme.js';

// Scrolls to #hash targets on route change, or to top when there's no hash.
function ScrollManager() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash]);

  return null;
}

export default function Layout() {
  useGlobalTheme();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 overflow-x-clip transition-colors">
      <ScrollManager />
      <Navbar sticky />
      <div className="flex-1 flex flex-col">
        <Outlet />
      </div>
      <Footer variant="compact" />
    </div>
  );
}
