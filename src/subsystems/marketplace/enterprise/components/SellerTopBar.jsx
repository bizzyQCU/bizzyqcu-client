import OrgSellerTopBar from "../../organization/components/SellerTopBar.jsx";
import EnterprisePortalShell from "./EnterprisePortalShell.jsx";

export default function SellerTopBar(props) {
  return (
    <EnterprisePortalShell>
      <OrgSellerTopBar {...props} />
    </EnterprisePortalShell>
  );
}

