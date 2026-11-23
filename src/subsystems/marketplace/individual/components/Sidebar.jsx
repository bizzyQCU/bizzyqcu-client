import OrgSidebar from "../../organization/components/Sidebar.jsx";
import IndividualPortalShell from "./IndividualPortalShell.jsx";

export default function Sidebar(props) {
  return (
    <IndividualPortalShell>
      <OrgSidebar {...props} />
    </IndividualPortalShell>
  );
}

