import OrgInventory from "../../organization/pages/Inventory.jsx";
import EnterprisePortalShell from "../components/EnterprisePortalShell.jsx";

export default function Inventory(props) {
  return (
    <EnterprisePortalShell>
      <OrgInventory {...props} />
    </EnterprisePortalShell>
  );
}

