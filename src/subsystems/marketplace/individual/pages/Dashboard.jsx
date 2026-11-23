import OrgDashboard from "../../organization/pages/Dashboard.jsx";
import IndividualPortalShell from "../components/IndividualPortalShell.jsx";

export default function Dashboard(props) {
  return (
    <IndividualPortalShell>
      <OrgDashboard {...props} />
    </IndividualPortalShell>
  );
}

