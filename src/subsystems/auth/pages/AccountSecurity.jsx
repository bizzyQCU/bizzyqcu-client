import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react'
import {
  changePassword,
  deleteDevice,
  getAccountStatus,
  getProfile,
  listDevices,
  listPasskeys,
  resubmitSellerVerification,
  resubmitUserVerification,
  updateDeviceName,
  updateEmail,
} from '../api'
import { uploadVerificationImage } from '../upload'
import ImageDropzone from '../components/ImageDropzone.jsx'
import CameraCapture from '../components/CameraCapture.jsx'
import PasskeySetup from '../components/PasskeySetup.jsx'
import { SkeletonProfile } from '../../../components/Skeleton.jsx'
import { useAuth } from '../../../hooks/useAuth'
import { useToast } from '../../../components/toast'
import { emitLiveSync } from '../../../lib/liveSync'
import ConfirmDialog from '../../orders/components/Dialogs/ConfirmDialog.jsx'
import { getErrorMessage } from '../../../lib/api-client'
import { MIN_PASSWORD_LENGTH, SELLER_TYPES } from '../../../lib/constants'

const SELLER_TYPE_LABELS = {
  STUDENT_ENTERPRISE: 'Student Enterprise (BSE / OJT)',
  RECOGNIZED_ORGANIZATION: 'Recognized Student Organization',
  INDEPENDENT_SELLER: 'Independent Student Seller',
}

const SELLER_DOC_HINTS = {
  STUDENT_ENTERPRISE: 'Upload your OJT / Faculty Endorsement Document (JPG, PNG, or PDF, Max 5MB)',
  INDEPENDENT_SELLER: 'Upload your Proof of Enrollment / COR (JPG, PNG, or PDF, Max 5MB)',
  RECOGNIZED_ORGANIZATION: 'Upload your OSA Recognition Certificate (JPG, PNG, or PDF, Max 5MB)',
}

const TRANSPORT_LABELS = {
  internal: 'This device',
  hybrid: 'Phone / QR',
  usb: 'USB key',
  nfc: 'NFC',
  ble: 'Bluetooth',
  'smart-card': 'Smart card',
  cable: 'Cable',
}

const formatDate = (value) =>
  value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : null

function formatEnumLabel(value, fallback = '—') {
  if (!value) return fallback
  const lower = String(value).toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

function initials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'Q'
  )
}

function getVerificationMeta(status) {
  if (status === 'VERIFIED') {
    return {
      label: 'Verified',
      pillClass:
        'text-emerald-700 bg-emerald-50 border-emerald-200 dark:text-emerald-300 dark:bg-emerald-500/15 dark:border-emerald-400/30',
    }
  }
  if (status === 'REJECTED') {
    return {
      label: 'Action Required',
      pillClass:
        'text-rose-700 bg-rose-50 border-rose-200 dark:text-rose-300 dark:bg-rose-500/15 dark:border-rose-400/30',
    }
  }
  return {
    label: 'Pending',
    pillClass:
      'text-amber-800 bg-amber-50 border-amber-200 dark:text-amber-300 dark:bg-amber-500/15 dark:border-amber-400/30',
  }
}

const BANNER_STYLES = {
  success:
    'bg-green-50 border-green-200 text-green-800 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-200',
  error:
    'bg-red-50 border-red-200 text-red-800 dark:bg-rose-500/15 dark:border-rose-400/30 dark:text-rose-200',
  warning:
    'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/30 dark:text-amber-200',
  info:
    'bg-sky-50 border-sky-200 text-[#0369A1] dark:bg-sky-500/15 dark:border-sky-400/30 dark:text-sky-200',
}

function InlineBanner({ tone = 'info', children, action = null, className = '' }) {
  const isError = tone === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`p-4 rounded-xl border text-sm flex flex-wrap items-center justify-between gap-3 ${BANNER_STYLES[tone] || BANNER_STYLES.info} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        {tone === 'success' ? (
          <CheckCircle2 className="w-5 h-5 text-green-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        ) : tone === 'warning' ? (
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        ) : (
          <AlertCircle
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              isError ? 'text-red-600 dark:text-rose-400' : 'text-[#0284C7] dark:text-sky-400'
            }`}
            aria-hidden="true"
          />
        )}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {action}
    </div>
  )
}

function DeviceRow({ device, isLast, onRename, onDelete }) {
  const [editing, setEditing] = useState(false)
  const [nameInput, setNameInput] = useState(device.deviceName || '')
  const [savingName, setSavingName] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState(null)

  const handleRename = async (e) => {
    e.preventDefault()
    if (!nameInput.trim()) {
      setError('Device name cannot be empty.')
      return
    }
    setSavingName(true)
    setError(null)
    try {
      await onRename(device.id, nameInput.trim())
      setEditing(false)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSavingName(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)
    try {
      await onDelete(device.id)
    } catch (err) {
      setError(getErrorMessage(err))
      setDeleting(false)
      setConfirming(false)
    }
  }

  const synced = device.deviceType === 'multiDevice'

  return (
    <li className="rounded-xl bg-slate-50 border border-slate-200 dark:bg-white/[0.04] dark:border-white/10 p-4">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-200 text-[#0284C7] dark:bg-amber-400/15 dark:border-amber-400/30 dark:text-amber-300 flex items-center justify-center shrink-0">
          {synced ? (
            <Cloud className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Smartphone className="w-5 h-5" aria-hidden="true" />
          )}
        </span>
        <div className="flex-1 min-w-0">
          {editing ? (
            <form onSubmit={handleRename} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                maxLength={100}
                aria-label="New device name"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                disabled={savingName}
                className="flex-1 min-w-[160px] px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 rounded-lg text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0284C7] dark:focus:ring-amber-400"
                autoFocus
              />
              <button
                type="submit"
                disabled={savingName}
                className="px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] text-white dark:bg-amber-400 dark:hover:bg-amber-300 dark:text-slate-950 text-xs font-bold transition-colors disabled:opacity-60"
              >
                {savingName ? 'Saving…' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false)
                  setError(null)
                  setNameInput(device.deviceName || '')
                }}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/60 dark:text-slate-300 dark:hover:bg-white/[0.08] transition-colors"
              >
                Cancel
              </button>
            </form>
          ) : (
            <p className="text-sm font-bold text-slate-800 dark:text-white truncate">
              {device.deviceName || 'Unnamed device'}
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white text-slate-600 border border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/10">
              {synced ? 'Synced passkey' : 'Device-bound'}
            </span>
            {device.backedUp && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30">
                Backed up
              </span>
            )}
            {(device.transports || []).map((t) => (
              <span
                key={t}
                className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white text-slate-500 border border-slate-200 dark:bg-white/[0.06] dark:text-slate-400 dark:border-white/10"
              >
                {TRANSPORT_LABELS[t] || t}
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            Added {formatDate(device.createdAt)} ·{' '}
            {device.lastUsedAt ? `Last used ${formatDate(device.lastUsedAt)}` : 'Never used to sign in'}
          </p>
        </div>
        {!confirming && !editing && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={`Rename device ${device.deviceName || ''}`}
              className="p-2 rounded-lg text-slate-400 hover:text-[#0284C7] hover:bg-sky-50 dark:hover:text-amber-300 dark:hover:bg-amber-400/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Remove device ${device.deviceName || ''}`}
              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-300 dark:hover:bg-rose-500/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title="Remove passkey device?"
        message={`Remove "${device.deviceName || 'Unnamed device'}"?${isLast ? ' This is your only passkey — make sure you have a password set, or you may be locked out.' : ''
          }`}
        confirmLabel={deleting ? 'Removing…' : 'Remove device'}
        tone="danger"
        icon="trash"
        loading={deleting}
        onCancel={() => setConfirming(false)}
        onConfirm={handleDelete}
      />
      {error && <p className="mt-2 text-[11px] font-medium text-rose-600 dark:text-rose-400">{error}</p>}
    </li>
  )
}

function SellerEndorsementForm({
  isResubmit,
  sellerType,
  onSellerTypeChange,
  docFile,
  onDocChange,
  submitting,
  error,
  message,
  onError,
  onSubmit,
}) {
  const selectId = isResubmit ? 'resubmit-seller-type' : 'apply-seller-type'
  const dropzoneId = isResubmit ? 'resubmit-seller-doc' : 'apply-seller-doc'
  const submitLabel = submitting
    ? isResubmit
      ? 'Uploading…'
      : 'Submitting application…'
    : isResubmit
      ? 'Resubmit Seller Endorsement'
      : 'Submit Seller Application'

  return (
    <form
      onSubmit={(e) => onSubmit(e, isResubmit)}
      className={isResubmit ? 'pt-4 border-t border-slate-100 dark:border-white/10 space-y-4' : 'space-y-4'}
    >
      {isResubmit ? (
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0369A1] dark:text-amber-300">
          Update / Resubmit Seller Endorsement Document
        </h3>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Want to open a store on BizzyQCU? Select your seller category and upload your required endorsement document.
        </p>
      )}
      {error && <InlineBanner tone="error">{error}</InlineBanner>}
      {message && <InlineBanner tone="success">{message}</InlineBanner>}

      <div>
        <label htmlFor={selectId} className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
          Seller Category
        </label>
        <select
          id={selectId}
          value={sellerType}
          onChange={(e) => onSellerTypeChange(e.target.value)}
          disabled={submitting}
          className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-[#0284C7] dark:focus:ring-amber-400 outline-none disabled:opacity-60"
        >
          {Object.entries(SELLER_TYPE_LABELS).map(([val, label]) => (
            <option key={val} value={val} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
              {label}
            </option>
          ))}
        </select>
      </div>

      <ImageDropzone
        id={dropzoneId}
        label="Supporting Endorsement Document"
        hint={SELLER_DOC_HINTS[sellerType]}
        allowPdf
        file={docFile}
        disabled={submitting}
        onChange={onDocChange}
        onError={onError}
      />

      <div className="pt-3 flex justify-end border-t border-slate-100 dark:border-white/10">
        <button
          type="submit"
          disabled={submitting || !docFile}
          className="px-6 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 font-bold text-xs shadow-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          <span>{submitLabel}</span>
        </button>
      </div>
    </form>
  )
}

export default function AccountSecurity() {
  const navigate = useNavigate()
  const toast = useToast()
  const { user, isSeller, isAdmin, logout, refreshUser } = useAuth()
  const [profile, setProfile] = useState(null)
  const effectiveUser = profile || user
  const adminRole = isAdmin || effectiveUser?.role === 'ADMIN'
  const sellerRole = !adminRole && (isSeller || effectiveUser?.role === 'SELLER')
  // Dual-role: a SELLER who applied from their buyer account can navigate to both portals.
  const dualRole = sellerRole && Boolean(effectiveUser?.sellerProfile || effectiveUser?.hasSellerProfile)

  const [statusData, setStatusData] = useState(null)
  const [devices, setDevices] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshingStatus, setRefreshingStatus] = useState(false)
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)

  // Resubmit user verification state
  const [resubmitIdFile, setResubmitIdFile] = useState(null)
  const [resubmitSelfie, setResubmitSelfie] = useState(null)
  const [resubmittingUser, setResubmittingUser] = useState(false)
  const [resubmitUserMsg, setResubmitUserMsg] = useState(null)
  const [resubmitUserErr, setResubmitUserErr] = useState(null)

  // Seller application / resubmit state
  const [sellerTypeInput, setSellerTypeInput] = useState(SELLER_TYPES.STUDENT_ENTERPRISE)
  const [sellerDocFile, setSellerDocFile] = useState(null)
  const [submittingSeller, setSubmittingSeller] = useState(false)
  const [sellerMsg, setSellerMsg] = useState(null)
  const [sellerErr, setSellerErr] = useState(null)

  // Email modal & status state
  const [emailModalOpen, setEmailModalOpen] = useState(false)
  const [emailDraft, setEmailDraft] = useState('')
  const [emailModalError, setEmailModalError] = useState('')
  const [savingEmail, setSavingEmail] = useState(false)
  const [emailMsg, setEmailMsg] = useState(null)
  const [emailErr, setEmailErr] = useState(null)

  // Password state
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [showCurrPass, setShowCurrPass] = useState(false)
  const [showNewPass, setShowNewPass] = useState(false)
  const [savingPass, setSavingPass] = useState(false)
  const [passMsg, setPassMsg] = useState(null)
  const [passErr, setPassErr] = useState(null)

  // Confirm dialogs
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [confirmPasswordChange, setConfirmPasswordChange] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    try {
      const [profileRes, devicesRes, accountStatusRes] = await Promise.all([
        getProfile(),
        listDevices().catch(() => listPasskeys()),
        getAccountStatus().catch(() => null),
      ])
      setProfile(profileRes.data)
      setEmailDraft(profileRes.data?.email || '')
      if (profileRes.data?.sellerProfile?.sellerType) {
        setSellerTypeInput(profileRes.data.sellerProfile.sellerType)
      }
      setDevices(devicesRes?.data || [])
      if (accountStatusRes?.data) {
        setStatusData(accountStatusRes.data)
      }
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!emailModalOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape' && !savingEmail) {
        setEmailModalOpen(false)
        setEmailModalError('')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [emailModalOpen, savingEmail])

  const reloadDevices = async () => {
    const res = await listDevices().catch(() => listPasskeys())
    setDevices(res?.data || [])
  }

  const handleRenameDevice = async (id, deviceName) => {
    const res = await updateDeviceName(id, deviceName)
    const msg = res.message || 'Device name updated.'
    setNotice(msg)
    toast.success(msg)
    await reloadDevices()
  }

  const handleDeleteDevice = async (id) => {
    const res = await deleteDevice(id)
    const msg = res.message || 'Device removed.'
    setNotice(msg)
    toast.success(msg)
    await reloadDevices()
  }

  const handleRefreshStatus = async () => {
    setRefreshingStatus(true)
    try {
      await refreshUser()
      await load()
      toast.info('Verification status refreshed.')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setRefreshingStatus(false)
    }
  }

  // POST /auth/resubmit-verification
  const handleResubmitUserVerification = async (e) => {
    e.preventDefault()
    setResubmitUserErr(null)
    setResubmitUserMsg(null)
    if (!resubmitIdFile && !resubmitSelfie) {
      setResubmitUserErr('Upload a new QCU ID photo or capture a new live selfie to resubmit.')
      return
    }
    setResubmittingUser(true)
    try {
      const payload = {}
      if (resubmitIdFile) {
        payload.qcuIdPhotoUrl = await uploadVerificationImage(resubmitIdFile, {
          documentType: 'QCU_ID',
          qcuIdNumber: profile.qcuIdNumber,
        })
      }
      if (resubmitSelfie) {
        payload.liveSelfieUrl = await uploadVerificationImage(resubmitSelfie, {
          documentType: 'LIVE_SELFIE',
          qcuIdNumber: profile.qcuIdNumber,
        })
      }
      const res = await resubmitUserVerification(payload)
      const msg = res.message || 'Verification documents resubmitted for administrator review.'
      setResubmitUserMsg(msg)
      toast.success(msg)
      setResubmitIdFile(null)
      setResubmitSelfie(null)
      await refreshUser()
      await load()
    } catch (err) {
      const msg = getErrorMessage(err)
      setResubmitUserErr(msg)
      toast.error(msg)
    } finally {
      setResubmittingUser(false)
    }
  }

  // POST /auth/seller/resubmit
  const handleSellerSubmit = async (e) => {
    e.preventDefault()
    setSellerErr(null)
    setSellerMsg(null)
    if (!sellerDocFile) {
      setSellerErr('Please upload your supporting endorsement document.')
      toast.error('Please upload your supporting endorsement document.')
      return
    }
    setSubmittingSeller(true)
    try {
      const supportingDocumentUrl = await uploadVerificationImage(sellerDocFile, {
        documentType: 'SELLER_ENDORSEMENT',
        qcuIdNumber: profile.qcuIdNumber,
      })
      const res = await resubmitSellerVerification({ sellerType: sellerTypeInput, supportingDocumentUrl })
      const msg = res.message || 'Seller endorsement submitted for administrator review.'
      setSellerMsg(msg)
      toast.success(msg)
      setSellerDocFile(null)
      await refreshUser()
      await load()
    } catch (err) {
      const msg = getErrorMessage(err)
      setSellerErr(msg)
      toast.error(msg)
    } finally {
      setSubmittingSeller(false)
    }
  }

  const openEmailModal = () => {
    setEmailDraft(profile?.email || '')
    setEmailModalError('')
    setEmailErr(null)
    setEmailModalOpen(true)
  }

  const closeEmailModal = () => {
    if (savingEmail) return
    setEmailModalOpen(false)
    setEmailModalError('')
  }

  // PATCH /auth/email
  const handleConfirmEmailModal = async (e) => {
    e.preventDefault()
    const clean = emailDraft.trim()
    if (!/^\S+@\S+\.\S+$/.test(clean)) {
      setEmailModalError('Enter a valid email address.')
      return
    }
    if (clean === profile?.email) {
      setEmailModalOpen(false)
      setEmailModalError('')
      return
    }
    setSavingEmail(true)
    setEmailModalError('')
    setEmailErr(null)
    setEmailMsg(null)
    try {
      const res = await updateEmail({ email: clean })
      const needsVerify = Boolean(res?.data?.requiresAdminVerification || res?.requiresAdminVerification)
      const msg =
        res?.message ||
        (needsVerify
          ? 'Email updated and submitted for administrator verification.'
          : 'Email address updated.')
      setEmailMsg(msg)
      if (needsVerify) {
        toast.info(msg)
        emitLiveSync('verifications', { reason: 'seller_email_updated' })
        emitLiveSync('products', { reason: 'seller_email_updated' })
      } else {
        toast.success(msg)
      }
      setEmailModalOpen(false)
      await refreshUser()
      await load()
    } catch (err) {
      const msg = getErrorMessage(err)
      setEmailModalError(msg)
      setEmailErr(msg)
      toast.error(msg)
    } finally {
      setSavingEmail(false)
    }
  }

  // Password strength & validation (preserving buyer passkey-only support)
  const passLength = passwords.newPassword.length >= MIN_PASSWORD_LENGTH
  const passSymbol = /[^A-Za-z0-9]/.test(passwords.newPassword)
  const passNumber = /[0-9]/.test(passwords.newPassword)
  const passUpper = /[A-Z]/.test(passwords.newPassword)
  const strengthScore = [passLength, passSymbol, passNumber, passUpper].filter(Boolean).length

  const isMatched =
    passwords.newPassword.length > 0 &&
    passwords.confirmPassword.length > 0 &&
    passwords.newPassword === passwords.confirmPassword
  const isMismatch =
    passwords.confirmPassword.length > 0 && passwords.newPassword !== passwords.confirmPassword
  const canSavePassword = passLength && isMatched && !savingPass

  // PATCH /auth/password
  const handleChangePassword = (e) => {
    e.preventDefault()
    setPassErr(null)
    setPassMsg(null)
    if (passwords.newPassword.length < MIN_PASSWORD_LENGTH) {
      const msg = `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`
      setPassErr(msg)
      toast.error(msg)
      return
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPassErr('New passwords do not match.')
      toast.error('New passwords do not match.')
      return
    }
    setConfirmPasswordChange(true)
  }

  const executeChangePassword = async () => {
    setConfirmPasswordChange(false)
    setSavingPass(true)
    try {
      const res = await changePassword({
        currentPassword: passwords.currentPassword || 'passkey-only',
        newPassword: passwords.newPassword,
      })
      const msg = res.message || 'Password updated successfully.'
      setPassMsg(msg)
      toast.success(msg)
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
    } catch (err) {
      const msg = getErrorMessage(err)
      setPassErr(msg)
      toast.error(msg)
    } finally {
      setSavingPass(false)
    }
  }

  const handleLogout = async () => {
    setConfirmSignOut(false)
    await logout()
    toast.info('Signed out successfully.')
    navigate('/login', { replace: true })
  }

  if (loading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 p-6 shadow-sm">
        <SkeletonProfile />
      </div>
    )
  }

  if (error && !profile) {
    return (
      <div className="max-w-md mx-auto my-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 p-6 shadow-sm space-y-4">
        <InlineBanner tone="error">{error}</InlineBanner>
        <button
          type="button"
          onClick={() => {
            setLoading(true)
            load()
          }}
          className="w-full py-2.5 rounded-xl font-bold text-xs text-white dark:text-slate-950 bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 shadow-sm transition-colors"
        >
          Try again
        </button>
      </div>
    )
  }

  const seller = statusData?.sellerProfile || profile.sellerProfile
  const accountRejectionReason = statusData?.accountRejectionReason || profile.rejectionReason
  const sellerRejectionReason = seller?.rejectionReason
  const accountMeta = getVerificationMeta(profile.verificationStatus)

  const sellerBadge = !seller
    ? {
        label: 'Buyer Account',
        cls: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-white/[0.05] dark:text-slate-300 dark:border-white/10',
      }
    : seller.verificationStatus === 'VERIFIED'
      ? {
          label: 'Verified Seller',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
        }
      : seller.verificationStatus === 'REJECTED'
        ? {
            label: 'Action Required',
            cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30',
          }
        : {
            label: 'Pending Admin Approval',
            cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
          }

  return (
    <div className="w-full font-sans text-slate-800 dark:text-slate-100">
      <ConfirmDialog
        open={confirmSignOut}
        title="Are you sure you want to log out?"
        message="You will be signed out of your BizzyQCU account and will need to log in again to access your account."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        tone="danger"
        icon="logout"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={handleLogout}
      />
      <ConfirmDialog
        open={confirmPasswordChange}
        title="Save new password?"
        message="Your account password will be updated immediately."
        confirmLabel="Save Password"
        loading={savingPass}
        onCancel={() => setConfirmPasswordChange(false)}
        onConfirm={executeChangePassword}
      />

      {/* Page Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-white tracking-tight">
            Account Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {sellerRole || seller
              ? 'Manage your QCU profile, security credentials, passkeys, and campus seller status.'
              : 'Manage your QCU profile, security credentials, and registered passkey devices.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {dualRole && (
            <Link
              to="/marketplace"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
            >
              <Store className="w-4 h-4" aria-hidden="true" />
              <span>Marketplace</span>
            </Link>
          )}
          {!sellerRole && !adminRole && (
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>View Profile</span>
            </Link>
          )}
          {adminRole && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] px-3.5 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Admin Console</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setConfirmSignOut(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 px-4 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Top Status & Feedback Banners */}
      {(notice || error || profile.verificationStatus !== 'VERIFIED' || profile.isRestricted || profile.isMuted) && (
        <div className="space-y-4 mb-6">
          {notice && <InlineBanner tone="success">{notice}</InlineBanner>}
          {error && <InlineBanner tone="error">{error}</InlineBanner>}

          {profile.verificationStatus === 'REJECTED' && (
            <InlineBanner tone="error">
              <p className="font-bold">Account Verification Not Approved</p>
              <p className="text-xs leading-relaxed mt-0.5 opacity-90">
                {accountRejectionReason
                  ? `Administrator Reason: "${accountRejectionReason}".`
                  : 'Your QCU identity verification was rejected by an administrator.'}{' '}
                Resubmit your QCU ID photo or live selfie below to request a new review.
              </p>
            </InlineBanner>
          )}

          {profile.verificationStatus === 'PENDING' && (
            <InlineBanner
              tone="warning"
              action={
                <button
                  type="button"
                  onClick={handleRefreshStatus}
                  disabled={refreshingStatus}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900 border border-amber-300 dark:border-amber-400/30 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-white dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshingStatus ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{refreshingStatus ? 'Checking…' : 'Refresh status'}</span>
                </button>
              }
            >
              <p className="font-bold">Identity Verification Pending</p>
              <p className="text-xs leading-relaxed mt-0.5 opacity-90">
                Your QCU ID and live selfie are awaiting administrator verification.
              </p>
            </InlineBanner>
          )}

          {profile.isRestricted && (
            <InlineBanner tone="error">
              <p className="font-bold">Account Restricted</p>
              <p className="text-xs leading-relaxed mt-0.5 opacity-90">
                Your account is currently restricted from marketplace transactions
                {profile.restrictedUntil ? ` until ${formatDate(profile.restrictedUntil)}` : ''}
                {profile.restrictionReason ? ` (${profile.restrictionReason})` : ''}. You may appeal via{' '}
                <Link to="/contact-admin" className="font-bold underline">
                  Support Desk
                </Link>
                .
              </p>
            </InlineBanner>
          )}

          {profile.isMuted && (
            <InlineBanner tone="info">
              <p className="font-bold">Messaging Muted</p>
              <p className="text-xs leading-relaxed mt-0.5 opacity-90">
                Your account is currently muted from sending order messages
                {profile.mutedUntil ? ` until ${formatDate(profile.mutedUntil)}` : ''}
                {profile.muteReason ? ` (${profile.muteReason})` : ''}. Support tickets remain available.
              </p>
            </InlineBanner>
          )}
        </div>
      )}

      {/* Main 3-Column Asymmetric Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start pb-10">
        {/* LEFT COLUMN: BUYER / ACCOUNT PROFILE */}
        <section className="lg:col-span-1 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-white/10 p-6">
          <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-1">
            {adminRole ? 'Admin Profile' : sellerRole ? 'Seller Account Profile' : 'Buyer Profile'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Your verified QCU identity and campus membership details.
          </p>

          <div className="flex flex-col items-center mb-6">
            <div className="relative mb-3">
              <div className="w-24 h-24 rounded-full bg-slate-100 dark:bg-white/[0.06] border-2 border-slate-200 dark:border-white/15 flex items-center justify-center">
                <span className="text-2xl font-bold text-slate-600 dark:text-amber-300">
                  {initials(profile.fullName)}
                </span>
              </div>
              <div
                className={`absolute -bottom-1 -right-1 w-8 h-8 border-2 border-white dark:border-slate-900 rounded-full flex items-center justify-center text-white ${
                  profile.verificationStatus === 'VERIFIED'
                    ? 'bg-green-500'
                    : profile.verificationStatus === 'REJECTED'
                      ? 'bg-rose-500'
                      : 'bg-amber-500'
                }`}
                title={accountMeta.label}
              >
                {profile.verificationStatus === 'VERIFIED' ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : profile.verificationStatus === 'REJECTED' ? (
                  <X className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Clock className="w-4 h-4" aria-hidden="true" />
                )}
              </div>
            </div>

            <p className="text-base font-bold text-slate-800 dark:text-white text-center">{profile.fullName}</p>
            <span className={`mt-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${accountMeta.pillClass}`}>
              {accountMeta.label}
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Full Name
              </span>
              <p className="text-sm font-bold text-slate-800 dark:text-white bg-slate-50 dark:bg-white/[0.04] p-3 rounded-lg border border-slate-200 dark:border-white/10">
                {profile.fullName}
              </p>
            </div>

            <div>
              <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                QCU ID Number
              </span>
              <p className="text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-white/[0.04] p-3 rounded-lg border border-slate-200 dark:border-white/10">
                {profile.qcuIdNumber}
              </p>
            </div>

            <div>
              <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Member Type
              </span>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-white/[0.04] p-3 rounded-lg border border-slate-200 dark:border-white/10">
                {formatEnumLabel(profile.memberType)}
              </p>
            </div>

            <div>
              <span className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Account Role
              </span>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-white/[0.04] p-3 rounded-lg border border-slate-200 dark:border-white/10">
                {formatEnumLabel(profile.role)}
              </p>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: SECURITY, CREDENTIALS, PASSKEYS & SELLER STATUS */}
        <div className="lg:col-span-2 space-y-6">
          {/* RESUBMIT USER VERIFICATION (ONLY WHEN NOT VERIFIED) */}
          {profile.verificationStatus !== 'VERIFIED' && (
            <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-white/10 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5 border-b border-slate-100 dark:border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-sky-50 dark:bg-amber-400/15 flex items-center justify-center text-[#0284C7] dark:text-amber-300 shrink-0">
                    <Upload className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white">
                      Resubmit Identity Verification
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Upload a clearer QCU ID photo or capture a new live selfie for review.
                    </p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full border text-xs font-bold ${accountMeta.pillClass}`}>
                  {accountMeta.label}
                </span>
              </div>

              <form onSubmit={handleResubmitUserVerification} className="space-y-4">
                {resubmitUserErr && <InlineBanner tone="error">{resubmitUserErr}</InlineBanner>}
                {resubmitUserMsg && <InlineBanner tone="success">{resubmitUserMsg}</InlineBanner>}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ImageDropzone
                    id="resubmit-qcu-id"
                    label="New QCU ID Photo"
                    file={resubmitIdFile}
                    disabled={resubmittingUser}
                    onChange={setResubmitIdFile}
                    onError={setResubmitUserErr}
                  />
                  <CameraCapture
                    id="resubmit-selfie"
                    label="New Live Selfie"
                    capture={resubmitSelfie}
                    disabled={resubmittingUser}
                    onCapture={setResubmitSelfie}
                  />
                </div>

                <div className="pt-4 flex justify-end border-t border-slate-100 dark:border-white/10">
                  <button
                    type="submit"
                    disabled={resubmittingUser || (!resubmitIdFile && !resubmitSelfie)}
                    className="px-6 py-2.5 rounded-lg bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 font-bold text-xs shadow-sm inline-flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {resubmittingUser && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>{resubmittingUser ? 'Resubmitting…' : 'Resubmit Identity Documents'}</span>
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* SECURITY & PASSWORD MANAGEMENT */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-white/10 p-6">
            <div className="flex items-center gap-2.5 mb-6 border-b border-slate-100 dark:border-white/10 pb-4">
              <div className="w-8 h-8 rounded-full bg-sky-50 dark:bg-amber-400/15 flex items-center justify-center text-[#0284C7] dark:text-amber-300 shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <h2 className="text-lg font-bold text-slate-800 dark:text-white">Security &amp; Password Management</h2>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-5">
              {passErr && <InlineBanner tone="error">{passErr}</InlineBanner>}
              {passMsg && <InlineBanner tone="success">{passMsg}</InlineBanner>}

              {/* CURRENT PASSWORD */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label htmlFor="curr-password" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Current Password
                  </label>
                  <Link
                    to="/contact-admin"
                    className="text-[11px] font-medium text-[#0284C7] dark:text-amber-400 hover:underline"
                  >
                    Need password help?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <input
                    id="curr-password"
                    type={showCurrPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    disabled={savingPass}
                    value={passwords.currentPassword}
                    onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))}
                    placeholder="Enter current password"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#0284C7] dark:focus:ring-amber-400 outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    aria-label={showCurrPass ? 'Hide current password' : 'Show current password'}
                    aria-pressed={showCurrPass}
                    onClick={() => setShowCurrPass((s) => !s)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-amber-300"
                  >
                    {showCurrPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Leave blank if your account was created with a passkey only.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* NEW PASSWORD */}
                <div>
                  <label htmlFor="new-password" className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 block">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      type={showNewPass ? 'text' : 'password'}
                      autoComplete="new-password"
                      disabled={savingPass}
                      value={passwords.newPassword}
                      onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))}
                      placeholder="Create new password"
                      className="w-full pl-4 pr-10 py-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#0284C7] dark:focus:ring-amber-400 outline-none disabled:opacity-50"
                    />
                    <button
                      type="button"
                      aria-label={showNewPass ? 'Hide new password' : 'Show new password'}
                      aria-pressed={showNewPass}
                      onClick={() => setShowNewPass((s) => !s)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-amber-300"
                    >
                      {showNewPass ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* CONFIRM NEW PASSWORD */}
                <div>
                  <label
                    htmlFor="confirm-new-password"
                    className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 block"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="confirm-new-password"
                    type={showNewPass ? 'text' : 'password'}
                    autoComplete="new-password"
                    disabled={savingPass}
                    value={passwords.confirmPassword}
                    onChange={(e) => setPasswords((p) => ({ ...p, confirmPassword: e.target.value }))}
                    placeholder="Repeat new password"
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-[#0284C7] dark:focus:ring-amber-400 outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              {/* LIVE MATCHING STATUS */}
              {isMatched && (
                <p className="text-xs text-green-600 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Passwords match!</span>
                </p>
              )}

              {isMismatch && (
                <p className="text-xs text-red-500 dark:text-rose-400 font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Passwords do not match.</span>
                </p>
              )}

              {/* PASSWORD STRENGTH METER */}
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2 block">
                  Password Strength
                </span>
                <div className="flex gap-1 h-1.5 mb-2">
                  <div
                    className={`flex-1 rounded-full transition-colors ${
                      strengthScore > 0 ? 'bg-red-400' : 'bg-slate-200 dark:bg-white/10'
                    }`}
                  />
                  <div
                    className={`flex-1 rounded-full transition-colors ${
                      strengthScore > 1 ? 'bg-amber-400' : 'bg-slate-200 dark:bg-white/10'
                    }`}
                  />
                  <div
                    className={`flex-1 rounded-full transition-colors ${
                      strengthScore > 2 ? 'bg-green-400' : 'bg-slate-200 dark:bg-white/10'
                    }`}
                  />
                  <div
                    className={`flex-1 rounded-full transition-colors ${
                      strengthScore > 3 ? 'bg-green-500' : 'bg-slate-200 dark:bg-white/10'
                    }`}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-4">
                  <span>Weak</span>
                  <span>Strong</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        passLength ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span>{MIN_PASSWORD_LENGTH}+ Characters</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        passSymbol ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span>Special symbol (!@#$)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        passNumber ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span>At least 1 number</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        passUpper ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                    <span>At least 1 uppercase</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex justify-end border-t border-slate-100 dark:border-white/10">
                <button
                  type="submit"
                  disabled={!canSavePassword}
                  className={`px-6 py-2.5 rounded-lg font-bold text-xs shadow-sm inline-flex items-center gap-2 transition-colors ${
                    !canSavePassword
                      ? 'bg-slate-300 dark:bg-white/10 text-slate-600 dark:text-slate-400 cursor-not-allowed'
                      : 'bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 cursor-pointer'
                  }`}
                >
                  {savingPass && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{savingPass ? 'Updating…' : 'Update Password'}</span>
                </button>
              </div>
            </form>
          </section>

          {/* CONTACT & INSTITUTIONAL CREDENTIALS */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-white/10 p-6 space-y-5">
            <h2 className="text-lg font-bold text-slate-800 dark:text-white border-b border-slate-100 dark:border-white/10 pb-3">
              Contact &amp; Institutional Credentials
            </h2>

            {emailErr && <InlineBanner tone="error">{emailErr}</InlineBanner>}
            {emailMsg && <InlineBanner tone="success">{emailMsg}</InlineBanner>}

            {/* EMAIL ADDRESS */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  Email Address
                </span>
                <button
                  type="button"
                  onClick={openEmailModal}
                  className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] dark:text-amber-400 dark:hover:text-amber-300 transition-colors"
                >
                  Change
                </button>
              </div>
              <div className="flex items-center gap-2.5 bg-slate-50 dark:bg-white/[0.04] p-3 rounded-lg border border-slate-200 dark:border-white/10">
                <Mail className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                  {profile.email || 'No email registered'}
                </span>
                <span className={`ml-auto shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${accountMeta.pillClass}`}>
                  {accountMeta.label}
                </span>
              </div>
            </div>

            {/* QCU ID NUMBER */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  QCU ID Number
                </span>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">Institutional ID</span>
              </div>
              <div className="flex items-center gap-2.5 bg-slate-50 dark:bg-white/[0.04] p-3 rounded-lg border border-slate-200 dark:border-white/10">
                <BadgeCheck className="w-5 h-5 text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true" />
                <span className="text-sm font-medium tabular-nums text-slate-800 dark:text-slate-100">
                  {profile.qcuIdNumber}
                </span>
                <span className={`ml-auto shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${accountMeta.pillClass}`}>
                  {accountMeta.label}
                </span>
              </div>
            </div>
          </section>

          {/* REGISTERED DEVICES & PASSKEYS */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-white/10 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-sky-50 dark:bg-amber-400/15 flex items-center justify-center text-[#0284C7] dark:text-amber-300 shrink-0">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-800 dark:text-white">
                    Registered Devices &amp; Passkeys
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Sign in with Face ID, Touch ID, Windows Hello, or device PIN.
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full border text-xs font-bold bg-slate-50 text-slate-600 border-slate-200 dark:bg-white/[0.05] dark:text-slate-300 dark:border-white/10">
                {devices.length} registered
              </span>
            </div>

            {devices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 dark:border-white/15 dark:bg-white/[0.02] p-5 text-center">
                <Fingerprint className="w-8 h-8 mx-auto text-[#0284C7] dark:text-amber-400" aria-hidden="true" />
                <p className="mt-2 text-sm text-slate-800 dark:text-slate-200 font-semibold">
                  No passkey devices registered
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Register this device below to sign in with biometrics or PIN.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {devices.map((dev) => (
                  <DeviceRow
                    key={dev.id}
                    device={dev}
                    isLast={devices.length === 1}
                    onRename={handleRenameDevice}
                    onDelete={handleDeleteDevice}
                  />
                ))}
              </ul>
            )}

            <div className="pt-5 border-t border-slate-100 dark:border-white/10">
              <PasskeySetup
                userId={profile.id}
                onRegistered={async () => {
                  setNotice(null)
                  await reloadDevices()
                }}
              />
            </div>
          </section>

          {/* CAMPUS SELLER STATUS (ONLY FOR SELLER ACCOUNTS) */}
          {Boolean(seller) && (
            <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-white/10 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-sky-50 dark:bg-amber-400/15 flex items-center justify-center text-[#0284C7] dark:text-amber-300 shrink-0">
                    <Store className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-800 dark:text-white">Campus Seller Status</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Track your seller endorsement status and resubmit documents if needed.
                    </p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full border text-xs font-bold ${sellerBadge.cls}`}>
                  {sellerBadge.label}
                </span>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Seller Category: </span>
                    <span className="text-slate-800 dark:text-white font-semibold">
                      {SELLER_TYPE_LABELS[seller.sellerType] || seller.sellerType}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                      seller.isPaymongoVerified
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30'
                        : 'bg-white text-slate-600 border-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/10'
                    }`}
                  >
                    {seller.isPaymongoVerified ? 'GCash (PayMongo) Verified' : 'Cash on Delivery / Pickup'}
                  </span>
                </div>

                {seller.verificationStatus === 'PENDING' && (
                  <InlineBanner tone="warning">
                    Your seller endorsement document is pending administrator review.
                  </InlineBanner>
                )}

                {seller.verificationStatus === 'REJECTED' && (
                  <InlineBanner tone="error">
                    Your seller endorsement was rejected
                    {sellerRejectionReason ? `: "${sellerRejectionReason}"` : '.'} Upload an updated endorsement
                    document below.
                  </InlineBanner>
                )}

                {seller.verificationStatus !== 'VERIFIED' && (
                  <SellerEndorsementForm
                    isResubmit
                    sellerType={sellerTypeInput}
                    onSellerTypeChange={setSellerTypeInput}
                    docFile={sellerDocFile}
                    onDocChange={setSellerDocFile}
                    submitting={submittingSeller}
                    error={sellerErr}
                    message={sellerMsg}
                    onError={setSellerErr}
                    onSubmit={handleSellerSubmit}
                  />
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      {/* MODAL FOR EMAIL UPDATE */}
      {emailModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !savingEmail) closeEmailModal()
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-email-modal-title"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="p-6">
              <h3 id="change-email-modal-title" className="text-xl font-bold text-slate-900 dark:text-white mb-2">
                Change Email Address
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                {seller
                  ? 'Login verification codes will be sent to your updated email address. Because this modifies seller account info, your seller verification will become Pending until reviewed by an administrator.'
                  : 'Login verification codes will be sent to your updated email address.'}
              </p>

              <form onSubmit={handleConfirmEmailModal}>
                <div className="mb-6">
                  <label
                    htmlFor="modal-email-input"
                    className="block text-xs font-bold text-slate-900 dark:text-slate-200 mb-2"
                  >
                    New Email Address
                  </label>
                  <input
                    id="modal-email-input"
                    type="email"
                    required
                    autoFocus
                    disabled={savingEmail}
                    value={emailDraft}
                    onChange={(e) => {
                      setEmailDraft(e.target.value)
                      setEmailModalError('')
                    }}
                    placeholder="Enter new email address"
                    className={`w-full px-4 py-2.5 bg-slate-50 dark:bg-white/[0.04] border rounded-lg text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 outline-none ${
                      emailModalError
                        ? 'border-red-400 focus:ring-red-400'
                        : 'border-slate-300 dark:border-white/15 focus:ring-[#0284C7] dark:focus:ring-amber-400'
                    }`}
                  />
                  {emailModalError && (
                    <p
                      role="alert"
                      className="text-xs text-red-500 dark:text-rose-400 font-semibold mt-2 flex items-center gap-1.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{emailModalError}</span>
                    </p>
                  )}
                </div>

                <div className="flex gap-3 justify-end pt-3 border-t border-slate-100 dark:border-white/10">
                  <button
                    type="button"
                    onClick={closeEmailModal}
                    disabled={savingEmail}
                    className="px-5 py-2.5 rounded-lg text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEmail || !!emailModalError}
                    className={`px-5 py-2.5 rounded-lg font-semibold text-xs transition-colors ${
                      savingEmail || !!emailModalError
                        ? 'bg-slate-300 dark:bg-white/10 text-slate-600 dark:text-slate-400 cursor-not-allowed'
                        : 'bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950'
                    }`}
                  >
                    {savingEmail ? 'Saving…' : 'Confirm'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
