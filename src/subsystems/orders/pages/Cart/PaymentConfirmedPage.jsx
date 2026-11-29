import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Icon from "../../../../components/Icon.jsx";
import { useMessages } from "../../../../lib/MessageContext.jsx";
import VerifiedSeal from "../../../../components/VerifiedSeal.jsx";
import { useCart } from "../../../../lib/CartContext.jsx";
import { getInitials } from "../../../../lib/userDisplay.js";
import { getMyOrders } from "../../api.js";

const methodLabel = {
  gcash: "GCash / E-Wallet (PayMongo)",
  GCASH_PAYMONGO: "GCash / E-Wallet (PayMongo)",
  cash: "Cash on Handover",
  CASH: "Cash on Handover",
  gcash_direct: "GCash Direct Transfer",
};

export default function PaymentConfirmedPage() {
  const { openSeller } = useMessages();
  const { state, search } = useLocation();
  const queryOrder = new URLSearchParams(search).get("order");
  const stateOrder = state?.order;
  const method = state?.method ?? stateOrder?.paymentMethod ?? "gcash";
  const { selected: items, selectedTotal: total } = useCart();
  const isCash = method === "cash" || method === "CASH";

  const [orderDetail, setOrderDetail] = useState(
    stateOrder?.items ? stateOrder : null
  );

  useEffect(() => {
    const targetOrderNumber = stateOrder?.orderNumber || queryOrder;
    if (!orderDetail && targetOrderNumber) {
      getMyOrders()
        .then((res) => {
          const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
          const found = list.find(
            (o) => o.orderNumber === targetOrderNumber || o.id === targetOrderNumber
          );
          if (found) setOrderDetail(found);
        })
        .catch(() => {});
    }
  }, [stateOrder, queryOrder, orderDetail]);

  const order = orderDetail || stateOrder;
  const rawOrderNumber = order?.orderNumber || queryOrder;
  const orderNumber = rawOrderNumber
    ? rawOrderNumber.startsWith("#")
      ? rawOrderNumber
      : `#${rawOrderNumber}`
    : "—";
  const storeName = order?.store?.name ?? state?.storeName ?? "Campus Seller";
  const storeInitials = getInitials(storeName, "S");
  const orderItems = Array.isArray(order?.items) ? order.items : [];
  const displayTotal = order?.totalAmount != null ? Number(order.totalAmount) : total;
  const itemCount = orderItems.length > 0 ? orderItems.length : items.length > 0 ? items.length : 1;
  const fulfillment =
    order?.deliveryMethod === "PICKUP"
      ? order?.store?.pickupLocation || "Campus Pickup"
      : [order?.campusBuilding, order?.campusRoomNumber].filter(Boolean).join(" · ") || "Campus Delivery";

  const paymentStatusText =
    order?.payment?.status === "PAID"
      ? "PAID"
      : isCash
        ? "Pending (Cash on handover)"
        : order?.payment?.status || "Confirmed";

  const receiptTimestamp = order?.payment?.paidAt || order?.createdAt;
  const formattedDate = receiptTimestamp
    ? new Date(receiptTimestamp).toLocaleString("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : new Date().toLocaleString("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
      });

  return (
    <div className="flex justify-center py-6 print:py-0">
      <div className="flex w-full max-w-[580px] flex-col items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center shadow-sm print:max-w-full print:border-0 print:shadow-none print:p-0">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#0369A1] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm print:hidden">
          <Icon name="check" className="h-8 w-8" strokeWidth={3} />
        </div>
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-1 text-xs font-semibold text-[#0369A1] dark:text-sky-300">
          <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>{isCash ? "Order Confirmation" : "Official Payment Receipt"}</span>
        </div>
        <h1 className="mb-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
          {isCash ? "Order placed." : "Payment confirmed."}
        </h1>
        <p className="mb-5 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
          Order <span className="font-bold text-slate-900 dark:text-white">{orderNumber}</span> has been received and is awaiting seller confirmation. A digital copy was sent to your registered email.
        </p>

        <div className="mb-6 w-full space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-5 text-left">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-sky-950/60 text-xs font-bold text-[#0369A1] dark:text-sky-300">
                {storeInitials}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{storeName}</span>
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 px-2 py-0.5 text-[11px] font-semibold text-[#0369A1] dark:text-sky-300">
                    <VerifiedSeal className="h-3.5 w-3.5" />
                    Verified QCU
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {itemCount} {itemCount === 1 ? "item" : "items"} · {formattedDate}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Message seller"
              onClick={() => openSeller({ key: order?.storeId ? `store-${order.storeId}` : storeName, name: storeName, initials: storeInitials })}
              className="rounded-lg p-2 text-slate-500 dark:text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 print:hidden"
            >
              <Icon name="chat" className="h-5 w-5" strokeWidth={1.8} />
            </button>
          </div>

          {orderItems.length > 0 && (
            <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Itemized Receipt
              </div>
              <ul className="space-y-1.5 text-xs">
                {orderItems.map((item) => (
                  <li key={item.id || item.productId} className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
                    <span>
                      <span className="font-semibold">{item.productNameSnapshot || item.product?.name}</span>{" "}
                      <span className="text-slate-500 dark:text-slate-400">×{item.quantity}</span>
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      ₱{Number(item.subtotal ?? Number(item.unitPriceSnapshot || 0) * (item.quantity || 1)).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Amount</div>
              <div className="text-xl font-extrabold tabular-nums text-slate-900 dark:text-amber-300">
                ₱{displayTotal.toFixed(2)}
              </div>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Payment Method &amp; Status</div>
              <div className="font-bold text-slate-800 dark:text-slate-100">
                {methodLabel[method] ?? method}
              </div>
              <div className={`text-[11px] font-bold ${order?.payment?.status === "PAID" ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-300"}`}>
                {paymentStatusText}
              </div>
            </div>
          </div>

          {(order?.payment?.paymongoCheckoutId || order?.payment?.id) && (
            <div className="space-y-1 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
              {order?.payment?.paymongoCheckoutId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">PayMongo Session</span>
                  <span className="font-mono text-[11px] font-semibold text-[#0369A1] dark:text-sky-300 break-all">
                    {order.payment.paymongoCheckoutId}
                  </span>
                </div>
              )}
              {order?.payment?.id && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Receipt Reference</span>
                  <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 break-all">
                    {order.payment.id}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex items-start gap-1.5 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs text-slate-600 dark:text-slate-300">
            <Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-[#0369A1] dark:text-amber-400" />
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-200">Fulfillment</span>
              <p className="mt-0.5 text-slate-600 dark:text-slate-400">{fulfillment} · Free Campus Delivery</p>
            </div>
          </div>
        </div>

        <div className="mb-5 flex w-full flex-col sm:flex-row items-center justify-between gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 transition hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <Icon name="document" className="h-3.5 w-3.5" />
            <span>Print / Save Receipt</span>
          </button>
          <div className="flex w-full sm:flex-1 items-center gap-2.5">
            <Link
              to="/marketplace"
              className="flex-1 rounded-full border-[1.5px] border-[#8ACFF8] dark:border-sky-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-center text-xs font-semibold text-[#0369A1] dark:text-sky-300 transition hover:bg-sky-50 dark:hover:bg-sky-950/40"
            >
              Marketplace
            </Link>
            <Link
              to={order?.id ? `/orders/${order.id}` : "/orders"}
              className="flex-1 rounded-full bg-[#0369A1] dark:bg-amber-400 px-4 py-2.5 text-center text-xs font-semibold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#075985] dark:hover:bg-amber-300"
            >
              Track order
            </Link>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 print:hidden">
          Need help with this purchase?{" "}
          <Link to="/messages" className="font-semibold text-[#0369A1] dark:text-sky-400 hover:underline">
            Visit Help &amp; Support
          </Link>
        </p>
      </div>
    </div>
  );
}
