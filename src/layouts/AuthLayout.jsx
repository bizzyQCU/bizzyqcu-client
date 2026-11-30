import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import Footer from '../components/Footer.jsx';
import Navbar from '../components/Navbar.jsx';
import { AuthLogo, DotGridBackground, BlindsOutlet } from '../subsystems/auth/components';
import AuthThemeToggle from '../subsystems/auth/components/AuthThemeToggle.jsx';
import { useGlobalTheme } from '../lib/theme.js';

// Scrolls to #hash targets on route change, or to top when there's no hash.
function ScrollManager({ containerRef }) {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    if (containerRef?.current) {
      containerRef.current.scrollTop = 0;
    }
    window.scrollTo({ top: 0 });
  }, [pathname, hash, containerRef]);

  return null;
}

export default function AuthLayout() {
  const { theme, setTheme } = useGlobalTheme();
  const { pathname } = useLocation();
  const scrollRef = useRef(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const isPublicContentPage = pathname === '/' || pathname === '/privacy' || pathname === '/privacy-policy';

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const canScroll = el.scrollHeight - el.clientHeight > 12;
    const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 24;
    const visible = canScroll && atBottom;
    setShowScrollTop((prev) => (prev === visible ? prev : visible));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;

    updateScrollState();
    el.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateScrollState);
      ro.observe(el);
      if (el.firstElementChild) ro.observe(el.firstElementChild);
    }

    const mo = new MutationObserver(updateScrollState);
    mo.observe(el, { childList: true, subtree: true });

    return () => {
      el.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      ro?.disconnect();
      mo.disconnect();
    };
  }, [updateScrollState]);

  const handleScrollToTop = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <DotGridBackground
      ref={scrollRef}
      data-theme={theme}
      className={`${theme === 'dark' ? 'dark ' : ''}h-screen flex flex-col text-slate-900 dark:text-white overflow-y-auto overflow-x-hidden relative`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0369A1] focus:text-white focus:font-bold focus:text-xs"
      >
        Skip to main content
      </a>

      <ScrollManager containerRef={scrollRef} />

      {isPublicContentPage ? (
        <Navbar sticky scrollContainerRef={scrollRef} />
      ) : (
        <>
          <AuthLogo />
          <AuthThemeToggle theme={theme} onChangeTheme={setTheme} />
        </>
      )}

      <BlindsOutlet />

      <Footer
        variant={isPublicContentPage ? 'full' : 'compact'}
        textClassName="text-slate-600 dark:text-slate-300"
      />

      {showScrollTop && (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label="Scroll back to top"
          title="Back to top"
          className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#0369A1] hover:bg-[#075985] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 shadow-lg shadow-slate-900/15 dark:shadow-black/40 ring-1 ring-white/20 dark:ring-amber-200/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
        >
          <ArrowUp className="w-5 h-5" aria-hidden="true" />
        </button>
      )}
    </DotGridBackground>
  );
}
