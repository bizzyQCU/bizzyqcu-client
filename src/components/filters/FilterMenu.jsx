import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

/**
 * Accessible dropdown menu for single- or multi-select filtering and sorting.
 * Replaces inconsistent native <select> elements with keyboard-navigable listbox options.
 */
export default function FilterMenu({
  label,
  ariaLabel,
  value,
  options = [],
  onChange,
  multiple = false,
  prefix = "",
  icon: LeadingIcon = null,
  align = "left",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selectedArray = multiple ? (Array.isArray(value) ? value : []) : [];
  const selectedSingle = !multiple ? options.find((o) => String(o.value) === String(value ?? "")) : null;
  const isActive = multiple ? selectedArray.length > 0 : Boolean(value) && String(value) !== String(options[0]?.value ?? "");

  const displayText = multiple
    ? selectedArray.length > 0
      ? `${label} (${selectedArray.length})`
      : label
    : `${prefix ? `${prefix} ` : ""}${selectedSingle?.label || label}`;

  const handleSelect = (optValue) => {
    if (multiple) {
      const str = String(optValue);
      const next = selectedArray.includes(str)
        ? selectedArray.filter((v) => v !== str)
        : [...selectedArray, str];
      onChange?.(next);
    } else {
      onChange?.(optValue);
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  const handleListKeyDown = (e) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = [...(listRef.current?.querySelectorAll('[role="option"]') || [])];
    if (items.length === 0) return;
    e.preventDefault();
    const cur = items.indexOf(document.activeElement);
    let next = 0;
    if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else if (e.key === "ArrowDown") next = (cur + 1 + items.length) % items.length;
    else if (e.key === "ArrowUp") next = (cur - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel || label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((o) => !o)}
        className={`h-10 inline-flex items-center justify-between gap-2 px-3.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
          isActive
            ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          {LeadingIcon && <LeadingIcon className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />}
          <span className="truncate">{displayText}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={listId}
          ref={listRef}
          role="listbox"
          aria-label={ariaLabel || label}
          aria-multiselectable={multiple || undefined}
          onKeyDown={handleListKeyDown}
          className={`absolute ${align === "right" ? "right-0" : "left-0"} z-40 mt-1.5 min-w-[200px] max-w-[280px] max-h-72 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-xl`}
        >
          {options.map((opt) => {
            const isSelected = multiple
              ? selectedArray.includes(String(opt.value))
              : String(value ?? "") === String(opt.value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleSelect(opt.value)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
                  isSelected
                    ? "bg-sky-50 text-[#0369A1] dark:bg-amber-400/15 dark:text-amber-300 font-bold"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  {typeof opt.count === "number" && (
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                      {opt.count}
                    </span>
                  )}
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#0284C7] dark:text-amber-400" aria-hidden="true" />}
                </span>
              </button>
            );
          })}

          {multiple && selectedArray.length > 0 && (
            <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800 flex justify-end px-1">
              <button
                type="button"
                onClick={() => onChange?.([])}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#0284C7] dark:text-amber-300 hover:bg-sky-50 dark:hover:bg-slate-800"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
