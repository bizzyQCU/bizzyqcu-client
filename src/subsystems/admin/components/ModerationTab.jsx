import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  LogOut,
  MessageSquareOff,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Store,
  Unlock,
  Volume2,
  X,
} from "lucide-react";
import { getAdminUsers, moderateUser } from "../api";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonTableRows } from "../../../components/Skeleton.jsx";
import { emitLiveSync } from "../../../lib/liveSync.js";
import useLiveSync from "../../../hooks/useLiveSync.js";
import AdminModal from "./AdminModal.jsx";

const FILTER_TABS = [
  { id: "ALL", label: "All Accounts" },
  { id: "ACTIVE", label: "Active" },
  { id: "BANNED", label: "Banned" },
  { id: "RESTRICTED", label: "Restricted" },
  { id: "MUTED", label: "Muted" },
];

const ROLE_FILTERS = [
  { id: "", label: "All Roles" },
  { id: "BUYER", label: "Buyers" },
  { id: "SELLER", label: "Sellers" },
];

const DURATION_PRESETS = [
  { label: "Indefinite (until lifted)", value: "" },
  { label: "1 hour", value: "1" },
  { label: "24 hours", value: "24" },
  { label: "3 days (72h)", value: "72" },
  { label: "7 days (168h)", value: "168" },
  { label: "30 days (720h)", value: "720" },
];

const ACTION_META = {
  BAN: {
    title: "Ban User Account",
    description:
      "Immediately revokes active sessions, blocks login, and hides any seller store/products from the marketplace.",
    confirmLabel: "Confirm Ban",
    requiresReason: true,
    supportsDuration: false,
    toneClass: "bg-rose-600 hover:bg-rose-500 text-white",
  },
  UNBAN: {
    title: "Unban User Account",
    description: "Restores sign-in access for this account.",
    confirmLabel: "Unban Account",
    requiresReason: false,
    supportsDuration: false,
    toneClass: "bg-emerald-600 hover:bg-emerald-500 text-white",
  },
  KICK: {
    title: "Kick Active Session",
    description:
      "Immediately terminates all active login sessions and invalidates existing tokens. The user can sign back in unless banned.",
    confirmLabel: "Kick Session",
    requiresReason: true,
    supportsDuration: false,
    toneClass: "bg-amber-500 hover:bg-amber-400 text-slate-950",
  },
  RESTRICT: {
    title: "Restrict Marketplace Actions",
    description:
      "Blocks checkout, cart mutations, store updates, and product creation/edits while keeping order history and support tickets accessible.",
    confirmLabel: "Apply Restriction",
    requiresReason: true,
    supportsDuration: true,
    toneClass: "bg-orange-600 hover:bg-orange-500 text-white",
  },
  UNRESTRICT: {
    title: "Lift Marketplace Restriction",
    description: "Restores normal buyer/seller marketplace transaction permissions.",
    confirmLabel: "Lift Restriction",
    requiresReason: false,
    supportsDuration: false,
    toneClass: "bg-emerald-600 hover:bg-emerald-500 text-white",
  },
  MUTE: {
    title: "Mute Order Messaging",
    description:
      "Prevents this user from sending order chat messages to buyers or sellers. Support tickets remain available.",
    confirmLabel: "Mute Messaging",
    requiresReason: true,
    supportsDuration: true,
    toneClass: "bg-indigo-600 hover:bg-indigo-500 text-white",
  },
  UNMUTE: {
    title: "Unmute Messaging",
    description: "Restores ability to send order messages.",
    confirmLabel: "Unmute User",
    requiresReason: false,
    supportsDuration: false,
    toneClass: "bg-emerald-600 hover:bg-emerald-500 text-white",
  },
};

function formatDateTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ModerationTab() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });
  const [summaryCounts, setSummaryCounts] = useState({ ALL: 0, BANNED: 0, RESTRICTED: 0, MUTED: 0 });

  const [moderationFilter, setModerationFilter] = useState("ALL");
  const [roleFilter, setRoleFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [actionModal, setActionModal] = useState(null); // { user, action }
  const [reasonInput, setReasonInput] = useState("");
  const [durationHours, setDurationHours] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 250);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const fetchSummaryCounts = useCallback(async () => {
    try {
      const [allRes, bannedRes, restrictedRes, mutedRes] = await Promise.all([
        getAdminUsers({ page: 1, limit: 1, moderationFilter: "ALL" }),
        getAdminUsers({ page: 1, limit: 1, moderationFilter: "BANNED" }),
        getAdminUsers({ page: 1, limit: 1, moderationFilter: "RESTRICTED" }),
        getAdminUsers({ page: 1, limit: 1, moderationFilter: "MUTED" }),
      ]);
      setSummaryCounts({
        ALL: allRes?.pagination?.total ?? 0,
        BANNED: bannedRes?.pagination?.total ?? 0,
        RESTRICTED: restrictedRes?.pagination?.total ?? 0,
        MUTED: mutedRes?.pagination?.total ?? 0,
      });
    } catch {
      // Handled by main list fetch
    }
  }, []);

  const fetchUsers = useCallback(
    async (page = 1, { background = false } = {}) => {
      if (!background) setLoading(true);
      try {
        const res = await getAdminUsers({
          page,
          limit: 12,
          moderationFilter,
          role: roleFilter || undefined,
          search: debouncedSearch || undefined,
        });
        const rows = res?.items || res?.data || [];
        setUsers(Array.isArray(rows) ? rows : []);
        setPagination(res?.pagination || { page, limit: 12, total: rows.length, totalPages: 1 });
      } catch (err) {
        if (!background) {
          setUsers([]);
          setPagination({ page: 1, limit: 12, total: 0, totalPages: 1 });
          toast.error(err?.apiMessage || "Could not load user moderation directory.");
        }
      } finally {
        if (!background) setLoading(false);
      }
    },
    [moderationFilter, roleFilter, debouncedSearch, toast]
  );

  useEffect(() => {
    fetchUsers(1);
  }, [fetchUsers]);

  useEffect(() => {
    fetchSummaryCounts();
  }, [fetchSummaryCounts]);

  useLiveSync(
    () => {
      fetchUsers(pagination.page || 1, { background: true });
      fetchSummaryCounts();
    },
    { topics: ["moderation", "verifications"], intervalMs: 10000 }
  );

  const openActionModal = (user, action) => {
    setActionModal({ user, action });
    setReasonInput("");
    setDurationHours("");
    setFormError("");
  };

  const handleSubmitAction = async (e) => {
    e.preventDefault();
    if (!actionModal) return;
    const meta = ACTION_META[actionModal.action];
    const trimmedReason = reasonInput.trim();

    if (meta.requiresReason && trimmedReason.length < 5) {
      setFormError("Please enter a moderation reason (at least 5 characters).");
      return;
    }
    if (!meta.requiresReason && trimmedReason.length > 0 && trimmedReason.length < 5) {
      setFormError("Optional note must be at least 5 characters if provided.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      const payload = {
        action: actionModal.action,
        ...(trimmedReason ? { reason: trimmedReason } : {}),
        ...(meta.supportsDuration && durationHours
          ? { durationHours: Number(durationHours) }
          : {}),
      };
      const res = await moderateUser(actionModal.user.id, payload);
      const updated = res?.data;

      if (updated) {
        setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      }
      emitLiveSync("moderation", { userId: actionModal.user.id, action: actionModal.action });
      emitLiveSync("products", { reason: "seller_moderation" });
      toast.success(
        `${actionModal.action} applied to ${actionModal.user.fullName} (${actionModal.user.qcuIdNumber}).`
      );
      setActionModal(null);
      fetchUsers(pagination.page || 1, { background: true });
      fetchSummaryCounts();
    } catch (err) {
      const msg = err?.apiMessage || err?.message || "Moderation action failed.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white/95 dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Total Accounts</div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{summaryCounts.ALL}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-400/30 text-[#0284C7] dark:text-sky-400 flex items-center justify-center">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/85 border border-rose-200 dark:border-rose-500/30 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-rose-700 dark:text-rose-300 font-semibold">Banned</div>
            <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-0.5">{summaryCounts.BANNED}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <Ban className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/85 border border-orange-200 dark:border-orange-500/30 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-orange-700 dark:text-orange-300 font-semibold">Restricted</div>
            <div className="text-2xl font-black text-orange-600 dark:text-orange-400 mt-0.5">{summaryCounts.RESTRICTED}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-400/30 text-orange-600 dark:text-orange-400 flex items-center justify-center">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>

        <div className="bg-white/95 dark:bg-slate-900/85 border border-indigo-200 dark:border-indigo-500/30 p-4 sm:p-5 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-indigo-700 dark:text-indigo-300 font-semibold">Muted</div>
            <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-0.5">{summaryCounts.MUTED}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-400/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <MessageSquareOff className="w-4 h-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div className="bg-white/95 dark:bg-slate-900/85 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setModerationFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                  moderationFilter === tab.id
                    ? "bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 p-1">
              {ROLE_FILTERS.map((r) => (
                <button
                  key={r.id || "all"}
                  type="button"
                  onClick={() => setRoleFilter(r.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                    roleFilter === r.id
                      ? "bg-white dark:bg-slate-950 text-[#0284C7] dark:text-amber-300 shadow-sm"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="text"
                aria-label="Search buyers and sellers"
                placeholder="Search name, QCU ID, email, store…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-950/80 text-sm text-slate-900 dark:text-white placeholder-slate-400 pl-9 pr-8 py-2 rounded-full border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                fetchUsers(pagination.page || 1);
                fetchSummaryCounts();
              }}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* User Directory List */}
      {loading ? (
        <SkeletonTableRows rows={5} />
      ) : users.length === 0 ? (
        <EmptyState
          variant="verification"
          title="No accounts match your filter"
          description="Try clearing the search query or switching moderation/role filters."
          action={
            (searchTerm || moderationFilter !== "ALL" || roleFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setModerationFilter("ALL");
                  setRoleFilter("");
                }}
                className="px-5 py-2 rounded-full bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-3.5">
          {users.map((u) => {
            const isAdminAccount = u.role === "ADMIN";
            return (
              <article
                key={u.id}
                className={`bg-white/95 dark:bg-slate-900/85 p-5 rounded-2xl border shadow-sm space-y-3 ${
                  u.isBanned
                    ? "border-rose-300 dark:border-rose-500/40"
                    : u.isRestricted || u.isMuted
                    ? "border-amber-300 dark:border-amber-500/40"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {u.fullName}
                      </h3>
                      <span className="font-mono text-xs px-2 py-0.5 rounded-lg bg-sky-50 dark:bg-slate-950 text-[#0284C7] dark:text-amber-300 font-bold border border-sky-200 dark:border-amber-500/20">
                        {u.qcuIdNumber}
                      </span>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {u.role}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                          u.verificationStatus === "VERIFIED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                            : u.verificationStatus === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30"
                            : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                        }`}
                      >
                        {u.verificationStatus}
                      </span>

                      {u.isBanned && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-600 text-white">
                          <Ban className="w-3 h-3" aria-hidden="true" /> BANNED
                        </span>
                      )}
                      {u.isRestricted && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-300 dark:border-orange-500/40">
                          <ShieldAlert className="w-3 h-3" aria-hidden="true" /> RESTRICTED
                        </span>
                      )}
                      {u.isMuted && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-500/40">
                          <MessageSquareOff className="w-3 h-3" aria-hidden="true" /> MUTED
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>{u.email}</span>
                      <span>• {u.memberType}</span>
                      <span>• Orders: {u._count?.buyerOrders ?? 0}</span>
                      <span>• Tickets: {u._count?.complaintsFiled ?? 0}</span>
                      {u.sellerProfile?.store && (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0369A1] dark:text-amber-300">
                          <Store className="w-3.5 h-3.5" aria-hidden="true" />
                          {u.sellerProfile.store.name} ({u.sellerProfile.store.approvalStatus})
                        </span>
                      )}
                      {u.lastKickedAt && (
                        <span>• Last kicked: {formatDateTime(u.lastKickedAt)}</span>
                      )}
                    </div>
                  </div>

                  {/* Moderation Action Buttons */}
                  {isAdminAccount ? (
                    <span className="text-xs font-bold text-slate-400 italic shrink-0">
                      Protected Admin Account
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openActionModal(u, u.isBanned ? "UNBAN" : "BAN")}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                          u.isBanned
                            ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                            : "bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 dark:bg-rose-500/15 dark:hover:bg-rose-600 dark:text-rose-300 dark:hover:text-white dark:border-rose-500/30"
                        }`}
                      >
                        {u.isBanned ? <Unlock className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        <span>{u.isBanned ? "Unban" : "Ban"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openActionModal(u, "KICK")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-slate-950 border border-amber-200 dark:bg-amber-500/15 dark:hover:bg-amber-400 dark:text-amber-300 dark:hover:text-slate-950 dark:border-amber-500/30 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Kick</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openActionModal(u, u.isRestricted ? "UNRESTRICT" : "RESTRICT")}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                          u.isRestricted
                            ? "bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                            : "bg-orange-50 hover:bg-orange-600 text-orange-700 hover:text-white border border-orange-200 dark:bg-orange-500/15 dark:hover:bg-orange-600 dark:text-orange-300 dark:hover:text-white dark:border-orange-500/30"
                        }`}
                      >
                        {u.isRestricted ? <ShieldOff className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
                        <span>{u.isRestricted ? "Unrestrict" : "Restrict"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openActionModal(u, u.isMuted ? "UNMUTE" : "MUTE")}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-colors ${
                          u.isMuted
                            ? "bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                            : "bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 dark:bg-indigo-500/15 dark:hover:bg-indigo-600 dark:text-indigo-300 dark:hover:text-white dark:border-indigo-500/30"
                        }`}
                      >
                        {u.isMuted ? <Volume2 className="w-3.5 h-3.5" /> : <MessageSquareOff className="w-3.5 h-3.5" />}
                        <span>{u.isMuted ? "Unmute" : "Mute"}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Active Moderation Reasons */}
                {(u.isBanned || u.isRestricted || u.isMuted) && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1 text-xs">
                    {u.isBanned && (
                      <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-rose-800 dark:text-rose-200">
                        <span className="font-bold">Ban Reason:</span> {u.banReason || "—"}
                      </div>
                    )}
                    {u.isRestricted && (
                      <div className="rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-500/30 px-3 py-2 text-orange-800 dark:text-orange-200">
                        <span className="font-bold">Restriction:</span> {u.restrictionReason || "—"}
                        {u.restrictedUntil && (
                          <span className="block text-[11px] opacity-80">
                            Until {formatDateTime(u.restrictedUntil)}
                          </span>
                        )}
                      </div>
                    )}
                    {u.isMuted && (
                      <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-500/30 px-3 py-2 text-indigo-800 dark:text-indigo-200">
                        <span className="font-bold">Mute:</span> {u.muteReason || "—"}
                        {u.mutedUntil && (
                          <span className="block text-[11px] opacity-80">
                            Until {formatDateTime(u.mutedUntil)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        totalItems={pagination.total}
        pageSize={pagination.limit || 12}
        onPageChange={(nextPage) => fetchUsers(nextPage)}
      />

      {/* Moderation Modal */}
      <AdminModal
        open={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        closeDisabled={submitting}
        maxWidth="max-w-md"
        titleId="moderation-modal-title"
        title={actionModal ? ACTION_META[actionModal.action].title : ""}
        subtitle={
          actionModal
            ? `${actionModal.user.fullName} (${actionModal.user.qcuIdNumber}) • ${actionModal.user.role}`
            : ""
        }
        footer={
          actionModal && (
            <>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActionModal(null)}
                className="px-5 py-2 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="moderation-action-form"
                disabled={submitting}
                className={`px-5 py-2 rounded-full text-xs font-extrabold shadow-sm disabled:opacity-50 ${ACTION_META[actionModal.action].toneClass}`}
              >
                {submitting ? "Applying…" : ACTION_META[actionModal.action].confirmLabel}
              </button>
            </>
          )
        }
      >
        {actionModal && (
          <>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/80 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              {ACTION_META[actionModal.action].description}
            </p>

            <form id="moderation-action-form" onSubmit={handleSubmitAction} className="space-y-4">
              {ACTION_META[actionModal.action].supportsDuration && (
                <div>
                  <label
                    htmlFor="moderation-duration-select"
                    className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-1.5"
                  >
                    Duration
                  </label>
                  <select
                    id="moderation-duration-select"
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                  >
                    {DURATION_PRESETS.map((p) => (
                      <option key={p.label} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="moderation-reason-input"
                  className="block text-xs font-bold uppercase text-slate-500 dark:text-slate-400 tracking-wider mb-1.5"
                >
                  {ACTION_META[actionModal.action].requiresReason ? "Reason *" : "Note (optional)"}
                </label>
                <textarea
                  id="moderation-reason-input"
                  rows={3}
                  required={ACTION_META[actionModal.action].requiresReason}
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Document policy violation or reason (min 5 characters)…"
                  className="w-full bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder-slate-400 p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                />
              </div>

              {formError && (
                <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-red-950/40 border border-rose-200 dark:border-red-500/40 text-xs text-rose-700 dark:text-red-300">
                  {formError}
                </div>
              )}
            </form>
          </>
        )}
      </AdminModal>
    </div>
  );
}
