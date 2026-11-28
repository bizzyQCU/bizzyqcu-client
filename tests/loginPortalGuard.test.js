import { describe, it } from 'node:test'
import assert from 'node:assert'
import { SELLER_TYPES, USER_ROLES } from '../src/lib/constants.js'
import {
  LOGIN_PORTALS,
  hasDefinitivePortalMismatch,
  normalizeSellerAccountType,
  resolveSellerLoginPortalKey,
  resolveSessionUser,
  resolveUserAccountType,
  validateLoginPortal,
} from '../src/subsystems/auth/utils/loginPortalGuard.js'

describe('Login Portal Validation Guard', () => {
  const buyerUser = { role: USER_ROLES.BUYER, verificationStatus: 'VERIFIED' }
  const adminUser = { role: USER_ROLES.ADMIN, verificationStatus: 'VERIFIED' }
  const enterpriseUser = {
    role: USER_ROLES.SELLER,
    sellerProfile: { sellerType: SELLER_TYPES.STUDENT_ENTERPRISE },
  }
  const organizationUser = {
    role: USER_ROLES.SELLER,
    sellerProfile: { sellerType: SELLER_TYPES.RECOGNIZED_ORGANIZATION },
  }
  const individualUser = {
    role: USER_ROLES.SELLER,
    sellerProfile: { sellerType: SELLER_TYPES.INDEPENDENT_SELLER },
  }

  describe('normalizeSellerAccountType & resolveSellerLoginPortalKey', () => {
    it('normalizes canonical and alias seller type strings cleanly', () => {
      assert.strictEqual(normalizeSellerAccountType('STUDENT_ENTERPRISE'), SELLER_TYPES.STUDENT_ENTERPRISE)
      assert.strictEqual(normalizeSellerAccountType('entrepreneur'), SELLER_TYPES.STUDENT_ENTERPRISE)
      assert.strictEqual(normalizeSellerAccountType('RECOGNIZED_ORGANIZATION'), SELLER_TYPES.RECOGNIZED_ORGANIZATION)
      assert.strictEqual(normalizeSellerAccountType('org'), SELLER_TYPES.RECOGNIZED_ORGANIZATION)
      assert.strictEqual(normalizeSellerAccountType('INDEPENDENT_SELLER'), SELLER_TYPES.INDEPENDENT_SELLER)
      assert.strictEqual(normalizeSellerAccountType('individual'), SELLER_TYPES.INDEPENDENT_SELLER)
      assert.strictEqual(normalizeSellerAccountType('unknown-tier'), null)
      assert.strictEqual(normalizeSellerAccountType(''), null)
    })

    it('maps ?type= query values and aliases to PORTALS keys', () => {
      assert.strictEqual(resolveSellerLoginPortalKey('enterprise'), 'entrepreneur')
      assert.strictEqual(resolveSellerLoginPortalKey('STUDENT_ENTERPRISE'), 'entrepreneur')
      assert.strictEqual(resolveSellerLoginPortalKey('individual'), 'individual')
      assert.strictEqual(resolveSellerLoginPortalKey('INDEPENDENT_SELLER'), 'individual')
      assert.strictEqual(resolveSellerLoginPortalKey('organization'), 'organization')
      assert.strictEqual(resolveSellerLoginPortalKey('RECOGNIZED_ORGANIZATION'), 'organization')
      assert.strictEqual(resolveSellerLoginPortalKey(null), 'entrepreneur')
    })
  })

  describe('Strict matrix across all 4 sign-in cards', () => {
    it('allows Buyer & Admin only on the Buyer card and denies all Seller accounts there', () => {
      assert.strictEqual(validateLoginPortal(buyerUser, LOGIN_PORTALS.BUYER).allowed, true)
      assert.strictEqual(validateLoginPortal(adminUser, LOGIN_PORTALS.BUYER).allowed, true)

      const entCheck = validateLoginPortal(enterpriseUser, LOGIN_PORTALS.BUYER)
      assert.strictEqual(entCheck.allowed, false)
      assert.match(entCheck.message, /Enterprise Seller/i)

      const orgCheck = validateLoginPortal(organizationUser, LOGIN_PORTALS.BUYER)
      assert.strictEqual(orgCheck.allowed, false)
      assert.match(orgCheck.message, /Organization Seller/i)

      const indCheck = validateLoginPortal(individualUser, LOGIN_PORTALS.BUYER)
      assert.strictEqual(indCheck.allowed, false)
      assert.match(indCheck.message, /Individual Seller/i)
    })

    it('allows Enterprise Seller only on Enterprise card and denies Buyer, Admin, Org, Individual', () => {
      assert.strictEqual(validateLoginPortal(enterpriseUser, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, true)
      assert.strictEqual(validateLoginPortal(organizationUser, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
      assert.strictEqual(validateLoginPortal(individualUser, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
      assert.strictEqual(validateLoginPortal(buyerUser, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
      assert.strictEqual(validateLoginPortal(adminUser, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
    })

    it('allows Organization Seller only on Organization card and denies Buyer, Admin, Enterprise, Individual', () => {
      assert.strictEqual(validateLoginPortal(organizationUser, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).allowed, true)
      assert.strictEqual(validateLoginPortal(enterpriseUser, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).allowed, false)
      assert.strictEqual(validateLoginPortal(individualUser, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).allowed, false)
      assert.strictEqual(validateLoginPortal(buyerUser, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).allowed, false)
      assert.strictEqual(validateLoginPortal(adminUser, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).allowed, false)
    })

    it('allows Individual Seller only on Individual card and denies Buyer, Admin, Enterprise, Organization', () => {
      assert.strictEqual(validateLoginPortal(individualUser, LOGIN_PORTALS.INDEPENDENT_SELLER).allowed, true)
      assert.strictEqual(validateLoginPortal(enterpriseUser, LOGIN_PORTALS.INDEPENDENT_SELLER).allowed, false)
      assert.strictEqual(validateLoginPortal(organizationUser, LOGIN_PORTALS.INDEPENDENT_SELLER).allowed, false)
      assert.strictEqual(validateLoginPortal(buyerUser, LOGIN_PORTALS.INDEPENDENT_SELLER).allowed, false)
      assert.strictEqual(validateLoginPortal(adminUser, LOGIN_PORTALS.INDEPENDENT_SELLER).allowed, false)
    })
  })

  describe('Fail-closed edge cases', () => {
    it('denies sellers with missing/unrecognized sellerType on all cards', () => {
      const untypedSeller = { role: USER_ROLES.SELLER }
      assert.strictEqual(validateLoginPortal(untypedSeller, LOGIN_PORTALS.BUYER).allowed, false)
      assert.strictEqual(validateLoginPortal(untypedSeller, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
      assert.strictEqual(validateLoginPortal(untypedSeller, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).allowed, false)
      assert.strictEqual(validateLoginPortal(untypedSeller, LOGIN_PORTALS.INDEPENDENT_SELLER).allowed, false)
    })

    it('denies null or unknown-role users on all cards', () => {
      assert.strictEqual(validateLoginPortal(null, LOGIN_PORTALS.BUYER).allowed, false)
      assert.strictEqual(validateLoginPortal({}, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
    })

    it('treats BUYER user who also has sellerProfile / hasSellerProfile as a Seller account', () => {
      const upgradedBuyer = {
        role: USER_ROLES.BUYER,
        hasSellerProfile: true,
        sellerProfile: { sellerType: SELLER_TYPES.INDEPENDENT_SELLER },
      }
      assert.strictEqual(resolveUserAccountType(upgradedBuyer).kind, 'SELLER')
      assert.strictEqual(validateLoginPortal(upgradedBuyer, LOGIN_PORTALS.BUYER).allowed, false)
      assert.strictEqual(validateLoginPortal(upgradedBuyer, LOGIN_PORTALS.INDEPENDENT_SELLER).allowed, true)
      assert.strictEqual(validateLoginPortal(upgradedBuyer, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
    })
  })

  describe('hasDefinitivePortalMismatch (early OTP step)', () => {
    it('flags definitive conflicts early without blocking partial/empty payloads', () => {
      assert.strictEqual(hasDefinitivePortalMismatch(null, LOGIN_PORTALS.BUYER).mismatch, false)
      assert.strictEqual(hasDefinitivePortalMismatch({ role: USER_ROLES.SELLER }, LOGIN_PORTALS.STUDENT_ENTERPRISE).mismatch, false)

      assert.strictEqual(hasDefinitivePortalMismatch(buyerUser, LOGIN_PORTALS.STUDENT_ENTERPRISE).mismatch, true)
      assert.strictEqual(hasDefinitivePortalMismatch(adminUser, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).mismatch, true)
      assert.strictEqual(hasDefinitivePortalMismatch(enterpriseUser, LOGIN_PORTALS.BUYER).mismatch, true)
      assert.strictEqual(hasDefinitivePortalMismatch(enterpriseUser, LOGIN_PORTALS.INDEPENDENT_SELLER).mismatch, true)
      assert.strictEqual(hasDefinitivePortalMismatch(enterpriseUser, LOGIN_PORTALS.STUDENT_ENTERPRISE).mismatch, false)
    })
  })

  describe('resolveSessionUser enrichment', () => {
    it('fetches /auth/profile and /auth/account-status fallback when sellerType is absent', async () => {
      const calls = []
      const mockGet = async (url) => {
        calls.push(url)
        if (url === '/auth/profile') {
          return { data: { data: { role: USER_ROLES.SELLER, fullName: 'Jane Doe' } } }
        }
        if (url === '/auth/account-status') {
          return { data: { data: { sellerProfile: { sellerType: SELLER_TYPES.RECOGNIZED_ORGANIZATION } } } }
        }
        return null
      }

      const resolved = await resolveSessionUser({}, 'jwt-token', mockGet)
      assert.deepStrictEqual(calls, ['/auth/profile', '/auth/account-status'])
      assert.strictEqual(resolved.role, USER_ROLES.SELLER)
      assert.strictEqual(resolved.sellerProfile.sellerType, SELLER_TYPES.RECOGNIZED_ORGANIZATION)
      assert.strictEqual(validateLoginPortal(resolved, LOGIN_PORTALS.RECOGNIZED_ORGANIZATION).allowed, true)
      assert.strictEqual(validateLoginPortal(resolved, LOGIN_PORTALS.STUDENT_ENTERPRISE).allowed, false)
    })
  })
})

