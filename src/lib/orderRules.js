import { isPerishableProduct, PERISHABLE_ORDER_NOTICE } from "./categories.js";

// Buyer-side order rules aligned with bizzyqcu-server state machine (order.state.ts).
// Buyers may only cancel PENDING_PAYMENT or PENDING_CONFIRMATION orders whose payment is not PAID
// and that do not contain perishable goods (Food & Beverages).
// Completion is performed by the seller on handover; paid/completed orders use Support for refunds/disputes.

function getRawStatus(order) {
  return order?.rawStatus || order?.orderStatus || "";
}

function getRawPaymentStatus(order) {
  return order?.paymentStatusRaw || order?.payment?.status || "";
}

export function hasPerishableItems(order) {
  if (!order) return false;
  if (order.hasPerishableItems === true) return true;
  if (Array.isArray(order.items)) {
    return order.items.some(
      (item) => item?.isPerishable === true || isPerishableProduct(item?.product)
    );
  }
  return false;
}

export function getCancelRestrictionReason(order) {
  const rawStatus = getRawStatus(order);
  const rawPaymentStatus = getRawPaymentStatus(order);
  const isUnpaidPending =
    (rawStatus === "PENDING_PAYMENT" || rawStatus === "PENDING_CONFIRMATION") &&
    rawPaymentStatus !== "PAID";
  if (isUnpaidPending && hasPerishableItems(order)) {
    return PERISHABLE_ORDER_NOTICE;
  }
  return null;
}

export function canCancel(order) {
  const rawStatus = getRawStatus(order);
  const rawPaymentStatus = getRawPaymentStatus(order);
  if (hasPerishableItems(order)) return false;
  return (
    (rawStatus === "PENDING_PAYMENT" || rawStatus === "PENDING_CONFIRMATION") &&
    rawPaymentStatus !== "PAID"
  );
}

export function canConfirmReceived(order) {
  const rawStatus = getRawStatus(order);
  return rawStatus === "READY_FOR_PICKUP" || rawStatus === "OUT_FOR_DELIVERY";
}

export function canReportIssue(order) {
  const rawStatus = getRawStatus(order);
  const rawPaymentStatus = getRawPaymentStatus(order);
  return (
    rawStatus === "COMPLETED" ||
    rawPaymentStatus === "PAID" ||
    rawPaymentStatus === "PARTIALLY_REFUNDED"
  );
}

export function canRequestRefund(order) {
  if (!canReportIssue(order)) return false;
  const rawPaymentStatus = getRawPaymentStatus(order);
  if (rawPaymentStatus === "REFUNDED") return false;
  if (order?.refundRequested) return false;
  const requests = Array.isArray(order?.refundRequests) ? order.refundRequests : [];
  const hasBlockingRequest = requests.some((r) =>
    ["REQUESTED", "SELLER_APPROVED", "APPROVED", "PROCESSED"].includes(r.status)
  );
  return !hasBlockingRequest;
}
