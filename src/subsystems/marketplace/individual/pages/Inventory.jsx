import OrgInventory from "../../organization/pages/Inventory.jsx";
import IndividualPortalShell from "../components/IndividualPortalShell.jsx";

export default function Inventory(props) {
  return (
    <IndividualPortalShell>
      <OrgInventory {...props} />
    </IndividualPortalShell>
  );
}

