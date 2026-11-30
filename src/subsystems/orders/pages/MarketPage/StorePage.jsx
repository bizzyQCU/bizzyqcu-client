import useIsMobile from "../../../../hooks/useIsMobile.js";
import MB_StorePage from "../MobileUI/MB_StorePage.jsx";
import { useCallback, useEffect, useState } from "react";
import { flyToCart } from "../../../../lib/flyToCart.js";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import Lightbox from "../../components/MarketPage/Lightbox.jsx";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import ReviewsSection from "../../components/MarketPage/ReviewsSection.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { Skeleton, SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { useAuth } from "../../../../hooks/useAuth";
import { galleryFor } from "../../components/MarketPage/ProductArt.jsx";
import { useCart } from "../../../../lib/CartContext.jsx";
import { useMessages } from "../../../../lib/MessageContext.jsx";
import { useRatings } from "../../../../lib/RatingContext.jsx";
import { getStore } from "../../../marketplace/api.js";
import { getErrorMessage } from "../../../../lib/api-client.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { makeProductSvg } from "../../../../lib/productPlaceholder.js";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { resolveProductCategoryName } from "../../../../lib/categories.js";

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: "Enterprise",
  RECOGNIZED_ORGANIZATION: "Organization",
  INDEPENDENT_SELLER: "Independent Seller",
};

function ProductThumb({ product, onClick }) {
  const [imgErr, setImgErr] = useState(false);
  const src =
    !imgErr && product.imageUrls?.[0]
      ? resolveMediaUrl(product.imageUrls[0]) || product.imageUrls[0]
      : makeProductSvg(product.name, "#0F2756", "#0284C7");

  return (
    <button
      type="button"
      aria-label={`View photos of ${product.name}`}
      onClick={onClick}
      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-sky-100 dark:border-slate-700 bg-sky-50 dark:bg-slate-800 transition hover:scale-105 hover:shadow-md active:scale-95"
    >
      <img
        src={src}
        alt={product.name}
        onError={() => setImgErr(true)}
        className="h-full w-full object-cover"
      />
    </button>
  );
}

function Stars({ value, size = "h-3.5 w-3.5" }) {
  return (
    <span className="inline-flex text-[#FFD444]" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" fill className={`${size} ${value >= n - 0.25 ? "" : "text-slate-200 dark:text-slate-700"}`} />
      ))}
    </span>
  );
}

function StoreDesktop() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const { add } = useCart();
  const { openSeller } = useMessages();
  const { getRating } = useRatings();

  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [zoomProduct, setZoomProduct] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const loadStore = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);
      if (!background) setError(null);

      try {
        const data = await getStore(id);
        setStore(data?.data || data || null);
      } catch (err) {
        if (!background) {
          const msg = getErrorMessage(err, "Unable to load store.");
          if (silent) toast.error(msg);
          else setError(msg);
        }
      } finally {
        if (!background) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [id, toast]
  );

  useEffect(() => {
    loadStore();
  }, [loadStore]);

  useLiveSync(
    () => loadStore({ silent: true, background: true }),
    { topics: ["products", "orders", "verifications"], intervalMs: 8000 }
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-60 w-full rounded-2xl" />
        <SkeletonGrid count={4} columns="grid-cols-1 sm:grid-cols-2" />
      </div>
    );
  }

  if (error || !store) {
    return (
      <div className="py-12">
        <EmptyState
          variant="products"
          title="Store not found"
          description={error || "This store may be unavailable or pending verification."}
          action={
            <Link
              to="/marketplace"
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
            >
              Back to Marketplace
            </Link>
          }
        />
      </div>
    );
  }

  const rating = getRating(store.name);
  const initials = store.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const bannerSrc = store.bannerUrl ? resolveMediaUrl(store.bannerUrl) : null;
  const logoSrc = store.logoUrl ? resolveMediaUrl(store.logoUrl) : null;
  const rawProducts = Array.isArray(store.products) ? store.products : [];
  const products = rawProducts.filter(
    (p) => p.isAvailable !== false && (!p.approvalStatus || p.approvalStatus === "VERIFIED")
  );
  const storeVerified = !store.approvalStatus || store.approvalStatus === "VERIFIED";
  const storeIsOpen = store.isOpen !== false;
  const isPaymongoVerified = Boolean(store.sellerProfile?.isPaymongoVerified);

  function toCartItem(p) {
    return {
      id: p.id,
      productId: p.id,
      storeId: store.id,
      storeName: store.name,
      pickupLocation: store.pickupLocation || "Campus Pickup Counter",
      isPaymongoVerified,
      storeOpen: storeIsOpen,
      storeVerified,
      isAvailable: p.isAvailable !== false,
      title: p.name,
      name: p.name,
      meta: resolveProductCategoryName(p, ""),
      price: parseFloat(p.price),
      quantity: 1,
      qty: 1,
      stockQuantity: p.stockQuantity,
      imageUrls: Array.isArray(p.imageUrls) ? p.imageUrls.filter(Boolean) : [],
      imageUrl: p.imageUrls?.[0] || null,
    };
  }

  function handleMessageSeller() {
    if (!isAuthenticated) {
      toast.info("Please sign in to message this seller.");
      return;
    }
    openSeller({ key: `store-${store.id}`, name: store.name, initials });
  }

  async function handleAddToCart(p, triggerEl) {
    if (!isAuthenticated) {
      toast.info("Please sign in to add items to your cart.");
      return;
    }
    if (!storeIsOpen) {
      toast.warning("This store is temporarily closed for orders.");
      return;
    }
    const added = await add(toCartItem(p));
    if (!added) return;
    flyToCart(triggerEl);
    toast.success(`Added ${p.name} to cart.`);
  }

  function handleBuyNow(p) {
    if (!isAuthenticated) {
      toast.info("Please sign in to purchase items.");
      return;
    }
    if (!storeIsOpen) {
      toast.warning("This store is temporarily closed for orders.");
      return;
    }
    navigate("/checkout", {
      state: {
        items: [
          {
            id: p.id,
            productId: p.id,
            storeId: store.id,
            storeName: store.name,
            pickupLocation: store.pickupLocation || "Campus Pickup Counter",
            isPaymongoVerified,
            storeOpen: storeIsOpen,
            storeVerified,
            isAvailable: p.isAvailable !== false,
            name: p.name,
            price: parseFloat(p.price),
            quantity: 1,
            stockQuantity: p.stockQuantity,
            imageUrls: Array.isArray(p.imageUrls) ? p.imageUrls.filter(Boolean) : [],
            imageUrl: p.imageUrls?.[0] || null,
          },
        ],
        storeId: store.id,
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
        >
          <Icon name="arrowLeft" className="h-4 w-4" />
          Back to marketplace
        </Link>
        <button
          type="button"
          onClick={() => loadStore({ silent: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
        >
          <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>Refresh store</span>
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="relative h-44 bg-[#0F2756] sm:h-52">
          {bannerSrc && (
            <img src={bannerSrc} alt="" className="h-full w-full object-cover opacity-85" />
          )}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 pb-6">
          <div className="flex items-start gap-5">
            <div className="relative z-10 -mt-10 flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-white dark:border-slate-900 bg-sky-100 dark:bg-slate-800 text-xl font-bold text-sky-700 dark:text-amber-300 shadow-md">
              {logoSrc ? (
                <img src={logoSrc} alt="" className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div className="pt-3">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-slate-100">
                  {store.name}
                </h1>
                {storeVerified && <VerifiedSeal className="h-5 w-5" />}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {store.description}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-full border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                  {SELLER_TYPE_LABELS[store.sellerProfile?.sellerType] ??
                    store.sellerProfile?.sellerType ??
                    "Campus Store"}
                </span>
                {store.pickupLocation && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    Pickup: {store.pickupLocation}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 pt-4">
            <div className="flex items-center gap-2">
              <Stars value={rating.avg ?? store.rating ?? 0} />
              <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                {rating.avg ? rating.avg.toFixed(1) : store.rating ? Number(store.rating).toFixed(1) : "New"}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                ({rating.count || store.reviewCount || 0}{" "}
                {(rating.count || store.reviewCount || 0) === 1 ? "rating" : "ratings"})
              </span>
            </div>
            <button
              type="button"
              disabled={!isAuthenticated}
              title={!isAuthenticated ? "Sign in to message this seller" : undefined}
              onClick={handleMessageSeller}
              className="mt-1 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Message seller
            </button>
          </div>
        </div>
      </section>

      {!storeIsOpen && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
          This store is temporarily closed and not accepting new orders right now.
        </div>
      )}

      {!isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <span>
            Browsing as a guest. Sign in with your QCU account to add items to your cart, buy now, or message this seller.
          </span>
          <Link
            to="/login"
            state={{ from: location.pathname }}
            className="shrink-0 rounded-full bg-[#0284C7] dark:bg-amber-400 px-4 py-1.5 text-xs font-extrabold text-white dark:text-slate-950 transition hover:bg-[#0369A1] dark:hover:bg-amber-300"
          >
            Sign in
          </Link>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Products</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {products.length} {products.length === 1 ? "item" : "items"}
        </span>
      </div>

      {products.length === 0 ? (
        <EmptyState
          variant="products"
          title="No products listed yet"
          description="Check back soon or message the seller for custom campus orders."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {products.map((p) => {
            const outOfStock = typeof p.stockQuantity === "number" && p.stockQuantity <= 0;
            const catName = resolveProductCategoryName(p, "");
            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ProductThumb product={p} onClick={() => setZoomProduct(p)} />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold leading-snug text-slate-900 dark:text-slate-100">
                      {p.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {catName}
                      {typeof p.stockQuantity === "number" && (
                        <span>
                          {catName ? " · " : ""}
                          {outOfStock ? "Out of stock" : `${p.stockQuantity} left`}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm font-extrabold text-slate-900 dark:text-amber-300">
                      ₱{Number(p.price).toLocaleString("en-PH")}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={!isAuthenticated || outOfStock || !storeIsOpen}
                    title={!isAuthenticated ? "Sign in required" : !storeIsOpen ? "Store is closed" : undefined}
                    onClick={(e) => handleAddToCart(p, e.currentTarget)}
                    className="rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Add to cart
                  </button>
                  <button
                    type="button"
                    disabled={!isAuthenticated || outOfStock || !storeIsOpen}
                    title={!isAuthenticated ? "Sign in required" : !storeIsOpen ? "Store is closed" : undefined}
                    onClick={() => handleBuyNow(p)}
                    className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#0369A1] dark:hover:bg-amber-300 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Buy now
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ReviewsSection storeName={store.name} />

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          confirm?.action();
          setConfirm(null);
        }}
      />

      <Lightbox
        key={zoomProduct?.id}
        open={!!zoomProduct}
        onClose={() => setZoomProduct(null)}
        title={zoomProduct?.name}
        images={
          zoomProduct
            ? galleryFor(zoomProduct.id, zoomProduct.imageUrls, zoomProduct.name)
            : []
        }
      />
    </div>
  );
}

export default function StorePage() {
  return useIsMobile() ? <MB_StorePage /> : <StoreDesktop />;
}
