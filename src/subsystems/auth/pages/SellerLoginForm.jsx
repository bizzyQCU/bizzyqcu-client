import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import SellerShowcase from '../components/SellerShowcase.jsx';
import {
  Alert,
  AuthCard,
  AuthModeTabs,
  Icon,
  inputBase,
  PasskeyOption,
  PasswordToggle,
  Spinner,
  TrustBadges,
} from '../components/AuthUI.jsx';
import { requestPasswordOtp, verifyPasswordOtp, loginWithPasskey } from '../api';
import apiClient, { AUTH_TOKEN_KEY, getErrorMessage } from '../../../lib/api-client';
import { getWebAuthnErrorMessage, isWebAuthnSupported } from '../../../lib/webauthn';
import { useAuth } from '../../../hooks/useAuth';
import { destinationFor } from '../utils/sellerRedirect.js';
import {
  hasDefinitivePortalMismatch,
  resolveSellerLoginPortalKey,
  resolveSessionUser,
  validateLoginPortal,
} from '../utils/loginPortalGuard.js';
import { sanitizeQcuId } from '../../../lib/sanitize.js';
import { validateQcuId, validatePassword } from '../../../lib/validation.js';
import { getSharedQcuIdDraft, setSharedQcuIdDraft, clearSharedQcuIdDraft } from '../../../hooks/useFormDraft.js';
import { useToast } from '../../../components/toast';

export { destinationFor };

const PORTALS = {
  entrepreneur: {
    key: 'entrepreneur',
    shortLabel: 'Enterprise',
    label: 'Student Enterprise',
    badge: 'STUDENT_ENTERPRISE',
    icon: 'school',
    pillCls: 'bg-[#FFD444]/25 text-[#854D0E] border-[#FFD444] dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/35',
  },
  individual: {
    key: 'individual',
    shortLabel: 'Independent',
    label: 'Independent Student Seller',
    badge: 'INDEPENDENT_SELLER',
    icon: 'person',
    pillCls: 'bg-[#8ACFF8]/25 text-[#0369A1] border-[#8ACFF8] dark:bg-sky-400/15 dark:text-sky-300 dark:border-sky-400/35',
  },
  organization: {
    key: 'organization',
    shortLabel: 'Organization',
    label: 'Recognized Organization',
    badge: 'RECOGNIZED_ORGANIZATION',
    icon: 'groups',
    pillCls: 'bg-sky-100 text-[#0284C7] border-[#8ACFF8] dark:bg-purple-400/15 dark:text-purple-300 dark:border-purple-400/35',
  },
};

const OTP_TTL_SECONDS = 5 * 60;
const RESEND_COOLDOWN_SECONDS = 60;

const formatClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function SellerLoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawType = searchParams.get('type');
  const portal = PORTALS[resolveSellerLoginPortalKey(rawType)] || PORTALS.entrepreneur;

  const { login: authLogin, isAdmin } = useAuth();
  const toast = useToast();
  const passkeyCapable = isWebAuthnSupported();

  const [step, setStep] = useState('password');
  const [identifier, setIdentifier] = useState(
    () => sanitizeQcuId(location.state?.qcuIdNumber || getSharedQcuIdDraft() || '')
  );
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginState, setLoginState] = useState('idle');
  const [bioState, setBioState] = useState('idle');
  const [loginError, setLoginError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [otpNotice, setOtpNotice] = useState(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [resendAt, setResendAt] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const idInputRef = useRef(null);
  const timers = useRef([]);

  const later = (fn, ms) => {
    timers.current.push(setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    setSharedQcuIdDraft(identifier);
  }, [identifier]);

  useEffect(() => {
    if (step !== 'otp') return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [step]);

  const otpSecondsLeft = otpExpiresAt ? Math.max(0, Math.ceil((otpExpiresAt - now) / 1000)) : 0;
  const resendSecondsLeft = resendAt ? Math.max(0, Math.ceil((resendAt - now) / 1000)) : 0;
  const otpExpired = step === 'otp' && otpSecondsLeft === 0;

  const finishLogin = async (session, method = 'password') => {
    const authToken = session?.token || session?.accessToken;
    const resolvedUser = await resolveSessionUser(session?.user, authToken, apiClient.get);
    const check = validateLoginPortal(resolvedUser, portal.badge);

    if (!check.allowed) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      setStep('password');
      setOtp('');
      setOtpNotice(null);
      setOtpExpiresAt(null);
      setLoginError(check.message);
      toast.error(check.message);
      setLoginState('idle');
      setBioState('idle');
      return false;
    }

    clearSharedQcuIdDraft();
    authLogin(resolvedUser, authToken);
    if (method === 'passkey') setBioState('done');
    else setLoginState('done');
    toast.success(`Welcome to Seller Portal, ${resolvedUser?.fullName || 'Partner'}!`);
    later(() => navigate(destinationFor(resolvedUser), { replace: true }), 450);
    return true;
  };

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setLoginError(null);

    const cleanId = sanitizeQcuId(identifier);
    const idCheck = validateQcuId(cleanId);
    const passCheck = validatePassword(password);
    const nextErrors = {};
    if (!idCheck.valid) nextErrors.identifier = idCheck.error;
    if (!passCheck.valid) nextErrors.password = passCheck.error;

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstErr = nextErrors.identifier || nextErrors.password;
      setLoginError(firstErr);
      toast.error(firstErr);
      return;
    }

    setFieldErrors({});
    setLoginState('loading');
    try {
      const result = await requestPasswordOtp({
        qcuIdNumber: cleanId,
        password,
        portal: 'seller',
      });
      if (result?.data?.accessToken || result?.data?.token) {
        await finishLogin(result.data, 'password');
        return;
      }

      const earlyMismatch = hasDefinitivePortalMismatch(result?.data?.user, portal.badge);
      if (earlyMismatch.mismatch) {
        setLoginError(earlyMismatch.message);
        toast.error(earlyMismatch.message);
        setLoginState('idle');
        return;
      }

      const sentAt = Date.now();
      const msg = result.message || 'Verification code sent to your registered email.';
      setOtpNotice(msg);
      setOtpExpiresAt(sentAt + OTP_TTL_SECONDS * 1000);
      setResendAt(sentAt + RESEND_COOLDOWN_SECONDS * 1000);
      setNow(sentAt);
      setOtp('');
      setStep('otp');
      setLoginState('idle');
      toast.info(msg);
    } catch (err) {
      const msg = getErrorMessage(err);
      setLoginError(msg);
      toast.error(msg);
      setLoginState('idle');
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setLoginError(null);
    setLoginState('loading');
    try {
      const result = await verifyPasswordOtp({
        qcuIdNumber: sanitizeQcuId(identifier),
        otp: otp.trim(),
        portal: 'seller',
      });
      await finishLogin(result.data, 'password');
    } catch (err) {
      const msg = getErrorMessage(err);
      setLoginError(msg);
      toast.error(msg);
      setLoginState('idle');
    }
  };

  const handlePasskeyLogin = async () => {
    setLoginError(null);
    const cleanId = sanitizeQcuId(identifier);
    const idCheck = validateQcuId(cleanId);
    if (!idCheck.valid) {
      const msg = 'Enter a valid QCU ID Number (YY-NNNN) first to sign in with a passkey.';
      setFieldErrors({ identifier: idCheck.error });
      setLoginError(msg);
      toast.error(msg);
      idInputRef.current?.focus();
      return;
    }
    setFieldErrors({});
    setBioState('scanning');
    try {
      const session = await loginWithPasskey(cleanId, 'seller');
      await finishLogin(session, 'passkey');
    } catch (err) {
      setBioState('idle');
      const msg = getWebAuthnErrorMessage(err) || getErrorMessage(err);
      setLoginError(msg);
      toast.error(msg);
    }
  };

  const busy = loginState !== 'idle' || bioState !== 'idle';

  return (
    <main id="main-content" className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-2 lg:py-4 grid lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] gap-8 lg:gap-16 items-center">
      <SellerShowcase badge={portal.badge} />

      <section className="w-full max-w-[440px] mx-auto lg:mx-0 lg:justify-self-end" aria-labelledby="seller-form-title">
        <AuthCard className="border-[#8ACFF8]/70 dark:border-amber-400/20">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F8FAFC] border border-slate-200 dark:bg-white/[0.03] dark:border-white/10 mb-3" role="group" aria-label="Seller portal category">
            {Object.values(PORTALS).map((p) => {
              const active = p.key === portal.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setLoginError(null);
                    if (step === 'otp') {
                      setStep('password');
                      setOtp('');
                      setOtpNotice(null);
                      setOtpExpiresAt(null);
                    }
                    setSearchParams({ type: p.key }, { replace: true });
                  }}
                  className={`py-1 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400 ${
                    active
                      ? 'bg-[#0284C7] text-white shadow-sm dark:bg-amber-400/20 dark:text-amber-300 dark:border dark:border-amber-400/40'
                      : 'text-slate-600 hover:text-[#0369A1] hover:bg-sky-50 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5'
                  }`}
                >
                  <Icon name={p.icon} className="text-[14px]" />
                  <span className="truncate">{p.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="text-center mb-3">
            <h1 id="seller-form-title" className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Seller Portal Sign In
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
              Sign in with your QCU ID using Password + Email OTP or a registered WebAuthn Passkey.
            </p>
          </div>

          {!isAdmin && (
            <AuthModeTabs
              active="login"
              loginTo={`/seller-login-form?type=${portal.key}`}
              signupTo="/seller-signup"
              className="mb-3"
            />
          )}

          {loginError && (
            <Alert tone="error" className="mb-3">
              {loginError}
            </Alert>
          )}

          {step === 'password' ? (
            <form className="space-y-3" onSubmit={handleRequestOtp} noValidate>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="seller-login-id">
                  <Icon name="badge" className="text-[15px] text-[#0284C7] dark:text-amber-400" />
                  <span>QCU ID Number</span>
                  <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span>
                </label>
                <div className="relative mt-1">
                  <Icon name="account_circle" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-[20px] pointer-events-none" />
                  <input
                    ref={idInputRef}
                    id="seller-login-id"
                    type="text"
                    inputMode="numeric"
                    maxLength={7}
                    required
                    autoComplete="username webauthn"
                    aria-invalid={Boolean(fieldErrors.identifier)}
                    disabled={busy}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(sanitizeQcuId(e.target.value));
                      if (fieldErrors.identifier) setFieldErrors((p) => ({ ...p, identifier: undefined }));
                    }}
                    placeholder="e.g. 24-0001"
                    className={`${inputBase} ${fieldErrors.identifier ? 'border-rose-400 dark:border-red-400/70' : 'border-slate-200 dark:border-white/10'} pl-11 pr-4`}
                  />
                </div>
                {fieldErrors.identifier && (
                  <p role="alert" className="mt-1 text-[11px] text-rose-600 dark:text-red-400">{fieldErrors.identifier}</p>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="seller-login-password">
                  <Icon name="lock" className="text-[15px] text-[#0284C7] dark:text-amber-400" />
                  <span>Password</span>
                  <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span>
                </label>
                <div className="relative mt-1">
                  <Icon name="lock" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-[20px] pointer-events-none" />
                  <input
                    id="seller-login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="current-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    disabled={busy}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
                    }}
                    placeholder="Enter your password"
                    className={`${inputBase} ${fieldErrors.password ? 'border-rose-400 dark:border-red-400/70' : 'border-slate-200 dark:border-white/10'} pl-11 pr-11`}
                  />
                  <PasswordToggle visible={showPassword} onToggle={() => setShowPassword((s) => !s)} />
                </div>
                {fieldErrors.password && (
                  <p role="alert" className="mt-1 text-[11px] text-rose-600 dark:text-red-400">{fieldErrors.password}</p>
                )}
              </div>

              <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Icon name="verified_user" className="text-[15px] text-emerald-600 dark:text-emerald-400" />
                <span>A 6-digit verification code will be sent to your registered QCU email.</span>
              </p>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl font-extrabold text-sm sm:text-base bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 shadow-sm transition-all duration-200 flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
              >
                <span>
                  {loginState === 'done'
                    ? 'Signed in!'
                    : loginState === 'loading'
                      ? 'Verifying credentials…'
                      : 'Continue / Send Code'}
                </span>
                {loginState === 'loading' ? (
                  <Spinner />
                ) : (
                  <Icon name={loginState === 'done' ? 'check_circle' : 'login'} className="text-[18px]" />
                )}
              </button>

              <PasskeyOption
                supported={passkeyCapable}
                state={bioState}
                disabled={busy}
                onTrigger={handlePasskeyLogin}
              />
            </form>
          ) : (
            <form className="space-y-4" onSubmit={handleVerifyOtp}>
              {otpNotice && (
                <Alert tone="info" icon="mark_email_read">
                  {otpNotice}
                  <span className="block text-xs text-[#0369A1]/80 dark:text-amber-200/70 mt-0.5">
                    Signing in as {identifier.trim()}
                  </span>
                </Alert>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200" htmlFor="seller-login-otp">
                    <Icon name="pin" className="text-[16px] text-[#0284C7] dark:text-amber-400" />
                    <span>6-Digit Verification Code</span>
                  </label>
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      otpExpired ? 'text-rose-600 dark:text-red-400' : otpSecondsLeft <= 60 ? 'text-amber-600 dark:text-orange-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                    aria-live="polite"
                  >
                    {otpExpired ? 'Code expired' : `Expires in ${formatClock(otpSecondsLeft)}`}
                  </span>
                </div>
                <input
                  id="seller-login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  autoFocus
                  disabled={loginState !== 'idle'}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className={`${inputBase} border-slate-200 dark:border-white/10 mt-1.5 px-4 text-center tracking-[0.6em] text-xl font-mono`}
                />
              </div>

              <button
                type="submit"
                disabled={loginState !== 'idle' || otp.length !== 6 || otpExpired}
                className={`w-full py-3 rounded-xl font-extrabold text-base transition-all duration-200 flex items-center justify-center gap-2 active:scale-[0.98] disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200 ${
                  loginState === 'done'
                    ? 'bg-emerald-600 dark:bg-emerald-500 text-white'
                    : 'bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 shadow-sm disabled:opacity-60'
                }`}
              >
                <span>
                  {loginState === 'done' ? 'Authenticated!' : loginState === 'loading' ? 'Signing in…' : 'Verify & Sign In'}
                </span>
                {loginState === 'loading' && <Spinner />}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStep('password');
                    setOtp('');
                    setOtpNotice(null);
                    setOtpExpiresAt(null);
                    setLoginError(null);
                  }}
                  className="text-xs text-slate-500 hover:text-[#0369A1] dark:text-slate-400 dark:hover:text-white"
                >
                  ← Back to password
                </button>
                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={loginState !== 'idle' || resendSecondsLeft > 0}
                  className="text-xs font-semibold text-[#0369A1] hover:text-[#0284C7] dark:text-amber-300 dark:hover:text-amber-200 hover:underline disabled:text-slate-400 dark:disabled:text-slate-500 disabled:no-underline"
                >
                  {resendSecondsLeft > 0 ? `Resend code in ${resendSecondsLeft}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-white/10 text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide px-3.5 py-1.5 rounded-full bg-sky-50 text-[#0369A1] hover:bg-[#8ACFF8]/25 hover:text-[#0284C7] border border-[#8ACFF8] dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08] dark:hover:text-white dark:border-white/10 transition-colors"
            >
              <Icon name="shopping_bag" className="text-[14px] text-[#0284C7] dark:text-amber-400" />
              <span>Shopping instead? Buyer Login</span>
            </Link>
          </div>
        </AuthCard>

        <TrustBadges items={['Official QCU Seller Portal', 'WebAuthn FIDO2 Protected']} />
      </section>
    </main>
  );
}
