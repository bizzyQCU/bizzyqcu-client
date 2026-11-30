import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  acquireBodyScrollLock,
  getModalStackIndex,
  isTopModal,
  registerModal,
  releaseBodyScrollLock,
  unregisterModal,
} from "../../../../lib/modalStack.js";

// One modal behaviour for the whole app:
// springs in over a dimmed, blurred page, Escape closes it, clicking outside shakes the card, and restores focus on close.
export default function ModalShell({
  open,
  onClose,
  label,
  overlayClassName = "bg-slate-900/40 dark:bg-black/70 backdrop-blur-sm",
  panelClassName = "w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl",
  children,
}) {
  const modalId = useId();
  const overlayRef = useRef(null);
  const panelRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [zIndex, setZIndex] = useState(90);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    const stackIdx = registerModal(modalId);
    setZIndex(90 + stackIdx * 2);
    acquireBodyScrollLock();

    const onKey = (e) => {
      if (e.key === "Escape" && isTopModal(modalId)) {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unregisterModal(modalId);
      releaseBodyScrollLock();
      if (
        previousFocusRef.current &&
        typeof previousFocusRef.current.focus === "function" &&
        document.contains(previousFocusRef.current)
      ) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [open, modalId]);

  function shake() {
    const el = panelRef.current;
    if (!el) return;
    el.classList.remove("modal-shake");
    void el.offsetWidth;
    el.classList.add("modal-shake");
  }

  if (!open || typeof document === "undefined") return null;

  const computedZ = Math.max(zIndex, 90 + getModalStackIndex(modalId) * 2);

  return createPortal(
    <div
      ref={overlayRef}
      style={{ zIndex: computedZ }}
      className={`modal-overlay fixed inset-0 flex items-center justify-center p-4 ${overlayClassName}`}
      onMouseDown={(e) => {
        if (e.target === overlayRef.current) shake();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`modal-spring max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain ${panelClassName}`}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
