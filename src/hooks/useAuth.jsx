import { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { getCurrentUser } from '../subsystems/auth/api';
import { AUTH_TOKEN_KEY } from '../lib/api-client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      if (token) {
        const userData = await getCurrentUser();
        setUser(userData);
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
    };
    const handleStorage = (e) => {
      if (e.key === AUTH_TOKEN_KEY) {
        if (!e.newValue) setUser(null);
        else checkAuth();
      }
    };

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
      window.removeEventListener('storage', handleStorage);
    };
  }, [checkAuth]);

  const login = (userData, token) => {
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    setUser(userData);
  };

  // The server has no logout endpoint; sessions are cleared client-side.
  const logout = async () => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    setUser(null);
  };

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    isVerified: user?.verificationStatus === 'VERIFIED',
    // isSeller: true when the user's primary role is SELLER (accesses seller dashboard).
    isSeller: user?.role === 'SELLER',
    // isBuyer: true for both BUYER-role users and SELLER-role users who applied from a buyer account.
    // SELLER accounts retain marketplace/shopping access (server uses canPurchase which allows both roles).
    isBuyer: user?.role === 'BUYER' || user?.role === 'SELLER',
    isAdmin: user?.role === 'ADMIN',
    isBanned: Boolean(user?.isBanned),
    isRestricted: Boolean(user?.isRestricted),
    isMuted: Boolean(user?.isMuted),
    login,
    logout,
    refreshUser: checkAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
