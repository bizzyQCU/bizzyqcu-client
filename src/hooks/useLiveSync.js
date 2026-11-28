import { useEffect, useRef } from 'react';
import { subscribeLiveSync } from '../lib/liveSync.js';

/**
 * Keeps a view synchronized in real time across tabs and remote clients by:
 * 1. Reacting immediately (with brief debounce) to BroadcastChannel / CustomEvent mutations.
 * 2. Polling on a lightweight interval while the document tab is visible.
 * 3. Refreshing immediately when the user focuses the window or returns to the tab.
 *
 * Always invokes `refreshFn({ silent: true, background: true })` so background updates
 * never flash loading skeletons or spam error toasts.
 */
export default function useLiveSync(
  refreshFn,
  { topics = [], intervalMs = 7000, enabled = true } = {}
) {
  const refreshRef = useRef(refreshFn);
  refreshRef.current = refreshFn;
  const topicsKey = Array.isArray(topics) ? topics.join(',') : String(topics || '');

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;

    let debounceTimer = null;
    const triggerBackgroundRefresh = () => {
      try {
        refreshRef.current?.({ silent: true, background: true });
      } catch {
        // Callers handle their own errors silently in background mode
      }
    };

    const scheduleRefresh = () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(triggerBackgroundRefresh, 150);
    };

    const topicList = topicsKey ? topicsKey.split(',').filter(Boolean) : [];
    const unsubscribe = subscribeLiveSync(topicList, scheduleRefresh);

    const onVisibilityChange = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        triggerBackgroundRefresh();
      }
    };
    const onFocus = () => {
      triggerBackgroundRefresh();
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }
    window.addEventListener('focus', onFocus);

    const intervalId =
      intervalMs > 0
        ? window.setInterval(() => {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
              triggerBackgroundRefresh();
            }
          }, intervalMs)
        : null;

    return () => {
      clearTimeout(debounceTimer);
      unsubscribe();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      window.removeEventListener('focus', onFocus);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [topicsKey, intervalMs, enabled]);
}

