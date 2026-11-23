import OrgPendingApprovalNotice from "../../organization/components/PendingApprovalNotice.jsx";
import EnterprisePortalShell from "./EnterprisePortalShell.jsx";

export default function PendingApprovalNotice(props) {
  return (
    <EnterprisePortalShell>
      <OrgPendingApprovalNotice {...props} />
    </EnterprisePortalShell>
  );
}

