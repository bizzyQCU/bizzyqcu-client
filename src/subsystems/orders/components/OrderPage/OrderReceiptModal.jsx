import ModalShell from "../Dialogs/ModalShell.jsx";
import Icon from "../../../../components/Icon.jsx";
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS } from "../../../../lib/constants.js";

function fmtDate(val) {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
}

function parseMoney(val) {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  if (typeof val === "string") {
    const parsed = Number(val.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function normalizeReceiptItems(rawItems) {
  return rawItems.map((item) => {
    const name = item.productNameSnapshot || item.name || item.product?.name || "Item";
    const qty = Number(item.quantity ?? item.qty ?? 1);
    const unit = Number(
      item.unitPriceSnapshot ?? item.priceAtPurchase ?? item.product?.price ?? parseMoney(item.unit)
    );
    const sub = Number(
      item.subtotal ?? (item.price != null ? parseMoney(item.price) : unit * qty)
    );
    return { id: item.id, name, qty, unit, sub };
  });
}

function downloadReceiptImage({
  orderNumber,
  orderStatusLabel,
  storeName,
  pickupLocation,
  buyerName,
  buyerQcuId,
  buyerContact,
  fulfillmentTitle,
  fulfillmentPlace,
  placedAt,
  paidAt,
  items,
  paymentMethodLabel,
  paymentStatusLabel,
  paymentRef,
  refunded,
  netTotal,
}) {
  const scale = 2;
  const width = 640;
  const pad = 36;
  const lineH = 22;
  const rowH = 30;
  const rowsHeight = Math.max(1, items.length) * rowH;
  const height = 560 + rowsHeight + (refunded > 0 ? 24 : 0);

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Top accent bar
  ctx.fillStyle = "#0284C7";
  ctx.fillRect(0, 0, width, 8);

  let y = 42;
  ctx.fillStyle = "#0284C7";
  ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
  ctx.fillText("BIZZYQCU CAMPUS MARKETPLACE", pad, y);

  y += 26;
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("Official E-Receipt", pad, y);

  // Status badge on right
  ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
  const badgeW = ctx.measureText(orderStatusLabel).width + 24;
  ctx.fillStyle = "#f1f5f9";
  ctx.beginPath();
  ctx.roundRect(width - pad - badgeW, y - 18, badgeW, 26, 13);
  ctx.fill();
  ctx.fillStyle = "#334155";
  ctx.fillText(orderStatusLabel, width - pad - badgeW + 12, y - 1);

  y += 20;
  ctx.fillStyle = "#64748b";
  ctx.font = "13px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Order #${orderNumber}`, pad, y);

  y += 18;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();

  // Details grid box
  y += 18;
  const boxTop = y;
  const boxH = 148;
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(pad, boxTop, width - pad * 2, boxH, 12);
  ctx.fill();
  ctx.stroke();

  const col1 = pad + 16;
  const col2 = width / 2 + 8;

  const drawLabelVal = (x, top, label, val1, val2) => {
    ctx.fillStyle = "#94a3b8";
    ctx.font = "bold 10px system-ui, -apple-system, sans-serif";
    ctx.fillText(label.toUpperCase(), x, top);
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(String(val1).slice(0, 34), x, top + 16);
    if (val2) {
      ctx.fillStyle = "#64748b";
      ctx.font = "11px system-ui, -apple-system, sans-serif";
      ctx.fillText(String(val2).slice(0, 38), x, top + 32);
    }
  };

  drawLabelVal(col1, boxTop + 22, "Seller Store", storeName, pickupLocation);
  drawLabelVal(col2, boxTop + 22, "Buyer", buyerName, `QCU ID: ${buyerQcuId} • ${buyerContact}`);
  drawLabelVal(col1, boxTop + 90, "Fulfillment", fulfillmentTitle, fulfillmentPlace);
  drawLabelVal(col2, boxTop + 90, "Timestamps", `Placed: ${placedAt}`, `Paid: ${paidAt}`);

  y = boxTop + boxH + 26;

  // Table header
  ctx.fillStyle = "#64748b";
  ctx.font = "bold 10px system-ui, -apple-system, sans-serif";
  ctx.fillText("ITEM", pad, y);
  ctx.textAlign = "center";
  ctx.fillText("QTY", width - pad - 170, y);
  ctx.textAlign = "right";
  ctx.fillText("UNIT", width - pad - 85, y);
  ctx.fillText("TOTAL", width - pad, y);
  ctx.textAlign = "left";

  y += 10;
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(pad, y);
  ctx.lineTo(width - pad, y);
  ctx.stroke();

  // Items
  items.forEach((item) => {
    y += rowH;
    ctx.fillStyle = "#0f172a";
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    const name = item.name.length > 36 ? `${item.name.slice(0, 33)}...` : item.name;
    ctx.fillText(name, pad, y - 8);

    ctx.textAlign = "center";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.fillText(String(item.qty), width - pad - 170, y - 8);

    ctx.textAlign = "right";
    ctx.fillText(`₱${item.unit.toFixed(2)}`, width - pad - 85, y - 8);
    ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(`₱${item.sub.toFixed(2)}`, width - pad, y - 8);
    ctx.textAlign = "left";

    ctx.strokeStyle = "#f1f5f9";
    ctx.beginPath();
    ctx.moveTo(pad, y + 2);
    ctx.lineTo(width - pad, y + 2);
    ctx.stroke();
  });

  y += 26;
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(pad, y - 12);
  ctx.lineTo(width - pad, y - 12);
  ctx.stroke();

  const drawSummaryRow = (label, value, color = "#0f172a", bold = true) => {
    ctx.fillStyle = "#64748b";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    ctx.fillText(label, pad, y);
    ctx.textAlign = "right";
    ctx.fillStyle = color;
    ctx.font = `${bold ? "bold " : ""}12px system-ui, -apple-system, sans-serif`;
    ctx.fillText(String(value).slice(0, 38), width - pad, y);
    ctx.textAlign = "left";
    y += lineH;
  };

  drawSummaryRow("Payment Method", paymentMethodLabel);
  drawSummaryRow("Payment Status", paymentStatusLabel);
  drawSummaryRow("Payment Reference", paymentRef);
  if (refunded > 0) {
    drawSummaryRow("Refunded", `-₱${refunded.toFixed(2)}`, "#9333ea");
  }

  y += 6;
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(pad, y - 10);
  ctx.lineTo(width - pad, y - 10);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("Net Total", pad, y + 10);
  ctx.textAlign = "right";
  ctx.fillStyle = "#0284C7";
  ctx.fillText(`₱${netTotal.toFixed(2)}`, width - pad, y + 10);
  ctx.textAlign = "left";

  y += 40;
  ctx.fillStyle = "#94a3b8";
  ctx.font = "11px system-ui, -apple-system, sans-serif";
  ctx.fillText("Generated by BizzyQCU Campus Marketplace", pad, y);

  const link = document.createElement("a");
  link.download = `BizzyQCU-Receipt-${orderNumber || "order"}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export default function OrderReceiptModal({ open, order, onClose }) {
  if (!open || !order) return null;

  const rawItems = Array.isArray(order.items) ? order.items : [];
  const items = normalizeReceiptItems(rawItems);
  const total = Number(order.totalAmount ?? order.totalAmountNum ?? 0);
  const refunded = Number(order.payment?.refundedAmount ?? order.refundedAmount ?? 0);
  const netTotal = Math.max(0, total - refunded);
  const paymentStatusRaw = order.payment?.status || order._rawPaymentStatus || "PENDING";
  const paymentStatusLabel = PAYMENT_STATUS_LABELS[paymentStatusRaw] || paymentStatusRaw;
  const orderStatusRaw = order._rawStatus || order.orderStatus || "";
  const orderStatusLabel = ORDER_STATUS_LABELS[orderStatusRaw] || order.orderStatus || orderStatusRaw;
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
  const fulfillmentTitle =
    order.deliveryMethod === "ROOM_TO_ROOM" ? "Room-to-Room Delivery" : "Campus Pickup";
  const fulfillmentPlace =
    order.deliveryMethod === "ROOM_TO_ROOM"
      ? [order.campusBuilding, order.campusRoomNumber].filter(Boolean).join(" · ") || "QCU Campus"
      : pickupLocation;
  const placedAt = fmtDate(order.createdAt || order.createdAtIso);
  const paidAt = fmtDate(order.payment?.paidAt || order.paidAt);

  const handleDownload = () => {
    downloadReceiptImage({
      orderNumber: order.orderNumber || order.id,
      orderStatusLabel,
      storeName,
      pickupLocation,
      buyerName,
      buyerQcuId,
      buyerContact,
      fulfillmentTitle,
      fulfillmentPlace,
      placedAt,
      paidAt,
      items,
      paymentMethodLabel,
      paymentStatusLabel,
      paymentRef,
      refunded,
      netTotal,
    });
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      label={`Official Receipt for Order #${order.orderNumber || order.id}`}
      panelClassName="receipt-printable w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
    >
      <div className="space-y-5 text-slate-800 dark:text-slate-100">
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#0284C7] dark:text-amber-400">
              BizzyQCU Campus Marketplace
            </p>
            <h2 className="text-lg font-extrabold">Official E-Receipt</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Order #{order.orderNumber || order.id}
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
            <p className="font-semibold">{fulfillmentTitle}</p>
            <p className="text-slate-500 dark:text-slate-400">{fulfillmentPlace}</p>
          </div>
          <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Timestamps</p>
            <p className="text-slate-600 dark:text-slate-300">Placed: {placedAt}</p>
            <p className="text-slate-600 dark:text-slate-300">Paid: {paidAt}</p>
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
              {items.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="py-2.5 pr-2 font-medium">{item.name}</td>
                  <td className="py-2.5 px-2 text-center">{item.qty}</td>
                  <td className="py-2.5 px-2 text-right">₱{item.unit.toFixed(2)}</td>
                  <td className="py-2.5 pl-2 text-right font-semibold">₱{item.sub.toFixed(2)}</td>
                </tr>
              ))}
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

        <div className="no-print flex flex-wrap items-center justify-end gap-2.5 pt-2">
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            <Icon name="printer" className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:text-slate-950 px-4 py-2 text-xs font-bold text-white shadow-sm"
          >
            <Icon name="download" className="h-3.5 w-3.5" />
            <span>Download E-Receipt</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
