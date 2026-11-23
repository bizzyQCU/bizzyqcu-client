import OrgSettings from "../../organization/pages/Settings.jsx";
import IndividualPortalShell from "../components/IndividualPortalShell.jsx";

export default function Settings(props) {
  return (
    <IndividualPortalShell>
      <OrgSettings {...props} />
    </IndividualPortalShell>
  );
}

