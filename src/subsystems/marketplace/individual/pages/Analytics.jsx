import OrgAnalytics from "../../organization/pages/Analytics.jsx";
import IndividualPortalShell from "../components/IndividualPortalShell.jsx";

export default function Analytics(props) {
  return (
    <IndividualPortalShell>
      <OrgAnalytics {...props} />
    </IndividualPortalShell>
  );
}

