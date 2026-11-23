import { useCallback, useEffect, useState } from 'react';

const SHARED_QCU_ID_KEY = 'bizzyqcu_draft_qcu_id';

export function getSharedQcuIdDraft() {
  if (typeof sessionStorage === 'undefined') return '';
  try {
    return sessionStorage.getItem(SHARED_QCU_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function setSharedQcuIdDraft(value) {
  if (typeof sessionStorage === 'undefined') return;
  try {
    if (value) {
      sessionStorage.setItem(SHARED_QCU_ID_KEY, String(value));
    } else {
      sessionStorage.removeItem(SHARED_QCU_ID_KEY);
    }
  } catch {
    // Ignore storage quota failures
  }
}

export function clearSharedQcuIdDraft() {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(SHARED_QCU_ID_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Persists whitelisted non-sensitive form fields in sessionStorage so navigating
 * between Login <-> Signup does not discard what the user already typed.
 * Passwords, OTPs, and sensitive credentials are NEVER stored.
 */
export function useFormDraft(storageKey, initialValues, allowedKeys) {
  const [values, setValues] = useState(() => {
    if (typeof sessionStorage === 'undefined') return initialValues;
    try {
      const raw = sessionStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : {};
      const next = { ...initialValues };
      for (const k of allowedKeys) {
        if (parsed && typeof parsed[k] === 'string' && parsed[k]) {
          next[k] = parsed[k];
        }
      }
      if (!next.qcuIdNumber) {
        const shared = getSharedQcuIdDraft();
        if (shared) next.qcuIdNumber = shared;
      }
      return next;
    } catch {
      return initialValues;
    }
  });

  useEffect(() => {
    if (typeof sessionStorage === 'undefined') return;
    try {
      const safePayload = {};
      for (const k of allowedKeys) {
        if (values[k] !== undefined && values[k] !== null) {
          safePayload[k] = values[k];
        }
      }
      sessionStorage.setItem(storageKey, JSON.stringify(safePayload));
      if (allowedKeys.includes('qcuIdNumber') && typeof values.qcuIdNumber === 'string') {
        setSharedQcuIdDraft(values.qcuIdNumber);
      }
    } catch {
      // Ignore storage quota failures
    }
  }, [storageKey, values, allowedKeys]);

  const clearDraft = useCallback(() => {
    if (typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.removeItem(storageKey);
      clearSharedQcuIdDraft();
    } catch {
      // Ignore
    }
  }, [storageKey]);

  return [values, setValues, clearDraft];
}
