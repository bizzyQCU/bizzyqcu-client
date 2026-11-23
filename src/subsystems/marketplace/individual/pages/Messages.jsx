import OrgMessages from "../../organization/pages/Messages.jsx";
import IndividualPortalShell from "../components/IndividualPortalShell.jsx";

export default function Messages(props) {
  return (
    <IndividualPortalShell>
      <OrgMessages {...props} />
    </IndividualPortalShell>
  );
}

