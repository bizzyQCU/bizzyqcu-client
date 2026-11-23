import OrgSellerTopBar from "../../organization/components/SellerTopBar.jsx";
import IndividualPortalShell from "./IndividualPortalShell.jsx";

export default function SellerTopBar(props) {
  return (
    <IndividualPortalShell>
      <OrgSellerTopBar {...props} />
    </IndividualPortalShell>
  );
}

