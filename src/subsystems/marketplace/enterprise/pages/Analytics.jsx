import OrgAnalytics from "../../organization/pages/Analytics.jsx";
import EnterprisePortalShell from "../components/EnterprisePortalShell.jsx";

export default function Analytics(props) {
  return (
    <EnterprisePortalShell>
      <OrgAnalytics {...props} />
    </EnterprisePortalShell>
  );
}

