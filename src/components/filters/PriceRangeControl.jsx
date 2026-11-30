import { useEffect, useRef, useState } from "react";
import { ChevronDown, Tag } from "lucide-react";
import { validatePriceRange } from "../../lib/filterUtils.js";

const DEFAULT_PRICE_PRESETS = [
  { label: "Under ₱100", min: "", max: "100" },
  { label: "₱100 – ₱500", min: "100", max: "500" },
  { label: "₱500+", min: "500", max: "" },
];

/**
 * Min/Max price popover with quick presets and validation (min <= max).
 */
export default function PriceRangeControl({
  minPrice = "",
  maxPrice = "",
  onApply,
  label = "Price",
  currencySymbol = "₱",
  presets = DEFAULT_PRICE_PRESETS,
  align = "left",
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const [draftMin, setDraftMin] = useState(minPrice ?? "");
  const [draftMax, setDraftMax] = useState(maxPrice ?? "");
  const [error, setError] = useState("");
  const rootRef = useRef(null);

  useEffect(() => {
    setDraftMin(minPrice ?? "");
    setDraftMax(maxPrice ?? "");
    setError("");
  }, [minPrice, maxPrice, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const hasValue = Boolean(String(minPrice || "").trim() || String(maxPrice || "").trim());
  let buttonText = label;
  if (minPrice && maxPrice) buttonText = `${currencySymbol}${minPrice} – ${currencySymbol}${maxPrice}`;
  else if (minPrice) buttonText = `${currencySymbol}${minPrice}+`;
  else if (maxPrice) buttonText = `Up to ${currencySymbol}${maxPrice}`;

  const handleSubmit = (e) => {
    e.preventDefault();
    const check = validatePriceRange(draftMin, draftMax);
    if (!check.valid) {
      setError(check.error);
      return;
    }
    setError("");
    onApply?.({ minPrice: String(draftMin).trim(), maxPrice: String(draftMax).trim() });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        aria-label={`Filter by ${label.toLowerCase()}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`h-10 inline-flex items-center gap-2 px-3.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
          hasValue
            ? "bg-sky-50 border-[#0284C7]/50 text-[#0369A1] dark:bg-amber-400/15 dark:border-amber-400/40 dark:text-amber-300"
            : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-950/80 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        }`}
      >
        <Tag className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
        <span>{buttonText}</span>
        <ChevronDown className={`w-3.5 h-3.5 opacity-70 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          className={`absolute ${align === "right" ? "right-0" : "left-0"} z-40 mt-1.5 w-72 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 shadow-xl space-y-3`}
        >
          {presets.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => {
                const selected = String(minPrice || "") === p.min && String(maxPrice || "") === p.max;
                return (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      onApply?.({ minPrice: p.min, maxPrice: p.max });
                      setOpen(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                      selected
                        ? "bg-[#0284C7] text-white dark:bg-amber-400 dark:text-slate-950"
                        : "bg-slate-100 text-slate-700 hover:bg-sky-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSubmit} className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Min ({currencySymbol})
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={draftMin}
                  onChange={(e) => setDraftMin(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </label>
              <label className="block">
                <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 mb-1">
                  Max ({currencySymbol})
                </span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Any"
                  value={draftMax}
                  onChange={(e) => setDraftMax(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                />
              </label>
            </div>
            {error && <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onApply?.({ minPrice: "", maxPrice: "" });
                  setOpen(false);
                }}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                Clear
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-extrabold"
              >
                Apply
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
