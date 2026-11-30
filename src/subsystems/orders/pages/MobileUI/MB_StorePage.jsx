import { useCallback, useEffect, useState } from "react";
import { flyToCart } from "../../../../lib/flyToCart.js";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import FullScreenPage from "../../components/MobileUI/FullScreenPage.jsx";
import Icon from "../../../../components/Icon.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { Skeleton, SkeletonGrid } from "../../../../components/Skeleton.jsx";
import EmptyState from "../../../../components/EmptyState.jsx";
import { useToast } from "../../../../components/toast";
import { useAuth } from "../../../../hooks/useAuth";
import { useCart } from "../../../../lib/CartContext.jsx";
import { useMessages } from "../../../../lib/MessageContext.jsx";
import { useRatings } from "../../../../lib/RatingContext.jsx";
import ReviewsSection from "../../components/MarketPage/ReviewsSection.jsx";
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

function Stat({ value, label }) {
  return (
    <div>
      <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{value}</p>
      <p className="text-[10px] text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

export default function MB_StorePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const goBack = () => (location.key !== "default" ? navigate(-1) : navigate("/marketplace"));
  const { add, count } = useCart();
  const { openSeller } = useMessages();
  const { getRating } = useRatings();

  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const loadStore = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (silent && !background) setRefreshing(true);
      else if (!silent && !background) setLoading(true);
      if (!background) setError(null);

      try {
        const data = await getStore(id);
        const s = data?.data || data || null;
        setStore(s);
        setSelectedId((prev) =>
          prev && s?.products?.some((p) => p.id === prev) ? prev : s?.products?.[0]?.id ?? null
        );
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
      <FullScreenPage
        header={
          <div className="flex items-center px-4 py-3">
            <button
              type="button"
              aria-label="Back"
              onClick={goBack}
              className="rounded-full p-1.5 text-slate-700 dark:text-slate-200"
            >
              <Icon name="arrowLeft" className="h-5 w-5" />
            </button>
          </div>
        }
      >
        <div className="space-y-4 p-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <SkeletonGrid count={2} columns="grid-cols-1" />
        </div>
      </FullScreenPage>
    );
  }

  if (error || !store) {
    return (
      <div className="p-6">
        <EmptyState
          variant="products"
          title="Store not found"
          description={error ?? "This store doesn't exist."}
          action={
            <button
              type="button"
              onClick={() => navigate("/marketplace")}
              className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-bold text-white dark:text-slate-950"
            >
              Back to marketplace
            </button>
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
  const rawProducts = Array.isArray(store.products) ? store.products : [];
  const products = rawProducts.filter(
    (p) => p.isAvailable !== false && (!p.approvalStatus || p.approvalStatus === "VERIFIED")
  );
  const selected = products.find((p) => p.id === selectedId) ?? products[0];
  const bannerSrc = store.bannerUrl ? resolveMediaUrl(store.bannerUrl) : null;
  const logoSrc = store.logoUrl ? resolveMediaUrl(store.logoUrl) : null;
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

  async function addSelected(fromEl) {
    if (!isAuthenticated) {
      toast.info("Please sign in to add items to your cart.");
      return;
    }
    if (!storeIsOpen) {
      toast.warning("This store is temporarily closed for orders.");
      return;
    }
    if (!selected) return;
    const added = await add(toCartItem(selected));
    if (!added) return;
    flyToCart(fromEl, "cart-button-store");
    toast.success(`Added ${selected.name} to cart.`);
  }

  function buySelected() {
    if (!isAuthenticated) {
      toast.info("Please sign in to purchase items.");
      return;
    }
    if (!storeIsOpen) {
      toast.warning("This store is temporarily closed for orders.");
      return;
    }
    if (!selected) return;
    navigate("/checkout", {
      state: {
        items: [
          {
            id: selected.id,
            productId: selected.id,
            storeId: store.id,
            storeName: store.name,
            pickupLocation: store.pickupLocation || "Campus Pickup Counter",
            isPaymongoVerified,
            storeOpen: storeIsOpen,
            storeVerified,
            isAvailable: selected.isAvailable !== false,
            name: selected.name,
            price: parseFloat(selected.price),
            quantity: 1,
            stockQuantity: selected.stockQuantity,
            imageUrls: Array.isArray(selected.imageUrls) ? selected.imageUrls.filter(Boolean) : [],
            imageUrl: selected.imageUrls?.[0] || null,
          },
        ],
        storeId: store.id,
      },
    });
  }

  const outOfStock = selected && typeof selected.stockQuantity === "number" && selected.stockQuantity <= 0;

  return (
    <FullScreenPage
      header={
        <div className="flex items-center justify-between px-4 py-3">
          <button
            type="button"
            aria-label="Back"
            onClick={goBack}
            className="rounded-full p-1.5 text-slate-700 dark:text-slate-200"
          >
            <Icon name="arrowLeft" className="h-5 w-5" />
          </button>
          <span className="truncate px-2 text-sm font-bold text-slate-900 dark:text-slate-100">{store.name}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Refresh store"
              onClick={() => loadStore({ silent: true })}
              disabled={refreshing}
              className="rounded-full p-1.5 text-slate-600 dark:text-slate-300"
            >
              <Icon name="refresh" className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            {isAuthenticated && (
              <button
                type="button"
                id="cart-button-store"
                aria-label="Cart"
                onClick={() => navigate("/cart")}
                className="relative rounded-full p-1.5 text-slate-700 dark:text-slate-200"
              >
                <Icon name="cart" className="h-5 w-5" />
                {count > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0284C7] dark:bg-amber-400 px-1 text-[9px] font-bold text-white dark:text-slate-950 ring-2 ring-white dark:ring-slate-900">
                    {count}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      }
      footer={
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!isAuthenticated}
              title={!isAuthenticated ? "Sign in to message this seller" : undefined}
              onClick={handleMessageSeller}
              className="flex flex-col items-center gap-0.5 px-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon name="chat" className="h-5 w-5" />
              Message
            </button>
            <button
              type="button"
              disabled={!isAuthenticated || !selected || outOfStock || !storeIsOpen}
              title={!isAuthenticated ? "Sign in required" : !storeIsOpen ? "Store is closed" : undefined}
              onClick={(e) => addSelected(e.currentTarget)}
              className="flex-1 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 py-2.5 text-xs font-bold text-[#0369A1] dark:text-sky-300 transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Add to Cart
            </button>
            <button
              type="button"
              disabled={!isAuthenticated || !selected || outOfStock || !storeIsOpen}
              title={!isAuthenticated ? "Sign in required" : !storeIsOpen ? "Store is closed" : undefined}
              onClick={buySelected}
              className="flex-1 rounded-full bg-[#0284C7] dark:bg-amber-400 py-2.5 text-xs font-bold text-white dark:text-slate-950 shadow-sm transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Buy Now
            </button>
          </div>
        </div>
      }
    >
      <div className="h-32 bg-[#0F2756]">
        {bannerSrc && <img src={bannerSrc} alt="" className="h-full w-full object-cover opacity-85" />}
      </div>

      <div className="px-4 pb-6">
        <div className="relative z-10 -mt-10 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white dark:border-slate-900 bg-sky-100 dark:bg-slate-800 text-xl font-bold text-sky-700 dark:text-amber-300 shadow-sm">
          {logoSrc ? <img src={logoSrc} alt="" className="h-full w-full object-cover" /> : initials}
        </div>
        <div className="mt-3 flex items-center gap-1.5">
          <h1 className="text-lg font-extrabold leading-tight text-slate-900 dark:text-slate-100">{store.name}</h1>
          {storeVerified && <VerifiedSeal className="h-4 w-4" />}
        </div>
        <p className="mt-0.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
          {SELLER_TYPE_LABELS[store.sellerProfile?.sellerType] ??
            store.sellerProfile?.sellerType ??
            "Campus Store"}
          {store.pickupLocation ? ` · ${store.pickupLocation}` : ""}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{store.description}</p>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-center">
          <Stat value={products.length} label="Items" />
          <Stat
            value={rating.avg ? rating.avg.toFixed(1) : store.rating ? Number(store.rating).toFixed(1) : "New"}
            label={`${rating.count || store.reviewCount || 0} ${(rating.count || store.reviewCount || 0) === 1 ? "rating" : "ratings"}`}
          />
          <Stat value={SELLER_TYPE_LABELS[store.sellerProfile?.sellerType] ?? "Verified"} label="Seller type" />
        </div>

        {!storeIsOpen && (
          <div className="mt-4 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
            This store is temporarily closed and not accepting new orders right now.
          </div>
        )}

        {!isAuthenticated && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/90 dark:bg-amber-500/10 px-3.5 py-2.5 text-[11px] text-amber-800 dark:text-amber-200">
            <span>Sign in to add to cart, buy, or message this seller.</span>
            <Link
              to="/login"
              state={{ from: location.pathname }}
              className="shrink-0 rounded-full bg-[#0284C7] dark:bg-amber-400 px-3.5 py-1 text-[11px] font-extrabold text-white dark:text-slate-950"
            >
              Sign in
            </Link>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Products</h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {products.length} {products.length === 1 ? "item" : "items"}
          </span>
        </div>

        <ul className="mt-3 space-y-3">
          {products.map((p) => {
            const active = p.id === selected?.id;
            const thumb = p.imageUrls?.[0]
              ? resolveMediaUrl(p.imageUrls[0]) || p.imageUrls[0]
              : makeProductSvg(p.name, "#0F2756", "#0284C7");
            const catName = resolveProductCategoryName(p, "");
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedId(p.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border bg-white dark:bg-slate-900 p-3 text-left transition ${
                    active ? "border-[#0284C7] dark:border-amber-400 ring-1 ring-[#0284C7] dark:ring-amber-400" : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-sky-100 dark:bg-slate-800">
                    <img src={thumb} alt={p.name} className="h-full w-full object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">{p.name}</span>
                    <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {catName}
                      {typeof p.stockQuantity === "number"
                        ? `${catName ? " · " : ""}${
                            p.stockQuantity <= 0 ? "Out of stock" : `${p.stockQuantity} left`
                          }`
                        : ""}
                    </span>
                  </span>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-amber-300">
                    ₱{Number(p.price).toLocaleString("en-PH")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="mt-6">
          <ReviewsSection storeName={store.name} />
        </div>
      </div>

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
    </FullScreenPage>
  );
}
