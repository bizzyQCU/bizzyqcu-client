import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import { useToast } from "../../../../components/toast";
import { useCart } from "../../../../lib/CartContext.jsx";
import { getMyOrders, verifyOrderPayment } from "../../api.js";
import { emitLiveSync } from "../../../../lib/liveSync.js";

const PENDING_PAYMONGO_KEY = "bizzyqcu_pending_paymongo_items";

export default function PaymentPendingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { state, search } = useLocation();
  const queryOrder = new URLSearchParams(search).get("order");
  const order = state?.order;
  const targetOrderNumber = order?.orderNumber || queryOrder;
  const orderNumber = targetOrderNumber ? (targetOrderNumber.startsWith("#") ? targetOrderNumber : `#${targetOrderNumber}`) : "—";
  const method = state?.method ?? "gcash";
  const [checkoutUrl, setCheckoutUrl] = useState(state?.checkoutUrl || order?.checkoutUrl || null);
  const { selectedTotal: total, clearCheckedOut } = useCart();
  const displayTotal = order?.totalAmount != null ? Number(order.totalAmount) : total;
  const [checking, setChecking] = useState(false);

  const checkStatus = useCallback(
    async ({ manual = false } = {}) => {
      if (manual) setChecking(true);
      try {
        if (targetOrderNumber) {
          const verifyRes = await verifyOrderPayment(targetOrderNumber);
          const payload = verifyRes?.data ?? verifyRes;
          if (payload?.checkoutUrl && !checkoutUrl) {
            setCheckoutUrl(payload.checkoutUrl);
          }
          if (payload?.verified || payload?.status === "PAID") {
            try {
              const raw = sessionStorage.getItem(PENDING_PAYMONGO_KEY);
              if (raw) {
                const parsed = JSON.parse(raw);
                clearCheckedOut(Array.isArray(parsed) && parsed.length ? parsed : undefined);
                sessionStorage.removeItem(PENDING_PAYMONGO_KEY);
              }
            } catch {
              // ignore storage errors
            }
            emitLiveSync("orders", { orderId: payload.order?.id });
            emitLiveSync("products");
            toast.success("PayMongo payment confirmed! Your receipt is ready.");
            navigate("/payment/confirmed", {
              state: { method, order: payload.order },
              replace: true,
            });
            return true;
          }
          if (payload?.status === "EXPIRED" || payload?.status === "CANCELLED") {
            navigate("/payment/failed", {
              state: { method, order: payload.order },
              replace: true,
            });
            return true;
          }
        }

        const res = await getMyOrders();
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const found = targetOrderNumber
          ? list.find((o) => o.orderNumber === targetOrderNumber || o.id === targetOrderNumber)
          : list[0];
        if (
          found &&
          (found.payment?.status === "PAID" ||
            found.paymentStatus === "PAID" ||
            ["PENDING_CONFIRMATION", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED"].includes(
              found.orderStatus
            ))
        ) {
          emitLiveSync("orders", { orderId: found.id });
          toast.success("PayMongo payment confirmed!");
          navigate("/payment/confirmed", { state: { method, order: found }, replace: true });
          return true;
        }
        if (manual) {
          toast.info("Payment is still awaiting confirmation from PayMongo.");
        }
      } catch {
        if (manual) {
          toast.error("Unable to verify payment status right now.");
        }
      } finally {
        if (manual) setChecking(false);
      }
      return false;
    },
    [targetOrderNumber, checkoutUrl, clearCheckedOut, method, navigate, toast]
  );

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      if (cancelled || attempts > 12) {
        clearInterval(interval);
        return;
      }
      const paid = await checkStatus();
      if (paid) clearInterval(interval);
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [checkStatus]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center py-8">
      <section className="flex w-full max-w-[500px] flex-col items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-sm sm:p-10">
        <div className="mb-8 inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-1 text-[11px] font-medium tracking-tight text-sky-700 dark:text-sky-300">
          <Icon name="clock" className="h-3 w-3 text-sky-600 dark:text-sky-400" />
          <span>Payment pending</span>
        </div>

        <div className="relative mb-7 flex h-24 w-24 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="42" fill="none" className="stroke-sky-100 dark:stroke-slate-800" strokeWidth="5" />
            <circle
              className="origin-center animate-spin stroke-[#0369A1] dark:stroke-amber-400"
              cx="50"
              cy="50"
              r="42"
              fill="none"
              strokeDasharray="264"
              strokeDashoffset="180"
              strokeLinecap="round"
              strokeWidth="5"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-[#0369A1] dark:text-amber-400">
            <Icon name="wallet" className="h-7 w-7" strokeWidth={1.8} />
          </div>
        </div>

        <h1 className="mb-2 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-[22px]">
          Waiting for PayMongo payment.
        </h1>
        <p className="mx-auto mb-7 max-w-[340px] text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
          Complete your payment in the PayMongo checkout tab, or click below to verify directly with PayMongo.
        </p>

        <div className="mb-7 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 text-left sm:p-5">
          <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-700 pb-3.5">
            <div>
              <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Order Reference
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 sm:text-sm">Order {orderNumber}</span>
            </div>
            <div className="text-right">
              <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Amount Due
              </span>
              <span className="text-base font-extrabold tracking-tight text-slate-900 dark:text-amber-300 sm:text-lg">
                ₱{displayTotal.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between pt-3 text-xs">
            <span className="text-slate-600 dark:text-slate-400">Payment Gateway</span>
            <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <span className="h-2 w-2 rounded-full bg-[#0369A1] dark:bg-amber-400" />
              GCash / E-Wallet (PayMongo)
            </span>
          </div>
        </div>

        <div className="flex w-full flex-col items-center gap-3">
          {checkoutUrl && (
            <a
              href={checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#0369A1] dark:bg-amber-400 px-6 py-3 text-sm font-semibold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#075985] dark:hover:bg-amber-300"
            >
              <span>Open PayMongo Checkout</span>
              <Icon name="external" className="h-3.5 w-3.5" strokeWidth={2.2} />
            </a>
          )}
          <button
            type="button"
            disabled={checking}
            onClick={() => checkStatus({ manual: true })}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-900 px-6 py-3 text-sm font-semibold text-[#0369A1] dark:text-sky-300 shadow-sm transition hover:bg-sky-50/60 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Icon name="refresh" className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
            <span>{checking ? "Verifying with PayMongo…" : "Verify Payment Status"}</span>
          </button>
          <Link
            to="/orders"
            className="py-1 text-xs font-semibold text-[#0369A1] dark:text-sky-400 transition-colors hover:underline"
          >
            View my orders
          </Link>
        </div>
      </section>
    </div>
  );
}
