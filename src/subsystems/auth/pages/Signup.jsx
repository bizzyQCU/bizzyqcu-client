import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { registerUser } from '../api';
import { uploadVerificationImage } from '../upload';
import { AuthShowcase } from '../components';
import {
  Alert,
  AuthCard,
  AuthModeTabs,
  Field,
  fieldBorder,
  Icon,
  inputBase,
  PasswordToggle,
  primaryButton,
  Spinner,
  TrustBadges,
  VerificationBadge,
} from '../components/AuthUI.jsx';
import ImageDropzone from '../components/ImageDropzone.jsx';
import CameraCapture from '../components/CameraCapture.jsx';
import PasskeySetup from '../components/PasskeySetup.jsx';
import { EulaConsentField, EulaModal } from '../components/EulaModal.jsx';
import { RegistrationOtpStep, useRegistrationOtp } from '../components/RegistrationOtpStep.jsx';
import { MEMBER_TYPES, MIN_PASSWORD_LENGTH } from '../../../lib/constants';
import { isWebAuthnSupported } from '../../../lib/webauthn';
import { sanitizeQcuId } from '../../../lib/sanitize.js';
import { validateQcuId, validateEmail, validateFullName, validatePassword } from '../../../lib/validation.js';
import { useFormDraft } from '../../../hooks/useFormDraft.js';
import { useToast } from '../../../components/toast';

const SERVER_FIELD_MAP = {
  qcuIdPhotoUrl: 'idPhoto',
  liveSelfieUrl: 'selfie',
};

const SUBMIT_TEXT = {
  idle: 'Continue & Verify Email',
  requesting_otp: 'Sending verification code…',
  verifying_otp: 'Verifying email…',
  uploading: 'Uploading photos…',
  submitting: 'Creating account…',
};

const DRAFT_KEYS = ['fullName', 'qcuIdNumber', 'email'];

export default function Signup() {
  const navigate = useNavigate();
  const toast = useToast();
  const otpFlow = useRegistrationOtp(SERVER_FIELD_MAP);

  const [draft, setDraft, clearDraft] = useFormDraft(
    'bizzyqcu_buyer_signup_draft',
    { fullName: '', qcuIdNumber: '', email: '' },
    DRAFT_KEYS
  );
  const [passwords, setPasswords] = useState({ password: '', confirmPassword: '' });
  const [usePassword, setUsePassword] = useState(true);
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
  const passkeyCapable = isWebAuthnSupported();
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
      if (passwords.confirmPassword !== passwords.password) next.confirmPassword = 'Passwords do not match';
    }
    if (!idPhoto) next.idPhoto = 'Please upload a photo of your QCU Student ID';
    if (!selfie) next.selfie = 'Please take a live selfie';
    if (requireEula && !eulaAccepted) {
      next.eula = 'Please read and agree to the BizzyQCU End-User License Agreement to continue.';
    }
    return next;
  };

  const completeRegistration = async (emailVerificationToken) => {
    const qcuIdNumber = sanitizeQcuId(draft.qcuIdNumber);
    setStatus('uploading');
    const [qcuIdPhotoUrl, liveSelfieUrl] = await Promise.all([
      uploadVerificationImage(idPhoto, { tag: 'qcu-id', qcuIdNumber }),
      uploadVerificationImage(selfie, { tag: 'selfie', qcuIdNumber }),
    ]);

    setStatus('submitting');
    const result = await registerUser({
      qcuIdNumber,
      email: draft.email.trim(),
      emailVerificationToken,
      fullName: draft.fullName.trim(),
      memberType: MEMBER_TYPES.STUDENT,
      qcuIdPhotoUrl,
      liveSelfieUrl,
      ...(usePassword ? { password: passwords.password } : {}),
    });
    clearDraft();
    toast.success('Account created! Your verification is now queued for admin review.');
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
      toast.error('Please complete all required fields before proceeding.');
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
    try {
      await otpFlow.handleOtpSubmit({
        email: draft.email,
        completeRegistration,
        setErrors,
        setStatus,
      });
    } catch (err) {
      toast.error(err?.message || 'Verification failed.');
    }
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
    return (
      <main id="main-content" className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-2 lg:py-4 grid lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] gap-8 lg:gap-16 items-center">
        <AuthShowcase />
        <section className="w-full max-w-[480px] mx-auto lg:mx-0 lg:justify-self-end" aria-labelledby="signup-done-title">
          <AuthCard>
            <div className="text-center space-y-3">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-400 flex items-center justify-center">
                <Icon name="how_to_reg" className="text-3xl" />
              </div>
              <h1 id="signup-done-title" className="text-2xl font-extrabold text-slate-900 dark:text-white">
                Registration submitted
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                An administrator will review your QCU ID and live selfie. You&apos;ll get full marketplace access once your account is verified.
              </p>
            </div>

            <dl className="mt-5 rounded-2xl bg-[#F8FAFC] border border-slate-200 divide-y divide-slate-200 dark:bg-white/[0.03] dark:border-white/10 dark:divide-white/5 text-sm">
              {[
                ['Name', registered.fullName],
                ['QCU ID', registered.qcuIdNumber],
                ['Email', registered.email],
                ['Role', `${registered.memberType} · ${registered.role}`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                  <dd className="text-slate-900 dark:text-white font-medium truncate">{v}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <dt className="text-slate-500 dark:text-slate-400">Status</dt>
                <dd>
                  <VerificationBadge status={registered.verificationStatus} />
                </dd>
              </div>
            </dl>

            <div className="mt-5 pt-5 border-t border-slate-200 dark:border-white/10 space-y-3">
              {needsPasskey && passkeyCapable && (
                <Alert tone="warning">
                  You didn&apos;t set a password, so a passkey is the only way to sign in. Create one now on this device.
                </Alert>
              )}
              {needsPasskey && !passkeyCapable && (
                <Alert tone="error">
                  This browser can&apos;t create passkeys and you didn&apos;t set a password. Open this page on a passkey-capable device, or register again with a password.
                </Alert>
              )}
              <PasskeySetup userId={registered.id} onRegistered={() => setPasskeyAdded(true)} />
            </div>

            <div className="mt-auto pt-5">
              <button
                type="button"
                onClick={() => navigate('/login', { state: { qcuIdNumber: registered.qcuIdNumber } })}
                disabled={needsPasskey && passkeyCapable}
                className={primaryButton}
              >
                <span>{needsPasskey && passkeyCapable ? 'Create a passkey to continue' : 'Proceed to Log In'}</span>
                <Icon name="arrow_forward" className="text-[20px]" />
              </button>
            </div>
          </AuthCard>

          <TrustBadges />
        </section>
      </main>
    );
  }

  const signupInput = `${inputBase} !py-1.5`;

  return (
    <main id="main-content" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-6 lg:py-4 grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
      <AuthShowcase />

      <section className="w-full max-w-[540px] mx-auto lg:mx-0 lg:justify-self-end" aria-labelledby="signup-title">
        <AuthCard
          className="!p-5 sm:!px-6 sm:!py-5"
          onClose={() => navigate('/login')}
          closeLabel="Close and return to login"
        >
          <div className="text-center mb-2.5 px-4">
            <h1 id="signup-title" className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Create your QCU account
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              Verified QCU students only — reviewed by an administrator.
            </p>
          </div>

          <AuthModeTabs active="signup" loginTo="/login" signupTo="/signup" className="mb-3" />

          {otpFlow.step === 'otp' ? (
            <RegistrationOtpStep
              id="signup-otp"
              email={draft.email}
              otp={otpFlow.otp}
              onOtpChange={otpFlow.setOtp}
              notice={otpFlow.otpNotice}
              secondsLeft={otpFlow.otpSecondsLeft}
              resendSecondsLeft={otpFlow.resendSecondsLeft}
              busy={busy}
              error={otpFlow.formError}
              submitLabel="Verify & Create Account"
              busyLabel={SUBMIT_TEXT[status]}
              onSubmit={handleVerifyAndSubmit}
              onResend={handleResendOtp}
              onBack={otpFlow.backToForm}
            />
          ) : (
            <form className="space-y-2.5" onSubmit={handleSubmit} noValidate>
              {otpFlow.formError && <Alert tone="error">{otpFlow.formError}</Alert>}

              <Field id="signup-full-name" label="Full Name" icon="person" error={errors.fullName}>
                <input
                  id="signup-full-name"
                  type="text"
                  autoComplete="name"
                  value={draft.fullName}
                  onChange={updateDraft('fullName')}
                  disabled={busy}
                  placeholder="As printed on your QCU ID"
                  className={`${signupInput} ${fieldBorder(errors.fullName)} pl-10 pr-3.5`}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <Field id="signup-qcu-id" label="QCU ID Number" icon="badge" error={errors.qcuIdNumber}>
                  <input
                    id="signup-qcu-id"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    maxLength={7}
                    value={draft.qcuIdNumber}
                    onChange={updateDraft('qcuIdNumber')}
                    disabled={busy}
                    placeholder="e.g. 24-0001"
                    className={`${signupInput} ${fieldBorder(errors.qcuIdNumber)} pl-10 pr-3.5`}
                  />
                </Field>

                <Field id="signup-email" label="Email Address" icon="mail" error={errors.email}>
                  <input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    value={draft.email}
                    onChange={updateDraft('email')}
                    disabled={busy}
                    placeholder="you@qcu.edu.ph"
                    className={`${signupInput} ${fieldBorder(errors.email)} pl-10 pr-3.5`}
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
                      id="signup-password"
                      label="Password"
                      icon="lock"
                      error={errors.password}
                      rightSlot={<PasswordToggle visible={showPass} onToggle={() => setShowPass((s) => !s)} />}
                    >
                      <input
                        id="signup-password"
                        type={showPass ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={passwords.password}
                        onChange={updatePassword('password')}
                        disabled={busy}
                        placeholder="Create a password"
                        className={`${signupInput} ${fieldBorder(errors.password)} pl-10 pr-9`}
                      />
                    </Field>

                    <Field
                      id="signup-confirm-password"
                      label="Confirm Password"
                      icon="lock"
                      error={errors.confirmPassword}
                      rightSlot={<PasswordToggle visible={showConfirm} onToggle={() => setShowConfirm((s) => !s)} />}
                    >
                      <input
                        id="signup-confirm-password"
                        type={showConfirm ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={passwords.confirmPassword}
                        onChange={updatePassword('confirmPassword')}
                        disabled={busy}
                        placeholder="Re-enter password"
                        className={`${signupInput} ${fieldBorder(errors.confirmPassword)} pl-10 pr-9`}
                      />
                    </Field>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                <ImageDropzone
                  id="signup-qcu-id-photo"
                  label="QCU Student ID Photo"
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
                  id="signup-selfie"
                  label="Live Selfie Capture"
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
                id="buyer-eula"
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
                    ? 'Submit for Verification'
                    : SUBMIT_TEXT[status]}
                </span>
                {busy && <Spinner />}
              </button>
            </form>
          )}

          <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-white/10 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Already have an account?{' '}
              <Link className="text-[#0369A1] hover:text-[#0284C7] dark:text-amber-300 dark:hover:text-amber-200 font-bold hover:underline" to="/login">
                Log in
              </Link>
            </p>
          </div>
        </AuthCard>

        <TrustBadges />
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
