import { useCallback, useEffect, useState } from "react";
import { useSearchParams, Link, useLocation } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  ClipboardList,
  Clock,
  CreditCard,
  HelpCircle,
  Mail,
  MapPin,
  Package,
  Paperclip,
  PenLine,
  Pin,
  RefreshCw,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../../hooks";
import { useToast } from "../../../components/toast";
import Pagination from "../../../components/Pagination.jsx";
import EmptyState from "../../../components/EmptyState.jsx";
import { SkeletonTableRows } from "../../../components/Skeleton.jsx";
import { getCustomerComplaints, submitCustomerComplaint } from "../api";
import { uploadMultipleFiles } from "../../marketplace/api";
import { getMyOrders } from "../../orders/api";
import { getErrorMessage } from "../../../lib/api-client";
import { emitLiveSync } from "../../../lib/liveSync.js";
import useLiveSync from "../../../hooks/useLiveSync.js";

const CATEGORIES = [
  { id: "DELIVERY", label: "Delivery / Pickup Issue", icon: MapPin },
  { id: "PAYMENT", label: "Payment or GCash Discrepancy", icon: CreditCard },
  { id: "DEFECTIVE", label: "Defective or Damaged Product", icon: Package },
  { id: "MISCONDUCT", label: "Seller Misconduct or Unresponsiveness", icon: AlertTriangle },
  { id: "INQUIRY", label: "General Campus Marketplace Inquiry", icon: HelpCircle },
];

const STATUS_BADGES = {
  OPEN: {
    label: "Pending Admin Review",
    bg: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    dot: "bg-amber-500 dark:bg-amber-400",
  },
  UNDER_REVIEW: {
    label: "Under Investigation",
    bg: "bg-sky-50 text-[#0369A1] border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    dot: "bg-[#0284C7] dark:bg-sky-400",
  },
  RESOLVED: {
    label: "Resolved",
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    dot: "bg-emerald-500 dark:bg-emerald-400",
  },
  DISMISSED: {
    label: "Dismissed",
    bg: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30",
    dot: "bg-slate-400",
  },
};

export default function ContactAdmin({ embedded = false }) {
  const { user, isAuthenticated, isVerified } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const prefilledOrderId = searchParams.get("orderId") || "";

  const [category, setCategory] = useState(prefilledOrderId ? "DELIVERY" : "INQUIRY");
  const [orderId, setOrderId] = useState(prefilledOrderId);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceUrlsText, setEvidenceUrlsText] = useState("");
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [myOrders, setMyOrders] = useState([]);
  const [myTickets, setMyTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [activeTab, setActiveTab] = useState("submit");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 6;

  const loadData = useCallback(async ({ background = false } = {}) => {
    if (!isAuthenticated) {
      setLoadingTickets(false);
      return;
    }
    if (!background) setLoadingTickets(true);
    try {
      const [ticketsRes, ordersRes] = await Promise.allSettled([
        getCustomerComplaints({ page: 1, limit: 50 }),
        getMyOrders(),
      ]);
      if (ticketsRes.status === "fulfilled") {
        setMyTickets(ticketsRes.value.items || ticketsRes.value.data || []);
      } else if (!background) {
        toast.error("Could not load your previous support tickets.");
      }
      if (ordersRes.status === "fulfilled") {
        setMyOrders(ordersRes.value.data || []);
      }
    } catch (err) {
      if (!background) toast.error(getErrorMessage(err));
    } finally {
      if (!background) setLoadingTickets(false);
    }
  }, [isAuthenticated, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useLiveSync(
    () => loadData({ background: true }),
    { topics: ["complaints", "orders"], intervalMs: 8000, enabled: isAuthenticated }
  );

  useEffect(() => {
    if (prefilledOrderId && myOrders.length > 0) {
      const match = myOrders.find((o) => o.id === prefilledOrderId);
      if (match) {
        setSubject(`Assistance Request regarding Order ${match.orderNumber}`);
      }
    }
  }, [prefilledOrderId, myOrders]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!isAuthenticated) {
      const msg = "Please sign in with your QCU account to submit a support ticket.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (subject.trim().length < 5) {
      const msg = "Subject must be at least 5 characters long.";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (description.trim().length < 10) {
      const msg = "Please describe your concern in more detail (at least 10 characters).";
      setFormError(msg);
      toast.error(msg);
      return;
    }

    const evidenceUrls = evidenceUrlsText
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const categoryMeta = CATEGORIES.find((c) => c.id === category);
    const taggedSubject =
      subject.trim().startsWith("[") || !categoryMeta
        ? subject.trim()
        : `[${categoryMeta.label}] ${subject.trim()}`;

    setSubmitting(true);
    try {
      const res = await submitCustomerComplaint({
        subject: taggedSubject,
        description: description.trim(),
        orderId: orderId ? orderId.trim() : undefined,
        evidenceUrls,
      });

      const refId = res?.data?.id?.slice(0, 8);
      toast.success(
        refId
          ? `Support ticket #${refId} submitted to QCU Administration.`
          : "Support ticket submitted to QCU Administration."
      );
      setSubject("");
      setDescription("");
      setEvidenceUrlsText("");
      setOrderId("");

      await loadData();
      emitLiveSync("complaints");
      setPage(1);
      setActiveTab("tickets");
    } catch (err) {
      const msg = getErrorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(myTickets.length / PAGE_SIZE));
  const pagedTickets = myTickets.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const Wrapper = embedded ? "div" : "main";

  return (
    <Wrapper className={embedded ? "py-2 sm:py-4" : "flex-1 py-8 sm:py-10 px-4 sm:px-6 lg:px-8"}>
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
            Contact Campus Administrator
          </h1>
          <p className="text-slate-600 dark:text-slate-300 max-w-2xl mx-auto text-sm sm:text-base text-pretty">
            Report an order discrepancy, request help with a seller, or ask a marketplace policy question. Check our{" "}
            <Link to="/#faq" className="font-bold text-[#0369A1] dark:text-amber-300 hover:underline">
              FAQ
            </Link>{" "}
            or submit a support ticket below.
          </p>
        </div>

        {/* Direct Contact Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-400/15 border border-amber-200 dark:border-amber-400/30 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xs font-extrabold uppercase text-amber-700 dark:text-amber-400 tracking-wider">Campus Office</h2>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Student Affairs &amp; Administration</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Administration Building, Ground Floor, San Bartolome Campus, Quezon City
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-sky-50 dark:bg-sky-400/15 border border-sky-200 dark:border-sky-400/30 text-[#0284C7] dark:text-sky-300 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xs font-extrabold uppercase text-[#0369A1] dark:text-sky-400 tracking-wider">Direct Email</h2>
              <p className="text-sm font-bold text-slate-900 dark:text-white">admin@bizzyqcu.edu.ph</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official inquiries are acknowledged within 24 business hours.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-400/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xs font-extrabold uppercase text-emerald-700 dark:text-emerald-400 tracking-wider">Operating Hours</h2>
              <p className="text-sm font-bold text-slate-900 dark:text-white">Monday – Friday: 8:00 AM – 5:00 PM</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 text-pretty">
                Closed during university holidays and&nbsp;weekends.
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 gap-4 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("submit")}
            className={`pb-3 px-2 text-sm font-bold inline-flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === "submit"
                ? "border-[#0369A1] text-[#0369A1] dark:border-amber-400 dark:text-amber-400"
                : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <PenLine className="w-4 h-4" aria-hidden="true" />
            <span>Submit Support Ticket</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("tickets")}
            className={`pb-3 px-2 text-sm font-bold inline-flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors ${
              activeTab === "tickets"
                ? "border-[#0369A1] text-[#0369A1] dark:border-amber-400 dark:text-amber-400"
                : "border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ClipboardList className="w-4 h-4" aria-hidden="true" />
            <span>My Support Tickets</span>
            {myTickets.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-sky-100 text-[#0369A1] dark:bg-amber-500/20 dark:text-amber-300">
                {myTickets.length}
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: Submit Ticket */}
        {activeTab === "submit" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Create a Direct Support Ticket</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Tickets are routed directly to campus administrators with full order traceability.
                </p>
              </div>

              {!isAuthenticated && (
                <div className="bg-amber-50/90 dark:bg-amber-500/10 py-3 px-4 rounded-xl flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-amber-900 dark:text-amber-300">
                    You are browsing as a guest. Log in with your QCU account to submit tickets and track administrator responses.
                  </div>
                  <Link
                    to="/login"
                    state={{ from: location.pathname }}
                    className="px-4 py-1.5 bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 font-bold text-xs rounded-lg whitespace-nowrap transition-colors"
                  >
                    Log In Now
                  </Link>
                </div>
              )}

              {formError && (
                <div role="alert" className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-sm p-4 rounded-xl flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <fieldset disabled={!isAuthenticated} className="space-y-5 disabled:opacity-60">
                <div className="space-y-2">
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Category of Concern
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CATEGORIES.map((c) => {
                      const IconComp = c.icon;
                      return (
                        <button
                          type="button"
                          key={c.id}
                          onClick={() => setCategory(c.id)}
                          className={`p-3 rounded-xl border text-left text-xs font-semibold flex items-center gap-2.5 transition-all ${
                            category === c.id
                              ? "bg-[#0369A1] dark:bg-amber-400 text-white dark:text-slate-950 border-[#0369A1] dark:border-amber-400 shadow-sm font-bold"
                              : "bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#8ACFF8] dark:hover:border-slate-500"
                          }`}
                        >
                          <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-order-id" className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center justify-between">
                    <span>Related Order (Optional)</span>
                    <span className="text-slate-600 dark:text-slate-400 text-[11px] normal-case tracking-normal font-medium">Attach to a transaction</span>
                  </label>
                  {myOrders.length > 0 ? (
                    <select
                      id="contact-order-id"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                    >
                      <option value="">-- No specific order (General Inquiry) --</option>
                      {myOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.orderNumber} • ₱{Number(o.totalAmount).toFixed(2)} • {o.store?.name} ({o.orderStatus})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="contact-order-id"
                      type="text"
                      value={orderId}
                      onChange={(e) => setOrderId(e.target.value)}
                      placeholder="Paste Order UUID if referencing a transaction…"
                      className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400 font-mono"
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-subject" className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Subject / Concern Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Brief summary of your concern…"
                    className="w-full bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-description" className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Detailed Message &amp; Explanation <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="contact-description"
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Explain the details, dates, store name, campus location, and desired resolution…"
                    className="w-full bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0284C7] dark:focus:border-amber-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-evidence" className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center justify-between">
                    <span>Evidence Photos or URLs (Optional)</span>
                    <span className="text-slate-600 dark:text-slate-400 text-[11px] normal-case tracking-normal font-medium">Upload images or paste links</span>
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={uploadingEvidence || !isAuthenticated}
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []).slice(0, 5);
                      if (!files.length) return;
                      setUploadingEvidence(true);
                      try {
                        const uploaded = await uploadMultipleFiles(files, "complaints");
                        const urls = (Array.isArray(uploaded) ? uploaded : [])
                          .map((u) => (typeof u === "string" ? u : u?.url || u?.secure_url))
                          .filter(Boolean);
                        if (urls.length > 0) {
                          setEvidenceUrlsText((prev) =>
                            [prev.trim(), ...urls].filter(Boolean).join("\n")
                          );
                          toast.success(`Uploaded ${urls.length} evidence photo(s).`);
                        }
                      } catch (err) {
                        toast.error(getErrorMessage(err, "Could not upload evidence photo(s)."));
                      } finally {
                        setUploadingEvidence(false);
                        e.target.value = "";
                      }
                    }}
                    className="block w-full text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-sky-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0369A1] hover:file:bg-sky-100"
                  />
                  {uploadingEvidence && (
                    <p className="text-[11px] text-sky-600 dark:text-amber-300">Uploading evidence photos…</p>
                  )}
                  <textarea
                    id="contact-evidence"
                    rows={2}
                    value={evidenceUrlsText}
                    onChange={(e) => setEvidenceUrlsText(e.target.value)}
                    placeholder="Screenshot or photo URLs (one link per line)…"
                    className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white p-3 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-[#0369A1] dark:focus:border-amber-400 font-mono"
                  />
                </div>
                </fieldset>

                <button
                  type="submit"
                  disabled={submitting || !isAuthenticated}
                  className="w-full py-3 px-6 rounded-xl bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 font-extrabold text-sm shadow-md transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {!isAuthenticated
                      ? "Sign In Required to Send Ticket"
                      : submitting
                        ? "Submitting to Admin Queue…"
                        : "Send Ticket to QCU Administration"}
                  </span>
                </button>
              </form>
            </div>

            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Pin className="w-4 h-4 text-[#0284C7] dark:text-amber-400" aria-hidden="true" />
                  <span>Administrative Guidelines</span>
                </h3>
                <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2.5 list-disc list-inside leading-relaxed">
                  <li>
                    <strong className="text-slate-900 dark:text-white">Fair Dispute Resolution:</strong> Admins mediate campus transactions objectively.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-white">Campus Pickup Safety:</strong> Meetups should occur in designated public campus lobbies.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-white">Keep Receipts:</strong> Save your PayMongo / GCash confirmation until pickup completes.
                  </li>
                </ul>
              </div>

              {user && (
                <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
                  <div className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
                    Signed-In Identity
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{user.fullName}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {user.email} • {user.qcuIdNumber}
                  </div>
                  <div
                    className={`text-xs font-bold mt-1 ${
                      isVerified ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {isVerified ? `Verified QCU Member (${user.role})` : `Verification: ${user.verificationStatus || "PENDING"}`}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: My Tickets */}
        {activeTab === "tickets" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Your Submitted Support Tickets</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Track status updates and administrator resolution notes.
                </p>
              </div>
              <button
                type="button"
                onClick={loadData}
                disabled={loadingTickets}
                className="text-xs px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 font-semibold disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingTickets ? "animate-spin" : ""}`} aria-hidden="true" />
                <span>Refresh Status</span>
              </button>
            </div>

            {!isAuthenticated ? (
              <EmptyState
                variant="complaints"
                title="Sign in to view your support tickets"
                description="Your personal support history and administrator responses appear once you sign in."
                action={
                  <Link
                    to="/login"
                    state={{ from: location.pathname }}
                    className="px-5 py-2.5 rounded-xl bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
                  >
                    Sign In
                  </Link>
                }
              />
            ) : loadingTickets ? (
              <SkeletonTableRows rows={3} />
            ) : myTickets.length === 0 ? (
              <EmptyState
                variant="complaints"
                title="No tickets submitted yet"
                description="You have not filed any inquiries or disputes yet."
                action={
                  <button
                    type="button"
                    onClick={() => setActiveTab("submit")}
                    className="px-5 py-2.5 rounded-xl bg-[#0284C7] dark:bg-amber-400 text-white dark:text-slate-950 text-xs font-extrabold"
                  >
                    Submit a Ticket
                  </button>
                }
              />
            ) : (
              <>
                <div className="space-y-4">
                  {pagedTickets.map((ticket) => {
                    const badge = STATUS_BADGES[ticket.status] || STATUS_BADGES.OPEN;
                    return (
                      <article
                        key={ticket.id}
                        className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono">Ticket #{ticket.id.slice(0, 8)}</span>
                              <span>•</span>
                              <span>{new Date(ticket.createdAt).toLocaleString()}</span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900 dark:text-white">{ticket.subject}</h3>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border self-start sm:self-auto ${badge.bg}`}
                          >
                            <span className={`w-2 h-2 rounded-full ${badge.dot}`} />
                            <span>{badge.label}</span>
                          </span>
                        </div>

                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                          {ticket.description}
                        </p>

                        {ticket.order && (
                          <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center justify-between gap-2">
                            <span className="text-slate-600 dark:text-slate-400">
                              Attached Order: <strong className="text-slate-900 dark:text-white font-mono">{ticket.order.orderNumber}</strong>
                            </span>
                            <span className="text-[#0284C7] dark:text-amber-400 font-bold">
                              Total: ₱{Number(ticket.order.totalAmount).toFixed(2)}
                            </span>
                          </div>
                        )}

                        {ticket.adminResolutionNote ? (
                          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/40 p-4 rounded-xl space-y-1.5">
                            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                              <span>Official Administrator Resolution Note</span>
                            </div>
                            <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 font-medium whitespace-pre-line">
                              {ticket.adminResolutionNote}
                            </p>
                          </div>
                        ) : ticket.status === "OPEN" ? (
                          <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 p-3 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>An administrator has received your ticket and will review it during campus office hours.</span>
                          </div>
                        ) : null}

                        {ticket.evidenceUrls?.length > 0 && (
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-500 dark:text-slate-400">
                            <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Attachments ({ticket.evidenceUrls.length}):</span>
                            {ticket.evidenceUrls.map((url, idx) => (
                              <a
                                key={idx}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[#0284C7] dark:text-amber-400 hover:underline font-mono"
                              >
                                [Evidence #{idx + 1}]
                              </a>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>

                <Pagination
                  page={page}
                  totalPages={totalPages}
                  totalItems={myTickets.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        )}
      </div>
    </Wrapper>
  );
}
