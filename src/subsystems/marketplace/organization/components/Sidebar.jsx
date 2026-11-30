import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../../../hooks/useAuth";
import { useToast } from "../../../../components/toast";
import { useGlobalTheme } from "../../../../lib/theme.js";
import {
  getModalStackIndex,
  isTopModal,
  registerModal,
  unregisterModal,
} from "../../../../lib/modalStack.js";
import { useScrollLock } from "../../shared/hooks/useScrollLock.js";
import { useSellerBrand } from "../../shared/SellerBrandContext.jsx";
import { SELLER_ROOT_CLASSES } from "../../shared/sellerBrand.js";
import ConfirmDialog from "../../../orders/components/Dialogs/ConfirmDialog.jsx";
import darkLogoImage from "../../../auth/assets/bizzyqcu-logo.png";
import "../../../auth/components/DotGridBackground.css";
import "./SellerTheme.css";
import "./SellerSidebar.css";

import {
  LayoutDashboard,
  Package,
  Boxes,
  ClipboardList,
  BarChart3,
  MessageSquare,
  Settings,
  LogOut,
  Lock,
  X,
  Building2,
  UserCheck,
  Users,
} from "lucide-react";

let lastSellerNavIndex = null;
let lastSellerBrandKey = null;

function BrandIcon({ iconKey, className }) {
  if (iconKey === "building") return <Building2 className={className} aria-hidden="true" />;
  if (iconKey === "user-check") return <UserCheck className={className} aria-hidden="true" />;
  return <Users className={className} aria-hidden="true" />;
}

export default function Sidebar() {
  const drawerId = useId();
  const [drawerZ, setDrawerZ] = useState(70);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const { theme, isDark } = useGlobalTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useScrollLock(mobileOpen);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const stackIdx = registerModal(drawerId);
    setDrawerZ(70 + stackIdx * 2);
    const onKey = (e) => {
      if (e.key === "Escape" && isTopModal(drawerId)) {
        e.stopPropagation();
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unregisterModal(drawerId);
    };
  }, [mobileOpen, drawerId]);

  const brand = useSellerBrand();
  const { basePrefix, portalLabel, rootClass, iconKey, theme: brandTheme } = brand;

  const isUnapprovedSeller =
    user?.role === "SELLER" &&
    (user?.verificationStatus !== "VERIFIED" ||
      (user?.sellerProfile?.verificationStatus &&
        user.sellerProfile.verificationStatus !== "VERIFIED"));

  const navItems = [
    { to: `${basePrefix}/dashboard`, icon: LayoutDashboard, label: "Dashboard" },
    { to: `${basePrefix}/products`, icon: Package, label: "Products" },
    { to: `${basePrefix}/inventory`, icon: Boxes, label: "Inventory Management" },
    { to: `${basePrefix}/orders`, icon: ClipboardList, label: "Orders" },
    { to: `${basePrefix}/analytics`, icon: BarChart3, label: "Reports & Analytics" },
    { to: `${basePrefix}/messages`, icon: MessageSquare, label: "Messages" },
    { to: `${basePrefix}/settings`, icon: Settings, label: "Account Settings" },
  ];

  const matchedIndex = navItems.findIndex(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`)
  );
  const activeIndex = matchedIndex >= 0 ? matchedIndex : 0;

  const [displayIndex, setDisplayIndex] = useState(() =>
    lastSellerBrandKey === brand.key && lastSellerNavIndex !== null
      ? lastSellerNavIndex
      : activeIndex
  );

  useEffect(() => {
    lastSellerBrandKey = brand.key;
    lastSellerNavIndex = activeIndex;
    if (displayIndex === activeIndex) return undefined;
    const rafId = window.requestAnimationFrame(() => setDisplayIndex(activeIndex));
    return () => window.cancelAnimationFrame(rafId);
  }, [activeIndex, brand.key, displayIndex]);

  // Scope seller-portal and tier-specific CSS classes to the active Seller view without stripping global .dark theme on unmount
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(...SELLER_ROOT_CLASSES);
    root.classList.add("seller-portal", rootClass);
    return () => {
      root.classList.remove("seller-portal", rootClass);
    };
  }, [rootClass]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleToggle = () => setMobileOpen((prev) => !prev);
    const handleKey = (e) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("seller-sidebar-toggle", handleToggle);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("seller-sidebar-toggle", handleToggle);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  const handleLogout = async () => {
    setConfirmSignOut(false);
    await logout();
    toast.info("Signed out of Seller Portal.");
    navigate("/seller-login-form");
  };

  const userInitial = user?.fullName
    ? user.fullName[0].toUpperCase()
    : (brand.defaultStoreName?.[0] || "S").toUpperCase();

  const renderSidebarNav = (label, isDrawer) => (
    <div className="seller-nav-wrap">
      <nav className="seller-nav" aria-label={label} style={{ "--i": displayIndex }}>
        <span className="tab" aria-hidden="true" />
        {navItems.map(({ to, icon: IconComp, label: itemLabel }) => {
          const locked =
            isUnapprovedSeller && !to.endsWith("/dashboard") && !to.endsWith("/settings");
          if (locked) {
            return (
              <div
                key={to}
                aria-disabled="true"
                title="Available after admin approval"
                className="seller-nav-item"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <IconComp className="w-4 h-4 shrink-0 opacity-75" aria-hidden="true" />
                  <span className="text-sm truncate">{itemLabel}</span>
                </span>
                <Lock className="w-3.5 h-3.5 shrink-0 opacity-70" aria-hidden="true" />
              </div>
            );
          }
          return (
            <NavLink
              key={to}
              to={to}
              onClick={() => isDrawer && setMobileOpen(false)}
              className="seller-nav-item"
            >
              <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-sm truncate">{itemLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );

  const sidebarBody = (isDrawer = false) => (
    <aside
      className={`seller-sidebar-aside ${
        isDrawer ? "seller-sidebar-drawer max-w-[85vw] shadow-2xl " : ""
      }w-72 h-full flex flex-col justify-between overflow-y-auto overflow-x-hidden`}
    >
      <div>
        {/* Top bar aligned at exact h-16 to match SellerTopBar border seamlessly */}
        <div className="h-16 px-6 border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
          <Link
            to={`${basePrefix}/dashboard`}
            onClick={() => isDrawer && setMobileOpen(false)}
            aria-label={`BizzyQCU ${portalLabel}`}
            className="flex items-center gap-2.5 group focus:outline-none min-w-0"
          >
            <img
              src={darkLogoImage}
              alt="BizzyQCU"
              className="h-8 w-auto object-contain select-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.22)] transition-transform duration-200 group-hover:scale-[1.03]"
            />
          </Link>

          {isDrawer && (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation drawer"
              className="lg:hidden p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="px-6 pt-5 pb-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-100/85 dark:text-sky-200/75">
            <BrandIcon iconKey={iconKey} className="w-3.5 h-3.5 shrink-0" />
            <span>{portalLabel}</span>
          </p>
        </div>

        {renderSidebarNav(isDrawer ? "Mobile seller navigation" : "Seller navigation", isDrawer)}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-white/15 space-y-2.5 shrink-0">
        <div className="px-3.5 py-3 rounded-2xl bg-white/15 dark:bg-white/10 border border-white/20 flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-full font-black flex items-center justify-center text-xs shrink-0 ${brandTheme.sidebarAvatar}`}
          >
            {userInitial}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold text-white truncate">
              {user?.fullName || brand.defaultStoreName}
            </div>
            <div className={`text-[11px] font-mono font-semibold truncate ${brandTheme.sidebarUserMeta}`}>
              {user?.qcuIdNumber || user?.email || brand.portalLabel}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isDrawer) setMobileOpen(false);
            setConfirmSignOut(true);
          }}
          aria-label="Sign out of Seller Portal"
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-extrabold text-white bg-white/15 hover:bg-rose-500 border border-white/25 hover:border-rose-400 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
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
      {/* Desktop Sticky Sidebar (first flex sibling so .seller-sidebar ~ * CSS rules apply) */}
      <div
        data-theme={theme}
        data-brand={brand.key}
        className={`${isDark ? "dark " : ""}seller-sidebar seller-sidebar-shell hidden lg:flex shrink-0 sticky top-0 h-screen z-30`}
      >
        {sidebarBody(false)}
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && typeof document !== "undefined" && createPortal(
        <div
          style={{ zIndex: Math.max(drawerZ, 70 + getModalStackIndex(drawerId) * 2) }}
          className="fixed inset-0 lg:hidden flex bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Seller menu"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div
            data-theme={theme}
            data-brand={brand.key}
            className={`seller-sidebar-shell relative z-10 h-full ${isDark ? "dark" : ""}`}
          >
            {sidebarBody(true)}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
