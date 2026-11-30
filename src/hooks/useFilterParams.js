import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  buildUpdatedSearchParams,
  countActiveFilters,
  parseFilterSearchParams,
} from "../lib/filterUtils.js";

/**
 * Synchronizes filter, sort, search, and pagination state with React Router URL searchParams.
 * Automatically resets `page` to 1 whenever any non-page filter changes, and debounces search input.
 */
export function useFilterParams(
  defaults,
  { pageKey = "page", searchKey = "search", debounceMs = 280, ignoreCountKeys = ["page", "sort"] } = {}
) {
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultsRef = useRef(defaults);
  defaultsRef.current = defaults;

  const values = useMemo(
    () => parseFilterSearchParams(searchParams, defaultsRef.current),
    [searchParams]
  );

  const urlSearch = searchKey in defaultsRef.current ? String(values[searchKey] ?? "") : "";
  const [searchInput, setSearchInputState] = useState(urlSearch);
  const timerRef = useRef(null);

  useEffect(() => {
    setSearchInputState((prev) => (prev === urlSearch ? prev : urlSearch));
  }, [urlSearch]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const setFilters = useCallback(
    (patch) => {
      setSearchParams(
        (prev) => buildUpdatedSearchParams(prev, defaultsRef.current, patch, { pageKey }),
        { replace: true }
      );
    },
    [setSearchParams, pageKey]
  );

  const setFilter = useCallback(
    (key, value) => {
      if (key === searchKey) {
        clearTimeout(timerRef.current);
        setSearchInputState(value ?? "");
      }
      setFilters({ [key]: value });
    },
    [searchKey, setFilters]
  );

  const setSearchInput = useCallback(
    (nextVal) => {
      setSearchInputState(nextVal);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setSearchParams(
          (prev) =>
            buildUpdatedSearchParams(
              prev,
              defaultsRef.current,
              { [searchKey]: nextVal.trim() },
              { pageKey }
            ),
          { replace: true }
        );
      }, debounceMs);
    },
    [debounceMs, pageKey, searchKey, setSearchParams]
  );

  const clearSearch = useCallback(() => {
    clearTimeout(timerRef.current);
    setSearchInputState("");
    setFilters({ [searchKey]: "" });
  }, [searchKey, setFilters]);

  const resetFilters = useCallback(() => {
    clearTimeout(timerRef.current);
    setSearchInputState(String(defaultsRef.current[searchKey] ?? ""));
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const key of Object.keys(defaultsRef.current)) {
          next.delete(key);
        }
        return next;
      },
      { replace: true }
    );
  }, [searchKey, setSearchParams]);

  const activeCount = useMemo(
    () => countActiveFilters(values, defaultsRef.current, { ignoreKeys: ignoreCountKeys }),
    [values, ignoreCountKeys]
  );

  return {
    values,
    searchInput,
    setSearchInput,
    clearSearch,
    setFilter,
    setFilters,
    resetFilters,
    activeCount,
    searchParams,
    setSearchParams,
  };
}
