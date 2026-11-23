import OrgOrders from "../../organization/pages/Orders.jsx";
import EnterprisePortalShell from "../components/EnterprisePortalShell.jsx";

export default function Orders(props) {
  return (
    <EnterprisePortalShell>
      <OrgOrders {...props} />
    </EnterprisePortalShell>
  );
}

