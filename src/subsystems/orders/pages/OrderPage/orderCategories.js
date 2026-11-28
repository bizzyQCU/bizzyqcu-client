export const categories = [
  { id: "all", label: "All orders", icon: "bag", match: () => true },
  {
    id: "topay",
    label: "To Pay",
    icon: "wallet",
    match: (o) => {
      const s = o.rawStatus || o.orderStatus;
      return (
        s === "PENDING_PAYMENT" ||
        s === "PENDING_CONFIRMATION" ||
        o.status === "Pending Payment" ||
        o.status === "Pending Confirmation"
      );
    },
  },
  {
    id: "preparing",
    label: "Preparing",
    icon: "clock",
    match: (o) => (o.rawStatus || o.orderStatus) === "PREPARING" || o.status === "Preparing",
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
    match: (o) => ["Return requested", "Refunded"].includes(o.status),
  },
  {
    id: "cancelled",
    label: "Cancelled",
    icon: "x",
    match: (o) => (o.rawStatus || o.orderStatus) === "CANCELLED" || o.status === "Cancelled",
  },
];
