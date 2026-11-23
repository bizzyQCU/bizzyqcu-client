import { createContext, useContext } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import {
  SELLER_BRANDS,
  resolveSellerBrandKey,
  resolveSellerPrefix,
} from './sellerBrand.js';

const SellerBrandContext = createContext(null);

export function SellerBrandProvider({ brandKey, children }) {
  return (
    <SellerBrandContext.Provider value={brandKey}>
      {children}
    </SellerBrandContext.Provider>
  );
}

export function useSellerBrand() {
  const explicitKey = useContext(SellerBrandContext);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const sellerType = user?.sellerProfile?.sellerType || user?.sellerType;

  const key = resolveSellerBrandKey({ explicitKey, pathname, sellerType });
  const brand = SELLER_BRANDS[key] || SELLER_BRANDS.organization;
  const basePrefix = resolveSellerPrefix(pathname, brand.basePrefix);

  return {
    ...brand,
    basePrefix,
  };
}

