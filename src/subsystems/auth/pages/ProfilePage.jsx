import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import VerifiedSeal from "../../../components/VerifiedSeal.jsx";
import { SkeletonProfile } from "../../../components/Skeleton.jsx";
import { useAuth } from "../../../hooks/useAuth";
import { getErrorMessage } from "../../../lib/api-client";
import { validateEmail } from "../../../lib/validation.js";
import { getInitials, getVerificationLabel } from "../../../lib/userDisplay.js";
import { useToast } from "../../../components/toast";
import { updateEmail } from "../api";

export default function ProfilePage() {
  const { user, loading, isAuthenticated, isVerified, refreshUser } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setEmailDraft(user?.email || "");
  }, [user?.email]);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <SkeletonProfile />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center shadow-sm">
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">Sign in to view your profile</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Your BizzyQCU account details will appear here once signed in.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-block rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#0369A1] dark:hover:bg-amber-300"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const initials = getInitials(user.fullName, "Q");
  const verificationText = getVerificationLabel(user.verificationStatus);
  const roleLabel = user.role === "SELLER" ? "Seller" : user.role === "ADMIN" ? "Admin" : "Buyer";
  const memberLabel = user.memberType
    ? `${user.memberType.charAt(0)}${user.memberType.slice(1).toLowerCase()}`
    : "Student";

  const handleSaveEmail = async () => {
    const clean = emailDraft.trim();
    const emailCheck = validateEmail(clean);
    if (!emailCheck.valid) {
      setError(emailCheck.error);
      toast.error(emailCheck.error);
      return;
    }
    if (clean === user.email) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateEmail({ email: clean });
      await refreshUser();
      setEditing(false);
      toast.success("Email address updated successfully.");
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Profile</h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Your account details on BizzyQCU</p>
      </div>

      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
        <div className="flex items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-sky-100 dark:bg-amber-400/15 text-lg font-bold text-sky-700 dark:text-amber-300 border border-sky-200 dark:border-amber-400/30">
            {initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold text-slate-900 dark:text-white">{user.fullName}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  isVerified
                    ? "bg-sky-100 text-[#0284C7] dark:bg-emerald-500/15 dark:text-emerald-300"
                    : user.verificationStatus === "REJECTED"
                      ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                      : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                }`}
              >
                {isVerified && <VerifiedSeal className="h-3.5 w-3.5" />}
                {verificationText}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">QCU ID {user.qcuIdNumber}</p>
          </div>
        </div>

        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Full name</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{user.fullName}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Account type</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{memberLabel} · {roleLabel}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">QCU ID Number</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{user.qcuIdNumber}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              <label htmlFor="profile-email-input">QCU email</label>
            </dt>
            <dd className="mt-1">
              {editing ? (
                <input
                  id="profile-email-input"
                  type="email"
                  aria-label="QCU email address"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:border-sky-500 dark:focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:focus:ring-amber-400"
                />
              ) : (
                <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{user.email}</span>
              )}
            </dd>
          </div>
        </dl>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/account"
            className="text-xs font-semibold text-[#0284C7] dark:text-amber-300 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded"
          >
            Manage password &amp; passkeys →
          </Link>

          <div className="flex items-center gap-3">
            {editing ? (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEmailDraft(user.email || "");
                    setError(null);
                    setEditing(false);
                  }}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveEmail}
                  className="rounded-full bg-[#0284C7] dark:bg-amber-400 px-5 py-2 text-xs font-extrabold text-white dark:text-slate-950 shadow-sm transition hover:bg-[#0369A1] dark:hover:bg-amber-300 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8ACFF8] dark:focus-visible:ring-amber-200"
                >
                  {saving ? "Saving…" : "Save email"}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEmailDraft(user.email || "");
                  setError(null);
                  setEditing(true);
                }}
                className="rounded-full border-[1.5px] border-[#8ACFF8] dark:border-amber-400/40 bg-white dark:bg-slate-800 px-5 py-2 text-xs font-semibold text-[#0369A1] dark:text-amber-300 transition hover:bg-sky-50 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] dark:focus-visible:ring-amber-400"
              >
                Update email
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
