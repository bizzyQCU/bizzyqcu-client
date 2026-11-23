import { SellerBrandProvider } from "../../shared/SellerBrandContext.jsx";
import "./EnterpriseTheme.css";

export default function EnterprisePortalShell({ children }) {
  return (
    <SellerBrandProvider brandKey="enterprise">
      {children}
    </SellerBrandProvider>
  );
}

