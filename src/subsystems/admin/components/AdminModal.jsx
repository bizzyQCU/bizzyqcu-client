import { useCallback, useId } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTopLayerDialog } from "../../../hooks/useTopLayerDialog.js";

const SIZE_CLASSES = {
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
  "2xl": "max-w-2xl",
  "4xl": "max-w-4xl",
};

/**
 * Shared top-layer modal for Admin Console dialogs using native <dialog>.showModal() via createPortal.
 * Supports both structured props (title, subtitle, footer, maxWidth, closeDisabled)
 * and custom-body props (labelledBy, label, size, panelClassName).
 */
export default function AdminModal({
  open,
  onClose,
  labelledBy,
  label,
  size = "lg",
  maxWidth,
  title,
  subtitle,
  footer = null,
  titleId,
  closeDisabled = false,
  bodyClassName = "space-y-4",
  backdropClassName = "bg-slate-900/60 dark:bg-black/75 backdrop-blur-sm",
  panelClassName = "",
  closeOnBackdrop = true,
  children,
}) {
  const reactId = useId();
  const resolvedTitleId = labelledBy || titleId || (title ? `admin-modal-title-${reactId}` : undefined);
  const isStructured = Boolean(title || subtitle || footer);

  const handleClose = useCallback(() => {
    if (!closeDisabled) onClose?.();
  }, [closeDisabled, onClose]);

  const handleBackdropPress = useCallback(() => {
    if (closeOnBackdrop && !closeDisabled) onClose?.();
  }, [closeOnBackdrop, closeDisabled, onClose]);

  const { dialogRef, panelRef } = useTopLayerDialog({
    open,
    onClose: handleClose,
    onBackdropPress: handleBackdropPress,
  });

  if (!open || typeof document === "undefined") return null;

  const widthClass = maxWidth || SIZE_CLASSES[size] || SIZE_CLASSES.lg;

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={resolvedTitleId || undefined}
      aria-label={resolvedTitleId ? undefined : label || undefined}
      className="top-layer-dialog"
    >
      <div
        className={`min-h-full w-full flex items-center justify-center p-3 sm:p-5 modal-overlay ${backdropClassName}`}
      >
        <div
          ref={panelRef}
          className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl sm:rounded-3xl w-full ${widthClass} shadow-2xl modal-spring ${
            isStructured
              ? "max-h-[min(88vh,calc(100dvh-2rem))] flex flex-col overflow-hidden"
              : "max-h-[90vh] overflow-y-auto overscroll-contain"
          } ${panelClassName}`}
        >
          {isStructured ? (
            <>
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
                  onClick={handleClose}
                  className="shrink-0 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div
                className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5 ${bodyClassName}`}
              >
                {children}
              </div>

              {footer && (
                <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 px-5 py-3.5 sm:px-6 flex flex-wrap items-center justify-end gap-2.5">
                  {footer}
                </div>
              )}
            </>
          ) : (
            children
          )}
        </div>
      </div>
    </dialog>,
    document.body
  );
}
