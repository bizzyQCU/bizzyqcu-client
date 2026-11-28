// Buyer-side order rules aligned with bizzyqcu-server state machine (order.state.ts).
// Buyers may only cancel PENDING_PAYMENT or PENDING_CONFIRMATION orders whose payment is not PAID.
// Completion is performed by the seller on handover; paid/completed orders use Support for refunds/disputes.

function getRawStatus(order) {
  return order?.rawStatus || order?.orderStatus || "";
}

function getRawPaymentStatus(order) {
  return order?.paymentStatusRaw || order?.payment?.status || "";
}

export function canCancel(order) {
  const rawStatus = getRawStatus(order);
  const rawPaymentStatus = getRawPaymentStatus(order);
  return (
    (rawStatus === "PENDING_PAYMENT" || rawStatus === "PENDING_CONFIRMATION") &&
    rawPaymentStatus !== "PAID"
  );
}

export function canConfirmReceived() {
  return false;
}

export function canReportIssue(order) {
  const rawStatus = getRawStatus(order);
  const rawPaymentStatus = getRawPaymentStatus(order);
  return rawStatus === "COMPLETED" || rawPaymentStatus === "PAID";
}

export function canRequestRefund(order) {
  return canReportIssue(order) && !order?.refundRequested;
}
