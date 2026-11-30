import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../../../../../components/Icon.jsx'
import { useAuth } from '../../../../../hooks/useAuth.jsx'
import useLiveSync from '../../../../../hooks/useLiveSync.js'
import { useSellerBrand } from '../../../shared/SellerBrandContext.jsx'
import { ORDER_STATUS_LABELS } from '../../../../../lib/constants.js'
import { emitLiveSync } from '../../../../../lib/liveSync.js'
import { SkeletonMessages } from '../../../../../components/Skeleton.jsx'
import { useToast } from '../../../../../components/toast'
import {
  getSellerOrders,
  getOrderMessages,
  createOrderMessage,
  getErrorMessage,
} from '../../../api'
import './SellerMessages.css'

function statusLabel(status) {
  return ORDER_STATUS_LABELS[status] || status || 'Status unavailable'
}

function initialsFromName(name) {
  const parts = String(name || 'CU')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'CU'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatMessageTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function mapOrderToConversation(order) {
  const buyerName = order.buyer?.fullName || 'QCU Buyer'
  const displayName = order.orderNumber
    ? `${buyerName} (#${order.orderNumber})`
    : buyerName
  const msgCount = order._count?.messages ?? 0
  const itemSummary =
    order.items
      ?.map((i) => i.productNameSnapshot || i.product?.name || 'Item')
      .join(' + ') || ''

  const inlineMessages = Array.isArray(order.messages) ? order.messages : []
  const lastInline = inlineMessages[inlineMessages.length - 1]
  const inlineText = lastInline?.message || lastInline?.text || ''
  const inlineTime = lastInline?.createdAt
    ? formatMessageTime(lastInline.createdAt)
    : ''
  const inlineTs = lastInline?.createdAt
    ? new Date(lastInline.createdAt).getTime() || 0
    : 0
  const orderTs = new Date(order.updatedAt || order.createdAt || 0).getTime() || 0

  return {
    id: order.id,
    realOrderId: order.id,
    orderId: order.orderNumber,
    buyerName,
    displayName,
    initials: initialsFromName(buyerName),
    orderStatus: order.orderStatus,
    product: itemSummary,
    updatedTs: Math.max(orderTs, inlineTs),
    time: inlineTime,
    last: inlineText
      ? inlineText
      : msgCount > 0
        ? `${msgCount} message${msgCount === 1 ? '' : 's'}`
        : 'Start a conversation',
    messages: [],
    messagesLoaded: false,
  }
}

export default function SellerMessages() {
  const [searchParams] = useSearchParams()
  const orderIdParam = searchParams.get('orderId')
  const toast = useToast()
  const { basePrefix } = useSellerBrand()
  const { user } = useAuth()

  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [mobileChat, setMobileChat] = useState(Boolean(orderIdParam))
  const [loadingOrders, setLoadingOrders] = useState(true)
  const [loadingThread, setLoadingThread] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const endRef = useRef(null)

  const loadConversations = useCallback(
    async ({ silent = false, background = false } = {}) => {
      if (!background) {
        setLoadingOrders(true)
        setError(null)
      }
      try {
        const res = await getSellerOrders()
        const rawOrders = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : []
        const mapped = rawOrders.map(mapOrderToConversation)

        setConversations((prev) =>
          mapped.map((nextItem) => {
            const existing = prev.find((c) => c.id === nextItem.id)
            if (existing?.messagesLoaded) {
              const lastMsg = existing.messages[existing.messages.length - 1]
              return {
                ...nextItem,
                messages: existing.messages,
                messagesLoaded: true,
                last: lastMsg ? lastMsg.text : 'Start a conversation',
                time: lastMsg ? lastMsg.time : '',
                updatedTs: Math.max(existing.updatedTs || 0, nextItem.updatedTs || 0),
              }
            }
            return existing
              ? {
                  ...nextItem,
                  updatedTs: Math.max(existing.updatedTs || 0, nextItem.updatedTs || 0),
                }
              : nextItem
          }),
        )

        const sortedInitial = [...mapped].sort((a, b) => b.updatedTs - a.updatedTs)
        setActiveId((prev) => {
          if (orderIdParam) {
            const matched = mapped.find(
              (c) => c.id === orderIdParam || c.orderId === orderIdParam,
            )
            if (matched) return matched.id
          }
          if (prev && mapped.some((c) => c.id === prev)) return prev
          return sortedInitial[0]?.id ?? null
        })
      } catch (err) {
        if (!background) {
          const msg = getErrorMessage(err, 'Unable to load order conversations.')
          setError(msg)
          if (silent) toast.error(msg)
        }
      } finally {
        if (!background) {
          setLoadingOrders(false)
        }
      }
    },
    [orderIdParam, toast],
  )

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  const sortedConversations = useMemo(
    () => [...conversations].sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0)),
    [conversations],
  )

  const active =
    sortedConversations.find((c) => c.id === activeId) ?? sortedConversations[0] ?? null

  const loadThread = useCallback(
    async (orderId, { background = false } = {}) => {
      if (!orderId) return
      if (!background) {
        setLoadingThread(true)
        setError(null)
      }
      try {
        const res = await getOrderMessages(orderId)
        const rawMessages = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? res
            : []
        const formatted = rawMessages.map((msg) => ({
          id: msg.id,
          from:
            user?.id && msg.senderId
              ? msg.senderId === user.id
                ? 'seller'
                : 'buyer'
              : msg.sender?.role === 'SELLER'
                ? 'seller'
                : 'buyer',
          text: msg.message,
          time: formatMessageTime(msg.createdAt),
          createdAt: msg.createdAt,
        }))

        setConversations((items) =>
          items.map((item) => {
            if (item.id !== orderId) return item
            const lastMsg = formatted[formatted.length - 1]
            const latestTs = lastMsg?.createdAt
              ? new Date(lastMsg.createdAt).getTime() || 0
              : 0
            return {
              ...item,
              messages: formatted,
              messagesLoaded: true,
              last: lastMsg ? lastMsg.text : 'Start a conversation',
              time: lastMsg ? lastMsg.time : '',
              updatedTs:
                latestTs > 0
                  ? Math.max(item.updatedTs || 0, latestTs)
                  : item.updatedTs,
            }
          }),
        )
      } catch (err) {
        if (!background) {
          setError(getErrorMessage(err))
        }
      } finally {
        if (!background) {
          setLoadingThread(false)
        }
      }
    },
    [user?.id],
  )

  useEffect(() => {
    if (active?.id) {
      loadThread(active.id)
    }
  }, [active?.id, loadThread])

  const syncMessages = useCallback(() => {
    loadConversations({ silent: true, background: true })
    if (active?.id) {
      loadThread(active.id, { background: true })
    }
  }, [loadConversations, loadThread, active?.id])

  useLiveSync(syncMessages, {
    topics: ['messages', 'orders'],
    intervalMs: 5000,
  })

  const list = useMemo(() => {
    const q = query.toLowerCase()
    if (!q) return sortedConversations
    return sortedConversations.filter((c) =>
      `${c.displayName} ${c.buyerName} ${c.orderId || ''} ${c.product} ${c.last}`
        .toLowerCase()
        .includes(q),
    )
  }, [sortedConversations, query])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [active?.id, active?.messages?.length])

  function chooseConversation(id) {
    setActiveId(id)
    setMobileChat(true)
  }

  async function sendMessage(e) {
    e.preventDefault()
    const text = draft.trim()
    if (!text || !active || sending) return

    setSending(true)
    setError(null)
    try {
      const res = await createOrderMessage(active.realOrderId, text)
      const created = res?.data || res
      const createdAt = created?.createdAt || new Date().toISOString()
      const time = formatMessageTime(createdAt)
      const msgObj = {
        id: created?.id || `${Date.now()}`,
        from: 'seller',
        text: created?.message || text,
        time,
        createdAt,
      }

      setConversations((items) =>
        items.map((item) =>
          item.id === active.id
            ? {
                ...item,
                last: msgObj.text,
                time: msgObj.time || item.time,
                updatedTs: Math.max(item.updatedTs || 0, Date.now()),
                messages: [...item.messages, msgObj],
                messagesLoaded: true,
              }
            : item,
        ),
      )
      emitLiveSync('messages', { orderId: active.realOrderId })
      setDraft('')
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to send message.')
      setError(msg)
      toast.error(msg)
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="seller-messages p-4 sm:p-6">
      <div className="sm-shell flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border shadow-sm md:flex-row">
        {/* Conversation list */}
        <section
          aria-label="Conversations"
          className={`${
            mobileChat && active ? 'hidden md:flex' : 'flex'
          } sm-sidebar min-h-0 w-full flex-shrink-0 flex-col border-b md:w-[320px] md:border-b-0 md:border-r lg:w-[330px]`}
        >
          <div className="sm-divider-bottom flex items-center justify-between p-4">
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Messages
            </h1>
            <Link
              to={`${basePrefix}/orders`}
              className="sm-link text-xs font-semibold"
            >
              View orders
            </Link>
          </div>

          <div className="px-3 pb-2 pt-3">
            <div className="relative">
              <Icon
                name="search"
                className="pointer-events-none absolute inset-y-0 left-3 my-auto h-4 w-4 text-slate-400 dark:text-slate-500"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search chats..."
                aria-label="Search conversations"
                className="sm-input w-full rounded-lg border py-2 pl-9 pr-3 text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="sm-safe-banner mx-3 my-1.5 flex items-start gap-2 rounded-xl border p-2.5">
            <Icon
              name="shield"
              className="sm-safe-icon mt-0.5 h-4 w-4 shrink-0"
            />
            <div className="text-[11px] leading-tight text-slate-600 dark:text-slate-300">
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                Campus Safe Exchange:
              </strong>{' '}
              Designated meetup benches: Tech Lobby &amp; Library Plaza.
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-2 py-1">
            {loadingOrders ? (
              <div className="p-2">
                <SkeletonMessages />
              </div>
            ) : list.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                {conversations.length === 0
                  ? 'No order conversations yet.'
                  : 'No chats match.'}
              </p>
            ) : (
              list.map((c) => {
                const isActive = c.id === active?.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => chooseConversation(c.id)}
                    className={`sm-convo-item ${
                      isActive ? 'is-active' : ''
                    } w-full rounded-xl border p-3 text-left transition-all`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isActive
                            ? 'sm-avatar-active shadow-sm'
                            : 'sm-avatar-idle'
                        }`}
                      >
                        {c.initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="mb-0.5 flex items-center justify-between gap-2">
                          <h2 className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                            {c.displayName}
                          </h2>
                          <span
                            className={`shrink-0 text-[10px] font-medium ${
                              isActive
                                ? 'sm-time-active'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {c.time}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {c.last}
                        </p>
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </section>

        {/* Thread */}
        <section
          aria-label="Conversation with buyer"
          className={`${
            mobileChat && active ? 'flex' : 'hidden md:flex'
          } sm-thread-surface min-h-0 min-w-0 flex-1 flex-col`}
        >
          {active ? (
            <>
              <div className="sm-header-surface flex items-center justify-between gap-3 border-b px-4 py-3.5 md:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    aria-label="Back to conversations"
                    onClick={() => setMobileChat(false)}
                    className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 md:hidden"
                  >
                    <Icon name="arrowLeft" className="h-4 w-4" />
                  </button>
                  <div className="sm-avatar-active flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-sm">
                    {active.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold leading-none text-slate-900 dark:text-slate-100">
                        {active.displayName}
                      </span>
                      <span className="sm-badge shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                        Buyer
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Campus order chat
                    </p>
                  </div>
                </div>
                <Link
                  to={`${basePrefix}/orders?orderId=${encodeURIComponent(active.realOrderId)}`}
                  className="sm-link flex shrink-0 items-center gap-1 text-xs font-semibold"
                >
                  View order
                  <Icon name="chevronDown" className="h-3.5 w-3.5 -rotate-90" />
                </Link>
              </div>

              {error && (
                <div className="sm-error-banner mx-4 mt-3 rounded-lg border px-3 py-2 text-xs">
                  {error}
                </div>
              )}

              <div
                className="flex-1 space-y-4 overflow-y-auto p-5 text-xs"
                aria-live="polite"
              >
                <div className="flex justify-center">
                  <span className="sm-system-pill rounded-full border px-3 py-1 text-[10px] font-medium">
                    Order #{active.orderId || active.realOrderId} ·{' '}
                    {statusLabel(active.orderStatus)}
                  </span>
                </div>

                {loadingThread && !active.messagesLoaded ? (
                  <SkeletonMessages />
                ) : (
                  active.messages.map((m, index) =>
                    m.from === 'seller' ? (
                      <div
                        key={m.id || `${m.time}-${index}`}
                        className="ml-auto flex max-w-[80%] items-end justify-end gap-2"
                      >
                        <div className="flex flex-col items-end">
                          <div className="sm-bubble-out break-words rounded-2xl rounded-br-sm p-3.5 leading-relaxed shadow-sm">
                            {m.text}
                          </div>
                          <span className="mr-1 mt-1 text-[10px] text-slate-400 dark:text-slate-500">
                            {m.time}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div
                        key={m.id || `${m.time}-${index}`}
                        className="flex max-w-[80%] items-end gap-2"
                      >
                        <div className="sm-avatar-active flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
                          {active.initials}
                        </div>
                        <div>
                          <div className="sm-bubble-in break-words rounded-2xl rounded-bl-sm border p-3.5 leading-relaxed shadow-sm">
                            {m.text}
                          </div>
                          <span className="ml-1 mt-1 block text-[10px] text-slate-400 dark:text-slate-500">
                            {m.time}
                          </span>
                        </div>
                      </div>
                    ),
                  )
                )}
                <div ref={endRef} />
              </div>

              <form
                onSubmit={sendMessage}
                className="sm-header-surface flex items-center gap-2 border-t p-3"
              >
                <input
                  id="seller-chat-input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Message ${active.displayName}...`}
                  aria-label={`Message ${active.displayName}`}
                  disabled={sending}
                  className="sm-input flex-1 rounded-full border px-4 py-2.5 text-xs focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  aria-label="Send Message"
                  disabled={sending || !draft.trim()}
                  className="sm-send-btn flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full shadow-sm active:scale-95"
                >
                  <Icon name="send" className="h-4 w-4" fill />
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-xs text-slate-500 dark:text-slate-400">
              {loadingOrders
                ? 'Loading order conversations...'
                : error
                  ? error
                  : 'Select a conversation to view buyer messages.'}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
