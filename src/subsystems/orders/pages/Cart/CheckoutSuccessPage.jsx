import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { SkeletonDetail } from "../../../../components/Skeleton.jsx";
import { useCart } from "../../../../lib/CartContext.jsx";
import { emitLiveSync } from "../../../../lib/liveSync.js";
import { useToast } from "../../../../components/toast";
import { verifyOrderPayment } from "../../api.js";

const PENDING_PAYMONGO_KEY = "bizzyqcu_pending_paymongo_items";

function clearPendingCartItems(clearCheckedOut) {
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
}

export default function CheckoutSuccessPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { clearCheckedOut } = useCart();

  useEffect(() => {
    let active = true;
    const searchParams = new URLSearchParams(location.search);
    const orderNumber = searchParams.get("order");

    async function finalizeReturn() {
      if (!orderNumber) {
        clearPendingCartItems(clearCheckedOut);
        emitLiveSync("orders");
        if (active) {
          navigate("/orders", { replace: true });
        }
        return;
      }

      try {
        const res = await verifyOrderPayment(orderNumber);
        const result = res?.data ?? res;
        const verifiedOrder = result?.order ?? { orderNumber };

        if (!active) return;

        if (result?.verified || result?.status === "PAID") {
          clearPendingCartItems(clearCheckedOut);
          emitLiveSync("orders", { orderId: verifiedOrder.id });
          emitLiveSync("products");
          toast.success("PayMongo payment confirmed! Your e-receipt has been sent.");
          navigate(`/payment/confirmed${location.search}`, {
            replace: true,
            state: {
              order: verifiedOrder,
              method: "gcash",
            },
          });
          return;
        }

        if (result?.status === "EXPIRED" || result?.status === "CANCELLED") {
          navigate(`/payment/failed${location.search}`, {
            replace: true,
            state: {
              order: verifiedOrder,
              method: "gcash",
            },
          });
          return;
        }

        // Still awaiting confirmation from PayMongo — route to live polling screen.
        navigate(`/payment/pending${location.search}`, {
          replace: true,
          state: {
            order: verifiedOrder,
            checkoutUrl: result?.checkoutUrl || null,
            method: "gcash",
          },
        });
      } catch {
        if (!active) return;
        navigate(`/payment/pending${location.search}`, {
          replace: true,
          state: {
            order: { orderNumber },
            method: "gcash",
          },
        });
      }
    }

    finalizeReturn();
    return () => {
      active = false;
    };
  }, [navigate, location.search, clearCheckedOut, toast]);

  return (
    <div className="mx-auto max-w-xl py-8" role="status" aria-label="Confirming PayMongo payment">
      <SkeletonDetail />
      <p className="mt-4 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
        Verifying your PayMongo transaction &amp; generating your receipt…
      </p>
    </div>
  );
}
