import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from '../../../../components/Icon.jsx'
import { SkeletonTableRows } from '../../../../components/Skeleton.jsx'
import EmptyState from '../../../../components/EmptyState.jsx'
import Pagination from '../../../../components/Pagination.jsx'
import { useToast } from '../../../../components/toast'
import { useAuth } from '../../../../hooks/useAuth'
import useLiveSync from '../../../../hooks/useLiveSync.js'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../api.js'

const PAGE_SIZE = 10

export default function NotificationsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { isAuthenticated, isAdmin, loading: authLoading } = useAuth()
  const [items, setItems] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [page, setPage] = useState(1)

  const loadNotifications = useCallback(
    async ({ silent = false, background = false, targetPage = page } = {}) => {
      if (authLoading) return
      if (!isAuthenticated || isAdmin) {
        setItems([])
        setUnreadCount(0)
        setLoading(false)
        setRefreshing(false)
        return
      }
      if (!background) {
        if (silent) setRefreshing(true)
        else setLoading(true)
      }

      try {
        const res = await getNotifications({ page: targetPage, limit: PAGE_SIZE })
        const list = Array.isArray(res?.items) ? res.items : Array.isArray(res?.data) ? res.data : []
        setItems(list)
        setUnreadCount(Number(res?.unreadCount ?? list.filter((n) => !n.isRead).length))
        setPagination(
          res?.pagination || {
            page: targetPage,
            totalPages: 1,
            total: list.length,
          }
        )
      } catch {
        if (!background && silent) toast.error('Could not reach live notifications.')
      } finally {
        if (!background) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [isAuthenticated, isAdmin, authLoading, page, toast]
  )

  useEffect(() => {
    loadNotifications({ targetPage: page })
  }, [loadNotifications, page])

  useLiveSync(
    useCallback(() => loadNotifications({ silent: true, background: true }), [loadNotifications]),
    { topics: ['orders', 'messages'], intervalMs: 6000, enabled: isAuthenticated && !isAdmin }
  )

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead()
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnreadCount(0)
      window.dispatchEvent(new Event('bizzyqcu:notifs-updated'))
      toast.success('All notifications marked as read.')
    } catch {
      toast.error('Failed to mark notifications as read.')
    }
  }

  const handleOpenNotification = async (n) => {
    if (!n.isRead) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)))
      setUnreadCount((c) => Math.max(0, c - 1))
      markNotificationRead(n.id)
        .then(() => window.dispatchEvent(new Event('bizzyqcu:notifs-updated')))
        .catch(() => {})
    }
    navigate(n.link || (n.orderId ? `/orders/${n.orderId}` : '/orders'))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Notifications
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{unreadCount} unread</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadNotifications({ silent: true })}
            disabled={loading || refreshing}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            <Icon name="refresh" className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAllRead}
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-sky-600 dark:text-amber-400 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40"
          >
            Mark all as read
          </button>
        </div>
      </div>

      {loading ? (
        <SkeletonTableRows rows={5} columns={2} />
      ) : items.length === 0 ? (
        <EmptyState
          variant="notifications"
          title={isAuthenticated ? 'No notifications yet' : 'Sign in to view notifications'}
          description={
            isAuthenticated
              ? 'Order confirmations, status updates, refund decisions, and messages appear here.'
              : 'Sign in with your QCU account to track your orders and messages.'
          }
        />
      ) : (
        <>
          <ul className="space-y-2">
            {items.map((n) => {
              const read = Boolean(n.isRead)
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(n)}
                    className="flex w-full items-start gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left shadow-sm transition hover:border-sky-200 dark:hover:border-slate-700"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                        read
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                          : 'bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300'
                      }`}
                    >
                      <Icon name="bell" className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-xs font-bold ${
                          read ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {n.title}
                      </span>
                      <span
                        className={`mt-0.5 block text-sm ${
                          read ? 'text-slate-500 dark:text-slate-400' : 'font-medium text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {n.message}
                      </span>
                      <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                    </span>
                    {!read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sky-500 dark:bg-amber-400" />}
                  </button>
                </li>
              )
            })}
          </ul>
          <Pagination
            page={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
            totalItems={pagination.total ?? items.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}
    </div>
  )
}
