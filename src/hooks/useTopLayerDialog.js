import { useLayoutEffect, useRef } from "react";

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
 * Uses native DOM listeners (not React synthetic events) so sibling portals do not bubble across React trees.
 */
export function useTopLayerDialog({
  open,
  onClose,
  onBackdropPress,
  closeOnEscape = true,
}) {
  const dialogRef = useRef(null);
  const panelRef = useRef(null);
  const pressedOutsideRef = useRef(false);
  const ignoreCloseCountRef = useRef(0);
  const onCloseRef = useRef(onClose);
  const onBackdropPressRef = useRef(onBackdropPress);
  const closeOnEscapeRef = useRef(closeOnEscape);
  onCloseRef.current = onClose;
  onBackdropPressRef.current = onBackdropPress;
  closeOnEscapeRef.current = closeOnEscape;

  useLayoutEffect(() => {
    pressedOutsideRef.current = false;
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }

    const handleCancel = (event) => {
      event.preventDefault();
      if (closeOnEscapeRef.current) {
        onCloseRef.current?.();
      }
    };

    const handleClose = () => {
      if (ignoreCloseCountRef.current > 0) {
        ignoreCloseCountRef.current -= 1;
        return;
      }
      onCloseRef.current?.();
    };

    const handlePointerDown = (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) {
        pressedOutsideRef.current = false;
        return;
      }
      pressedOutsideRef.current = isOutsideRect(event, panelRef.current);
    };

    const handlePointerUp = (event) => {
      const startedOutside = pressedOutsideRef.current;
      pressedOutsideRef.current = false;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!startedOutside) return;
      if (isOutsideRect(event, panelRef.current)) {
        onBackdropPressRef.current?.(panelRef.current);
      }
    };

    const handlePointerCancel = () => {
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    dialog.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
      dialog.removeEventListener("pointercancel", handlePointerCancel);
      if (dialog.open) {
        ignoreCloseCountRef.current += 1;
        dialog.close();
      }
    };
  }, [open]);

  return { dialogRef, panelRef };
}
