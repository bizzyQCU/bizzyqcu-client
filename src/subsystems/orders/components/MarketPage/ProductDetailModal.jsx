import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import ModalShell from "../Dialogs/ModalShell.jsx";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../lib/productPlaceholder.js";
import { resolveProductCategoryName } from "../../../../lib/categories.js";
import { clampPurchaseQuantity } from "./marketplaceHelpers.js";
import { useAuth } from "../../../../hooks/useAuth";
import { getProductReviews } from "../../api.js";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent Seller",
};

function formatPeso(amount) {
  return Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ProductDetailModal({
  product,
  open,
  onClose,
  onAddToCart,
  onBuyNow,
  onOpenGallery,
  isAdding = false,
  lightboxOpen = false,
}) {
  const { isAdmin } = useAuth();
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedMap, setFailedMap] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [reviewsState, setReviewsState] = useState({ items: [], summary: null });

  const images = useMemo(
    () =>
      Array.isArray(product?.imageUrls)
        ? product.imageUrls.map((u) => resolveMediaUrl(u) || u).filter(Boolean)
        : [],
    [product?.imageUrls]
  );

  useEffect(() => {
    if (!open || !product?.id) return;
    setActiveIndex(0);
    setFailedMap({});
    setQuantity(1);
    let cancelled = false;
    getProductReviews(product.id, { page: 1, limit: 5 })
      .then((res) => {
        if (!cancelled) {
          setReviewsState({
            items: Array.isArray(res?.items) ? res.items : [],
            summary: res?.summary || null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setReviewsState({ items: [], summary: null });
      });
    return () => {
      cancelled = true;
    };
  }, [open, product?.id]);

  const hasNumericStock = typeof product?.stockQuantity === "number";
  const stockQty = hasNumericStock ? product.stockQuantity : null;
  const maxQty =
    hasNumericStock && stockQty <= 0
      ? 0
      : hasNumericStock
        ? Math.min(Math.floor(stockQty), 99)
        : 99;

  useEffect(() => {
    if (!product) return;
    setQuantity((prev) => {
      if (maxQty <= 0) return 1;
      return clampPurchaseQuantity(prev, product.stockQuantity);
    });
  }, [maxQty, product]);

  const safeIndex =
    images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;
  const currentUrl = images[safeIndex];
  const fallbackSrc = product
    ? makeProductSvg(product.name, "#0F2756", "#0284C7")
    : "";
  const heroSrc =
    currentUrl && !failedMap[safeIndex] ? currentUrl : fallbackSrc;

  const isStoreClosed = product?.store?.isOpen === false;
  const isOutOfStock = hasNumericStock && stockQty <= 0;
  const isUnavailable = product?.isAvailable === false;
  const canPurchase = !isStoreClosed && !isOutOfStock && !isUnavailable;

  const storeId = product?.storeId || product?.store?.id;
  const storeName = product?.store?.name || "Campus Store";
  const categoryName = product
    ? resolveProductCategoryName(product, "Campus Item")
    : "Campus Item";
  const rawSellerType =
    product?.store?.sellerProfile?.sellerType || product?.store?.sellerType;
  const sellerTypeLabel = SELLER_TYPE_LABELS[rawSellerType] || "";
  const pickupLocation = product?.store?.pickupLocation?.trim();

  const unitPrice = Number(product?.price) || 0;
  const safeQty = canPurchase
    ? clampPurchaseQuantity(quantity, product?.stockQuantity)
    : 1;
  const totalPrice = unitPrice * safeQty;

  const stepImage = (delta) => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev + delta + images.length) % images.length);
  };

  return (
    <ModalShell
      open={open && Boolean(product)}
      onClose={onClose}
      closeOnBackdrop
      closeOnEscape={!lightboxOpen}
      label={product?.name || "Product details"}
      overlayClassName="bg-slate-950/55 dark:bg-slate-950/75 backdrop-blur-sm"
      panelClassName="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto md:overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
    >
      {product && (
        <div className="relative grid grid-cols-1 md:grid-cols-12">
          <button
            type="button"
            aria-label="Close product details"
            onClick={onClose}
            className="absolute right-3.5 top-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-300 shadow-sm backdrop-blur-sm transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>

          {/* Left Media Pane */}
          <div className="flex flex-col bg-slate-100 dark:bg-slate-950 md:col-span-6">
            <div
              className="group relative flex-1 min-h-[240px] sm:min-h-[280px] md:min-h-[400px] overflow-hidden cursor-zoom-in"
              onClick={() => onOpenGallery?.(product, safeIndex)}
            >
              <img
                src={heroSrc}
                alt={product.name}
                onError={() =>
                  setFailedMap((prev) => ({ ...prev, [safeIndex]: true }))
                }
                className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />

              <span className="pointer-events-none absolute left-3.5 top-3.5 rounded-full border border-slate-200/80 dark:border-slate-700 bg-white/95 dark:bg-slate-900/90 px-3 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 shadow-sm">
                {categoryName}
              </span>

              <button
                type="button"
                aria-label={`Zoom photos of ${product.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenGallery?.(product, safeIndex);
                }}
                className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm backdrop-blur-sm transition hover:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Icon name="search" className="h-3 w-3" />
                <span>
                  {images.length > 1 ? `${safeIndex + 1} / ${images.length}` : "Zoom"}
                </span>
              </button>

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label={`Previous photo of ${product.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      stepImage(-1);
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/65 text-white shadow-sm transition hover:bg-slate-900/85 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Icon name="chevronLeft" className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Next photo of ${product.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      stepImage(1);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/65 text-white shadow-sm transition hover:bg-slate-900/85 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <Icon name="chevronRight" className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto border-t border-slate-200/80 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-950 px-3.5 py-2.5">
                {images.map((url, idx) => {
                  const isSelected = idx === safeIndex;
                  const thumbSrc = failedMap[idx] ? fallbackSrc : url;
                  return (
                    <button
                      key={`${product.id}-modal-thumb-${idx}`}
                      type="button"
                      aria-label={`View photo ${idx + 1} of ${product.name}`}
                      aria-pressed={isSelected}
                      onClick={() => setActiveIndex(idx)}
                      className={`h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
                        isSelected
                          ? "border-[#0284C7] dark:border-amber-400 shadow-sm"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={thumbSrc}
                        alt={`${product.name} photo ${idx + 1}`}
                        onError={() =>
                          setFailedMap((prev) => ({ ...prev, [idx]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Details Pane */}
          <div className="flex flex-col p-5 sm:p-6 md:col-span-6 md:p-7">
            <p className="pr-10 text-[11px] font-bold uppercase tracking-wider text-[#0369A1] dark:text-amber-400">
              {categoryName}
            </p>

            <h2 className="mt-1.5 pr-8 text-xl sm:text-2xl font-extrabold leading-snug tracking-tight text-slate-900 dark:text-slate-100">
              {product.name}
            </h2>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
              {storeId ? (
                <Link
                  to={`/stores/${storeId}`}
                  onClick={onClose}
                  className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/50 px-3 py-1 font-semibold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-100 dark:hover:bg-sky-900/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
                >
                  <VerifiedSeal className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{storeName}</span>
                </Link>
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-1 font-semibold text-slate-700 dark:text-slate-200">
                  <VerifiedSeal className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{storeName}</span>
                </span>
              )}

              {sellerTypeLabel && (
                <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {sellerTypeLabel}
                </span>
              )}

              {(reviewsState.summary?.reviewCount ?? product.reviewCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                  <Icon name="star" fill className="h-3.5 w-3.5 text-[#FFD444]" />
                  <span>
                    {Number(
                      reviewsState.summary?.averageRating ?? product.averageRating ?? 0
                    ).toFixed(1)}
                  </span>
                  <span className="font-normal opacity-80">
                    ({reviewsState.summary?.reviewCount ?? product.reviewCount})
                  </span>
                </span>
              )}
            </div>

            <div className="mt-4 max-h-36 overflow-y-auto pr-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {product.description ||
                "Verified campus marketplace item available for QCU buyers."}
            </div>

            <div className="mt-4 space-y-2.5">
              <div>
                {isStoreClosed ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Store Closed — Not accepting orders
                  </span>
                ) : isOutOfStock || isUnavailable ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Currently out of stock
                  </span>
                ) : hasNumericStock && stockQty <= 5 ? (
                  <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    Only {stockQty} {stockQty === 1 ? "unit" : "units"} left
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 px-3 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {hasNumericStock
                      ? `${stockQty} ${stockQty === 1 ? "unit" : "units"} available`
                      : "Available on campus"}
                  </span>
                )}
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                <Icon
                  name="pin"
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0369A1] dark:text-amber-400"
                />
                <span>
                  {pickupLocation
                    ? `Pickup: ${pickupLocation} · Room delivery available`
                    : "QCU Campus Pickup & Room-to-Room Delivery"}
                </span>
              </div>

              {reviewsState.items.length > 0 && (
                <div className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Recent Buyer Reviews
                  </p>
                  <ul className="mt-2 max-h-28 space-y-2 overflow-y-auto pr-1">
                    {reviewsState.items.map((rev) => (
                      <li key={rev.id} className="text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {rev.buyer?.fullName || "QCU Buyer"}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-amber-600 dark:text-amber-300">
                            <Icon name="star" fill className="h-3 w-3 text-[#FFD444]" />
                            {rev.rating}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                            {rev.comment}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="mt-auto pt-5 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {safeQty === 1
                      ? "Unit Price"
                      : `Total (${safeQty} × ₱${formatPeso(unitPrice)})`}
                  </span>
                  <span className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-amber-300">
                    ₱{formatPeso(totalPrice)}
                  </span>
                </div>

                {!isAdmin && canPurchase && (
                  <div
                    className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1"
                    role="group"
                    aria-label="Purchase quantity"
                  >
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={safeQty <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-slate-700 dark:text-slate-200 transition hover:bg-white dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
                    >
                      −
                    </button>
                    <span className="min-w-[2rem] text-center text-xs font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                      {safeQty}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={safeQty >= maxQty}
                      onClick={() =>
                        setQuantity((q) => Math.min(maxQty, q + 1))
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold text-slate-700 dark:text-slate-200 transition hover:bg-white dark:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-35 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>

              {isAdmin ? (
                <div className="mt-4 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-4 py-2.5 text-center text-xs font-semibold text-amber-900 dark:text-amber-200">
                  Admin read-only preview — purchasing actions are disabled.
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isAdding || !canPurchase}
                    onClick={(e) => onAddToCart?.(product, e, safeQty)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-bold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
                  >
                    <Icon name="cart" className="h-4 w-4 shrink-0" />
                    <span>{isAdding ? "Adding…" : "Add to Cart"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isAdding || !canPurchase}
                    onClick={() => onBuyNow?.(product, safeQty)}
                    className="inline-flex items-center justify-center rounded-full bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 px-4 py-2.5 text-xs font-bold text-white dark:text-slate-950 shadow-sm transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
                  >
                    Buy Now
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
