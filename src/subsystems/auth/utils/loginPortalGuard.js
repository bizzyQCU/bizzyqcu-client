import { SELLER_TYPES, USER_ROLES } from '../../../lib/constants.js';

export const LOGIN_PORTALS = {
  BUYER: 'BUYER',
  STUDENT_ENTERPRISE: SELLER_TYPES.STUDENT_ENTERPRISE,
  RECOGNIZED_ORGANIZATION: SELLER_TYPES.RECOGNIZED_ORGANIZATION,
  INDEPENDENT_SELLER: SELLER_TYPES.INDEPENDENT_SELLER,
};

const SELLER_PORTAL_META = {
  [SELLER_TYPES.STUDENT_ENTERPRISE]: {
    accountLabel: 'an Enterprise Seller',
    cardLabel: 'the Enterprise Seller sign-in card',
  },
  [SELLER_TYPES.RECOGNIZED_ORGANIZATION]: {
    accountLabel: 'an Organization Seller',
    cardLabel: 'the Organization Seller sign-in card',
  },
  [SELLER_TYPES.INDEPENDENT_SELLER]: {
    accountLabel: 'an Individual Seller',
    cardLabel: 'the Individual Seller sign-in card',
  },
};

export function normalizeSellerAccountType(rawType) {
  if (!rawType) return null;
  const normalized = String(rawType).trim().toUpperCase();
  if (!normalized) return null;

  if (
    normalized === SELLER_TYPES.STUDENT_ENTERPRISE ||
    normalized === 'ENTERPRISE' ||
    normalized === 'ENTREPRENEUR' ||
    normalized.includes('ENTERPRISE') ||
    normalized.includes('ENTREPRENEUR')
  ) {
    return SELLER_TYPES.STUDENT_ENTERPRISE;
  }

  if (
    normalized === SELLER_TYPES.RECOGNIZED_ORGANIZATION ||
    normalized === 'ORGANIZATION' ||
    normalized === 'ORG' ||
    normalized.includes('ORGANIZATION')
  ) {
    return SELLER_TYPES.RECOGNIZED_ORGANIZATION;
  }

  if (
    normalized === SELLER_TYPES.INDEPENDENT_SELLER ||
    normalized === 'INDIVIDUAL' ||
    normalized === 'INDEPENDENT' ||
    normalized.includes('INDEPENDENT') ||
    normalized.includes('INDIVIDUAL')
  ) {
    return SELLER_TYPES.INDEPENDENT_SELLER;
  }

  return null;
}

export function resolveSellerLoginPortalKey(rawType) {
  const sellerType = normalizeSellerAccountType(rawType);
  if (sellerType === SELLER_TYPES.STUDENT_ENTERPRISE) return 'entrepreneur';
  if (sellerType === SELLER_TYPES.INDEPENDENT_SELLER) return 'individual';
  if (sellerType === SELLER_TYPES.RECOGNIZED_ORGANIZATION) return 'organization';
  return 'entrepreneur';
}

export function resolveUserAccountType(user) {
  if (user?.role === USER_ROLES.ADMIN) {
    return { kind: 'ADMIN', sellerType: null };
  }

  const sellerType = normalizeSellerAccountType(
    user?.sellerProfile?.sellerType || user?.sellerType || user?.type
  );

  if (
    user?.role === USER_ROLES.SELLER ||
    Boolean(sellerType) ||
    Boolean(user?.sellerProfile) ||
    Boolean(user?.hasSellerProfile)
  ) {
    return { kind: 'SELLER', sellerType };
  }

  if (user?.role === USER_ROLES.BUYER) {
    return { kind: 'BUYER', sellerType: null };
  }

  return { kind: 'UNKNOWN', sellerType: null };
}

export function validateLoginPortal(user, expectedPortal) {
  const { kind, sellerType } = resolveUserAccountType(user);

  if (expectedPortal === LOGIN_PORTALS.BUYER) {
    if (kind === 'ADMIN' || kind === 'BUYER') {
      return { allowed: true, message: null, accountKind: kind, sellerType };
    }

    // Dual-role: a SELLER who applied from a buyer account can still sign in through
    // the buyer portal to access the marketplace. The server's canPurchase middleware
    // allows SELLER role on all order/cart endpoints.
    if (kind === 'SELLER') {
      return { allowed: true, message: null, accountKind: kind, sellerType };
    }

    return {
      allowed: false,
      message: 'Unable to verify your account type for this sign-in card. Please try again or contact an administrator.',
      accountKind: kind,
      sellerType,
    };
  }

  if (SELLER_PORTAL_META[expectedPortal]) {
    if (kind === 'SELLER' && sellerType === expectedPortal) {
      return { allowed: true, message: null, accountKind: kind, sellerType };
    }

    if (kind === 'BUYER') {
      return {
        allowed: false,
        message: 'This account is registered as a Buyer. Please sign in through the Buyer sign-in card.',
        accountKind: kind,
        sellerType,
      };
    }

    if (kind === 'ADMIN') {
      return {
        allowed: false,
        message: 'This account is registered as an Admin. Please sign in through the Buyer / Admin sign-in card.',
        accountKind: kind,
        sellerType,
      };
    }

    if (kind === 'SELLER') {
      const meta = sellerType ? SELLER_PORTAL_META[sellerType] : null;
      const message = meta
        ? `This account is registered as ${meta.accountLabel}. Please sign in through ${meta.cardLabel}.`
        : 'Unable to verify your registered seller account type. Please try again or contact an administrator.';
      return { allowed: false, message, accountKind: kind, sellerType };
    }
  }

  return {
    allowed: false,
    message: 'Unable to verify your account type for this sign-in card. Please try again or contact an administrator.',
    accountKind: kind,
    sellerType,
  };
}

export function hasDefinitivePortalMismatch(partialUser, expectedPortal) {
  if (!partialUser || typeof partialUser !== 'object') {
    return { mismatch: false, message: null };
  }

  const { kind, sellerType } = resolveUserAccountType(partialUser);

  if (expectedPortal === LOGIN_PORTALS.BUYER) {
    // Dual-role: SELLER accounts can also sign in through the buyer portal.
    // Only block ADMIN from the buyer portal.
    if (kind === 'ADMIN') {
      return {
        mismatch: true,
        message: validateLoginPortal(partialUser, expectedPortal).message,
      };
    }
    return { mismatch: false, message: null };
  }

  if (kind === 'ADMIN') {
    return {
      mismatch: true,
      message: validateLoginPortal(partialUser, expectedPortal).message,
    };
  }

  if (
    kind === 'BUYER' &&
    partialUser?.role === USER_ROLES.BUYER &&
    !partialUser?.hasSellerProfile &&
    !partialUser?.sellerProfile
  ) {
    return {
      mismatch: true,
      message: validateLoginPortal(partialUser, expectedPortal).message,
    };
  }

  if (kind === 'SELLER' && sellerType && sellerType !== expectedPortal) {
    return {
      mismatch: true,
      message: validateLoginPortal(partialUser, expectedPortal).message,
    };
  }

  return { mismatch: false, message: null };
}

export async function resolveSessionUser(sessionUser, authToken, get) {
  let resolvedUser = sessionUser ? { ...sessionUser } : null;

  if (!authToken || typeof get !== 'function') {
    return resolvedUser;
  }

  const authHeaders = { headers: { Authorization: `Bearer ${authToken}` } };

  if (
    resolvedUser?.role !== USER_ROLES.ADMIN &&
    (!resolvedUser?.role || (!resolvedUser?.sellerProfile?.sellerType && !resolvedUser?.sellerType))
  ) {
    try {
      const res = await get('/auth/profile', authHeaders);
      const profile = res?.data?.data;
      if (profile && typeof profile === 'object') {
        resolvedUser = resolvedUser
          ? {
              ...resolvedUser,
              ...profile,
              ...(resolvedUser.sellerProfile || profile.sellerProfile
                ? {
                    sellerProfile: {
                      ...(resolvedUser.sellerProfile || {}),
                      ...(profile.sellerProfile || {}),
                    },
                  }
                : {}),
            }
          : profile;
      }
    } catch {
      // Fall back to the existing session user object
    }
  }

  if (
    resolvedUser?.role === USER_ROLES.SELLER &&
    !resolvedUser?.sellerProfile?.sellerType &&
    !resolvedUser?.sellerType
  ) {
    try {
      const statusRes = await get('/auth/account-status', authHeaders);
      const sellerProfile = statusRes?.data?.data?.sellerProfile;
      if (sellerProfile && typeof sellerProfile === 'object') {
        resolvedUser = {
          ...resolvedUser,
          sellerProfile: {
            ...(resolvedUser.sellerProfile || {}),
            ...sellerProfile,
          },
        };
      }
    } catch {
      // Keep the resolved user object as-is if status lookup fails
    }
  }

  return resolvedUser;
}

