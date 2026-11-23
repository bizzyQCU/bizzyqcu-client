import OrgProducts from "../../organization/pages/Products.jsx";
import EnterprisePortalShell from "../components/EnterprisePortalShell.jsx";

export default function Products(props) {
  return (
    <EnterprisePortalShell>
      <OrgProducts {...props} />
    </EnterprisePortalShell>
  );
}

