import ModalShell from "../Dialogs/ModalShell.jsx";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../../../lib/constants.js";

function fmtDate(val) {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
}

export default function OrderReceiptModal({ open, order, onClose }) {
  if (!open || !order) return null;

  const items = Array.isArray(order.items) ? order.items : [];
  const total = Number(order.totalAmount ?? 0);
  const refunded = Number(order.payment?.refundedAmount ?? order.refundedAmount ?? 0);
  const netTotal = Math.max(0, total - refunded);
  const paymentStatusRaw = order.payment?.status || order._rawPaymentStatus || "PENDING";
  const paymentStatusLabel = PAYMENT_STATUS_LABELS[paymentStatusRaw] || paymentStatusRaw;
  const orderStatusRaw = order.orderStatus || order._rawStatus || "";
  const orderStatusLabel = ORDER_STATUS_LABELS[orderStatusRaw] || orderStatusRaw;
  const paymentMethodLabel =
    order.paymentMethod === "GCASH_PAYMONGO" || order._rawPaymentMethod === "GCASH_PAYMONGO"
      ? "GCash (PayMongo)"
      : "Cash on Handover";
  const paymentRef =
    order.payment?.paymongoPaymentIntentId ||
    order.payment?.paymongoCheckoutId ||
    order.payment?.id ||
    order.paymentRef ||
    "—";
  const storeName = order.store?.name || order.storeName || "QCU Campus Store";
  const pickupLocation =
    order.store?.pickupLocation || order.pickupBooth || "Campus Pickup Counter";
  const buyerName = order.buyer?.fullName || order.buyer || "QCU Student";
  const buyerQcuId = order.buyer?.qcuIdNumber || order.studentId || "—";
  const buyerContact =
    order.buyerContactNumber || order.buyer?.contactNumber || "—";

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      label={`Official Receipt for Order #${order.orderNumber}`}
      panelClassName="receipt-printable w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
    >
      <div className="space-y-5 text-slate-800 dark:text-slate-100">
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#0284C7] dark:text-amber-400">
              BizzyQCU Campus Marketplace
            </p>
            <h2 className="text-lg font-extrabold">Official Order Receipt</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Order #{order.orderNumber}
            </p>
          </div>
          <span className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1 text-xs font-bold">
            {orderStatusLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 text-xs">
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Seller Store</p>
            <p className="font-bold">{storeName}</p>
            <p className="text-slate-500 dark:text-slate-400">{pickupLocation}</p>
          </div>
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Buyer</p>
            <p className="font-bold">{buyerName}</p>
            <p className="text-slate-500 dark:text-slate-400">QCU ID: {buyerQcuId}</p>
            <p className="text-slate-500 dark:text-slate-400">Contact: {buyerContact}</p>
          </div>
          <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fulfillment</p>
            <p className="font-semibold">
              {order.deliveryMethod === "ROOM_TO_ROOM" ? "Room-to-Room Delivery" : "Campus Pickup"}
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              {order.deliveryMethod === "ROOM_TO_ROOM"
                ? [order.campusBuilding, order.campusRoomNumber].filter(Boolean).join(" · ") || "QCU Campus"
                : pickupLocation}
            </p>
          </div>
          <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Timestamps</p>
            <p className="text-slate-600 dark:text-slate-300">Placed: {fmtDate(order.createdAt || order.createdAtIso)}</p>
            <p className="text-slate-600 dark:text-slate-300">Paid: {fmtDate(order.payment?.paidAt || order.paidAt)}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-2">Item</th>
                <th className="py-2 px-2 text-center">Qty</th>
                <th className="py-2 px-2 text-right">Unit</th>
                <th className="py-2 pl-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item, idx) => {
                const name = item.productNameSnapshot || item.name || item.product?.name || "Item";
                const qty = Number(item.quantity ?? item.qty ?? 1);
                const unit = Number(item.unitPriceSnapshot ?? item.priceAtPurchase ?? 0);
                const sub = Number(item.subtotal ?? unit * qty);
                return (
                  <tr key={item.id || idx}>
                    <td className="py-2.5 pr-2 font-medium">{name}</td>
                    <td className="py-2.5 px-2 text-center">{qty}</td>
                    <td className="py-2.5 px-2 text-right">₱{unit.toFixed(2)}</td>
                    <td className="py-2.5 pl-2 text-right font-semibold">₱{sub.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Method</span>
            <span className="font-semibold">{paymentMethodLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Payment Status</span>
            <span className="font-semibold">{paymentStatusLabel}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Payment Reference</span>
            <span className="font-mono font-semibold truncate max-w-[260px]">{paymentRef}</span>
          </div>
          {refunded > 0 && (
            <div className="flex justify-between text-purple-600 dark:text-purple-400 font-semibold">
              <span>Refunded</span>
              <span>-₱{refunded.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 text-sm font-extrabold">
            <span>Net Total</span>
            <span>₱{netTotal.toFixed(2)}</span>
          </div>
        </div>

        <div className="no-print flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:text-slate-950 px-4 py-2 text-xs font-bold text-white shadow-sm"
          >
            Print / Save PDF
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
