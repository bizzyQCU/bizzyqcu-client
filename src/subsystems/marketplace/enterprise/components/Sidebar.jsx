import OrgSidebar from "../../organization/components/Sidebar.jsx";
import EnterprisePortalShell from "./EnterprisePortalShell.jsx";

export default function Sidebar(props) {
  return (
    <EnterprisePortalShell>
      <OrgSidebar {...props} />
    </EnterprisePortalShell>
  );
}

