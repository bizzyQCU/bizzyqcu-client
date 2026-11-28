import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthShowcase } from '../components';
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
import { getWebAuthnErrorMessage, isWebAuthnSupported } from '../../../lib/webauthn';
import { useAuth } from '../../../hooks/useAuth';
import apiClient, { AUTH_TOKEN_KEY, getErrorMessage } from '../../../lib/api-client';
import {
  LOGIN_PORTALS,
  hasDefinitivePortalMismatch,
  resolveSessionUser,
  validateLoginPortal,
} from '../utils/loginPortalGuard.js';
import { sanitizeQcuId } from '../../../lib/sanitize.js';
import { validateQcuId, validatePassword } from '../../../lib/validation.js';
import { getSharedQcuIdDraft, setSharedQcuIdDraft, clearSharedQcuIdDraft } from '../../../hooks/useFormDraft.js';
import { useToast } from '../../../components/toast';

const OTP_TTL_SECONDS = 5 * 60;
const RESEND_COOLDOWN_SECONDS = 60;

const submitBtn = (done) =>
  `w-full py-2.5 rounded-xl font-extrabold text-sm sm:text-base transition-all duration-200 flex items-center justify-center gap-2 active:scale-[0.98] disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200 ${
    done
      ? 'bg-emerald-600 dark:bg-emerald-500 text-white shadow-sm'
      : 'bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 shadow-sm disabled:opacity-60'
  }`;

const formatClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Where to send the user after a successful sign-in. */
function destinationFor(user, from) {
  if (user?.role === 'ADMIN') return '/admin';
  if (user?.verificationStatus !== 'VERIFIED') return '/account';
  if (from && from !== '/login' && !from.startsWith('/admin')) return from;
  return '/marketplace';
}

function QcuIdInput({ id, value, error, onChange, disabled, inputRef }) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200" htmlFor={id}>
        <Icon name="badge" className="text-[16px] text-[#0284C7] dark:text-amber-400" />
        <span>QCU ID Number</span>
        <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span>
      </label>
      <div className="relative mt-1">
        <Icon name="account_circle" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-[20px] pointer-events-none" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="numeric"
          maxLength={7}
          required
          autoComplete="username webauthn"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(sanitizeQcuId(e.target.value))}
          placeholder="e.g. 24-0001"
          className={`${inputBase} ${error ? 'border-rose-400 dark:border-red-400/70' : 'border-slate-200 dark:border-white/10'} pl-11 pr-4`}
        />
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 text-[11px] text-rose-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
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
    const check = validateLoginPortal(resolvedUser, LOGIN_PORTALS.BUYER);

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
    toast.success(`Welcome back, ${resolvedUser?.fullName || 'QCUian'}!`);
    later(() => navigate(destinationFor(resolvedUser, location.state?.from), { replace: true }), 450);
    return true;
  };

  const handleRequestOtp = async (e) => {
    e?.preventDefault();
    setLoginError(null);

    const cleanId = sanitizeQcuId(identifier);
    const idCheck = validateQcuId(cleanId);
    const passCheck = validatePassword(password);
    const nextFieldErrors = {};
    if (!idCheck.valid) nextFieldErrors.identifier = idCheck.error;
    if (!passCheck.valid) nextFieldErrors.password = passCheck.error;

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      const firstErr = nextFieldErrors.identifier || nextFieldErrors.password;
      setLoginError(firstErr);
      toast.error(firstErr);
      return;
    }

    setFieldErrors({});
    setLoginState('loading');
    try {
      const result = await requestPasswordOtp({ qcuIdNumber: cleanId, password });
      if (result?.data?.accessToken || result?.data?.token) {
        await finishLogin(result.data, 'password');
        return;
      }

      const earlyMismatch = hasDefinitivePortalMismatch(result?.data?.user, LOGIN_PORTALS.BUYER);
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
      const result = await verifyPasswordOtp({ qcuIdNumber: sanitizeQcuId(identifier), otp: otp.trim() });
      await finishLogin(result.data, 'password');
    } catch (err) {
      const msg = getErrorMessage(err);
      setLoginError(msg);
      toast.error(msg);
      setLoginState('idle');
    }
  };

  const backToPassword = () => {
    setStep('password');
    setOtp('');
    setOtpNotice(null);
    setOtpExpiresAt(null);
    setLoginError(null);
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
      const session = await loginWithPasskey(cleanId);
      await finishLogin(session, 'passkey');
    } catch (err) {
      setBioState('idle');
      const msg = getWebAuthnErrorMessage(err) || getErrorMessage(err);
      setLoginError(msg);
      toast.error(msg);
    }
  };

  const busy = loginState !== 'idle' || bioState !== 'idle';

  const passwordBtn = {
    idle: { text: 'Continue / Send Code', icon: 'login' },
    loading: { text: 'Checking credentials…', icon: null },
    done: { text: 'Signed in!', icon: 'check_circle' },
  }[loginState] || { text: 'Continue / Send Code', icon: 'login' };

  const otpBtn = {
    idle: { text: 'Verify & Sign In', icon: 'login' },
    loading: { text: 'Signing in…', icon: null },
    done: { text: 'Signed in!', icon: 'check_circle' },
  }[loginState];

  return (
    <main id="main-content" className="flex-1 min-h-0 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-20 pb-2 lg:py-4 grid lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] gap-8 lg:gap-16 items-center">
      <AuthShowcase />

      <section className="w-full max-w-[420px] mx-auto lg:mx-0 lg:justify-self-end" aria-labelledby="login-title">
        <AuthCard>
          <div className="text-center mb-3.5">
            <div className="mx-auto mb-2 w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-[#0284C7] dark:bg-amber-400/15 dark:border-amber-400/30 dark:text-amber-300 flex items-center justify-center">
              <Icon name="storefront" className="text-[20px]" />
            </div>
            <h1 id="login-title" className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Welcome back
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Sign in with your Buyer or Admin account
            </p>
          </div>

          {!isAdmin && <AuthModeTabs active="login" loginTo="/login" signupTo="/signup" />}

          {loginError && <Alert tone="error" className="mb-3">{loginError}</Alert>}

          {step === 'password' ? (
            <form className="space-y-3" onSubmit={handleRequestOtp} noValidate>
              <QcuIdInput
                id="login-identifier"
                value={identifier}
                error={fieldErrors.identifier}
                onChange={(val) => {
                  setIdentifier(val);
                  if (fieldErrors.identifier) setFieldErrors((p) => ({ ...p, identifier: undefined }));
                }}
                disabled={busy}
                inputRef={idInputRef}
              />

              <div>
                <label className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200" htmlFor="login-password">
                  <Icon name="lock" className="text-[16px] text-[#0284C7] dark:text-amber-400" />
                  <span>Password</span>
                  <span className="text-red-500 dark:text-red-400" aria-hidden="true">*</span>
                </label>
                <div className="relative mt-1">
                  <Icon name="lock" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 text-[20px] pointer-events-none" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="current-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    value={password}
                    disabled={busy}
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
                <span>We&apos;ll email a 6-digit code to confirm it&apos;s you.</span>
              </p>

              <button type="submit" disabled={busy} className={submitBtn(loginState === 'done')}>
                <span>{passwordBtn.text}</span>
                {loginState === 'loading' ? <Spinner /> : passwordBtn.icon && <Icon name={passwordBtn.icon} className="text-[20px]" />}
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
                  <label className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-200" htmlFor="login-otp">
                    <Icon name="pin" className="text-[16px] text-[#0284C7] dark:text-amber-400" />
                    <span>6-Digit Code</span>
                  </label>
                  <span
                    className={`text-xs font-semibold tabular-nums ${otpExpired ? 'text-rose-600 dark:text-red-400' : otpSecondsLeft <= 60 ? 'text-amber-600 dark:text-orange-300' : 'text-slate-500 dark:text-slate-400'}`}
                    aria-live="polite"
                  >
                    {otpExpired ? 'Code expired' : `Expires in ${formatClock(otpSecondsLeft)}`}
                  </span>
                </div>
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  autoFocus
                  value={otp}
                  disabled={loginState !== 'idle'}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className={`${inputBase} border-slate-200 dark:border-white/10 mt-1.5 px-4 text-center tracking-[0.6em] text-xl font-mono`}
                />
              </div>

              <button
                type="submit"
                disabled={loginState !== 'idle' || otp.length !== 6 || otpExpired}
                className={submitBtn(loginState === 'done')}
              >
                <span>{otpBtn.text}</span>
                {loginState === 'loading' ? <Spinner /> : otpBtn.icon && <Icon name={otpBtn.icon} className="text-[20px]" />}
              </button>

              <div className="flex items-center justify-between pt-1">
                <button type="button" onClick={backToPassword} disabled={loginState !== 'idle'} className="text-xs text-slate-500 hover:text-[#0369A1] dark:text-slate-400 dark:hover:text-white disabled:opacity-50">
                  ← Use a different account
                </button>
                <button
                  type="button"
                  onClick={handleRequestOtp}
                  disabled={loginState !== 'idle' || resendSecondsLeft > 0}
                  className="text-xs font-semibold text-[#0369A1] hover:text-[#0284C7] dark:text-amber-300 dark:hover:text-amber-200 hover:underline disabled:text-slate-400 dark:disabled:text-slate-500 disabled:no-underline disabled:cursor-not-allowed"
                >
                  {resendSecondsLeft > 0 ? `Resend code in ${resendSecondsLeft}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}

          {!isAdmin && (
            <div className="mt-3.5 pt-3 border-t border-slate-200 dark:border-white/10 text-center">
              <Link
                to="/seller-login-form"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide px-4 py-1.5 rounded-full bg-sky-50 text-[#0369A1] hover:bg-[#8ACFF8]/25 hover:text-[#0284C7] border border-[#8ACFF8] dark:bg-amber-400/10 dark:text-amber-300 dark:hover:bg-amber-400/20 dark:hover:text-amber-200 dark:border-amber-400/25 transition-colors"
              >
                <Icon name="storefront" className="text-[16px]" />
                <span>Want to sell? Seller Portal</span>
              </Link>
            </div>
          )}
        </AuthCard>

        <TrustBadges />
      </section>
    </main>
  );
}
