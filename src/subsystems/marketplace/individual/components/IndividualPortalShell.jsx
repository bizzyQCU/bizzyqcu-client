import { SellerBrandProvider } from "../../shared/SellerBrandContext.jsx";
import "./IndividualTheme.css";

export default function IndividualPortalShell({ children }) {
  return (
    <SellerBrandProvider brandKey="individual">
      {children}
    </SellerBrandProvider>
  );
}

