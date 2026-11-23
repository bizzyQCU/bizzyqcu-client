import { useAuth } from '../../../hooks/useAuth';
import { normalizeSellerBrandKey } from './sellerBrand.js';
import OrgDashboard from '../organization/pages/Dashboard.jsx';
import OrgProducts from '../organization/pages/Products.jsx';
import OrgInventory from '../organization/pages/Inventory.jsx';
import OrgOrders from '../organization/pages/Orders.jsx';
import OrgAnalytics from '../organization/pages/Analytics.jsx';
import OrgMessages from '../organization/pages/Messages.jsx';
import OrgSettings from '../organization/pages/Settings.jsx';
import {
  EnterpriseDashboard,
  EnterpriseProducts,
  EnterpriseInventory,
  EnterpriseOrders,
  EnterpriseAnalytics,
  EnterpriseMessages,
  EnterpriseSettings,
} from '../enterprise';
import {
  IndividualDashboard,
  IndividualProducts,
  IndividualInventory,
  IndividualOrders,
  IndividualAnalytics,
  IndividualMessages,
  IndividualSettings,
} from '../individual';

const PORTAL_PAGES = {
  organization: {
    dashboard: OrgDashboard,
    products: OrgProducts,
    inventory: OrgInventory,
    orders: OrgOrders,
    analytics: OrgAnalytics,
    messages: OrgMessages,
    settings: OrgSettings,
  },
  enterprise: {
    dashboard: EnterpriseDashboard,
    products: EnterpriseProducts,
    inventory: EnterpriseInventory,
    orders: EnterpriseOrders,
    analytics: EnterpriseAnalytics,
    messages: EnterpriseMessages,
    settings: EnterpriseSettings,
  },
  individual: {
    dashboard: IndividualDashboard,
    products: IndividualProducts,
    inventory: IndividualInventory,
    orders: IndividualOrders,
    analytics: IndividualAnalytics,
    messages: IndividualMessages,
    settings: IndividualSettings,
  },
};

export default function SellerPortalSwitch({ page = 'dashboard' }) {
  const { user } = useAuth();
  const rawType = user?.sellerProfile?.sellerType || user?.sellerType || user?.type;
  const brandKey = normalizeSellerBrandKey(rawType);
  const pages = PORTAL_PAGES[brandKey] || PORTAL_PAGES.organization;
  const PageComponent = pages[page] || pages.dashboard;

  return <PageComponent />;
}

