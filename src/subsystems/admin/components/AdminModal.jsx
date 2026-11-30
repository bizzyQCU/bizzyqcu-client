import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  acquireBodyScrollLock,
  getModalStackIndex,
  isTopModal,
  registerModal,
  releaseBodyScrollLock,
  unregisterModal,
} from "../../../lib/modalStack.js";

/**
 * Shared portal-rendered dialog for all Admin Console modals.
 * - Portals directly to document.body so parent `space-y-*` margins, sticky headers,
 *   and `transform` animations never clip or shift the backdrop.
 * - Uses ref-counted body scroll lock and a modal stack so nested dialogs stack
 *   cleanly and Escape closes only the topmost modal.
 */
export default function AdminModal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-lg",
  closeDisabled = false,
  footer = null,
  titleId,
  bodyClassName = "space-y-4",
  children,
}) {
  const reactId = useId();
  const resolvedTitleId = titleId || `admin-modal-title-${reactId}`;
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeDisabledRef = useRef(closeDisabled);
  closeDisabledRef.current = closeDisabled;
  const [zIndex, setZIndex] = useState(70);

  useEffect(() => {
    if (!open) return undefined;
    const prevFocus = document.activeElement;
    const stackIdx = registerModal(reactId);
    setZIndex(70 + stackIdx * 2);
    acquireBodyScrollLock();

    const focusTimer = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) {
        panel.focus({ preventScroll: true });
      }
    });

    const onKey = (e) => {
      if (e.key === "Escape" && isTopModal(reactId) && !closeDisabledRef.current) {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", onKey);
      unregisterModal(reactId);
      releaseBodyScrollLock();
      if (prevFocus && typeof prevFocus.focus === "function" && document.contains(prevFocus)) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [open, reactId]);

  if (!open || typeof document === "undefined") return null;

  const computedZ = Math.max(zIndex, 70 + getModalStackIndex(reactId) * 2);

  return createPortal(
    <div
      style={{ zIndex: computedZ }}
      className="fixed inset-0 flex items-center justify-center p-3 sm:p-5 bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !closeDisabled) {
          onClose?.();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? resolvedTitleId : undefined}
        tabIndex={-1}
        className={`relative w-full ${maxWidth} max-h-[min(88vh,calc(100dvh-2rem))] flex flex-col overflow-hidden rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 shadow-2xl modal-spring focus:outline-none`}
      >
        {/* Sticky Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            {subtitle && (
              <span className="block text-[11px] font-mono uppercase tracking-wider font-bold text-[#0284C7] dark:text-amber-300 truncate">
                {subtitle}
              </span>
            )}
            {title && (
              <h3
                id={resolvedTitleId}
                className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-0.5 leading-snug"
              >
                {title}
              </h3>
            )}
          </div>
          <button
            type="button"
            disabled={closeDisabled}
            aria-label="Close modal"
            onClick={() => onClose?.()}
            className="shrink-0 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5 ${bodyClassName}`}
        >
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 px-5 py-3.5 sm:px-6 flex flex-wrap items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
