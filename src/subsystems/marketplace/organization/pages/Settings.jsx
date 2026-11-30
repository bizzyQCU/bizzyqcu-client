import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogOut } from 'lucide-react';
import {
  getModalStackIndex,
  isTopModal,
  registerModal,
  unregisterModal,
} from '../../../../lib/modalStack.js';
import { useScrollLock } from '../../shared/hooks/useScrollLock.js';
import { useAccountSettings } from '../components/settings/settings';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../components/toast';
import { SkeletonProfile } from '../../../../components/Skeleton.jsx';
import Sidebar from '../components/Sidebar';
import SellerTopBar from '../components/SellerTopBar';
import { useSellerBrand } from '../../shared/SellerBrandContext.jsx';
import ConfirmDialog from '../../../orders/components/Dialogs/ConfirmDialog.jsx';
import { getSellerPaymongoStatus, onboardSellerPaymongo } from '../../api.js';

export default function Settings() {
  const fileInputRef = useRef(null);
  const bannerInputRef = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const [confirmPasswordUpdate, setConfirmPasswordUpdate] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [paymongoStatus, setPaymongoStatus] = useState(null);
  const [paymongoLoading, setPaymongoLoading] = useState(true);
  const [paymongoSubmitting, setPaymongoSubmitting] = useState(false);
  const [pmAccountName, setPmAccountName] = useState('');
  const [pmGcashNumber, setPmGcashNumber] = useState('');
  const [pmTouched, setPmTouched] = useState({ accountName: false, gcashNumber: false });
  const [pmSubmitError, setPmSubmitError] = useState('');
  const { user, logout } = useAuth();
  const brand = useSellerBrand();
  const sellerVerificationStatus = user?.sellerProfile?.verificationStatus || null;
  const sellerRejectionReason = user?.sellerProfile?.rejectionReason || null;
  const effectiveAccountStatus =
    user?.verificationStatus !== 'VERIFIED'
      ? user?.verificationStatus
      : sellerVerificationStatus || user?.verificationStatus;
  const isVerifiedAccount = effectiveAccountStatus === 'VERIFIED';
  const verificationBadgeLabel = isVerifiedAccount
    ? 'Verified'
    : effectiveAccountStatus === 'REJECTED'
      ? 'Action Required'
      : 'Pending Verification';

  const {
    isLoading,
    isVerifying,
    errorMessage,
    statusMessage,
    modalError,
    setModalError,
    timeLefts,
    formatTime,
    orgInfo,
    storeStatus,
    isStoreOpen,
    credentials,
    currentPassword,
    setCurrentPassword,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    activeModal,
    modalInput,
    setModalInput,
    avatarPreview,
    bannerPreview,
    strengthScore,
    passLength,
    passSymbol,
    passNumber,
    passUpper,
    isMatched,
    isMismatch,
    isPasswordValid,
    validateContact,
    handleUpdatePassword,
    handleOpenModal,
    handleCloseModal,
    handleConfirmChange,
    handleFileChange,
    handleBannerChange,
    handleToggleStoreOpen,
  } = useAccountSettings();

  const modalId = useId();
  const [modalZ, setModalZ] = useState(60);
  const closeModalRef = useRef(handleCloseModal);
  closeModalRef.current = handleCloseModal;

  useScrollLock(Boolean(activeModal));

  useEffect(() => {
    if (!activeModal) return undefined;
    const stackIdx = registerModal(modalId);
    setModalZ(60 + stackIdx * 2);
    const onKey = (e) => {
      if (e.key === 'Escape' && isTopModal(modalId) && !isVerifying) {
        e.stopPropagation();
        closeModalRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      unregisterModal(modalId);
    };
  }, [activeModal, isVerifying, modalId]);

  useEffect(() => {
    let active = true;
    getSellerPaymongoStatus()
      .then((res) => {
        if (active) setPaymongoStatus(res?.data ?? res);
      })
      .catch(() => { })
      .finally(() => {
        if (active) setPaymongoLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const pmAccountNameError =
    pmTouched.accountName && pmAccountName.trim().length < 2
      ? 'Enter the GCash account holder name (at least 2 characters).'
      : '';
  const pmGcashError =
    pmTouched.gcashNumber && !/^09\d{9}$/.test(pmGcashNumber.trim())
      ? 'Enter an 11-digit PH mobile number starting with 09 (e.g. 09171234567).'
      : '';

  const handlePaymongoOnboard = async (e) => {
    e.preventDefault();
    setPmTouched({ accountName: true, gcashNumber: true });
    setPmSubmitError('');
    if (pmAccountName.trim().length < 2 || !/^09\d{9}$/.test(pmGcashNumber.trim())) {
      return;
    }
    setPaymongoSubmitting(true);
    try {
      const res = await onboardSellerPaymongo({
        accountName: pmAccountName.trim(),
        gcashNumber: pmGcashNumber.trim(),
        bankCode: 'gcash',
      });
      const payload = res?.data ?? res;
      toast.success(payload?.message || 'PayMongo payout details submitted.');
      const nextStatus = await getSellerPaymongoStatus().catch(() => null);
      if (nextStatus) setPaymongoStatus(nextStatus?.data ?? nextStatus);
    } catch (err) {
      const msg = err?.apiMessage || err?.response?.data?.message || 'Unable to submit PayMongo payout details.';
      setPmSubmitError(msg);
      toast.error(msg);
    } finally {
      setPaymongoSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setConfirmSignOut(false);
    await logout();
    toast.info('Signed out of Seller Portal.');
    navigate('/seller-login-form');
  };

  return (
    <div className="flex min-h-screen bg-[#f8fafc] font-sans text-slate-800">
      <Sidebar />
      <ConfirmDialog
        open={confirmSignOut}
        title="Are you sure you want to log out?"
        message="You will be signed out of the Seller Portal and will need to log in again to manage your store and orders."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        tone="danger"
        icon="logout"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={handleLogout}
      />
      <ConfirmDialog
        open={confirmPasswordUpdate}
        title="Update store password?"
        message="Changing your password starts a 7-day security cooldown before it can be changed again."
        confirmLabel="Update Password"
        loading={isVerifying}
        onCancel={() => setConfirmPasswordUpdate(false)}
        onConfirm={() => {
          setConfirmPasswordUpdate(false);
          handleUpdatePassword();
        }}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <SellerTopBar
          storeName={orgInfo.name || undefined}
          storeLocation={orgInfo.location || undefined}
        />

        <main className="flex-1 p-6 sm:p-8 lg:p-10 max-w-7xl w-full mx-auto overflow-y-auto">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Account Settings</h1>
              <p className="text-sm text-slate-500 mt-1">Manage your store profile, contact info, and security credentials.</p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-4 py-2.5 text-xs font-bold text-rose-700 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>

          {statusMessage && (
            <div className="mb-6 p-4 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-green-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span>{statusMessage}</span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center justify-between">
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5 text-red-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                <span>{errorMessage}</span>
              </div>
            </div>
          )}

          {sellerVerificationStatus === 'REJECTED' && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm space-y-1">
              <p className="font-bold">Seller Account Verification Required</p>
              <p className="text-xs text-rose-800 leading-relaxed">
                {sellerRejectionReason
                  ? `Administrator Reason: "${sellerRejectionReason}".`
                  : 'Your seller account verification was not approved.'}{' '}
                Update your contact details, email, or verification documents so an administrator can re-verify your account.
              </p>
            </div>
          )}

          {sellerVerificationStatus === 'PENDING' && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-1">
              <p className="font-bold">Seller Account Verification Pending</p>
              <p className="text-xs text-amber-800 leading-relaxed">
                Your seller account credentials or endorsement details were recently updated and are awaiting administrator verification. Storefront listings and selling actions are paused until approved.
              </p>
            </div>
          )}

          {storeStatus?.approvalStatus === 'REJECTED' && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm space-y-1">
              <p className="font-bold">Store Profile Not Approved</p>
              <p className="text-xs text-rose-800 leading-relaxed">
                {storeStatus.rejectionReason
                  ? `Administrator Reason: "${storeStatus.rejectionReason}".`
                  : 'Your store profile was rejected by an administrator.'}{' '}
                Update your store name, campus location, bio, logo, or banner below to automatically resubmit for review.
              </p>
            </div>
          )}

          {storeStatus?.approvalStatus === 'PENDING' && (
            <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm space-y-1">
              <p className="font-bold">Store Approval Pending</p>
              <p className="text-xs text-amber-800 leading-relaxed">
                Your store profile is awaiting administrator verification before it appears in the public buyer marketplace.
              </p>
            </div>
          )}

          {isLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <SkeletonProfile />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start pb-10">
              {/* LEFT: SELLER PROFILE */}
              <div className="lg:col-span-1 bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                <h2 className="text-lg font-bold text-slate-800 mb-1">{brand.profileHeading}</h2>
                <p className="text-xs text-slate-500 mb-6">{brand.profileSubtitle}</p>

                <div className="flex flex-col items-center mb-6">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="relative mb-4">
                    <div className="w-24 h-24 rounded-full bg-slate-100 border-2 border-slate-200 flex items-center justify-center overflow-hidden">
                      {avatarPreview ? (
                        <img src={avatarPreview} alt={brand.logoAlt} className="w-full h-full object-cover" />
                      ) : orgInfo.name ? (
                        <span className="text-2xl font-bold text-slate-500">
                          {orgInfo.name.trim().substring(0, 2).toUpperCase()}
                        </span>
                      ) : (
                        <svg className="w-10 h-10 text-slate-300" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                        </svg>
                      )}
                    </div>
                    <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-green-500 border-2 border-white rounded-full flex items-center justify-center text-white">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                  </div>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isVerifying}
                    type="button"
                    className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] disabled:opacity-50"
                  >
                    {isVerifying ? 'Uploading Logo...' : brand.uploadLogoLabel}
                  </button>
                </div>

                {/* STORE BANNER UPLOAD */}
                <div className="mb-5 space-y-2">
                  <input
                    type="file"
                    ref={bannerInputRef}
                    onChange={handleBannerChange}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Store Banner</span>
                    <button
                      type="button"
                      onClick={() => bannerInputRef.current?.click()}
                      disabled={isVerifying}
                      className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] disabled:opacity-50"
                    >
                      {bannerPreview ? 'Change Banner' : 'Upload Banner'}
                    </button>
                  </div>
                  <div className="h-20 w-full rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                    {bannerPreview ? (
                      <img src={bannerPreview} alt="Store banner preview" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[11px] text-slate-400">No store banner uploaded</span>
                    )}
                  </div>
                </div>

                {/* STORE OPEN / CLOSED TOGGLE */}
                <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div>
                    <p className="text-xs font-bold text-slate-800">
                      Store Status: {isStoreOpen ? 'Open for Orders' : 'Temporarily Closed'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {isStoreOpen
                        ? 'Buyers can add items and check out from your store.'
                        : 'New buyer orders and checkouts are paused.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isStoreOpen}
                    disabled={isVerifying}
                    onClick={handleToggleStoreOpen}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${isStoreOpen ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${isStoreOpen ? 'translate-x-6' : 'translate-x-1'
                        }`}
                    />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* ENTITY NAME */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        {brand.entityNameLabel}
                      </label>
                      {timeLefts.name > 0 ? (
                        <span className="text-[10px] font-semibold text-slate-400">Locked ({formatTime(timeLefts.name)})</span>
                      ) : (
                        <button
                          onClick={() => handleOpenModal('name')}
                          className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
                        >
                          Change
                        </button>
                      )}
                    </div>
                    <p className="text-sm font-bold text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {orgInfo.name || 'Not set'}
                    </p>
                  </div>

                  {/* CAMPUS LOCATION */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Campus Location
                      </label>
                      <button
                        onClick={() => handleOpenModal('location')}
                        className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
                      >
                        Change
                      </button>
                    </div>
                    <p className="text-sm font-medium text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {orgInfo.location || 'Not set'}
                    </p>
                  </div>

                  {/* SHORT BIO */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Short Bio</label>
                      <button
                        onClick={() => handleOpenModal('bio')}
                        className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
                      >
                        Change
                      </button>
                    </div>
                    <p className="text-sm font-medium text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {orgInfo.bio || 'Not set'}
                    </p>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: SECURITY & CONTACT/EMAIL */}
              <div className="lg:col-span-2 space-y-6">

                {/* SECURITY & PASSWORD MANAGEMENT */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                  <div className="flex items-center gap-2 mb-6 border-b border-slate-100 pb-4">
                    <div className="w-8 h-8 rounded-full bg-sky-50 flex items-center justify-center text-[#0284C7]">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                        />
                      </svg>
                    </div>
                    <h2 className="text-lg font-bold text-slate-800">Security & Password Management</h2>
                  </div>

                  <div className="space-y-5">
                    {/* CURRENT PASSWORD INPUT WITH LOCK ICON */}
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-xs font-bold text-slate-700">Current Password</label>
                        <Link to="/contact-admin" className="text-[11px] font-medium text-[#0284C7] hover:underline">
                          Need password help?
                        </Link>
                      </div>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                            />
                          </svg>
                        </div>
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          disabled={timeLefts.password > 0 || isVerifying}
                          placeholder="Enter current password"
                          className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-50"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPassword((prev) => !prev)}
                          aria-pressed={showCurrentPassword}
                          aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                          className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:text-blue-600"
                        >
                          {showCurrentPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* NEW PASSWORD */}
                      <div>
                        <label className="text-xs font-bold text-slate-700 mb-1 block">New Password</label>
                        <div className="relative">
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            disabled={timeLefts.password > 0 || isVerifying}
                            placeholder="Create new password"
                            className="w-full pl-4 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-50"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((prev) => !prev)}
                            aria-pressed={showNewPassword}
                            aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                            className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:text-blue-600"
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                          </button>
                        </div>
                      </div>

                      {/* CONFIRM NEW PASSWORD */}
                      <div>
                        <label className="text-xs font-bold text-slate-700 mb-1 block">Confirm New Password</label>
                        <div className="relative">
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            disabled={timeLefts.password > 0 || isVerifying}
                            placeholder="Repeat new password"
                            className="w-full pl-4 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-50"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            aria-pressed={showConfirmPassword}
                            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                            className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:text-blue-600"
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* LIVE PASSWORD MATCHING STATUS */}
                    {isMatched && (
                      <p className="text-xs text-green-600 font-semibold flex items-center gap-1.5 animate-fade-in">
                        <svg className="w-4 h-4 shrink-0 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <span>Passwords match!</span>
                      </p>
                    )}

                    {isMismatch && (
                      <p className="text-xs text-red-500 font-semibold flex items-center gap-1.5 animate-fade-in">
                        <svg className="w-4 h-4 shrink-0 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        <span>Passwords do not match.</span>
                      </p>
                    )}

                    {/* PASSWORD STRENGTH METER */}
                    <div>
                      <label className="text-xs font-bold text-slate-700 mb-2 block">Password Strength</label>
                      <div className="flex gap-1 h-1.5 mb-2">
                        <div
                          className={`flex-1 rounded-full transition-colors ${strengthScore > 0 ? 'bg-red-400' : 'bg-slate-200'
                            }`}
                        ></div>
                        <div
                          className={`flex-1 rounded-full transition-colors ${strengthScore > 1 ? 'bg-amber-400' : 'bg-slate-200'
                            }`}
                        ></div>
                        <div
                          className={`flex-1 rounded-full transition-colors ${strengthScore > 2 ? 'bg-green-400' : 'bg-slate-200'
                            }`}
                        ></div>
                        <div
                          className={`flex-1 rounded-full transition-colors ${strengthScore > 3 ? 'bg-green-500' : 'bg-slate-200'
                            }`}
                        ></div>
                      </div>
                      <div className="flex justify-between text-[10px] text-slate-500 mb-4">
                        <span>Weak</span>
                        <span>Strong</span>
                      </div>

                      <div className="grid grid-cols-2 gap-y-2 text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${passLength ? 'bg-green-500' : 'bg-slate-300'}`}
                          ></span>{' '}
                          8+ Characters
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${passSymbol ? 'bg-green-500' : 'bg-slate-300'}`}
                          ></span>{' '}
                          Special symbol (!@#$)
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${passNumber ? 'bg-green-500' : 'bg-slate-300'}`}
                          ></span>{' '}
                          At least 1 number
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${passUpper ? 'bg-green-500' : 'bg-slate-300'}`}
                          ></span>{' '}
                          At least 1 uppercase
                        </div>
                      </div>
                    </div>

                    {/* COOLDOWN VISUAL INDICATOR TEXT */}
                    {timeLefts.password > 0 && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs font-medium text-amber-800 flex items-center gap-2">
                        <svg className="w-4 h-4 shrink-0 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Password change is on cooldown. Try again in {formatTime(timeLefts.password)}.</span>
                      </div>
                    )}

                    <div className="pt-4 flex justify-end border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setConfirmPasswordUpdate(true)}
                        disabled={!isPasswordValid || isVerifying}
                        className={`px-6 py-2.5 rounded-lg text-white font-bold text-xs shadow-sm transition-all ${!isPasswordValid || isVerifying
                          ? 'bg-slate-300 cursor-not-allowed opacity-70'
                          : 'bg-[#0284C7] hover:bg-[#0369A1] cursor-pointer'
                          }`}
                      >
                        {isVerifying ? 'Updating...' : timeLefts.password > 0 ? `Locked (${formatTime(timeLefts.password)})` : 'Update Password'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* CONTACT & INSTITUTIONAL CREDENTIALS */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5">
                  <h2 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-3">Contact & Institutional Credentials</h2>

                  {/* CONTACT NUMBER FIELD (RIGHT ABOVE EMAIL ADDRESS) */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Contact Number</label>
                      {timeLefts.contact > 0 ? (
                        <span className="text-[10px] font-semibold text-slate-400">Locked ({formatTime(timeLefts.contact)})</span>
                      ) : (
                        <button
                          onClick={() => handleOpenModal('contact')}
                          className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
                        >
                          Change
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      {/* PHONE ICON */}
                      <svg className="w-5 h-5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                        />
                      </svg>
                      <span className="text-sm font-medium text-slate-800">
                        {credentials.contact || 'No contact number provided'}
                      </span>
                      {credentials.contact && (
                        <span
                          className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full border ${isVerifiedAccount
                            ? 'text-green-600 bg-green-50 border-green-200'
                            : 'text-amber-700 bg-amber-50 border-amber-200'
                            }`}
                        >
                          {verificationBadgeLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* INSTITUTIONAL EMAIL ADDRESS */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Email Address</label>
                      {timeLefts.email > 0 ? (
                        <span className="text-[10px] font-semibold text-slate-400">Locked ({formatTime(timeLefts.email)})</span>
                      ) : (
                        <button
                          onClick={() => handleOpenModal('email')}
                          className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
                        >
                          Change
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                      <svg className="w-5 h-5 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                        />
                      </svg>
                      <span className="text-sm font-medium text-slate-800">
                        {credentials.email || 'No email registered'}
                      </span>
                      <span
                        className={`ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full border ${isVerifiedAccount
                          ? 'text-green-600 bg-green-50 border-green-200'
                          : 'text-amber-700 bg-amber-50 border-amber-200'
                          }`}
                      >
                        {verificationBadgeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* PAYMONGO GATEWAY & GCASH PAYOUTS */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">PayMongo &amp; GCash Payouts</h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Link a verified GCash payout account to enable online PayMongo checkout for your store.
                      </p>
                    </div>
                    {!paymongoLoading && (
                      <span
                        className={`px-3 py-1 rounded-full border text-xs font-bold ${paymongoStatus?.isPaymongoVerified
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : paymongoStatus?.hasSubAccount
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                          }`}
                      >
                        {paymongoStatus?.isPaymongoVerified
                          ? 'GCash Gateway Active'
                          : paymongoStatus?.hasSubAccount
                            ? 'Pending Admin Approval'
                            : 'Not Linked'}
                      </span>
                    )}
                  </div>

                  {paymongoStatus?.paymongoSubAccountId && (
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                      <span className="font-semibold text-slate-600">Linked Payout Reference</span>
                      <span className="font-mono font-bold text-[#0369A1]">
                        {paymongoStatus.paymongoSubAccountId}
                      </span>
                    </div>
                  )}

                  <form onSubmit={handlePaymongoOnboard} noValidate className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="pm-account-name" className="block text-xs font-bold text-slate-700 mb-1">
                          GCash Account Holder Name <span className="text-red-500" aria-hidden="true">*</span>
                        </label>
                        <input
                          id="pm-account-name"
                          name="accountName"
                          type="text"
                          required
                          minLength={2}
                          value={pmAccountName}
                          aria-invalid={pmAccountNameError ? 'true' : 'false'}
                          aria-describedby={pmAccountNameError ? 'pm-account-name-error' : undefined}
                          onBlur={() => setPmTouched((p) => ({ ...p, accountName: true }))}
                          onChange={(e) => setPmAccountName(e.target.value)}
                          placeholder="e.g. Juan Dela Cruz"
                          className={`w-full px-4 py-2.5 bg-slate-50 border rounded-lg text-sm outline-none focus:ring-2 ${pmAccountNameError
                            ? 'border-red-400 focus:ring-red-400'
                            : 'border-slate-200 focus:ring-[#0369A1]'
                            }`}
                        />
                        {pmAccountNameError && (
                          <p id="pm-account-name-error" className="mt-1 text-xs font-medium text-red-600">
                            {pmAccountNameError}
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="pm-gcash-number" className="block text-xs font-bold text-slate-700 mb-1">
                          GCash Mobile Number <span className="text-red-500" aria-hidden="true">*</span>
                        </label>
                        <input
                          id="pm-gcash-number"
                          name="gcashNumber"
                          type="tel"
                          inputMode="numeric"
                          required
                          maxLength={11}
                          pattern="09\d{9}"
                          value={pmGcashNumber}
                          aria-invalid={pmGcashError ? 'true' : 'false'}
                          aria-describedby={pmGcashError ? 'pm-gcash-error' : 'pm-gcash-help'}
                          onBlur={() => setPmTouched((p) => ({ ...p, gcashNumber: true }))}
                          onChange={(e) => setPmGcashNumber(e.target.value.replace(/\D/g, '').slice(0, 11))}
                          placeholder="09171234567"
                          className={`w-full px-4 py-2.5 bg-slate-50 border rounded-lg text-sm outline-none focus:ring-2 ${pmGcashError
                            ? 'border-red-400 focus:ring-red-400'
                            : 'border-slate-200 focus:ring-[#0369A1]'
                            }`}
                        />
                        <p id="pm-gcash-help" className="mt-1 text-[11px] text-slate-500">
                          Format: 11 digits starting with 09
                        </p>
                        {pmGcashError && (
                          <p id="pm-gcash-error" className="mt-1 text-xs font-medium text-red-600">
                            {pmGcashError}
                          </p>
                        )}
                      </div>
                    </div>

                    {pmSubmitError && (
                      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                        {pmSubmitError}
                      </div>
                    )}

                    <div className="flex justify-end pt-2 border-t border-slate-100">
                      <button
                        type="submit"
                        disabled={paymongoSubmitting}
                        className="px-6 py-2.5 rounded-lg bg-[#0369A1] hover:bg-[#075985] text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-50"
                      >
                        {paymongoSubmitting
                          ? 'Submitting…'
                          : paymongoStatus?.hasSubAccount
                            ? 'Update PayMongo Details'
                            : 'Link PayMongo Payout Account'}
                      </button>
                    </div>
                  </form>
                </div>

              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL FOR PER-FIELD UPDATES */}
      {activeModal && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          style={{ zIndex: Math.max(modalZ, 60 + getModalStackIndex(modalId) * 2) }}
          className="fixed inset-0 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isVerifying) handleCloseModal();
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain modal-spring">
            <div className="p-6">
              <h3 className="text-xl font-bold text-slate-900 mb-2">
                Change{' '}
                {activeModal === 'name'
                  ? brand.entityNameLabel
                  : activeModal === 'location'
                    ? 'Campus Location'
                    : activeModal === 'bio'
                      ? 'Short Bio'
                      : activeModal === 'contact'
                        ? 'Contact Number'
                        : 'Email Address'}
              </h3>
              <p className="text-sm text-slate-500 mb-6">
                {activeModal === 'location' || activeModal === 'bio'
                  ? 'Modifying your store info will set your store profile to Pending until verified by an administrator.'
                  : activeModal === 'email' || activeModal === 'contact'
                    ? 'Modifying this credential starts a 7-day cooldown before you can change it again.'
                    : 'Modifying your store name starts a 7-day cooldown and submits your store profile for administrator verification.'}
              </p>

              <form onSubmit={handleConfirmChange}>
                <div className="mb-6">
                  <label className="block text-xs font-bold text-slate-900 mb-2">
                    New{' '}
                    {activeModal === 'name'
                      ? `${brand.entityNameLabel} (Min 3 characters)`
                      : activeModal === 'location'
                        ? 'Campus Location'
                        : activeModal === 'bio'
                          ? 'Short Bio (Min 10 characters)'
                          : activeModal === 'contact'
                            ? 'Contact Number (09XXXXXXXXX)'
                            : 'Email Address'}
                  </label>

                  {activeModal === 'bio' ? (
                    <textarea
                      required
                      value={modalInput}
                      onChange={(e) => {
                        setModalInput(e.target.value);
                        if (e.target.value.trim().length < 10) {
                          setModalError('Short bio must be at least 10 characters.');
                        } else {
                          setModalError('');
                        }
                      }}
                      rows="3"
                      placeholder={brand.bioPlaceholder}
                      className={`w-full px-4 py-2.5 bg-slate-50 border rounded-lg text-sm focus:ring-2 outline-none resize-none ${modalError ? 'border-red-400 focus:ring-red-400' : 'border-slate-300 focus:ring-[#0284C7]'
                        }`}
                    />
                  ) : activeModal === 'contact' ? (
                    <input
                      type="tel"
                      inputMode="numeric"
                      required
                      maxLength={11}
                      value={modalInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setModalInput(val);
                        setModalError(validateContact(val));
                      }}
                      placeholder="09XXXXXXXXX"
                      className={`w-full px-4 py-2.5 bg-slate-50 border rounded-lg text-sm focus:ring-2 outline-none ${modalError ? 'border-red-400 focus:ring-red-400' : 'border-slate-300 focus:ring-[#0284C7]'
                        }`}
                    />
                  ) : (
                    <input
                      type={activeModal === 'email' ? 'email' : 'text'}
                      required
                      value={modalInput}
                      onChange={(e) => {
                        setModalInput(e.target.value);
                        setModalError('');
                      }}
                      placeholder={`Enter new ${activeModal === 'name'
                        ? brand.entityNameLower
                        : activeModal === 'location'
                          ? 'campus location'
                          : 'email address'
                        }`}
                      className={`w-full px-4 py-2.5 bg-slate-50 border rounded-lg text-sm focus:ring-2 outline-none ${modalError ? 'border-red-400 focus:ring-red-400' : 'border-slate-300 focus:ring-[#0284C7]'
                        }`}
                    />
                  )}

                  {/* INLINE ERROR MESSAGE IN MODAL */}
                  {modalError && (
                    <p className="text-xs text-red-500 font-semibold mt-2 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <span>{modalError}</span>
                    </p>
                  )}
                </div>

                <div className="flex gap-3 justify-end pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    disabled={isVerifying}
                    className="px-5 py-2.5 rounded-lg text-slate-600 font-semibold text-xs hover:bg-slate-100 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifying || !!modalError}
                    className={`px-5 py-2.5 rounded-lg text-white font-semibold text-xs transition-colors ${isVerifying || !!modalError
                      ? 'bg-slate-300 cursor-not-allowed'
                      : 'bg-[#0284C7] hover:bg-[#0369A1]'
                      }`}
                  >
                    {isVerifying ? 'Saving...' : 'Confirm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
