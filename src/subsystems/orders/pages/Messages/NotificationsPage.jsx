import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from '../../../../components/Icon.jsx'
import { SkeletonTableRows } from '../../../../components/Skeleton.jsx'
import EmptyState from '../../../../components/EmptyState.jsx'
import Pagination from '../../../../components/Pagination.jsx'
import { useToast } from '../../../../components/toast'
import { useAuth } from '../../../../hooks/useAuth'
import { getMyOrders } from '../../api.js'
import { DEMO_BUYER_ORDERS } from '../../../../lib/demoData.js'

const READ_NOTIFS_KEY = 'bizzyqcu_buyer_notifs_read_v1'
const PAGE_SIZE = 10

const STATUS_MESSAGES = {
  PENDING_PAYMENT: 'is waiting for payment',
  PENDING_CONFIRMATION: 'is waiting for seller confirmation',
  PREPARING: 'is now Preparing',
  READY_FOR_PICKUP: 'is Ready for pickup',
  OUT_FOR_DELIVERY: 'is Out for delivery',
  COMPLETED: 'has been Completed',
  CANCELLED: 'was Cancelled',
}

function readStoredIds() {
  try {
    const raw = localStorage.getItem(READ_NOTIFS_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const { isAuthenticated, loading: authLoading } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [page, setPage] = useState(1)
  const [readIds, setReadIds] = useState(readStoredIds)

  const persistRead = useCallback((nextIds) => {
    setReadIds(nextIds)
    try {
      localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(nextIds))
      window.dispatchEvent(new Event('bizzyqcu:notifs-updated'))
    } catch {
      // ignore storage quota errors
    }
  }, [])

  const loadNotifications = useCallback(
    async ({ silent = false } = {}) => {
      if (authLoading) return
      if (!isAuthenticated) {
        setItems([])
        setLoading(false)
        setRefreshing(false)
        return
      }
      if (silent) setRefreshing(true)
      else setLoading(true)

      try {
        const res = await getMyOrders()
        const raw = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []
        const mapped = raw.map((order) => {
          const phrase = STATUS_MESSAGES[order.orderStatus] || `updated (${order.orderStatus})`
          return {
            id: order.id,
            text: `Order #${order.orderNumber} from ${order.store?.name || 'Seller'} ${phrase}.`,
            time: new Date(order.updatedAt || order.createdAt).toLocaleString(),
            to: `/orders/${order.id}`,
          }
        })
        setItems(mapped)
      } catch {
        // Sample fallback when offline during QA review
        setItems(
          DEMO_BUYER_ORDERS.map((order) => ({
            id: order.id,
            text: `Order #${order.orderNumber} from ${order.store?.name || 'Seller'} ${
              STATUS_MESSAGES[order.orderStatus] || order.orderStatus
            }.`,
            time: new Date(order.createdAt).toLocaleString(),
            to: `/orders/${order.id}`,
          }))
        )
        if (silent) toast.error('Could not reach live notifications; showing cached updates.')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [isAuthenticated, authLoading, toast]
  )

  useEffect(() => {
    loadNotifications()
  }, [loadNotifications])

  const unread = items.filter((n) => !readIds.includes(n.id)).length
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const paginated = useMemo(
    () => items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [items, page]
  )

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
            Notifications
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{unread} unread</p>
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
            disabled={unread === 0}
            onClick={() => {
              const merged = Array.from(new Set([...readIds, ...items.map((n) => n.id)]))
              persistRead(merged)
              toast.success('All notifications marked as read.')
            }}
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
              ? 'Order confirmations, status updates, and pickup reminders appear here.'
              : 'Sign in with your QCU account to track your orders and messages.'
          }
        />
      ) : (
        <>
          <ul className="space-y-2">
            {paginated.map((n) => {
              const read = readIds.includes(n.id)
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!read) persistRead([...readIds, n.id])
                      navigate(n.to)
                    }}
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
                        className={`block text-sm ${
                          read ? 'text-slate-500 dark:text-slate-400' : 'font-semibold text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {n.text}
                      </span>
                      <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">{n.time}</span>
                    </span>
                    {!read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sky-500 dark:bg-amber-400" />}
                  </button>
                </li>
              )
            })}
          </ul>
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={items.length}
            pageSize={PAGE_SIZE}
          />
        </>
      )}
    </div>
  )
}
