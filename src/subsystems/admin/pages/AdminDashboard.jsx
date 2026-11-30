import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  getModalStackIndex,
  isTopModal,
  registerModal,
  unregisterModal,
} from "../../../lib/modalStack.js";
import {
  BarChart3,
  ExternalLink,
  LogOut,
  Menu,
  MessageSquareWarning,
  PackageCheck,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Store,
  TrendingUp,
  Users,
  UserX,
  X,
} from "lucide-react";
import darkLogoImage from "../../auth/assets/bizzyqcu-logo.png";
import { DotGridBackground } from "../../auth/components";
import ThemeToggleButton from "../../../components/ThemeToggleButton.jsx";
import { useGlobalTheme } from "../../../lib/theme.js";
import { useAuth } from "../../../hooks";
import { destinationFor } from "../../auth/utils/sellerRedirect.js";
import { useToast } from "../../../components/toast";
import { useScrollLock } from "../../marketplace/shared/hooks/useScrollLock.js";
import { SkeletonKpiRow, SkeletonTableRows } from "../../../components/Skeleton.jsx";
import ConfirmDialog from "../../orders/components/Dialogs/ConfirmDialog.jsx";
import AnalyticsTab from "../components/AnalyticsTab";
import VerificationTab from "../components/VerificationTab";
import ComplaintsTab from "../components/ComplaintsTab";
import DuplicatesTab from "../components/DuplicatesTab";
import DemandTab from "../components/DemandTab";
import AuditLogTab from "../components/AuditLogTab";
import ModerationTab from "../components/ModerationTab";
import ProductControlsTab from "../components/ProductControlsTab";
import "./AdminDashboard.css";

const NAV_TABS = [
  { id: "complaints", label: "Complaints", icon: MessageSquareWarning },
  { id: "verification", label: "Verification Queue", icon: ShieldCheck },
  { id: "moderation", label: "User Moderation", icon: UserX },
  { id: "products", label: "Product Controls", icon: PackageCheck },
  { id: "audit", label: "Audit & Transactions", icon: ScrollText },
  { id: "analytics", label: "Page Analytics", icon: BarChart3 },
  { id: "demand", label: "Demand Trends", icon: TrendingUp },
  { id: "duplicates", label: "Duplicate Scan", icon: Users },
];

function BrandIdentity({ onClick, onDarkSurface = false }) {
  return (
    <Link
      to="/"
      onClick={onClick}
      aria-label="BizzyQCU Home"
      className="flex items-center gap-2.5 group focus:outline-none"
    >
      {onDarkSurface ? (
        <img
          src={darkLogoImage}
          alt="BizzyQCU"
          className="h-8 sm:h-9 w-auto object-contain select-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-200 group-hover:scale-[1.03]"
        />
      ) : (
        <>
          <img
            src="/logo-clear.png"
            alt="BizzyQCU"
            className="h-8 sm:h-9 w-auto object-contain select-none transition-transform duration-200 group-hover:scale-[1.03] dark:hidden"
          />
          <img
            src={darkLogoImage}
            alt="BizzyQCU"
            className="hidden dark:block h-8 sm:h-9 w-auto object-contain select-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </>
      )}
      <span
        className={
          onDarkSurface
            ? "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 text-white border border-white/30 dark:bg-amber-400/15 dark:text-amber-300 dark:border-amber-400/30"
            : "px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-50 dark:bg-amber-400/15 text-[#0284C7] dark:text-amber-300 border border-sky-200 dark:border-amber-400/30"
        }
      >
        Admin
      </span>
    </Link>
  );
}

export default function AdminDashboard() {
  const drawerId = useId();
  const [drawerZ, setDrawerZ] = useState(70);
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTabParam = searchParams.get("tab");
  const activeTab = NAV_TABS.some((t) => t.id === rawTabParam) ? rawTabParam : "complaints";
  const setActiveTab = (nextTab) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const { theme } = useGlobalTheme();
  const { user, loading, isAuthenticated, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  useScrollLock(mobileMenuOpen);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const stackIdx = registerModal(drawerId);
    setDrawerZ(70 + stackIdx * 2);
    const onKey = (e) => {
      if (e.key === "Escape" && isTopModal(drawerId)) {
        e.stopPropagation();
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unregisterModal(drawerId);
    };
  }, [mobileMenuOpen, drawerId]);

  if (loading) {
    return (
      <DotGridBackground
        data-theme={theme}
        className={`${theme === "dark" ? "dark " : ""}min-h-screen text-slate-900 dark:text-white p-6 sm:p-10 space-y-6`}
      >
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="h-16 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 animate-pulse" />
          <SkeletonKpiRow count={4} />
          <SkeletonTableRows rows={5} />
        </div>
      </DotGridBackground>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: "/admin" }} />;
  }

  if (!isAdmin) {
    return (
      <DotGridBackground
        data-theme={theme}
        className={`${theme === "dark" ? "dark " : ""}min-h-screen text-slate-900 dark:text-white flex items-center justify-center px-4 py-12`}
      >
        <div className="max-w-md w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-8 text-center shadow-xl space-y-4">
          <div className="mx-auto flex justify-center">
            <BrandIdentity />
          </div>
          <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">Administrator Access Required</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Your signed-in account ({user?.role || "USER"}) does not have permission to view the BizzyQCU Administration Console.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
            <Link
              to={user?.role === "SELLER" ? destinationFor(user) : "/marketplace"}
              className="px-6 py-2.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-extrabold shadow-sm transition-colors"
            >
              Return to Portal
            </Link>
            <Link
              to="/login"
              className="px-6 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </DotGridBackground>
    );
  }

  const handleSignOut = async () => {
    setConfirmSignOut(false);
    await logout();
    toast.info("Signed out of Administration Console.");
    navigate("/login", { replace: true });
  };

  const activeIndex = Math.max(
    0,
    NAV_TABS.findIndex((t) => t.id === activeTab)
  );
  const activeTabInfo = NAV_TABS[activeIndex] || NAV_TABS[0];

  const renderSidebarNav = (label, onPick) => (
    <div className="admin-nav-wrap">
      <nav className="admin-nav" aria-label={label} style={{ "--i": activeIndex }}>
        <span className="tab" aria-hidden="true" />
        {NAV_TABS.map((tab) => {
          const IconComp = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                setActiveTab(tab.id);
                onPick?.();
              }}
              className="admin-nav-item"
            >
              <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-sm truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div
      data-theme={theme}
      className={`admin-shell ${theme === "dark" ? "dark " : ""}min-h-screen flex w-full text-slate-900 dark:text-white font-sans selection:bg-[#0284C7] selection:text-white dark:selection:bg-amber-400 dark:selection:text-slate-950`}
    >
      <ConfirmDialog
        open={confirmSignOut}
        title="Are you sure you want to log out?"
        message="You will be signed out of the Admin Console and will need to log in again to access administrator tools."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        tone="danger"
        icon="logout"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={handleSignOut}
      />
      {/* Desktop Sticky Sidebar */}
      <aside className="admin-sidebar hidden lg:flex w-72 shrink-0 sticky top-0 h-screen flex-col justify-between">
        <div>
          <div className="h-20 px-6 border-b border-white/15 flex items-center justify-between">
            <BrandIdentity onDarkSurface />
          </div>

          <div className="px-6 pt-5 pb-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-sky-100/85 dark:text-sky-200/75">
              Governance &amp; Trust
            </p>
          </div>

          {renderSidebarNav("Admin navigation")}
        </div>

        <div className="p-4 border-t border-white/15 space-y-2.5">
          <div className="px-3.5 py-3 rounded-2xl bg-white/15 dark:bg-white/10 border border-white/20 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white text-[#0284C7] dark:bg-amber-400/20 dark:text-amber-300 dark:border dark:border-amber-400/30 font-black flex items-center justify-center text-xs shrink-0">
              {user?.fullName ? user.fullName[0].toUpperCase() : "A"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-white truncate">
                {user?.fullName || "Admin Officer"}
              </div>
              <div className="text-[11px] text-sky-100 dark:text-amber-300 font-mono font-semibold truncate">
                {user?.qcuIdNumber || user?.email || "Administrator"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setConfirmSignOut(true)}
            aria-label="Sign out of Admin Console"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-extrabold text-white bg-white/15 hover:bg-rose-500 border border-white/25 hover:border-rose-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer (portaled so parent scroll/layout cannot clip it) */}
      {mobileMenuOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation menu"
            data-theme={theme}
            style={{ zIndex: Math.max(drawerZ, 70 + getModalStackIndex(drawerId) * 2) }}
            className={`admin-shell ${theme === "dark" ? "dark " : ""}fixed inset-0 lg:hidden flex bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm modal-overlay`}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setMobileMenuOpen(false);
            }}
          >
            <aside className="admin-sidebar admin-sidebar-drawer w-72 max-w-[85vw] h-full flex flex-col justify-between shadow-2xl">
              <div>
                <div className="h-20 px-5 border-b border-white/15 flex items-center justify-between">
                  <BrandIdentity onDarkSurface onClick={() => setMobileMenuOpen(false)} />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Close navigation drawer"
                    className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {renderSidebarNav("Mobile admin navigation", () => setMobileMenuOpen(false))}
              </div>

              <div className="p-4 border-t border-white/15 space-y-2.5">
                <div className="px-3.5 py-2.5 rounded-2xl bg-white/15 dark:bg-white/10 border border-white/20 text-xs">
                  <div className="font-extrabold text-white truncate">
                    {user?.fullName || "Admin Officer"}
                  </div>
                  <div className="text-sky-100 dark:text-amber-300 font-mono font-semibold truncate">
                    {user?.qcuIdNumber || user?.email}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold text-white bg-white/10 hover:bg-white/20 border border-white/20 transition-colors"
                  >
                    <span>Landing</span>
                  </Link>
                  <Link
                    to="/marketplace"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-extrabold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors"
                  >
                    <Store className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Marketplace</span>
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setConfirmSignOut(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-extrabold text-white bg-white/15 hover:bg-rose-500 border border-white/25 hover:border-rose-400 transition-colors"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </aside>
          </div>,
          document.body
        )}

      {/* Main Content Area */}
      <div className="admin-content-panel flex-1 min-w-0 flex flex-col">
        <header className="h-20 sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-md px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                  {activeTabInfo.label}
                </h1>
                <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-amber-400/15 text-[#0369A1] dark:text-amber-300 border border-sky-200 dark:border-amber-400/30">
                  QCU Verified Governance
                </span>
              </div>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                Quezon City University Campus Marketplace Administration Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <ThemeToggleButton />

            <Link
              to="/"
              className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white hover:bg-sky-50 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 hover:text-[#0369A1] dark:text-slate-200 transition-colors"
            >
              <span>Landing Page</span>
            </Link>

            <Link
              to="/marketplace"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-xs font-extrabold text-white dark:text-slate-950 shadow-sm transition-colors"
            >
              <Store className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Marketplace</span>
              <ExternalLink className="w-3 h-3 opacity-80" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              aria-label="Sign out"
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-xs font-bold text-rose-600 dark:text-rose-300"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 pb-16">
          <section>
            {activeTab === "complaints" && <ComplaintsTab />}
            {activeTab === "verification" && <VerificationTab />}
            {activeTab === "moderation" && <ModerationTab />}
            {activeTab === "products" && <ProductControlsTab />}
            {activeTab === "audit" && <AuditLogTab />}
            {activeTab === "analytics" && <AnalyticsTab />}
            {activeTab === "demand" && <DemandTab />}
            {activeTab === "duplicates" && <DuplicatesTab />}
          </section>
        </main>
      </div>
    </div>
  );
}
