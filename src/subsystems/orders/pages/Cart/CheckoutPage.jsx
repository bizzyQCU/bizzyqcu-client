import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import ConfirmDialog from "../../components/Dialogs/ConfirmDialog.jsx";
import ModalShell from "../../components/Dialogs/ModalShell.jsx";
import { useToast } from "../../../../components/toast";
import { useCart } from "../../../../lib/CartContext.jsx";
import { useAuth } from "../../../../hooks/useAuth";
import useLiveSync from "../../../../hooks/useLiveSync.js";
import { createMultiStoreOrders, getPickupLocations } from "../../api.js";
import { getPublicProduct, getStore } from "../../../marketplace/api.js";
import { emitLiveSync } from "../../../../lib/liveSync.js";
import { resolveMediaUrl } from "../../../../lib/mediaUrl.js";
import { isPerishableProduct, PERISHABLE_ORDER_NOTICE } from "../../../../lib/categories.js";

const PENDING_PAYMONGO_KEY = "bizzyqcu_pending_paymongo_items";
const DEFAULT_CAMPUS_BUILDINGS = [
  "Belmonte Hall (Academic Building 1)",
  "Bautista Hall (Academic Building 2)",
  "TechVoc Building",
  "Administration Building",
  "Student Center / Lobby",
  "University Library Building",
  "San Bartolome Gymnasium",
];

const paymentOptions = [
  {
    id: "GCASH_PAYMONGO",
    label: "GCash / E-Wallet (PayMongo)",
    sub: "Secure online payment via PayMongo gateway",
  },
  {
    id: "CASH",
    label: "Cash on Delivery / Pickup",
    sub: "Pay in cash directly upon physical campus handover",
  },
];

// Formats digits as 9XX XXX XXXX while typing (10 digits max).
function formatPhone(raw) {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("63") && d.length >= 12) d = d.slice(2);
  else if (d.startsWith("09") && d.length >= 11) d = d.slice(1);
  d = d.slice(0, 10);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 10)].filter(Boolean).join(" ");
}

function PhoneInput({ id, value, onChange, invalid, placeholder }) {
  return (
    <div
      className={`flex overflow-hidden rounded-xl border bg-white dark:bg-slate-900 shadow-sm focus-within:ring-1 ${
        invalid
          ? "border-red-500 focus-within:border-red-500 focus-within:ring-red-500"
          : "border-slate-200 dark:border-slate-700 focus-within:border-sky-500 focus-within:ring-sky-500 dark:focus-within:border-amber-400 dark:focus-within:ring-amber-400"
      }`}
    >
      <span className="inline-flex items-center border-r border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800 px-3 text-xs font-medium text-slate-600 dark:text-slate-300">
        +63
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(formatPhone(e.target.value))}
        placeholder={placeholder}
        className="input-unstyled min-w-0 flex-1 border-0 bg-transparent px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-0"
      />
      {invalid && <Icon name="alert" className="mr-3 h-4 w-4 self-center text-red-500" />}
    </div>
  );
}

function getResolvedItemImages(item) {
  const rawList =
    Array.isArray(item?.imageUrls) && item.imageUrls.length > 0
      ? item.imageUrls
      : item?.imageUrl
        ? [item.imageUrl]
        : [];
  const seen = new Set();
  const resolved = [];
  for (const raw of rawList) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const url = resolveMediaUrl(raw) || raw.trim();
    if (url && !seen.has(url)) {
      seen.add(url);
      resolved.push(url);
    }
  }
  return resolved;
}

function CheckoutItemThumbnail({ images, name, onOpen }) {
  const [failed, setFailed] = useState(false);
  const primaryUrl = images[0] || null;
  const canOpen = Boolean(primaryUrl);

  useEffect(() => {
    setFailed(false);
  }, [primaryUrl]);

  return (
    <button
      type="button"
      onClick={() => canOpen && onOpen(0)}
      disabled={!canOpen}
      aria-label={canOpen ? `View photos of ${name}` : name}
      className="group relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 transition hover:border-sky-400 dark:hover:border-sky-500 disabled:cursor-default disabled:hover:border-slate-200 dark:disabled:hover:border-slate-700"
    >
      {primaryUrl && !failed ? (
        <>
          <img
            src={primaryUrl}
            alt={name}
            className="h-full w-full object-cover transition group-hover:scale-105"
            onError={() => setFailed(true)}
          />
          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/60 opacity-0 transition group-hover:opacity-100">
            <Icon name="search" className="h-5 w-5 text-white" />
          </div>
          {images.length > 1 && (
            <span className="pointer-events-none absolute bottom-1 right-1 rounded-full bg-slate-900/80 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
              {images.length} photos
            </span>
          )}
        </>
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Icon name="tag" className="h-6 w-6 text-slate-400 dark:text-slate-500" />
        </div>
      )}
    </button>
  );
}

function CheckoutItemGalleryStrip({ images, name, onOpen }) {
  const [failedMap, setFailedMap] = useState({});

  if (images.length <= 1) return null;

  return (
    <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
      {images.map((url, idx) => (
        <button
          key={`${url}-${idx}`}
          type="button"
          onClick={() => onOpen(idx)}
          aria-label={`View photo ${idx + 1} of ${images.length} for ${name}`}
          className="group relative h-10 w-10 shrink-0 overflow-hidden rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 transition hover:border-[#0284C7] dark:hover:border-amber-400"
        >
          {!failedMap[idx] ? (
            <img
              src={url}
              alt={`${name} photo ${idx + 1}`}
              onError={() => setFailedMap((prev) => ({ ...prev, [idx]: true }))}
              className="h-full w-full object-cover transition group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Icon name="tag" className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
            </div>
          )}
        </button>
      ))}
    </div>
  );
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user } = useAuth();
  const { selected: cartItems, selectedCount, remove, selectedTotal, clearCheckedOut, refreshCart } = useCart();

  const initialBuyNowItems = location.state?.items;
  const isBuyNow = !!initialBuyNowItems;
  const [liveBuyNowItems, setLiveBuyNowItems] = useState(() => initialBuyNowItems || []);
  const [buyNowPriceChanged, setBuyNowPriceChanged] = useState(false);

  useEffect(() => {
    setLiveBuyNowItems(initialBuyNowItems || []);
    setBuyNowPriceChanged(false);
  }, [initialBuyNowItems]);

  const buyNowItems = isBuyNow ? liveBuyNowItems : null;
  const items = isBuyNow ? liveBuyNowItems : cartItems;

  const [buyNowQuantities, setBuyNowQuantities] = useState(
    isBuyNow
      ? Object.fromEntries(
          (initialBuyNowItems || []).map((item) => [item.productId || item.id, item.quantity || item.qty || 1])
        )
      : {}
  );

  const refreshBuyNowItems = useCallback(async () => {
    if (!isBuyNow || !Array.isArray(initialBuyNowItems) || initialBuyNowItems.length === 0) return;
    const results = await Promise.allSettled(
      initialBuyNowItems.map((item) => getPublicProduct(item.productId || item.id))
    );
    let priceUpdated = false;
    const nextList = initialBuyNowItems.map((orig, idx) => {
      const res = results[idx];
      if (res.status !== "fulfilled") {
        return { ...orig, isAvailable: false, stockQuantity: 0 };
      }
      const p = res.value?.data || res.value;
      if (!p) return { ...orig, isAvailable: false, stockQuantity: 0 };
      const livePrice = Number(p.price ?? orig.price ?? 0);
      if (Math.abs(livePrice - Number(orig.price || 0)) >= 0.01) {
        priceUpdated = true;
      }
      const liveStore = p.store || {};
      const liveImageUrls =
        Array.isArray(p.imageUrls) && p.imageUrls.length > 0
          ? p.imageUrls.filter(Boolean)
          : Array.isArray(orig.imageUrls) && orig.imageUrls.length > 0
            ? orig.imageUrls.filter(Boolean)
            : orig.imageUrl
              ? [orig.imageUrl]
              : [];
      return {
        ...orig,
        name: p.name || orig.name,
        description: p.description ?? orig.description ?? "",
        storeName: liveStore.name || orig.storeName,
        pickupLocation: liveStore.pickupLocation || orig.pickupLocation,
        price: livePrice,
        stockQuantity: Number(p.stockQuantity ?? 0),
        isAvailable: p.isAvailable !== false && (!p.approvalStatus || p.approvalStatus === "VERIFIED"),
        storeOpen: liveStore.isOpen !== false,
        storeVerified: !liveStore.approvalStatus || liveStore.approvalStatus === "VERIFIED",
        isPaymongoVerified:
          liveStore.sellerProfile?.isPaymongoVerified ?? orig.isPaymongoVerified,
        imageUrls: liveImageUrls,
        imageUrl: liveImageUrls[0] || null,
      };
    });
    setLiveBuyNowItems(nextList);
    if (priceUpdated) setBuyNowPriceChanged(true);
  }, [isBuyNow, initialBuyNowItems]);

  useEffect(() => {
    if (isBuyNow) refreshBuyNowItems();
  }, [isBuyNow, refreshBuyNowItems]);

  useLiveSync(
    () => {
      if (isBuyNow) refreshBuyNowItems();
    },
    { topics: ["products", "orders"], intervalMs: 8000, enabled: isBuyNow }
  );

  const [delivery, setDelivery] = useState("room");
  const [paymentMethod, setPaymentMethod] = useState("GCASH_PAYMONGO");
  const [collapsed, setCollapsed] = useState(false);
  const [campusBuildings, setCampusBuildings] = useState(DEFAULT_CAMPUS_BUILDINGS);
  const [building, setBuilding] = useState(DEFAULT_CAMPUS_BUILDINGS[0]);
  const [room, setRoom] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [phone, setPhone] = useState(() => (user?.phoneNumber ? formatPhone(user.phoneNumber) : ""));
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState(null);
  const [orderConfirm, setOrderConfirm] = useState(false);
  const [paymongoModalLinks, setPaymongoModalLinks] = useState([]);
  const [storeMetaById, setStoreMetaById] = useState({});
  const [imageZoom, setImageZoom] = useState(null);
  const idempotencyRef = useRef({ fingerprint: "", key: "" });

  useEffect(() => {
    if (!imageZoom || imageZoom.images.length <= 1) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft") {
        setImageZoom((prev) =>
          prev
            ? {
                ...prev,
                activeIndex: (prev.activeIndex - 1 + prev.images.length) % prev.images.length,
              }
            : null
        );
      } else if (e.key === "ArrowRight") {
        setImageZoom((prev) =>
          prev
            ? { ...prev, activeIndex: (prev.activeIndex + 1) % prev.images.length }
            : null
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [imageZoom]);

  useEffect(() => {
    if (!phone && user?.phoneNumber) {
      setPhone(formatPhone(user.phoneNumber));
    }
  }, [user?.phoneNumber, phone]);

  useEffect(() => {
    getPickupLocations()
      .then((res) => {
        const list = res?.data?.campusBuildings;
        if (Array.isArray(list) && list.length > 0) {
          setCampusBuildings(list);
          setBuilding((prev) => (list.includes(prev) ? prev : list[0]));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const storeIds = Array.from(
      new Set(items.map((i) => i.storeId || location.state?.storeId).filter(Boolean))
    );
    if (storeIds.length === 0) return;

    Promise.allSettled(storeIds.map((sid) => getStore(sid))).then((results) => {
      const next = {};
      results.forEach((r, idx) => {
        const sid = storeIds[idx];
        if (r.status === "fulfilled") {
          const s = r.value?.data || r.value;
          if (s) next[sid] = s;
        } else {
          next[sid] = { _unavailable: true, isOpen: false, approvalStatus: "REJECTED" };
        }
      });
      if (Object.keys(next).length > 0) {
        setStoreMetaById((prev) => ({ ...prev, ...next }));
      }
    });
  }, [items, location.state?.storeId]);

  const gcashSupported = items.every((i) => {
    const sid = i.storeId || location.state?.storeId;
    const fetched = sid ? storeMetaById[sid] : null;
    if (fetched) {
      return Boolean(fetched.sellerProfile?.isPaymongoVerified);
    }
    return i.isPaymongoVerified !== false;
  });

  useEffect(() => {
    if (!gcashSupported && paymentMethod === "GCASH_PAYMONGO") {
      setPaymentMethod("CASH");
    }
  }, [gcashSupported, paymentMethod]);

  const storePickupLocations = Array.from(
    new Set(items.map((i) => i.pickupLocation).filter(Boolean))
  );
  const pickupPlaceLabel =
    storePickupLocations.length > 0 ? storePickupLocations.join(" / ") : "Campus Pickup Counter";

  const options = [
    {
      id: "room",
      title: "Room-to-room delivery",
      note: "Direct handoff right to your campus classroom or lab. Dispatched by Verified QCU Courier.",
      tag: "Instant",
      eta: "Estimated arrival: ~15-25 mins",
    },
    {
      id: "pickup",
      title: "Pickup at seller",
      note: `Meetup at ${pickupPlaceLabel}. Standard campus daylight hours.`,
      tag: "FREE",
      place: pickupPlaceLabel,
    },
  ];

  const phoneDigits = phone.replace(/\D/g, "").length;
  const phoneRawDigits = phone.replace(/\D/g, "");
  const phoneInvalid = phoneDigits !== 10 || !/^9\d{9}$/.test(phoneRawDigits);

  const hasOutOfStockItem = items.some(
    (item) => item.stockQuantity !== undefined && item.stockQuantity <= 0
  );
  const hasUnavailableItem = items.some(
    (item) => item.isAvailable === false || item.storeVerified === false
  );
  const hasClosedStore = items.some((item) => {
    const sid = item.storeId || location.state?.storeId;
    const fetched = sid ? storeMetaById[sid] : null;
    if (fetched) {
      return (
        fetched._unavailable === true ||
        fetched.isOpen === false ||
        (fetched.approvalStatus && fetched.approvalStatus !== "VERIFIED")
      );
    }
    return item.storeOpen === false;
  });
  const hasExceedsStock = items.some((item) => {
    const q = isBuyNow
      ? buyNowQuantities[item.productId || item.id] || item.quantity || 1
      : item.qty ?? item.quantity ?? 1;
    return typeof item.stockQuantity === "number" && q > item.stockQuantity;
  });
  const hasZeroQuantity = items.some((item) => {
    const q = isBuyNow
      ? buyNowQuantities[item.productId || item.id] || item.quantity || 1
      : item.qty ?? item.quantity ?? 1;
    return q <= 0;
  });
  const isVerifiedAccount = user?.verificationStatus === "VERIFIED";

  const apiDeliveryMethod = delivery === "pickup" ? "PICKUP" : "ROOM_TO_ROOM";
  const buildingEmpty = apiDeliveryMethod === "ROOM_TO_ROOM" && !building.trim();
  const roomEmpty = apiDeliveryMethod === "ROOM_TO_ROOM" && !room.trim();

  const canPlaceOrder =
    isVerifiedAccount &&
    !phoneInvalid &&
    !hasOutOfStockItem &&
    !hasUnavailableItem &&
    !hasClosedStore &&
    !hasExceedsStock &&
    !hasZeroQuantity &&
    !buildingEmpty &&
    !roomEmpty &&
    items.length > 0 &&
    !placing;

  function updateBuyNowQuantity(productId, newQty) {
    setBuyNowQuantities((prev) => ({
      ...prev,
      [productId]: newQty,
    }));
  }

  const buyNowCount = Object.values(buyNowQuantities).reduce((sum, qty) => sum + qty, 0);
  const buyNowTotal = buyNowItems
    ? buyNowItems.reduce((sum, item) => {
        const qty = buyNowQuantities[item.productId || item.id] || item.quantity || 1;
        return sum + (Number(item.price) || 0) * qty;
      }, 0)
    : 0;

  const displayCount = isBuyNow ? buyNowCount : selectedCount;
  const displayTotal = isBuyNow ? buyNowTotal : selectedTotal;

  async function placeOrder() {
    if (!canPlaceOrder) return;
    setOrderConfirm(true);
  }

  async function confirmPlaceOrder() {
    setOrderConfirm(false);
    setPlacing(true);
    setPlaceError(null);

    try {
      const itemsByStore = {};
      const cartItemIdsByStore = {};
      for (const item of items) {
        const sid = item.storeId || location.state?.storeId || "default";
        const productId = item.productId || item.id;
        const qty = isBuyNow
          ? buyNowQuantities[productId] || item.quantity || 1
          : item.qty ?? item.quantity ?? 1;

        if (!itemsByStore[sid]) {
          itemsByStore[sid] = [];
          cartItemIdsByStore[sid] = [];
        }
        itemsByStore[sid].push({
          productId,
          quantity: qty,
        });
        if (!isBuyNow && item.cartItemId) {
          cartItemIdsByStore[sid].push(item.cartItemId);
        }
      }

      const buyerContactNumber = phone.trim() ? `+63 ${phone.trim()}` : undefined;
      const trimmedNotes = notes.trim() || undefined;
      const attemptFingerprint = JSON.stringify({
        items: Object.entries(itemsByStore).sort(),
        apiDeliveryMethod,
        paymentMethod,
        building,
        room,
        pickupInstructions: pickupInstructions.trim(),
        buyerContactNumber: buyerContactNumber || "",
        deliveryNotes: trimmedNotes || "",
      });
      if (idempotencyRef.current.fingerprint !== attemptFingerprint || !idempotencyRef.current.key) {
        const nextKey =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `bzq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        idempotencyRef.current = { fingerprint: attemptFingerprint, key: nextKey };
      }
      const attemptKey = idempotencyRef.current.key;

      const orderGroups = Object.entries(itemsByStore).map(([storeId, storeItems]) => {
        const group = {
          deliveryMethod: apiDeliveryMethod,
          paymentMethod,
          items: storeItems,
        };
        if (!isBuyNow && cartItemIdsByStore[storeId]?.length > 0) {
          group.cartItemIds = cartItemIdsByStore[storeId];
        }
        if (storeId && storeId !== "default" && storeId !== "undefined") {
          group.storeId = storeId;
        }
        if (apiDeliveryMethod === "ROOM_TO_ROOM") {
          group.campusBuilding = building;
          group.campusRoomNumber = room;
        } else if (pickupInstructions.trim()) {
          group.pickupInstructions = pickupInstructions.trim();
        }
        if (buyerContactNumber) {
          group.buyerContactNumber = buyerContactNumber;
        }
        if (trimmedNotes) {
          group.deliveryNotes = trimmedNotes;
        }
        return group;
      });

      const results = await createMultiStoreOrders(orderGroups, { idempotencyKey: attemptKey });
      const errorEntries = Object.entries(results.errors || {});

      if (errorEntries.length > 0 && (!results.orders || results.orders.length === 0)) {
        const msg = errorEntries[0][1]?.message || "Failed to place order.";
        setPlaceError(msg);
        toast.error(msg);
        if (isBuyNow) refreshBuyNowItems();
        else refreshCart({ silent: true, background: true });
        emitLiveSync("products", { reason: "checkout_failed" });
        setPlacing(false);
        return;
      }

      if (errorEntries.length > 0) {
        toast.warning(
          `Some store orders could not be placed: ${errorEntries[0][1]?.message || "Partial failure"}`
        );
      }

      const gcashLinks = results.gcashCheckoutUrls || [];

      if (results.orders && results.orders.length > 0) {
        emitLiveSync("orders");
        emitLiveSync("products");
      }

      if (paymentMethod === "GCASH_PAYMONGO") {
        // Keep items in cart until PayMongo confirms on CheckoutSuccessPage
        if (!isBuyNow) {
          const itemRefs = items
            .map((i) => ({
              id: i.id || i.productId,
              productId: i.productId || i.id,
              cartItemId: i.cartItemId || null,
            }))
            .filter((i) => i.id);
          try {
            const serialized = JSON.stringify(itemRefs);
            sessionStorage.setItem(PENDING_PAYMONGO_KEY, serialized);
            localStorage.setItem(PENDING_PAYMONGO_KEY, serialized);
          } catch {
            // ignore storage errors
          }
        } else {
          try {
            sessionStorage.removeItem(PENDING_PAYMONGO_KEY);
            localStorage.removeItem(PENDING_PAYMONGO_KEY);
          } catch {
            // ignore storage errors
          }
        }

        if (gcashLinks.length === 1) {
          window.location.href = gcashLinks[0].checkoutUrl;
          return;
        }

        if (gcashLinks.length >= 2) {
          setPlacing(false);
          setPaymongoModalLinks(gcashLinks);
          return;
        }

        // Backend returned an order without a PayMongo checkoutUrl
        setPlacing(false);
        if (results.orders.length > 0) {
          toast.warning("Order created, but PayMongo did not return a checkout link. Check your order status.");
          navigate(`/orders/${results.orders[0].id}`);
        } else {
          toast.error("PayMongo checkout link could not be generated. Please try again.");
        }
        return;
      }

      // Cash order succeeded — clear succeeded store items
      if (!isBuyNow) {
        const failedStoreIds = new Set(Object.keys(results.errors || {}));
        const succeededItems = items.filter((i) => !failedStoreIds.has(i.storeId));
        if (succeededItems.length > 0) await clearCheckedOut(succeededItems);
      }

      toast.success("Order placed! Check your order tracker for updates.");
      if (results.orders && results.orders.length > 0) {
        navigate("/payment/confirmed", {
          state: {
            order: results.orders[0],
            method: "cash",
          },
        });
      } else {
        setPlacing(false);
      }
    } catch (err) {
      const msg = err.apiMessage || err.message || "Failed to place order. Please try again.";
      setPlaceError(msg);
      toast.error(msg);
      if (isBuyNow) refreshBuyNowItems();
      else refreshCart({ silent: true, background: true });
      emitLiveSync("products", { reason: "checkout_error" });
      setPlacing(false);
    }
  }

  const hasPerishableInCheckout = useMemo(
    () => items.some((i) => isPerishableProduct(i)),
    [items]
  );

  return (
    <>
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
      <ConfirmDialog
        open={orderConfirm}
        title="Confirm your order?"
        message={`You're about to place an order for ₱${displayTotal.toFixed(2)} via ${
          paymentMethod === "GCASH_PAYMONGO" ? "GCash / PayMongo" : "Cash"
        }.${hasPerishableInCheckout ? ` Note: ${PERISHABLE_ORDER_NOTICE}` : ""}`}
        confirmLabel="Confirm & Place Order"
        tone="primary"
        onCancel={() => setOrderConfirm(false)}
        onConfirm={confirmPlaceOrder}
      />

      <ModalShell
        open={paymongoModalLinks.length > 0}
        onClose={() => {
          setPaymongoModalLinks([]);
          navigate("/orders");
        }}
        label="Complete PayMongo Payments"
        panelClassName="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl"
      >
        <div className="space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              Complete Payment for Multiple Stores
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Your cart spans multiple stores. Open each PayMongo link below to pay securely.
            </p>
          </div>
          <div className="space-y-2.5">
            {paymongoModalLinks.map((link, idx) => (
              <a
                key={`${link.orderNumber || idx}-${link.checkoutUrl}`}
                href={link.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 px-4 py-3 text-xs font-bold text-[#0284C7] dark:text-sky-300 transition hover:bg-sky-100 dark:hover:bg-sky-900/50"
              >
                <span>Pay Order {link.orderNumber ? `#${link.orderNumber}` : `#${idx + 1}`} via PayMongo</span>
                <Icon name="external" className="h-4 w-4 shrink-0" />
              </a>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setPaymongoModalLinks([]);
              navigate("/orders");
            }}
            className="w-full rounded-full bg-[#0284C7] dark:bg-amber-400 py-2.5 text-xs font-bold text-white dark:text-slate-950"
          >
            Done · View My Orders
          </button>
        </div>
      </ModalShell>

      <ModalShell
        open={!!imageZoom}
        onClose={() => setImageZoom(null)}
        label="Product Image"
        panelClassName="relative w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        {imageZoom && (
          <div className="relative">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-6 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{imageZoom.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {imageZoom.storeName}
                  {imageZoom.images.length > 1
                    ? ` · Photo ${imageZoom.activeIndex + 1} of ${imageZoom.images.length}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImageZoom(null)}
                className="rounded-full p-2 text-slate-400 dark:text-slate-500 transition hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300"
                aria-label="Close image viewer"
              >
                <Icon name="x" className="h-5 w-5" />
              </button>
            </div>
            <div className="relative flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-8" style={{ maxHeight: "70vh" }}>
              {imageZoom.images.length > 1 && (
                <button
                  type="button"
                  aria-label="Previous product photo"
                  onClick={() =>
                    setImageZoom((prev) =>
                      prev
                        ? {
                            ...prev,
                            activeIndex:
                              (prev.activeIndex - 1 + prev.images.length) % prev.images.length,
                          }
                        : null
                    )
                  }
                  className="absolute left-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 shadow-md transition hover:bg-white dark:hover:bg-slate-800"
                >
                  <Icon name="chevronLeft" className="h-5 w-5" />
                </button>
              )}
              <img
                src={imageZoom.images[imageZoom.activeIndex]}
                alt={`${imageZoom.name} photo ${imageZoom.activeIndex + 1}`}
                className="max-h-full max-w-full rounded-lg object-contain shadow-lg"
                style={{ maxHeight: "calc(70vh - 4rem)" }}
              />
              {imageZoom.images.length > 1 && (
                <button
                  type="button"
                  aria-label="Next product photo"
                  onClick={() =>
                    setImageZoom((prev) =>
                      prev
                        ? { ...prev, activeIndex: (prev.activeIndex + 1) % prev.images.length }
                        : null
                    )
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 shadow-md transition hover:bg-white dark:hover:bg-slate-800"
                >
                  <Icon name="chevronRight" className="h-5 w-5" />
                </button>
              )}
            </div>
            <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-6 py-3">
              {imageZoom.images.length > 1 && (
                <div className="mb-2 flex items-center justify-center gap-2 overflow-x-auto py-1">
                  {imageZoom.images.map((url, idx) => {
                    const isActive = idx === imageZoom.activeIndex;
                    return (
                      <button
                        key={`${url}-zoom-${idx}`}
                        type="button"
                        aria-label={`Select photo ${idx + 1}`}
                        onClick={() =>
                          setImageZoom((prev) => (prev ? { ...prev, activeIndex: idx } : null))
                        }
                        className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                          isActive
                            ? "border-[#0284C7] dark:border-amber-400 shadow-sm"
                            : "border-transparent opacity-60 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={url}
                          alt={`${imageZoom.name} thumbnail ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                Click outside or press ESC to close
              </p>
            </div>
          </div>
        )}
      </ModalShell>

      <div className="mb-4">
        {isBuyNow && typeof location.state?.from === "string" && location.state.from.startsWith("/") ? (
          <Link
            to={location.state.from}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] dark:text-sky-400 transition hover:text-sky-700 dark:hover:text-sky-300"
          >
            <Icon name="arrowLeft" className="h-4 w-4" />
            <span>{location.state.from.startsWith("/marketplace") ? "Back to marketplace" : "Back"}</span>
          </Link>
        ) : (
          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] dark:text-sky-400 transition hover:text-sky-700 dark:hover:text-sky-300"
          >
            <Icon name="arrowLeft" className="h-4 w-4" />
            <span>Back to cart</span>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-8">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              Checkout &amp; Campus Delivery
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              Choose your fulfillment option, contact number, and payment gateway
            </p>
          </div>

          <div role="radiogroup" aria-label="Delivery method" className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {options.map((o) => {
              const selected = delivery === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDelivery(o.id)}
                  className={`relative block rounded-2xl p-4 text-left transition hover:shadow-sm ${
                    selected
                      ? "border-2 border-[#0284C7] dark:border-amber-400 bg-sky-50/40 dark:bg-sky-950/40 shadow-sm"
                      : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
                          selected ? "border-[#0284C7] dark:border-amber-400" : "border-slate-300 dark:border-slate-600"
                        }`}
                      >
                        {selected && <div className="h-2 w-2 rounded-full bg-[#0284C7] dark:bg-amber-400" />}
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{o.title}</span>
                    </div>
                    {o.tag === "Instant" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                        <Icon name="bolt2" className="h-2.5 w-2.5" fill />
                        Instant
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        FREE
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 pl-6 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{o.note}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-sky-100/80 dark:border-slate-800 pt-3 text-xs font-semibold">
                    {o.eta ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-sky-700 dark:text-sky-300">
                        <Icon name="clock" className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                        <span>{o.eta}</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-300">
                        <Icon name="pin" className="h-3.5 w-3.5 text-slate-400 dark:text-slate-400" />
                        <span>{o.place}</span>
                      </div>
                    )}
                    <span className="font-bold text-[#0284C7] dark:text-amber-300">Free</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                <Icon name="wallet" className="h-4 w-4 text-[#0284C7] dark:text-amber-400" />
                <span>Payment Method</span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                PayMongo Powered
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
              {paymentOptions.map((p) => {
                const selected = paymentMethod === p.id;
                const disabledOption = p.id === "GCASH_PAYMONGO" && !gcashSupported;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabledOption}
                    onClick={() => !disabledOption && setPaymentMethod(p.id)}
                    className={`rounded-xl border-2 p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      selected
                        ? "border-[#0284C7] dark:border-amber-400 bg-sky-50/70 dark:bg-sky-950/40"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        selected ? "text-[#0284C7] dark:text-amber-300" : "text-slate-800 dark:text-slate-100"
                      }`}
                    >
                      {p.label}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {disabledOption
                        ? "Unavailable — selected store accepts Cash on Pickup/Delivery only"
                        : p.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
                <Icon name="pin" className="h-4 w-4 text-[#0284C7] dark:text-amber-400" />
                <span>{apiDeliveryMethod === "PICKUP" ? "Pickup Details & Contact" : "Delivery Location & Contact"}</span>
              </div>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">* Required Campus Fields</span>
            </div>

            <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
              {apiDeliveryMethod === "ROOM_TO_ROOM" ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="building" className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Campus Building <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        id="building"
                        value={building}
                        onChange={(e) => setBuilding(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 px-3 py-2.5 pr-8 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                      >
                        {campusBuildings.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      <Icon name="chevronDown" className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-slate-400" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="room" className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Room number / Floor <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="room"
                        type="text"
                        value={room}
                        onChange={(e) => setRoom(e.target.value)}
                        placeholder="e.g. Room 402, 4th Floor"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 px-3 py-2.5 pr-8 text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                      />
                      <Icon name="building" className="pointer-events-none absolute inset-y-0 right-3 my-auto h-4 w-4 text-slate-400" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-900 dark:text-emerald-200">
                    <span className="font-bold">Assigned Pickup Counter:</span> {pickupPlaceLabel}
                  </div>
                  <div>
                    <label htmlFor="pickup-instructions" className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Preferred Pickup Time / Note <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="pickup-instructions"
                      type="text"
                      maxLength={120}
                      value={pickupInstructions}
                      onChange={(e) => setPickupInstructions(e.target.value)}
                      placeholder="e.g. Picking up after 2:30 PM class break"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="phone" className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Active student phone number <span className="text-red-500">*</span>
                </label>
                <PhoneInput
                  id="phone"
                  value={phone}
                  onChange={setPhone}
                  invalid={phoneInvalid && phoneDigits > 0}
                  placeholder="9XX XXX XXXX"
                />
                {phoneInvalid && phoneDigits > 0 && (
                  <p className="mt-1 text-[11px] font-medium leading-tight text-red-500">
                    Enter a valid Philippine mobile number: 10 digits starting with 9.
                  </p>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="notes" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Order notes <span className="font-normal text-slate-400 dark:text-slate-500">(optional)</span>
                  </label>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">{notes.length}/120 chars</span>
                </div>
                <textarea
                  id="notes"
                  rows={2}
                  maxLength={120}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Leave with CS Class President at the lab counter"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-sky-100 dark:border-sky-900/70 bg-sky-50/60 dark:bg-sky-950/40 p-3 text-sky-800 dark:text-sky-200">
                <Icon name="shield" className="h-4 w-4 flex-shrink-0 text-sky-600 dark:text-sky-400" />
                <p className="text-[11px] leading-tight">
                  {user?.qcuIdNumber ? (
                    <>
                      Handover matches your Student ID tag{" "}
                      <strong className="font-bold text-slate-900 dark:text-white">#{user.qcuIdNumber}</strong> to ensure safe campus release.
                    </>
                  ) : (
                    <>Handover matches your QCU Student ID to ensure safe campus release.</>
                  )}
                </p>
              </div>
            </form>
          </div>
        </section>

        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className={`flex items-center justify-between ${collapsed ? "" : "border-b border-slate-100 dark:border-slate-800 pb-3.5"}`}>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Order summary</h2>
                <p className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  ({displayCount} items) · ₱{displayTotal.toFixed(2)}
                </p>
              </div>
              <button
                type="button"
                aria-label={collapsed ? "Expand summary" : "Collapse summary"}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed((c) => !c)}
                className="rounded p-1 text-slate-400 dark:text-slate-500 transition hover:text-slate-600 dark:hover:text-slate-300"
              >
                <Icon name={collapsed ? "chevronDown" : "chevronUp"} className="h-4 w-4" />
              </button>
            </div>

            {!collapsed && (
              <>
                <div className="my-2 divide-y divide-slate-100 dark:divide-slate-800">
                  {items.length === 0 && (
                    <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">Your cart is empty.</p>
                  )}
                  {isBuyNow
                    ? items.map((item) => {
                        const isOutOfStock = typeof item.stockQuantity === "number" && item.stockQuantity <= 0;
                        const isUnavailable = item.isAvailable === false || item.storeOpen === false || item.storeVerified === false;
                        const maxQty = Math.min(item.stockQuantity || 99, 99);
                        const currentQty = buyNowQuantities[item.productId || item.id] || item.quantity || 1;
                        const overStock = typeof item.stockQuantity === "number" && currentQty > item.stockQuantity;
                        const lineTotal = item.price * currentQty;
                        const images = getResolvedItemImages(item);
                        const openZoom = (idx = 0) =>
                          setImageZoom({
                            images,
                            activeIndex: idx,
                            name: item.name,
                            storeName: item.storeName,
                          });

                        return (
                          <div key={item.productId || item.id} className="py-3">
                            <div className="flex gap-3">
                              <CheckoutItemThumbnail
                                images={images}
                                name={item.name}
                                onOpen={openZoom}
                              />
                              <div className="flex min-w-0 flex-1 flex-col justify-between">
                                <div>
                                  <h3 className="text-xs font-bold leading-snug text-slate-800 dark:text-slate-100">{item.name}</h3>
                                  <p className="text-[10px] text-slate-400 dark:text-slate-500">{item.storeName}</p>
                                  {item.description && (
                                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                                      {item.description}
                                    </p>
                                  )}
                                  {overStock && !isOutOfStock && !isUnavailable && (
                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                                      Max {item.stockQuantity} available
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center justify-between">
                                  {isUnavailable ? (
                                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                                      {item.storeOpen === false ? "Store closed" : "Unavailable"}
                                    </span>
                                  ) : isOutOfStock ? (
                                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">Out of stock</span>
                                  ) : (
                                    <>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={currentQty <= 1}
                                          onClick={() => updateBuyNowQuantity(item.productId || item.id, currentQty - 1)}
                                          className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                                          aria-label="Decrease quantity"
                                        >
                                          <span className="text-sm font-bold leading-none">−</span>
                                        </button>
                                        <span className="w-6 text-center text-xs font-bold text-slate-800 dark:text-slate-100">
                                          {currentQty}
                                        </span>
                                        <button
                                          type="button"
                                          disabled={currentQty >= maxQty}
                                          onClick={() => updateBuyNowQuantity(item.productId || item.id, currentQty + 1)}
                                          className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                                          aria-label="Increase quantity"
                                        >
                                          <span className="text-sm font-bold leading-none">+</span>
                                        </button>
                                      </div>
                                      <span className="text-xs font-bold text-slate-800 dark:text-amber-300">₱{lineTotal.toFixed(2)}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <CheckoutItemGalleryStrip
                              images={images}
                              name={item.name}
                              onOpen={openZoom}
                            />
                          </div>
                        );
                      })
                    : cartItems.map((i) => {
                        const itemQty = i.qty ?? i.quantity ?? 1;
                        const itemPrice = Number(i.price) || 0;
                        const itemTitle = i.title || i.name;
                        const itemSub = i.storeName || i.meta;
                        const images = getResolvedItemImages(i);
                        const openZoom = (idx = 0) =>
                          setImageZoom({
                            images,
                            activeIndex: idx,
                            name: itemTitle,
                            storeName: itemSub,
                          });
                        const sid = i.storeId || location.state?.storeId;
                        const storeMeta = sid ? storeMetaById[sid] : null;
                        const itemClosed = storeMeta ? storeMeta.isOpen === false : i.storeOpen === false;
                        const itemOutOfStock = typeof i.stockQuantity === "number" && i.stockQuantity <= 0;
                        const itemExceeds = typeof i.stockQuantity === "number" && itemQty > i.stockQuantity;
                        return (
                          <div key={i.id || i.productId} className="py-3">
                            <div className="flex gap-3">
                              <CheckoutItemThumbnail
                                images={images}
                                name={itemTitle}
                                onOpen={openZoom}
                              />
                              <div className="flex min-w-0 flex-1 flex-col justify-between">
                                <div>
                                  <h3 className="text-xs font-bold leading-snug text-slate-800 dark:text-slate-100">{itemTitle}</h3>
                                  <p className="text-[10px] text-slate-400 dark:text-slate-500">{itemSub}</p>
                                  {i.description && (
                                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                                      {i.description}
                                    </p>
                                  )}
                                  {itemClosed && (
                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">Store closed</p>
                                  )}
                                  {!itemClosed && i.isAvailable === false && (
                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">Unavailable</p>
                                  )}
                                  {!itemClosed && i.isAvailable !== false && itemOutOfStock && (
                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">Out of stock</p>
                                  )}
                                  {!itemClosed && i.isAvailable !== false && !itemOutOfStock && itemExceeds && (
                                    <p className="text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                                      Max {i.stockQuantity} available
                                    </p>
                                  )}
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-500 dark:text-slate-400">×{itemQty}</span>
                                    <span className="text-xs font-bold text-slate-800 dark:text-amber-300">
                                      ₱{(itemPrice * itemQty).toFixed(2)}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`Remove ${itemTitle}`}
                                    onClick={() =>
                                      setConfirm({
                                        title: "Remove this item?",
                                        message: `${itemTitle} will be removed from your order.`,
                                        confirmLabel: "Remove",
                                        tone: "danger",
                                        action: () => remove(i.id || i.productId),
                                      })
                                    }
                                    className="rounded p-1 text-slate-400 dark:text-slate-500 transition hover:text-rose-500"
                                  >
                                    <Icon name="x" className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                            <CheckoutItemGalleryStrip
                              images={images}
                              name={itemTitle}
                              onOpen={openZoom}
                            />
                          </div>
                        );
                      })}
                </div>

                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Items Total</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">₱{displayTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 dark:text-slate-400">
                    <span>Campus delivery fee</span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">Free</span>
                  </div>
                </div>
              </>
            )}

            <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
              <div>
                <span className="block text-xs font-bold text-slate-900 dark:text-slate-100">Total Amount</span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500">Includes all campus fees</span>
              </div>
              <span className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-amber-300">
                ₱{displayTotal.toFixed(2)}
              </span>
            </div>

            {!isVerifiedAccount && (
              <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Account Verification Required</p>
                <p className="mt-0.5">
                  Your QCU ID verification is currently {user?.verificationStatus || "PENDING"}. Checkout unlocks as soon as an admin verifies your account.
                </p>
              </div>
            )}

            {buyNowPriceChanged && (
              <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Price updated</p>
                <p className="mt-0.5">The seller updated this product&apos;s price. Review the updated total above before placing your order.</p>
              </div>
            )}

            {hasPerishableInCheckout && (
              <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Perishable Goods Notice</p>
                <p className="mt-0.5">{PERISHABLE_ORDER_NOTICE}</p>
              </div>
            )}

            {(hasOutOfStockItem || hasUnavailableItem || hasClosedStore || hasExceedsStock) && (
              <div className="mt-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                <p>
                  {hasClosedStore
                    ? "One or more stores in your checkout are currently closed or unavailable."
                    : hasUnavailableItem
                      ? "One or more items in your checkout are no longer available."
                      : hasOutOfStockItem
                        ? "Remove out-of-stock items before placing your order."
                        : "Selected quantity exceeds available product stock."}
                </p>
              </div>
            )}

            {placeError && (
              <div className="mt-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                <p className="font-semibold">Error placing order:</p>
                <p>{placeError}</p>
              </div>
            )}

            {(buildingEmpty || roomEmpty) && (
              <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-700 dark:text-amber-300">
                <p>Enter your campus building and room to place the order.</p>
              </div>
            )}

            <div className="mt-5">
              <button
                type="button"
                onClick={placeOrder}
                disabled={!canPlaceOrder || placing}
                className="block w-full rounded-full bg-[#0284C7] dark:bg-amber-400 px-4 py-3 text-center text-xs font-semibold tracking-wide text-white dark:text-slate-950 shadow-sm transition hover:bg-sky-700 dark:hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {placing
                  ? "Placing order…"
                  : paymentMethod === "GCASH_PAYMONGO"
                    ? "Proceed to PayMongo Checkout"
                    : "Place Cash Order"}
              </button>
              {items.length === 0 && (
                <Link to="/marketplace" className="mt-2 block text-center text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  Browse the marketplace
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
