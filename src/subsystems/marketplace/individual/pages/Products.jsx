import OrgProducts from "../../organization/pages/Products.jsx";
import IndividualPortalShell from "../components/IndividualPortalShell.jsx";

export default function Products(props) {
  return (
    <IndividualPortalShell>
      <OrgProducts {...props} />
    </IndividualPortalShell>
  );
}

