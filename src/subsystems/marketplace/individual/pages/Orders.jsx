import OrgOrders from "../../organization/pages/Orders.jsx";
import IndividualPortalShell from "../components/IndividualPortalShell.jsx";

export default function Orders(props) {
  return (
    <IndividualPortalShell>
      <OrgOrders {...props} />
    </IndividualPortalShell>
  );
}

