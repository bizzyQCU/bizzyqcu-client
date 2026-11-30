import { useCallback } from "react";
import { createPortal } from "react-dom";
import { useTopLayerDialog } from "../../../../hooks/useTopLayerDialog.js";

// One modal behaviour for the whole app:
// promotes a native <dialog> to the browser top layer, Escape cancels cleanly, clicking outside shakes the card, and the browser restores focus on close.
export default function ModalShell({
  open,
  onClose,
  label,
  closeOnBackdrop = false,
  closeOnEscape = true,
  overlayClassName = "bg-slate-900/40 dark:bg-black/70 backdrop-blur-sm",
  panelClassName = "w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl",
  children,
}) {
  const shake = useCallback((el) => {
    if (!el) return;
    el.classList.remove("modal-shake");
    void el.offsetWidth;
    el.classList.add("modal-shake");
  }, []);

  const handleBackdropPress = useCallback(
    (el) => {
      if (closeOnBackdrop) {
        onClose?.();
      } else {
        shake(el);
      }
    },
    [closeOnBackdrop, onClose, shake]
  );

  const { dialogRef, panelRef } = useTopLayerDialog({
    open,
    onClose,
    onBackdropPress: handleBackdropPress,
    closeOnEscape,
  });

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-label={label || undefined}
      className="top-layer-dialog"
    >
      <div
        className={`min-h-full w-full flex items-center justify-center p-4 modal-overlay ${overlayClassName}`}
      >
        <div
          ref={panelRef}
          className={`modal-spring max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain ${panelClassName}`}
        >
          {children}
        </div>
      </div>
    </dialog>,
    document.body
  );
}
