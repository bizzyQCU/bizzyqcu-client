import OrgMessages from "../../organization/pages/Messages.jsx";
import EnterprisePortalShell from "../components/EnterprisePortalShell.jsx";

export default function Messages(props) {
  return (
    <EnterprisePortalShell>
      <OrgMessages {...props} />
    </EnterprisePortalShell>
  );
}

