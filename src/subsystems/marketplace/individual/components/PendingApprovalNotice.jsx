import OrgPendingApprovalNotice from "../../organization/components/PendingApprovalNotice.jsx";
import IndividualPortalShell from "./IndividualPortalShell.jsx";

export default function PendingApprovalNotice(props) {
  return (
    <IndividualPortalShell>
      <OrgPendingApprovalNotice {...props} />
    </IndividualPortalShell>
  );
}

