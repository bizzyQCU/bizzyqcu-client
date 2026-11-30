export const categories = [
  { id: "all", label: "All orders", icon: "bag", match: () => true },
  {
    id: "topay",
    label: "To Pay",
    icon: "wallet",
    match: (o) => {
      const s = o.rawStatus || o.orderStatus;
      const pay = o.paymentStatusRaw || o.payment?.status;
      return (
        ((s === "PENDING_PAYMENT" || s === "FAILED") && pay !== "PAID") ||
        (o.status === "Pending Payment" && pay !== "PAID") ||
        o.status === "Failed"
      );
    },
  },
  {
    id: "preparing",
    label: "Preparing",
    icon: "clock",
    match: (o) => {
      const s = o.rawStatus || o.orderStatus;
      return (
        s === "PENDING_CONFIRMATION" ||
        s === "PREPARING" ||
        o.status === "Pending Confirmation" ||
        o.status === "Preparing"
      );
    },
  },
  {
    id: "delivery",
    label: "Out for Delivery",
    icon: "pin",
    match: (o) => {
      const s = o.rawStatus || o.orderStatus;
      return (
        s === "OUT_FOR_DELIVERY" ||
        s === "READY_FOR_PICKUP" ||
        o.status === "Out for Delivery" ||
        o.status === "Ready for Pickup"
      );
    },
  },
  {
    id: "completed",
    label: "Completed",
    icon: "check",
    match: (o) => (o.rawStatus || o.orderStatus) === "COMPLETED" || o.status === "Completed",
  },
  {
    id: "return",
    label: "Return/Refund",
    icon: "refresh",
    match: (o) => {
      const pay = o.paymentStatusRaw || o.payment?.status;
      return (
        pay === "REFUNDED" ||
        pay === "PARTIALLY_REFUNDED" ||
        Boolean(o.hasRefundRequest) ||
        ["Return requested", "Refunded", "Partially Refunded"].includes(o.status)
      );
    },
  },
  {
    id: "cancelled",
    label: "Cancelled",
    icon: "x",
    match: (o) => {
      const s = o.rawStatus || o.orderStatus;
      return (
        ["CANCELLED", "REJECTED", "EXPIRED"].includes(s) ||
        ["Cancelled", "Rejected", "Expired"].includes(o.status)
      );
    },
  },
];
