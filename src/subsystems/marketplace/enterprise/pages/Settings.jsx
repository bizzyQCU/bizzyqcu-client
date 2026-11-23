import OrgSettings from "../../organization/pages/Settings.jsx";
import EnterprisePortalShell from "../components/EnterprisePortalShell.jsx";

export default function Settings(props) {
  return (
    <EnterprisePortalShell>
      <OrgSettings {...props} />
    </EnterprisePortalShell>
  );
}

