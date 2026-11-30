import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import { SkeletonProfile } from "../../../components/Skeleton.jsx";
import { normalizeSellerBrandKey } from "./sellerBrand.js";

const BRAND_PREFIX = {
  enterprise: "/seller/enterprise",
  individual: "/seller/individual",
  organization: "/seller/org",
};

/**
 * Guards all seller portal routes:
 * 1. Requires authenticated SELLER role
 * 2. Enforces canonical portal tier matching sellerType (blocks cross-tier URL spoofing)
 * 3. Redirects unverified/rejected sellers from locked sub-pages back to dashboard
 */
export default function RequireSellerPortal({
  children,
  expectedBrand,
  page = "dashboard",
  allowWhenPending = false,
}) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="flex-grow w-full px-6 py-16">
        <SkeletonProfile />
      </main>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/seller-login-form" replace state={{ from: location.pathname }} />;
  }

  if (user.role === "ADMIN") {
    return <Navigate to="/admin" replace />;
  }

  if (user.role !== "SELLER") {
    return <Navigate to="/marketplace" replace />;
  }

  const rawType = user?.sellerProfile?.sellerType || user?.sellerType || user?.type;
  const canonicalBrand = normalizeSellerBrandKey(rawType);
  const canonicalPrefix = BRAND_PREFIX[canonicalBrand] || BRAND_PREFIX.organization;

  if (expectedBrand && expectedBrand !== canonicalBrand) {
    return <Navigate to={`${canonicalPrefix}/${page}`} replace />;
  }

  const isPendingApproval =
    user.verificationStatus !== "VERIFIED" ||
    (user.sellerProfile?.verificationStatus &&
      user.sellerProfile.verificationStatus !== "VERIFIED");

  if (isPendingApproval && !allowWhenPending) {
    return <Navigate to={`${canonicalPrefix}/dashboard`} replace />;
  }

  return children;
}
