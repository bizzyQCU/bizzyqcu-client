import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { SkeletonDetail } from "../../../../components/Skeleton.jsx";
import { useCart } from "../../../../lib/CartContext.jsx";
import { emitLiveSync } from "../../../../lib/liveSync.js";

const PENDING_PAYMONGO_KEY = "bizzyqcu_pending_paymongo_items";

export default function CheckoutSuccessPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { clearCheckedOut } = useCart();

  useEffect(() => {
    try {
      const raw =
        sessionStorage.getItem(PENDING_PAYMONGO_KEY) ||
        localStorage.getItem(PENDING_PAYMONGO_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const normalized = parsed.map((entry) =>
            typeof entry === "string"
              ? { id: entry, productId: entry }
              : entry
          );
          clearCheckedOut(normalized);
        }
        sessionStorage.removeItem(PENDING_PAYMONGO_KEY);
        localStorage.removeItem(PENDING_PAYMONGO_KEY);
      }
    } catch {
      // Never fall back to wiping all checked cart items on storage errors
    }
    emitLiveSync("orders");
    emitLiveSync("products");

    const searchParams = new URLSearchParams(location.search);
    const orderNumber = searchParams.get("order");

    navigate(`/payment/confirmed${location.search}`, {
      replace: true,
      state: {
        order: orderNumber ? { orderNumber } : null,
        method: "gcash",
      },
    });
  }, [navigate, location.search, clearCheckedOut]);

  return (
    <div className="mx-auto max-w-xl py-8" role="status" aria-label="Confirming PayMongo payment">
      <SkeletonDetail />
      <p className="mt-4 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
        Confirming your PayMongo payment…
      </p>
    </div>
  );
}
