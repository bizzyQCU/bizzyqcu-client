import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../../components/Icon.jsx'
import { SkeletonGrid } from '../../components/Skeleton.jsx'
import { useToast } from '../../components/toast'
import ConfirmDialog from './components/Dialogs/ConfirmDialog.jsx'
import MessageWidget from './components/Messages/MessageWidget.jsx'
import Popover from './components/MobileUI/Popover.jsx'
import MobileTabBar from './components/MobileUI/MobileTabBar.jsx'
import ThemeToggleButton from '../../components/ThemeToggleButton.jsx'
import { useTheme } from './theme/useTheme.js'
import { useCart } from '../../lib/CartContext.jsx'
import { useMessages } from '../../lib/MessageContext.jsx'
import { getInitials, getVerificationLabel } from '../../lib/userDisplay.js'
import { useAuth } from '../../hooks/useAuth'
import { destinationFor as sellerDestinationFor } from '../auth/utils/sellerRedirect.js'
import useIsMobile from '../../hooks/useIsMobile.js'
import useLiveSync from '../../hooks/useLiveSync.js'
import { getMyOrders } from './api.js'
import darkLogoImage from '../auth/assets/bizzyqcu-logo.png'

const logo = '/logo-clear.png'

const BUYER_CATEGORIES = [
  { label: 'All Categories', to: '/marketplace' },
  { label: 'Food & Beverages', to: '/marketplace?category=Food%20%26%20Beverages' },
  { label: 'Apparel & Uniforms', to: '/marketplace?category=Apparel%20%26%20Uniforms' },
  { label: 'Academic & Stationery', to: '/marketplace?category=Academic%20%26%20Stationery' },
  { label: 'Tech & Accessories', to: '/marketplace?category=Tech%20%26%20Accessories' },
]

const READ_NOTIFS_KEY = 'bizzyqcu_buyer_notifs_read_v1'

const navClass = ({ isActive }) =>
  `relative pb-1 whitespace-nowrap transition-colors hover:text-[#0369A1] dark:hover:text-amber-300 ${
    isActive
      ? "text-[#0369A1] dark:text-amber-400 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2.5px] after:rounded-full after:bg-[#FFD444] dark:after:bg-amber-400 after:content-['']"
      : 'text-slate-600 dark:text-slate-200'
  }`

// Buyer-side shell: floating header, authenticated profile menu, and cart on phones.
export default function OrdersLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const { user, isAuthenticated, isSeller, isAdmin, loading: authLoading, logout } = useAuth()
  const { count } = useCart()
  useTheme()
  const mobile = useIsMobile()
  const { open: chatOpen } = useMessages()
  const covered = /^\/(cart|messages)/.test(pathname)
  const fullScreen = /^\/(stores\/|cart|checkout|payment|orders\/|messages)/.test(pathname)

  const [menuOpen, setMenuOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [navSearch, setNavSearch] = useState(() => searchParams.get('search') || '')
  const [unreadCount, setUnreadCount] = useState(0)

  const urlSearch = searchParams.get('search') || ''

  useEffect(() => {
    setNavSearch(urlSearch)
  }, [urlSearch])

  useEffect(() => {
    setMenuOpen(false)
    setCategoriesOpen(false)
  }, [pathname, urlSearch])

  const computeUnread = useCallback(async () => {
    if (!isAuthenticated || isAdmin) {
      setUnreadCount(0)
      return
    }
    try {
      const readRaw = localStorage.getItem(READ_NOTIFS_KEY)
      const readIds = new Set(readRaw ? JSON.parse(readRaw) : [])
      const res = await getMyOrders()
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
      const unread = list.filter((o) => !readIds.has(`${o.id}:${o.orderStatus}`)).length
      setUnreadCount(unread)
    } catch {
      // keep existing count on transient fetch error
    }
  }, [isAuthenticated, isAdmin])

  useEffect(() => {
    computeUnread()
    const onUpdate = () => computeUnread()
    window.addEventListener('bizzyqcu:notifs-updated', onUpdate)
    return () => window.removeEventListener('bizzyqcu:notifs-updated', onUpdate)
  }, [computeUnread, pathname])

  useLiveSync(computeUnread, {
    topics: ['orders'],
    intervalMs: 6000,
    enabled: isAuthenticated && !isAdmin,
  })

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    const q = navSearch.trim()
    if (pathname.startsWith('/marketplace') || pathname === '/stores') {
      const next = new URLSearchParams(searchParams)
      if (q) next.set('search', q)
      else next.delete('search')
      setSearchParams(next, { replace: true })
    } else {
      navigate(q ? `/marketplace?search=${encodeURIComponent(q)}` : '/marketplace')
    }
  }

  const clearSearch = () => {
    setNavSearch('')
    if (pathname.startsWith('/marketplace') || pathname === '/stores') {
      const next = new URLSearchParams(searchParams)
      next.delete('search')
      setSearchParams(next, { replace: true })
    } else {
      navigate('/marketplace')
    }
  }

  // On phones, "Message seller" opens the full-screen messages page instead of the chat window.
  useEffect(() => {
    if (mobile && isAuthenticated && chatOpen && pathname !== '/messages') navigate('/messages')
  }, [mobile, isAuthenticated, chatOpen, pathname, navigate])

  // Wait for auth check so seller accounts never flash buyer marketplace routes.
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0b1120] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="h-14 w-full animate-pulse rounded-full bg-slate-200/80 dark:bg-slate-800/80" />
          <SkeletonGrid count={6} />
        </div>
      </div>
    )
  }

  // Sellers cannot browse or shop in the buyer marketplace; send them to their seller dashboard.
  if (isAuthenticated && isSeller) {
    return <Navigate to={sellerDestinationFor(user)} replace />
  }

  const initials = isAuthenticated ? getInitials(user?.fullName, 'Q') : '?'
  const displayName = isAuthenticated ? user?.fullName || 'QCU User' : 'Guest'
  const subtitle = isAuthenticated
    ? [user?.qcuIdNumber, getVerificationLabel(user?.verificationStatus)].filter(Boolean).join(' · ')
    : 'Not signed in'

  const handleSignOut = async () => {
    setConfirmSignOut(false)
    await logout()
    toast.info('Signed out of BizzyQCU.')
    navigate('/login', { replace: true })
  }

  const profileMenu = (
    <div className="relative">
      <button
        type="button"
        data-popover-trigger
        aria-label="Profile menu"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-full py-0.5 pl-1.5 pr-1 transition hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-100 ring-2 ring-white dark:ring-slate-900">
          {initials}
        </span>
        <Icon name={menuOpen ? 'chevronUp' : 'chevronDown'} className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
      </button>
      <Popover
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        className="right-0 z-50 mt-2 w-60 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-lg"
      >
        <div role="menu" aria-label="Account navigation">
          <div className="border-b border-slate-100 dark:border-slate-800 px-3 py-2 mb-1">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">{displayName}</p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          {isAuthenticated ? (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/profile')
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Profile
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/account')
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Account &amp; Security
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/orders')
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                My Orders
              </button>
              {isAdmin && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    navigate('/admin')
                  }}
                  className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-amber-600 dark:text-amber-400 transition hover:bg-amber-50 dark:hover:bg-amber-950/40"
                >
                  Admin Console
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  setConfirmSignOut(true)
                }}
                className="mt-1 w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-600 dark:text-rose-400 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/login')
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-[#0284C7] dark:text-sky-400 transition hover:bg-sky-50 dark:hover:bg-sky-950/40"
              >
                Sign in
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  navigate('/signup')
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Create account
              </button>
            </>
          )}
        </div>
      </Popover>
    </div>
  )

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC] dark:bg-[#0b1120] text-slate-800 dark:text-slate-100 antialiased">
      <ConfirmDialog
        open={confirmSignOut}
        title="Are you sure you want to log out?"
        message="You will be signed out of your BizzyQCU account and will need to log in again to place or manage orders."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        tone="danger"
        icon="logout"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={handleSignOut}
      />

      {mobile && !covered && (
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5">
          <Link to="/marketplace" className="flex items-center" aria-label="BizzyQCU Marketplace">
            <img src={logo} alt="BizzyQCU" className="h-7 w-auto dark:hidden" />
            <img src={darkLogoImage} alt="BizzyQCU" className="hidden h-7 w-auto dark:block" />
          </Link>
          <div className="flex items-center gap-1.5">
            <ThemeToggleButton />
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  id="cart-button"
                  aria-label={`Cart (${count} items)`}
                  onClick={() => navigate('/cart')}
                  className="relative rounded-full p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Icon name="cart" className="h-5 w-5" strokeWidth={1.8} />
                  {count > 0 && (
                    <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0284C7] dark:bg-amber-400 px-1 text-[10px] font-bold text-white dark:text-slate-950 ring-2 ring-white dark:ring-slate-900">
                      {count}
                    </span>
                  )}
                </button>
                {profileMenu}
              </>
            ) : (
              <Link
                to="/login"
                state={{ from: pathname }}
                className="px-3.5 py-1.5 rounded-full bg-[#0284C7] hover:bg-[#0369A1] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap"
              >
                Log In
              </Link>
            )}
          </div>
        </header>
      )}

      {!mobile && (
        <header className="z-40 flex shrink-0 justify-center px-4 pt-3">
          <div className="flex w-full max-w-7xl items-center justify-between gap-4 rounded-full border border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-5 py-2.5 shadow-[0_6px_24px_-6px_rgba(15,23,42,0.12)] dark:shadow-[0_8px_28px_-6px_rgba(0,0,0,0.5)]">
            <Link to="/marketplace" className="flex shrink-0 items-center" aria-label="BizzyQCU Marketplace">
              <img src={logo} alt="BizzyQCU" className="h-8 w-auto dark:hidden" />
              <img src={darkLogoImage} alt="BizzyQCU" className="hidden h-8 w-auto dark:block" />
            </Link>

            <nav aria-label="Marketplace navigation" className="flex items-center gap-5 lg:gap-6 text-xs font-bold uppercase tracking-wider">
              <NavLink to="/marketplace" end className={navClass}>Marketplace</NavLink>
              <NavLink to="/stores" className={navClass}>Sellers</NavLink>

              <div className="relative">
                <button
                  type="button"
                  data-popover-trigger
                  aria-haspopup="menu"
                  aria-expanded={categoriesOpen}
                  onClick={() => setCategoriesOpen((o) => !o)}
                  className="inline-flex items-center gap-1 pb-1 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-200 transition-colors hover:text-[#0369A1] dark:hover:text-amber-300"
                >
                  <span>Categories</span>
                  <Icon name={categoriesOpen ? 'chevronUp' : 'chevronDown'} className="h-3.5 w-3.5" />
                </button>
                <Popover
                  open={categoriesOpen}
                  onClose={() => setCategoriesOpen(false)}
                  className="left-0 z-50 mt-2 w-56 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-xl"
                >
                  <div role="menu" aria-label="Product categories">
                    {BUYER_CATEGORIES.map((cat) => (
                      <button
                        key={cat.label}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setCategoriesOpen(false)
                          navigate(cat.to)
                        }}
                        className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold normal-case tracking-normal text-slate-700 dark:text-slate-200 transition hover:bg-sky-50 dark:hover:bg-slate-800 hover:text-[#0369A1] dark:hover:text-amber-300"
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </Popover>
              </div>

              {isAuthenticated && <NavLink to="/orders" className={navClass}>Orders</NavLink>}
              <NavLink to="/marketplace/support" className={navClass}>Support</NavLink>
              {isAdmin && (
                <NavLink to="/admin" className={navClass}>Admin</NavLink>
              )}
            </nav>

            <form onSubmit={handleSearchSubmit} className="relative hidden md:block w-48 lg:w-64">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                placeholder="Search products or stores…"
                aria-label="Search marketplace products or stores"
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                className="w-full rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 py-1.5 pl-8 pr-8 text-xs placeholder:text-slate-600 dark:placeholder:text-slate-400 text-slate-800 dark:text-slate-100 focus:border-[#0369A1] dark:focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-[#0369A1] dark:focus:ring-amber-400"
              />
              {navSearch && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  <Icon name="x" className="h-3.5 w-3.5" />
                </button>
              )}
            </form>

            <div className="flex items-center gap-2.5">
              {isAuthenticated ? (
                <>
                  <button
                    type="button"
                    aria-label="Messages"
                    onClick={() => navigate('/messages')}
                    className={`rounded-full p-2 transition hover:bg-slate-100 dark:hover:bg-slate-800 ${
                      pathname.startsWith('/messages')
                        ? 'text-[#0284C7] dark:text-amber-400 bg-sky-50 dark:bg-slate-800'
                        : 'text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    <Icon name="chat" className="h-4.5 w-4.5" strokeWidth={1.8} />
                  </button>

                  <button
                    type="button"
                    aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                    onClick={() => navigate('/notifications')}
                    className={`relative rounded-full p-2 transition hover:bg-slate-100 dark:hover:bg-slate-800 ${
                      pathname.startsWith('/notifications')
                        ? 'text-[#0284C7] dark:text-amber-400 bg-sky-50 dark:bg-slate-800'
                        : 'text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    <Icon name="bell" className="h-4.5 w-4.5" strokeWidth={1.8} />
                    {unreadCount > 0 && (
                      <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white dark:ring-slate-900">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    id="cart-button"
                    aria-label={`Cart (${count} items)`}
                    onClick={() => navigate('/cart')}
                    className={`relative rounded-full p-2 transition hover:bg-slate-100 dark:hover:bg-slate-800 ${
                      pathname.startsWith('/cart')
                        ? 'text-[#0284C7] dark:text-amber-400 bg-sky-50 dark:bg-slate-800'
                        : 'text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    <Icon name="cart" className="h-5 w-5" strokeWidth={1.8} />
                    {count > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0284C7] dark:bg-amber-400 px-1 text-[10px] font-bold text-white dark:text-slate-950 ring-2 ring-white dark:ring-slate-900">
                        {count}
                      </span>
                    )}
                  </button>

                  <ThemeToggleButton />
                  {profileMenu}
                </>
              ) : (
                <>
                  <ThemeToggleButton />
                  <Link
                    to="/login"
                    state={{ from: pathname }}
                    className="px-3.5 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    Log In
                  </Link>
                  <Link
                    to="/signup"
                    className="px-3.5 py-1.5 rounded-full bg-[#0369A1] hover:bg-[#075985] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      <main className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 md:pb-12 sm:px-6 lg:px-8">
          <Outlet />
        </div>
      </main>

      {mobile && !fullScreen && isAuthenticated && <MobileTabBar unread={unreadCount} />}
      {!mobile && isAuthenticated && <MessageWidget />}
    </div>
  )
}
