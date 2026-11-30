import { useCallback } from "react";
import { createPortal } from "react-dom";
import { useTopLayerDialog } from "../../../hooks/useTopLayerDialog.js";

const SIZE_CLASSES = {
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "4xl": "max-w-4xl",
};

/**
 * Shared top-layer modal for admin tabs using native <dialog>.showModal() via createPortal.
 */
export default function AdminModal({
  open,
  onClose,
  labelledBy,
  label,
  size = "lg",
  backdropClassName = "bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm",
  panelClassName = "",
  closeOnBackdrop = true,
  children,
}) {
  const handleBackdropPress = useCallback(() => {
    if (closeOnBackdrop) onClose?.();
  }, [closeOnBackdrop, onClose]);

  const { dialogRef, panelRef, dialogPointerProps } = useTopLayerDialog({
    open,
    onClose,
    onBackdropPress: handleBackdropPress,
  });

  if (!open) return null;

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.lg;

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy || undefined}
      aria-label={labelledBy ? undefined : label || undefined}
      className="top-layer-dialog"
      {...dialogPointerProps}
    >
      <div
        className={`min-h-full w-full flex items-center justify-center p-4 modal-overlay ${backdropClassName}`}
      >
        <div
          ref={panelRef}
          className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl w-full ${sizeClass} max-h-[90vh] overflow-y-auto shadow-2xl modal-spring ${panelClassName}`}
        >
          {children}
        </div>
      </div>
    </dialog>,
    document.body
  );
}
