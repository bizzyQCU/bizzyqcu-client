import { useEffect } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Layout from '../layouts/Layout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import ThemeToggleButton from '../components/ThemeToggleButton.jsx';
import { SkeletonProfile } from '../components/Skeleton.jsx';
import { useAuth } from '../hooks/useAuth';
import { destinationFor as sellerDestinationFor } from '../subsystems/auth/utils/sellerRedirect.js';
import darkLogoImage from '../subsystems/auth/assets/bizzyqcu-logo.png';
import {
  LandingPage,
  Login,
  Signup,
  AccountSecurity,
  RequireAuth,
  SellerLoginForm,
  SellerSignup,
  EnterpriseSeller,
  IndividualSeller,
  OrganizationSeller,
  PrivacyPolicy,
} from '../subsystems/auth';
import NotFoundPage from '../components/NotFoundPage.jsx';
import SellerOrders from '../subsystems/marketplace/organization/pages/Orders.jsx';
import { trackPageView } from '../lib/pageAnalytics.js';

// Subsystem 3: Orders, cart, checkout, payment, messages
import CartPage from '../subsystems/orders/pages/Cart/CartPage.jsx';
import CheckoutPage from '../subsystems/orders/pages/Cart/CheckoutPage.jsx';
import CheckoutSuccessPage from '../subsystems/orders/pages/Cart/CheckoutSuccessPage.jsx';
import CheckoutCancelPage from '../subsystems/orders/pages/Cart/CheckoutCancelPage.jsx';
import PaymentPage from '../subsystems/orders/pages/Cart/PaymentPage.jsx';
import PaymentPendingPage from '../subsystems/orders/pages/Cart/PaymentPendingPage.jsx';
import PaymentConfirmedPage from '../subsystems/orders/pages/Cart/PaymentConfirmedPage.jsx';
import PaymentFailedPage from '../subsystems/orders/pages/Cart/PaymentFailedPage.jsx';
import OrdersPage from '../subsystems/orders/pages/OrderPage/OrdersPage.jsx';
import OrderDetailPage from '../subsystems/orders/pages/OrderPage/OrderDetailPage.jsx';
import MessagesPage from '../subsystems/orders/pages/Messages/MessagesPage.jsx';
import OrdersLayout from '../subsystems/orders/OrdersLayout.jsx';
import MarketPage from '../subsystems/orders/pages/MarketPage/MarketPage.jsx';
import StoresPage from '../subsystems/orders/pages/MarketPage/StoresPage.jsx';
import StorePage from '../subsystems/orders/pages/MarketPage/StorePage.jsx';
import ProfilePage from '../subsystems/auth/pages/ProfilePage.jsx';
import NotificationsPage from '../subsystems/orders/pages/Messages/NotificationsPage.jsx';

// Organization / Seller Portal Pages
import RequireSellerPortal from '../subsystems/marketplace/shared/RequireSellerPortal.jsx';
import SellerPortalSwitch from '../subsystems/marketplace/shared/SellerPortalSwitch.jsx';
import OrgDashboard from '../subsystems/marketplace/organization/pages/Dashboard.jsx';
import OrgProducts from '../subsystems/marketplace/organization/pages/Products.jsx';
import OrgInventory from '../subsystems/marketplace/organization/pages/Inventory.jsx';
import OrgAnalytics from '../subsystems/marketplace/organization/pages/Analytics.jsx';
import OrgMessages from '../subsystems/marketplace/organization/pages/Messages.jsx';
import OrgSettings from '../subsystems/marketplace/organization/pages/Settings.jsx';
import {
  EnterpriseDashboard,
  EnterpriseProducts,
  EnterpriseInventory,
  EnterpriseOrders,
  EnterpriseAnalytics,
  EnterpriseMessages,
  EnterpriseSettings,
} from '../subsystems/marketplace/enterprise';
import {
  IndividualDashboard,
  IndividualProducts,
  IndividualInventory,
  IndividualOrders,
  IndividualAnalytics,
  IndividualMessages,
  IndividualSettings,
} from '../subsystems/marketplace/individual';

// Admin Subsystem Pages
import AdminDashboard from '../subsystems/admin/pages/AdminDashboard.jsx';
import ContactAdmin from '../subsystems/admin/pages/ContactAdmin.jsx';

function RouteTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);
  return null;
}

/** Prevents logged-in admins from accessing buyer or seller signup routes. */
function DenyAdminSignup({ children }) {
  const { isAdmin, loading } = useAuth();
  if (!loading && isAdmin) {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

/**
 * Renders /account inside the clean Buyer Marketplace shell for buyers/admins,
 * or a matching minimal top-bar shell for sellers reviewing verification documents.
 */
function AccountRouteShell() {
  const { user, isSeller, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0b1120] px-4 py-10">
        <SkeletonProfile />
      </div>
    );
  }

  if (isSeller) {
    const sellerDashboard = sellerDestinationFor(user);
    return (
      <div className="min-h-screen flex flex-col bg-[#f8fafc] dark:bg-[#0b1120] text-slate-800 dark:text-slate-100 font-sans antialiased">
        <header className="h-16 bg-white/95 dark:bg-[#0b1120]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-30 shrink-0">
          <Link to={sellerDashboard} className="flex items-center shrink-0" aria-label="BizzyQCU Seller Portal">
            <img src="/logo-clear.png" alt="BizzyQCU" className="h-8 w-auto dark:hidden" />
            <img src={darkLogoImage} alt="BizzyQCU" className="hidden h-8 w-auto dark:block" />
          </Link>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to={sellerDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Seller Dashboard</span>
            </Link>
            <ThemeToggleButton />
          </div>
        </header>
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <AccountSecurity />
        </main>
      </div>
    );
  }

  return (
    <OrdersLayout>
      <AccountSecurity />
    </OrdersLayout>
  );
}

export default function AppRoutes() {
  return (
    <>
      <RouteTracker />
      <Routes>
        {/* Admin Portal Route (uses unified main /login) */}
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/login" element={<Navigate to="/login" replace />} />

        {/* Public & Auth Routes */}
        <Route element={<AuthLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<DenyAdminSignup><Signup /></DenyAdminSignup>} />

          {/* Seller Login Form */}
          <Route path="/seller-login-form" element={<SellerLoginForm />} />
          <Route path="/seller-login" element={<SellerLoginForm />} />
          <Route path="/seller-auth" element={<SellerLoginForm />} />

          {/* Seller Signup Portal and Registration Pages */}
          <Route path="/seller-signup" element={<DenyAdminSignup><SellerSignup /></DenyAdminSignup>} />
          <Route path="/seller-register" element={<DenyAdminSignup><SellerSignup /></DenyAdminSignup>} />
          <Route path="/seller-signup/enterprise" element={<DenyAdminSignup><EnterpriseSeller /></DenyAdminSignup>} />
          <Route path="/seller-signup/individual" element={<DenyAdminSignup><IndividualSeller /></DenyAdminSignup>} />
          <Route path="/seller-signup/organization" element={<DenyAdminSignup><OrganizationSeller /></DenyAdminSignup>} />
        </Route>

        {/* Account Settings (Buyer Marketplace shell or Seller clean shell) */}
        <Route
          path="/account"
          element={
            <RequireAuth>
              <AccountRouteShell />
            </RequireAuth>
          }
        />

        {/* Buyer Marketplace & Orders Shell */}
        <Route element={<OrdersLayout />}>
          <Route path="/marketplace" element={<MarketPage />} />
          <Route path="/marketplace/support" element={<ContactAdmin embedded />} />
          <Route path="/stores" element={<StoresPage />} />
          <Route path="/stores/:id" element={<StorePage />} />
          <Route path="/notifications" element={<RequireAuth disallowAdmin><NotificationsPage /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth disallowAdmin><ProfilePage /></RequireAuth>} />
          <Route path="/cart" element={<RequireAuth disallowAdmin><CartPage /></RequireAuth>} />
          <Route path="/checkout" element={<RequireAuth disallowAdmin><CheckoutPage /></RequireAuth>} />
          <Route path="/checkout/success" element={<RequireAuth disallowAdmin><CheckoutSuccessPage /></RequireAuth>} />
          <Route path="/checkout/cancel" element={<RequireAuth disallowAdmin><CheckoutCancelPage /></RequireAuth>} />
          <Route path="/payment" element={<RequireAuth disallowAdmin><PaymentPage /></RequireAuth>} />
          <Route path="/payment/pending" element={<RequireAuth disallowAdmin><PaymentPendingPage /></RequireAuth>} />
          <Route path="/payment/confirmed" element={<RequireAuth disallowAdmin><PaymentConfirmedPage /></RequireAuth>} />
          <Route path="/payment/failed" element={<RequireAuth disallowAdmin><PaymentFailedPage /></RequireAuth>} />
          <Route path="/orders" element={<RequireAuth disallowAdmin><OrdersPage /></RequireAuth>} />
          <Route path="/orders/:id" element={<RequireAuth disallowAdmin><OrderDetailPage /></RequireAuth>} />
          <Route path="/messages" element={<RequireAuth disallowAdmin><MessagesPage /></RequireAuth>} />
        </Route>

        {/* Redirect legacy /dashboard route to buyer Marketplace */}
        <Route path="/dashboard" element={<Navigate to="/marketplace" replace />} />

        {/* Dynamic Seller Portal Routes (Resolves Enterprise, Independent & Organization Brands) */}
        <Route path="/seller" element={<Navigate to="/seller/dashboard" replace />} />
        <Route path="/seller/dashboard" element={<RequireSellerPortal page="dashboard" allowWhenPending><SellerPortalSwitch page="dashboard" /></RequireSellerPortal>} />
        <Route path="/seller/products" element={<RequireSellerPortal page="products"><SellerPortalSwitch page="products" /></RequireSellerPortal>} />
        <Route path="/seller/inventory" element={<RequireSellerPortal page="inventory"><SellerPortalSwitch page="inventory" /></RequireSellerPortal>} />
        <Route path="/seller/orders" element={<RequireSellerPortal page="orders"><SellerPortalSwitch page="orders" /></RequireSellerPortal>} />
        <Route path="/seller/analytics" element={<RequireSellerPortal page="analytics"><SellerPortalSwitch page="analytics" /></RequireSellerPortal>} />
        <Route path="/seller/messages" element={<RequireSellerPortal page="messages"><SellerPortalSwitch page="messages" /></RequireSellerPortal>} />
        <Route path="/seller/settings" element={<RequireSellerPortal page="settings" allowWhenPending><SellerPortalSwitch page="settings" /></RequireSellerPortal>} />

        {/* Organization Seller Portal Routes */}
        <Route path="/seller/org" element={<Navigate to="/seller/org/dashboard" replace />} />
        <Route path="/seller/org/dashboard" element={<RequireSellerPortal expectedBrand="organization" page="dashboard" allowWhenPending><OrgDashboard /></RequireSellerPortal>} />
        <Route path="/seller/org/products" element={<RequireSellerPortal expectedBrand="organization" page="products"><OrgProducts /></RequireSellerPortal>} />
        <Route path="/seller/org/inventory" element={<RequireSellerPortal expectedBrand="organization" page="inventory"><OrgInventory /></RequireSellerPortal>} />
        <Route path="/seller/org/orders" element={<RequireSellerPortal expectedBrand="organization" page="orders"><SellerOrders /></RequireSellerPortal>} />
        <Route path="/seller/org/analytics" element={<RequireSellerPortal expectedBrand="organization" page="analytics"><OrgAnalytics /></RequireSellerPortal>} />
        <Route path="/seller/org/messages" element={<RequireSellerPortal expectedBrand="organization" page="messages"><OrgMessages /></RequireSellerPortal>} />
        <Route path="/seller/org/settings" element={<RequireSellerPortal expectedBrand="organization" page="settings" allowWhenPending><OrgSettings /></RequireSellerPortal>} />

        {/* Enterprise Seller Portal Routes */}
        <Route path="/seller/enterprise" element={<Navigate to="/seller/enterprise/dashboard" replace />} />
        <Route path="/seller/enterprise/dashboard" element={<RequireSellerPortal expectedBrand="enterprise" page="dashboard" allowWhenPending><EnterpriseDashboard /></RequireSellerPortal>} />
        <Route path="/seller/enterprise/products" element={<RequireSellerPortal expectedBrand="enterprise" page="products"><EnterpriseProducts /></RequireSellerPortal>} />
        <Route path="/seller/enterprise/inventory" element={<RequireSellerPortal expectedBrand="enterprise" page="inventory"><EnterpriseInventory /></RequireSellerPortal>} />
        <Route path="/seller/enterprise/orders" element={<RequireSellerPortal expectedBrand="enterprise" page="orders"><EnterpriseOrders /></RequireSellerPortal>} />
        <Route path="/seller/enterprise/analytics" element={<RequireSellerPortal expectedBrand="enterprise" page="analytics"><EnterpriseAnalytics /></RequireSellerPortal>} />
        <Route path="/seller/enterprise/messages" element={<RequireSellerPortal expectedBrand="enterprise" page="messages"><EnterpriseMessages /></RequireSellerPortal>} />
        <Route path="/seller/enterprise/settings" element={<RequireSellerPortal expectedBrand="enterprise" page="settings" allowWhenPending><EnterpriseSettings /></RequireSellerPortal>} />

        {/* Individual / Independent Seller Portal Routes */}
        <Route path="/seller/individual" element={<Navigate to="/seller/individual/dashboard" replace />} />
        <Route path="/seller/individual/dashboard" element={<RequireSellerPortal expectedBrand="individual" page="dashboard" allowWhenPending><IndividualDashboard /></RequireSellerPortal>} />
        <Route path="/seller/individual/products" element={<RequireSellerPortal expectedBrand="individual" page="products"><IndividualProducts /></RequireSellerPortal>} />
        <Route path="/seller/individual/inventory" element={<RequireSellerPortal expectedBrand="individual" page="inventory"><IndividualInventory /></RequireSellerPortal>} />
        <Route path="/seller/individual/orders" element={<RequireSellerPortal expectedBrand="individual" page="orders"><IndividualOrders /></RequireSellerPortal>} />
        <Route path="/seller/individual/analytics" element={<RequireSellerPortal expectedBrand="individual" page="analytics"><IndividualAnalytics /></RequireSellerPortal>} />
        <Route path="/seller/individual/messages" element={<RequireSellerPortal expectedBrand="individual" page="messages"><IndividualMessages /></RequireSellerPortal>} />
        <Route path="/seller/individual/settings" element={<RequireSellerPortal expectedBrand="individual" page="settings" allowWhenPending><IndividualSettings /></RequireSellerPortal>} />

        {/* Support & Public Utility Routes */}
        <Route element={<Layout />}>
          <Route path="/products/:productId" element={<Navigate to="/marketplace" replace />} />
          <Route path="/contact-admin" element={<ContactAdmin />} />
          <Route path="/support" element={<ContactAdmin />} />
          <Route path="/complaints" element={<ContactAdmin />} />
        </Route>

        {/* Custom 404 Page */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
