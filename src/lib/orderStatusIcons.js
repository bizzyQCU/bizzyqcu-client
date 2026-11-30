import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  Package,
  PackageCheck,
  TimerOff,
  Truck,
  XCircle,
} from "lucide-react";

export const ORDER_STATUS_ICONS = {
  PENDING_PAYMENT: CreditCard,
  PENDING_CONFIRMATION: ClipboardCheck,
  PREPARING: Package,
  READY_FOR_PICKUP: PackageCheck,
  OUT_FOR_DELIVERY: Truck,
  COMPLETED: CheckCircle2,
  CANCELLED: XCircle,
  REJECTED: Ban,
  EXPIRED: TimerOff,
  FAILED: AlertTriangle,
};

export function getOrderStatusIcon(status) {
  return ORDER_STATUS_ICONS[status] || Clock;
}
