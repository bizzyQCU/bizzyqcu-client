import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { SkeletonDetail } from "../../../../components/Skeleton.jsx";

export default function CheckoutCancelPage() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const orderNumber = searchParams.get("order");

    navigate(`/payment/failed${location.search}`, {
      replace: true,
      state: {
        order: orderNumber ? { orderNumber } : null,
        method: "gcash",
      },
    });
  }, [navigate, location.search]);

  return (
    <div className="mx-auto max-w-xl py-8" role="status" aria-label="Redirecting to payment status">
      <SkeletonDetail />
      <p className="mt-4 text-center text-xs font-medium text-slate-600 dark:text-slate-300">
        Redirecting to payment status…
      </p>
    </div>
  );
}
