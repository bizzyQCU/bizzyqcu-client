import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SellerShowcase from './SellerShowcase.jsx';
import { registerUser } from '../api';
import { uploadVerificationImage } from '../upload';
import {
  Alert,
  AuthCard,
  Field,
  fieldBorder,
  Icon,
  inputBase,
  PasswordToggle,
  primaryButton,
  Spinner,
  TrustBadges,
  VerificationBadge,
} from './AuthUI.jsx';
import ImageDropzone from './ImageDropzone.jsx';
import CameraCapture from './CameraCapture.jsx';
import PasskeySetup from './PasskeySetup.jsx';
import { EulaConsentField, EulaModal } from './EulaModal.jsx';
import { RegistrationOtpStep, useRegistrationOtp } from './RegistrationOtpStep.jsx';
import { MEMBER_TYPES, MIN_PASSWORD_LENGTH } from '../../../lib/constants';
import { isWebAuthnSupported } from '../../../lib/webauthn';
import { sanitizeQcuId } from '../../../lib/sanitize.js';
import { validateQcuId, validateEmail, validateFullName, validatePassword } from '../../../lib/validation.js';
import { useFormDraft } from '../../../hooks/useFormDraft.js';
import { useToast } from '../../../components/toast';

export { fieldBorder, Icon, PasswordToggle };
export const sellerInputBase = inputBase;

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: 'Student Enterprise (BSE / OJT)',
  INDEPENDENT_SELLER: 'Independent Student Seller',
  RECOGNIZED_ORGANIZATION: 'Recognized Student Organization',
};

const SERVER_FIELD_MAP = {
  qcuIdPhotoUrl: 'idPhoto',
  liveSelfieUrl: 'selfie',
  supportingDocumentUrl: 'endorsementDoc',
};

const SUBMIT_TEXT = {
  idle: 'Continue & Verify Email',
  requesting_otp: 'Sending verification code…',
  verifying_otp: 'Verifying email…',
  uploading: 'Uploading verification documents…',
  submitting: 'Submitting seller application…',
};

const DRAFT_KEYS = ['fullName', 'qcuIdNumber', 'email'];

export function SellerRegistrationForm({
  portalKey,
  sellerType,
  badge,
  titlePrefix,
  titleHighlight,
  titleSuffix = '',
  subtitle,
  fullNameLabel = 'Student Full Name',
  fullNamePlaceholder = 'As printed on your QCU ID',
  qcuIdLabel = 'Student QCU ID Number',
  emailLabel = 'QCU Email Address',
  emailPlaceholder = 'you@qcu.edu.ph',
  endorsementLabel,
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const passkeyCapable = isWebAuthnSupported();
  const otpFlow = useRegistrationOtp(SERVER_FIELD_MAP);

  const [draft, setDraft, clearDraft] = useFormDraft(
    `bizzyqcu_seller_signup_draft_${portalKey || 'default'}`,
    { fullName: '', qcuIdNumber: '', email: '' },
    DRAFT_KEYS
  );
  const [passwords, setPasswords] = useState({ password: '', confirmPassword: '' });
  const [usePassword, setUsePassword] = useState(true);
  const [endorsementDoc, setEndorsementDoc] = useState(null);
  const [idPhoto, setIdPhoto] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [status, setStatus] = useState('idle');
  const [errors, setErrors] = useState({});
  const [registered, setRegistered] = useState(null);
  const [passkeyAdded, setPasskeyAdded] = useState(false);
  const [eulaAccepted, setEulaAccepted] = useState(false);
  const [eulaModalOpen, setEulaModalOpen] = useState(false);

  const busy = status !== 'idle';
  const emailAlreadyVerified = Boolean(otpFlow.getVerifiedEmailToken(draft.email));

  const clearError = (key) => setErrors((prev) => ({ ...prev, [key]: undefined }));

  const updateDraft = (key) => (e) => {
    const val = key === 'qcuIdNumber' ? sanitizeQcuId(e.target.value) : e.target.value;
    setDraft((f) => ({ ...f, [key]: val }));
    clearError(key);
  };

  const updatePassword = (key) => (e) => {
    setPasswords((p) => ({ ...p, [key]: e.target.value }));
    clearError(key);
  };

  const validateDetails = ({ requireEula = true } = {}) => {
    const next = {};
    const nameCheck = validateFullName(draft.fullName);
    if (!nameCheck.valid) next.fullName = nameCheck.error;

    const idCheck = validateQcuId(draft.qcuIdNumber);
    if (!idCheck.valid) next.qcuIdNumber = idCheck.error;

    const emailCheck = validateEmail(draft.email);
    if (!emailCheck.valid) next.email = emailCheck.error;

    if (usePassword) {
      const passCheck = validatePassword(passwords.password, MIN_PASSWORD_LENGTH);
      if (!passCheck.valid) next.password = passCheck.error;
      if (passwords.confirmPassword !== passwords.password) {
        next.confirmPassword = 'Passwords do not match';
      }
    }
    if (!endorsementDoc) next.endorsementDoc = `${endorsementLabel} is required`;
    if (!idPhoto) next.idPhoto = 'Please upload a photo of your QCU ID';
    if (!selfie) next.selfie = 'Please take a live selfie with your camera';
    if (requireEula && !eulaAccepted) {
      next.eula = 'Please read and agree to the BizzyQCU End-User License Agreement to continue.';
    }
    return next;
  };

  const completeRegistration = async (emailVerificationToken) => {
    const qcuIdNumber = sanitizeQcuId(draft.qcuIdNumber);
    setStatus('uploading');
    const [supportingDocumentUrl, qcuIdPhotoUrl, liveSelfieUrl] = await Promise.all([
      uploadVerificationImage(endorsementDoc, { documentType: 'SELLER_ENDORSEMENT', qcuIdNumber }),
      uploadVerificationImage(idPhoto, { documentType: 'QCU_ID', qcuIdNumber }),
      uploadVerificationImage(selfie, { documentType: 'LIVE_SELFIE', qcuIdNumber }),
    ]);

    setStatus('submitting');
    const result = await registerUser({
      qcuIdNumber,
      email: draft.email.trim(),
      emailVerificationToken,
      fullName: draft.fullName.trim(),
      memberType: MEMBER_TYPES.STUDENT,
      role: 'SELLER',
      sellerType,
      supportingDocumentUrl,
      qcuIdPhotoUrl,
      liveSelfieUrl,
      ...(usePassword ? { password: passwords.password } : {}),
    });
    clearDraft();
    toast.success('Seller application submitted for admin review!');
    setRegistered(result.data);
  };

  const submitAfterDetails = async ({ skipEula = false } = {}) => {
    await otpFlow.handleFormSubmit({
      email: draft.email,
      qcuIdNumber: draft.qcuIdNumber,
      validate: () => validateDetails({ requireEula: !skipEula }),
      completeRegistration,
      setErrors,
      setStatus,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const detailErrors = validateDetails({ requireEula: false });
    if (Object.keys(detailErrors).length > 0) {
      setErrors(detailErrors);
      toast.error('Please complete all required seller details and documents.');
      return undefined;
    }

    if (!eulaAccepted) {
      setErrors({});
      setEulaModalOpen(true);
      return undefined;
    }

    return submitAfterDetails({ skipEula: false });
  };

  const handleConfirmEula = () => {
    setEulaAccepted(true);
    clearError('eula');
    setEulaModalOpen(false);
    submitAfterDetails({ skipEula: true });
  };

  const handleVerifyAndSubmit = async (e) => {
    e.preventDefault();
    await otpFlow.handleOtpSubmit({
      email: draft.email,
      completeRegistration,
      setErrors,
      setStatus,
    });
  };

  const handleResendOtp = async () => {
    await otpFlow.handleResendOtp({
      email: draft.email,
      qcuIdNumber: draft.qcuIdNumber,
      setStatus,
    });
    toast.info('A new verification code was sent to your email.');
  };

  if (registered) {
    const needsPasskey = !usePassword && !passkeyAdded;
    const sellerStatus = registered.sellerProfile?.verificationStatus || 'PENDING';

    return (
      <main id="main-content" className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-2 lg:py-4 grid lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] gap-8 lg:gap-16 items-center">
        <SellerShowcase badge={badge} />
        <section className="w-full max-w-[490px] mx-auto lg:mx-0 lg:justify-self-end" aria-labelledby="seller-done-title">
          <AuthCard className="border-[#8ACFF8]/70 dark:border-amber-400/20">
            <div className="space-y-4">
              <div className="text-center space-y-2.5">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-400 flex items-center justify-center">
                  <Icon name="storefront" className="text-3xl" />
                </div>
                <h1 id="seller-done-title" className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  Seller Application Submitted
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  An administrator will verify your QCU ID, live selfie, and seller endorsement document. Once approved, you can create and manage your campus store.
                </p>
              </div>

              <dl className="rounded-2xl bg-[#F8FAFC] border border-slate-200 divide-y divide-slate-200 dark:bg-white/[0.03] dark:border-white/10 dark:divide-white/5 text-sm">
                {[
                  ['Full Name', registered.fullName],
                  ['QCU ID', registered.qcuIdNumber],
                  ['Email', registered.email],
                  ['Seller Type', SELLER_TYPE_LABELS[sellerType] || sellerType],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                    <dd className="text-slate-900 dark:text-white font-medium truncate">{v}</dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">QCU Identity Status</dt>
                  <dd>
                    <VerificationBadge status={registered.verificationStatus} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">Seller Profile Status</dt>
                  <dd>
                    <VerificationBadge status={sellerStatus} />
                  </dd>
                </div>
              </dl>

              <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                {needsPasskey && passkeyCapable && (
                  <Alert tone="warning">
                    You didn&apos;t set a password, so a passkey is required to sign in. Register one on this device now.
                  </Alert>
                )}
                <PasskeySetup userId={registered.id} onRegistered={() => setPasskeyAdded(true)} />
              </div>
            </div>

            <div className="mt-auto pt-4">
              <button
                type="button"
                disabled={needsPasskey && passkeyCapable}
                onClick={() =>
                  navigate(`/seller-login-form?type=${portalKey}`, {
                    state: { qcuIdNumber: registered.qcuIdNumber },
                  })
                }
                className={primaryButton}
              >
                <span>{needsPasskey && passkeyCapable ? 'Create a passkey to continue' : 'Proceed to Seller Log In'}</span>
                <Icon name="arrow_forward" className="text-[20px]" />
              </button>
            </div>
          </AuthCard>

          <TrustBadges items={['Official QCU Seller Portal', 'WebAuthn FIDO2 Protected']} />
        </section>
      </main>
    );
  }

  const sellerSignupInput = `${inputBase} !py-1.5`;

  return (
    <main id="main-content" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-6 lg:py-4 grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
      <SellerShowcase badge={badge} />

      <section className="w-full max-w-[580px] mx-auto lg:mx-0 lg:justify-self-end">
        <AuthCard
          className="border-[#8ACFF8]/70 dark:border-amber-400/20 !p-5 sm:!px-6 sm:!py-5"
          onClose={() => navigate('/seller-signup')}
          closeLabel="Back to seller portals"
        >
          <div className="text-center mb-3 px-4">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {titlePrefix}{' '}
              <span className="text-[#0284C7] dark:text-amber-400">{titleHighlight}</span>
              {titleSuffix && ` ${titleSuffix}`}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {subtitle || 'Verified QCU students only. Store profile details are set up after seller approval.'}
            </p>
          </div>

          {otpFlow.step === 'otp' ? (
            <RegistrationOtpStep
              id={`${portalKey}-otp`}
              email={draft.email}
              otp={otpFlow.otp}
              onOtpChange={otpFlow.setOtp}
              notice={otpFlow.otpNotice}
              secondsLeft={otpFlow.otpSecondsLeft}
              resendSecondsLeft={otpFlow.resendSecondsLeft}
              busy={busy}
              error={otpFlow.formError}
              submitLabel="Verify & Submit Application"
              busyLabel={SUBMIT_TEXT[status]}
              onSubmit={handleVerifyAndSubmit}
              onResend={handleResendOtp}
              onBack={otpFlow.backToForm}
            />
          ) : (
            <form className="space-y-2.5" onSubmit={handleSubmit} noValidate>
              {otpFlow.formError && <Alert tone="error">{otpFlow.formError}</Alert>}

              <Field id={`${portalKey}-full-name`} label={fullNameLabel} icon="person" error={errors.fullName}>
                <input
                  id={`${portalKey}-full-name`}
                  type="text"
                  autoComplete="name"
                  disabled={busy}
                  value={draft.fullName}
                  onChange={updateDraft('fullName')}
                  placeholder={fullNamePlaceholder}
                  className={`${sellerSignupInput} ${fieldBorder(errors.fullName)} pl-10 pr-3.5`}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <Field
                  id={`${portalKey}-qcu-id`}
                  label={qcuIdLabel}
                  icon="badge"
                  error={errors.qcuIdNumber}
                >
                  <input
                    id={`${portalKey}-qcu-id`}
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    maxLength={7}
                    disabled={busy}
                    value={draft.qcuIdNumber}
                    onChange={updateDraft('qcuIdNumber')}
                    placeholder="e.g. 24-0001"
                    className={`${sellerSignupInput} ${fieldBorder(errors.qcuIdNumber)} pl-10 pr-3.5`}
                  />
                </Field>

                <Field
                  id={`${portalKey}-email`}
                  label={emailLabel}
                  icon="mail"
                  error={errors.email}
                >
                  <input
                    id={`${portalKey}-email`}
                    type="email"
                    autoComplete="email"
                    disabled={busy}
                    value={draft.email}
                    onChange={updateDraft('email')}
                    placeholder={emailPlaceholder}
                    className={`${sellerSignupInput} ${fieldBorder(errors.email)} pl-10 pr-3.5`}
                  />
                </Field>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] dark:border-white/10 dark:bg-white/[0.02] px-3.5 py-2.5 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={usePassword}
                    disabled={busy}
                    onChange={(e) => {
                      setUsePassword(e.target.checked);
                      clearError('password');
                      clearError('confirmPassword');
                    }}
                    className="w-4 h-4 rounded bg-white border-slate-300 text-[#0284C7] focus:ring-[#8ACFF8] focus:ring-offset-white dark:bg-white/5 dark:border-white/20 dark:text-amber-500 dark:focus:ring-amber-400 dark:focus:ring-offset-slate-900 shrink-0"
                  />
                  <span className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                    Set a password
                  </span>
                </label>

                {usePassword && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                    <Field
                      id={`${portalKey}-password`}
                      label="Password"
                      icon="lock"
                      error={errors.password}
                      rightSlot={<PasswordToggle visible={showPass} onToggle={() => setShowPass((s) => !s)} />}
                    >
                      <input
                        id={`${portalKey}-password`}
                        type={showPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        disabled={busy}
                        value={passwords.password}
                        onChange={updatePassword('password')}
                        placeholder="Create a password"
                        className={`${sellerSignupInput} ${fieldBorder(errors.password)} pl-10 pr-9`}
                      />
                    </Field>

                    <Field
                      id={`${portalKey}-confirm-password`}
                      label="Confirm Password"
                      icon="lock"
                      error={errors.confirmPassword}
                      rightSlot={<PasswordToggle visible={showConfirm} onToggle={() => setShowConfirm((s) => !s)} />}
                    >
                      <input
                        id={`${portalKey}-confirm-password`}
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        disabled={busy}
                        value={passwords.confirmPassword}
                        onChange={updatePassword('confirmPassword')}
                        placeholder="Re-enter password"
                        className={`${sellerSignupInput} ${fieldBorder(errors.confirmPassword)} pl-10 pr-9`}
                      />
                    </Field>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-stretch">
                <ImageDropzone
                  id={`${portalKey}-endorsement-file`}
                  label={endorsementLabel}
                  hint="JPG, PNG, PDF"
                  allowPdf
                  file={endorsementDoc}
                  error={errors.endorsementDoc}
                  disabled={busy}
                  onChange={(file) => {
                    setEndorsementDoc(file);
                    clearError('endorsementDoc');
                  }}
                  onError={(msg) => setErrors((prev) => ({ ...prev, endorsementDoc: msg }))}
                />

                <ImageDropzone
                  id={`${portalKey}-qcu-id-file`}
                  label="QCU Student ID"
                  hint="JPG, PNG"
                  file={idPhoto}
                  error={errors.idPhoto}
                  disabled={busy}
                  onChange={(file) => {
                    setIdPhoto(file);
                    clearError('idPhoto');
                  }}
                  onError={(msg) => setErrors((prev) => ({ ...prev, idPhoto: msg }))}
                />

                <CameraCapture
                  id={`${portalKey}-live-selfie`}
                  label="Live Selfie"
                  capture={selfie}
                  error={errors.selfie}
                  disabled={busy}
                  onCapture={(file) => {
                    setSelfie(file);
                    clearError('selfie');
                  }}
                />
              </div>

              <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                <Icon name="shield_lock" className="text-[14px] text-[#0284C7] dark:text-slate-400 shrink-0" />
                <span>Files are protected under RA 10173.</span>
              </p>

              <EulaConsentField
                id={`${portalKey}-eula`}
                accepted={eulaAccepted}
                error={errors.eula}
                disabled={busy}
                onToggle={(val) => {
                  setEulaAccepted(val);
                  if (val) clearError('eula');
                }}
                onOpenModal={() => setEulaModalOpen(true)}
              />

              <button type="submit" disabled={busy} className={`${primaryButton} !py-2`}>
                <span>
                  {status === 'idle' && emailAlreadyVerified
                    ? 'Submit Seller Application'
                    : SUBMIT_TEXT[status]}
                </span>
                {busy && <Spinner />}
              </button>
            </form>
          )}

          <div className="mt-2 pt-2 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Already registered?{' '}
              <Link
                className="text-[#0369A1] hover:text-[#0284C7] dark:text-amber-300 dark:hover:text-amber-200 font-bold hover:underline"
                to={`/seller-login-form?type=${portalKey}`}
              >
                Seller Log In
              </Link>
            </span>
            <Link className="text-slate-500 hover:text-[#0369A1] dark:text-slate-400 dark:hover:text-white text-xs" to="/seller-signup">
              ← Switch seller type
            </Link>
          </div>
        </AuthCard>

        <TrustBadges items={['Official QCU Seller Portal', 'WebAuthn FIDO2 Protected']} />
      </section>

      <EulaModal
        open={eulaModalOpen && !registered}
        accepted={eulaAccepted}
        onToggle={(val) => {
          setEulaAccepted(val);
          if (val) clearError('eula');
        }}
        onClose={() => setEulaModalOpen(false)}
        onConfirm={handleConfirmEula}
      />
    </main>
  );
}
