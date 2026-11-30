let scrollLockCount = 0;
let savedOverflow = '';
let savedPaddingRight = '';
let modalCounter = 0;
const modalStack = [];

/**
 * Reference-counted body scroll lock with scrollbar-width compensation
 * so opening/closing stacked modals never shifts layout or unlocks prematurely.
 */
export function acquireBodyScrollLock() {
  if (typeof document === 'undefined') return;
  if (scrollLockCount === 0) {
    savedOverflow = document.body.style.overflow;
    savedPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      typeof window !== 'undefined'
        ? Math.max(0, window.innerWidth - document.documentElement.clientWidth)
        : 0;
    if (scrollbarWidth > 0) {
      const currentPad = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPad + scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';
  }
  scrollLockCount += 1;
}

export function releaseBodyScrollLock() {
  if (typeof document === 'undefined' || scrollLockCount === 0) return;
  scrollLockCount -= 1;
  if (scrollLockCount === 0) {
    document.body.style.overflow = savedOverflow;
    document.body.style.paddingRight = savedPaddingRight;
  }
}

export function createModalId() {
  modalCounter += 1;
  return `modal-${modalCounter}`;
}

export function registerModal(id) {
  if (!modalStack.includes(id)) {
    modalStack.push(id);
  }
  return modalStack.indexOf(id);
}

export function unregisterModal(id) {
  const idx = modalStack.indexOf(id);
  if (idx !== -1) {
    modalStack.splice(idx, 1);
  }
}

export function isTopModal(id) {
  return modalStack.length > 0 && modalStack[modalStack.length - 1] === id;
}

export function getModalStackIndex(id) {
  const idx = modalStack.indexOf(id);
  return idx === -1 ? modalStack.length : idx;
}
