import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from '../layouts/Layout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import { useAuth } from '../hooks/useAuth';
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
          <Route
            path="/account"
            element={
              <RequireAuth>
                <AccountSecurity />
              </RequireAuth>
            }
          />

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

        {/* Buyer Marketplace & Orders Shell */}
        <Route element={<OrdersLayout />}>
          <Route path="/marketplace" element={<MarketPage />} />
          <Route path="/marketplace/support" element={<ContactAdmin embedded />} />
          <Route path="/stores" element={<StoresPage />} />
          <Route path="/stores/:id" element={<StorePage />} />
          <Route path="/notifications" element={<RequireAuth><NotificationsPage /></RequireAuth>} />
          <Route path="/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
          <Route path="/cart" element={<RequireAuth><CartPage /></RequireAuth>} />
          <Route path="/checkout" element={<RequireAuth><CheckoutPage /></RequireAuth>} />
          <Route path="/checkout/success" element={<RequireAuth><CheckoutSuccessPage /></RequireAuth>} />
          <Route path="/checkout/cancel" element={<RequireAuth><CheckoutCancelPage /></RequireAuth>} />
          <Route path="/payment" element={<RequireAuth><PaymentPage /></RequireAuth>} />
          <Route path="/payment/pending" element={<RequireAuth><PaymentPendingPage /></RequireAuth>} />
          <Route path="/payment/confirmed" element={<RequireAuth><PaymentConfirmedPage /></RequireAuth>} />
          <Route path="/payment/failed" element={<RequireAuth><PaymentFailedPage /></RequireAuth>} />
          <Route path="/orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
          <Route path="/orders/:id" element={<RequireAuth><OrderDetailPage /></RequireAuth>} />
          <Route path="/messages" element={<RequireAuth><MessagesPage /></RequireAuth>} />
        </Route>

        {/* Redirect legacy /dashboard route to buyer Marketplace */}
        <Route path="/dashboard" element={<Navigate to="/marketplace" replace />} />

        {/* Dynamic Seller Portal Routes (Resolves Enterprise, Independent & Organization Brands) */}
        <Route path="/seller" element={<Navigate to="/seller/dashboard" replace />} />
        <Route path="/seller/dashboard" element={<SellerPortalSwitch page="dashboard" />} />
        <Route path="/seller/products" element={<SellerPortalSwitch page="products" />} />
        <Route path="/seller/inventory" element={<SellerPortalSwitch page="inventory" />} />
        <Route path="/seller/orders" element={<SellerPortalSwitch page="orders" />} />
        <Route path="/seller/analytics" element={<SellerPortalSwitch page="analytics" />} />
        <Route path="/seller/messages" element={<SellerPortalSwitch page="messages" />} />
        <Route path="/seller/settings" element={<SellerPortalSwitch page="settings" />} />

        {/* Organization Seller Portal Routes */}
        <Route path="/seller/org" element={<Navigate to="/seller/org/dashboard" replace />} />
        <Route path="/seller/org/dashboard" element={<OrgDashboard />} />
        <Route path="/seller/org/products" element={<OrgProducts />} />
        <Route path="/seller/org/inventory" element={<OrgInventory />} />
        <Route path="/seller/org/orders" element={<SellerOrders />} />
        <Route path="/seller/org/analytics" element={<OrgAnalytics />} />
        <Route path="/seller/org/messages" element={<OrgMessages />} />
        <Route path="/seller/org/settings" element={<OrgSettings />} />

        {/* Enterprise Seller Portal Routes */}
        <Route path="/seller/enterprise" element={<Navigate to="/seller/enterprise/dashboard" replace />} />
        <Route path="/seller/enterprise/dashboard" element={<EnterpriseDashboard />} />
        <Route path="/seller/enterprise/products" element={<EnterpriseProducts />} />
        <Route path="/seller/enterprise/inventory" element={<EnterpriseInventory />} />
        <Route path="/seller/enterprise/orders" element={<EnterpriseOrders />} />
        <Route path="/seller/enterprise/analytics" element={<EnterpriseAnalytics />} />
        <Route path="/seller/enterprise/messages" element={<EnterpriseMessages />} />
        <Route path="/seller/enterprise/settings" element={<EnterpriseSettings />} />

        {/* Individual / Independent Seller Portal Routes */}
        <Route path="/seller/individual" element={<Navigate to="/seller/individual/dashboard" replace />} />
        <Route path="/seller/individual/dashboard" element={<IndividualDashboard />} />
        <Route path="/seller/individual/products" element={<IndividualProducts />} />
        <Route path="/seller/individual/inventory" element={<IndividualInventory />} />
        <Route path="/seller/individual/orders" element={<IndividualOrders />} />
        <Route path="/seller/individual/analytics" element={<IndividualAnalytics />} />
        <Route path="/seller/individual/messages" element={<IndividualMessages />} />
        <Route path="/seller/individual/settings" element={<IndividualSettings />} />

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
