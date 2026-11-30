import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  MessageSquare,
  Bell,
  User,
  Menu,
  Sun,
  Moon,
  Package,
  ClipboardList,
  CheckCheck,
} from 'lucide-react'
import { getSellerProducts } from '../../api'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../../orders/api'
import { useAuth } from '../../../../hooks/useAuth'
import { useGlobalTheme } from '../../../../lib/theme.js'
import useLiveSync from '../../../../hooks/useLiveSync.js'
import { useSellerBrand } from '../../shared/SellerBrandContext.jsx'

const SELLER_READ_NOTIFS_KEY = 'bizzyqcu_seller_notifs_read_v1'

function readSellerReadIds() {
  try {
    const raw = localStorage.getItem(SELLER_READ_NOTIFS_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export default function SellerTopBar({ onMessagesClick }) {
  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuth()
  const { isDark, toggleTheme } = useGlobalTheme()
  const brand = useSellerBrand()
  const { basePrefix, theme: brandTheme } = brand
  const isPendingApproval =
    !isAuthenticated ||
    user?.role !== 'SELLER' ||
    user?.verificationStatus !== 'VERIFIED' ||
    (user?.sellerProfile?.verificationStatus && user.sellerProfile.verificationStatus !== 'VERIFIED')

  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [serverUnreadCount, setServerUnreadCount] = useState(0)
  const [readIds, setReadIds] = useState(readSellerReadIds)
  const notifRef = useRef(null)

  const loadNotifications = useCallback(async () => {
    if (isPendingApproval) {
      setNotifications([])
      setServerUnreadCount(0)
      return
    }
    const next = []
    try {
      const [notifRes, productsRes] = await Promise.allSettled([
        getNotifications({ limit: 20 }),
        getSellerProducts({ limit: 50 }),
      ])

      if (notifRes.status === 'fulfilled') {
        const serverItems = Array.isArray(notifRes.value?.items)
          ? notifRes.value.items
          : Array.isArray(notifRes.value?.data)
            ? notifRes.value.data
            : []
        setServerUnreadCount(Number(notifRes.value?.unreadCount ?? serverItems.filter((n) => !n.isRead).length))
        for (const n of serverItems) {
          next.push({
            id: n.id,
            serverNotif: true,
            isRead: Boolean(n.isRead),
            kind: n.type === 'LOW_STOCK' ? 'stock' : 'order',
            title: n.title,
            subtitle: n.message,
            to: n.link || (n.orderId ? `${basePrefix}/orders?orderId=${encodeURIComponent(n.orderId)}` : `${basePrefix}/orders`),
          })
        }
      }

      if (productsRes.status === 'fulfilled') {
        const products = productsRes.value?.items || productsRes.value?.data || []
        for (const p of products) {
          const qty = Number(p.stockQuantity ?? 99)
          if (qty <= 5) {
            next.push({
              id: `stock-${p.id}`,
              kind: 'stock',
              title: qty === 0 ? `Out of stock: ${p.name}` : `Low stock: ${p.name}`,
              subtitle: `${qty} unit${qty === 1 ? '' : 's'} remaining`,
              to: `${basePrefix}/inventory`,
            })
          }
        }
      }
    } catch {
      // Ignore notification fetch failures silently
    }
    setNotifications(next)
  }, [basePrefix, isPendingApproval])

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  useLiveSync(loadNotifications, {
    topics: ['orders', 'products', 'messages'],
    intervalMs: 7000,
    enabled: !isPendingApproval,
  })

  useEffect(() => {
    if (!notifOpen) return undefined
    const onDown = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setNotifOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [notifOpen])

  const unreadLocalStockCount = notifications.filter(
    (n) => !n.serverNotif && !readIds.includes(n.id)
  ).length
  const unreadCount = serverUnreadCount + unreadLocalStockCount

  const markAllRead = () => {
    markAllNotificationsRead().catch(() => {})
    setServerUnreadCount(0)
    setNotifications((prev) => prev.map((n) => (n.serverNotif ? { ...n, isRead: true } : n)))
    const merged = Array.from(
      new Set([...readIds, ...notifications.filter((n) => !n.serverNotif).map((n) => n.id)])
    )
    setReadIds(merged)
    try {
      localStorage.setItem(SELLER_READ_NOTIFS_KEY, JSON.stringify(merged))
    } catch {
      // ignore storage error
    }
  }

  const handleMessages = () => {
    if (onMessagesClick) {
      onMessagesClick()
    } else {
      navigate(`${basePrefix}/messages`)
    }
  }

  return (
    <header className="h-16 bg-white/95 dark:bg-[#0b1120]/95 backdrop-blur-md border-b border-slate-200 dark:border-white/10 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-30 transition-colors shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('seller-sidebar-toggle'))}
          aria-label="Open seller navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <button
          type="button"
          onClick={(e) => toggleTheme(e.currentTarget)}
          className="p-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] transition-colors"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={handleMessages}
          className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.08] rounded-xl transition-colors"
          aria-label="Order Messages"
          title="Order Messages"
        >
          <MessageSquare className="w-5 h-5" />
        </button>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            aria-expanded={notifOpen}
            aria-haspopup="true"
            className="relative p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/[0.08] rounded-xl transition-colors"
            aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#0b1120]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              role="dialog"
              aria-label="Seller notifications"
              className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden z-50"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                    Store Alerts
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {unreadCount} unread updates
                  </p>
                </div>
                <button
                  type="button"
                  disabled={unreadCount === 0}
                  onClick={markAllRead}
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold hover:underline disabled:opacity-40 ${brandTheme.topBarAccentText}`}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    You&apos;re all caught up — no pending orders or low-stock alerts.
                  </div>
                ) : (
                  notifications.map((n) => {
                    const isRead = n.serverNotif ? Boolean(n.isRead) : readIds.includes(n.id)
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          if (!isRead) {
                            if (n.serverNotif) {
                              markNotificationRead(n.id).catch(() => {})
                              setServerUnreadCount((c) => Math.max(0, c - 1))
                              setNotifications((prev) =>
                                prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))
                              )
                            } else {
                              const merged = [...readIds, n.id]
                              setReadIds(merged)
                              try {
                                localStorage.setItem(SELLER_READ_NOTIFS_KEY, JSON.stringify(merged))
                              } catch {
                                // ignore
                              }
                            }
                          }
                          setNotifOpen(false)
                          navigate(n.to)
                        }}
                        className="w-full px-4 py-3 text-left flex items-start gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors"
                      >
                        <span
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                            n.kind === 'order'
                              ? 'bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          }`}
                        >
                          {n.kind === 'order' ? (
                            <ClipboardList className="w-4 h-4" />
                          ) : (
                            <Package className="w-4 h-4" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block text-xs truncate ${
                              isRead
                                ? 'text-slate-500 dark:text-slate-400 font-medium'
                                : 'text-slate-900 dark:text-white font-bold'
                            }`}
                          >
                            {n.title}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {n.subtitle}
                          </span>
                        </span>
                        {!isRead && (
                          <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${brandTheme.topBarUnreadDot}`} />
                        )}
                      </button>
                    )
                  })
                )}
              </div>

              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false)
                    navigate(`${basePrefix}/orders`)
                  }}
                  className={`hover:underline ${brandTheme.topBarAccentText}`}
                >
                  View all orders
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false)
                    navigate(`${basePrefix}/inventory`)
                  }}
                  className="text-slate-600 dark:text-slate-300 hover:underline"
                >
                  Check inventory
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => navigate(`${basePrefix}/settings`)}
          className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors shadow-sm ${brandTheme.topBarAvatar}`}
          aria-label="Account Settings"
          title="Account Settings"
        >
          <User className="w-4 h-4" />
        </button>
      </div>
    </header>
  )
}
