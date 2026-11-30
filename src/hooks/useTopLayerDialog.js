import { useCallback, useLayoutEffect, useRef } from "react";

function isOutsideRect(event, element) {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Manages a native modal <dialog> promoted to the browser top layer via showModal().
 * Bridges Esc/close events through React state and detects pointerdown+pointerup outside panelRef.
 */
export function useTopLayerDialog({ open, onClose, onBackdropPress }) {
  const dialogRef = useRef(null);
  const panelRef = useRef(null);
  const pressedOutsideRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    pressedOutsideRef.current = false;
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    const handleCancel = (event) => {
      event.preventDefault();
      onCloseRef.current?.();
    };

    const handleClose = () => {
      onCloseRef.current?.();
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
      if (dialog.open) {
        dialog.close();
      }
    };
  }, [open]);

  const handlePointerDown = useCallback((event) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      pressedOutsideRef.current = false;
      return;
    }
    pressedOutsideRef.current = isOutsideRect(event, panelRef.current);
  }, []);

  const handlePointerUp = useCallback(
    (event) => {
      const startedOutside = pressedOutsideRef.current;
      pressedOutsideRef.current = false;
      if (!startedOutside) return;
      if (isOutsideRect(event, panelRef.current)) {
        onBackdropPress?.(panelRef.current);
      }
    },
    [onBackdropPress]
  );

  const handlePointerCancel = useCallback(() => {
    pressedOutsideRef.current = false;
  }, []);

  return {
    dialogRef,
    panelRef,
    dialogPointerProps: {
      onPointerDown: handlePointerDown,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerCancel,
    },
  };
}
