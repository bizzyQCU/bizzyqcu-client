import OrgDashboard from "../../organization/pages/Dashboard.jsx";
import EnterprisePortalShell from "../components/EnterprisePortalShell.jsx";

export default function Dashboard(props) {
  return (
    <EnterprisePortalShell>
      <OrgDashboard {...props} />
    </EnterprisePortalShell>
  );
}

