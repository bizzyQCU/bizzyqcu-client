import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export const THEME_KEY = 'bizzyqcu-theme';
export const LEGACY_AUTH_THEME_KEY = 'bizzyqcu-auth-theme';
export const THEME_EVENT = 'bizzyqcu-theme-change';

/**
 * Reads the persisted theme preference across all BizzyQCU portals.
 * Defaults to 'light' unless 'dark' was explicitly chosen.
 */
export function getStoredTheme() {
  if (typeof localStorage === 'undefined') return 'light';
  const primary = localStorage.getItem(THEME_KEY);
  if (primary === 'dark' || primary === 'light') return primary;
  const legacy = localStorage.getItem(LEGACY_AUTH_THEME_KEY);
  return legacy === 'dark' ? 'dark' : 'light';
}

/**
 * Applies the active theme directly onto <html> so all routes, Tailwind `dark:` rules,
 * and document.body portals (toasts, modals) stay synchronized without flicker.
 */
export function applyTheme(theme) {
  const resolved = theme === 'dark' ? 'dark' : 'light';
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', resolved === 'dark');
    root.setAttribute('data-theme', resolved);
  }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(THEME_KEY, resolved);
    localStorage.setItem(LEGACY_AUTH_THEME_KEY, resolved);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: resolved }));
    window.dispatchEvent(new CustomEvent('bizzyqcu-auth-theme', { detail: resolved }));
  }
  return resolved;
}

/**
 * Global synchronized theme hook shared by Auth, Buyer Marketplace, Admin, and Seller Portal.
 * Never strips `.dark` on unmount so cross-route transitions stay flicker-free.
 */
export function useGlobalTheme() {
  const [theme, setThemeState] = useState(() => getStoredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const sync = (e) => {
      if (e.type === 'storage' && e.key && e.key !== THEME_KEY && e.key !== LEGACY_AUTH_THEME_KEY) {
        return;
      }
      const next = e.detail === 'dark' || e.detail === 'light' ? e.detail : getStoredTheme();
      setThemeState((prev) => (prev === next ? prev : next));
    };

    window.addEventListener('storage', sync);
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener('bizzyqcu-auth-theme', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener('bizzyqcu-auth-theme', sync);
    };
  }, []);

  const setTheme = useCallback((next) => {
    const resolved = typeof next === 'function' ? next(getStoredTheme()) : next;
    applyTheme(resolved);
    setThemeState(resolved === 'dark' ? 'dark' : 'light');
  }, []);

  const toggleTheme = useCallback(
    async (originEl) => {
      const next = getStoredTheme() === 'dark' ? 'light' : 'dark';
      const reduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

      const el = originEl?.current || (originEl?.getBoundingClientRect ? originEl : null);
      if (
        typeof document === 'undefined' ||
        !document.startViewTransition ||
        reduceMotion ||
        !el
      ) {
        setTheme(next);
        return;
      }

      const rect = el.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.classList.add('theme-transitioning');
      try {
        const transition = document.startViewTransition(() => {
          flushSync(() => setTheme(next));
        });
        await transition.ready;
        const anim = document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`],
          },
          {
            duration: 500,
            easing: 'ease-in-out',
            pseudoElement: '::view-transition-new(root)',
          }
        );
        await Promise.allSettled([transition.finished, anim.finished]);
      } finally {
        document.documentElement.classList.remove('theme-transitioning');
      }
    },
    [setTheme]
  );

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  };
}
