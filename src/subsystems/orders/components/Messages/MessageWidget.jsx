import { useEffect, useRef, useState } from "react";
import Icon from "../../../../components/Icon.jsx";
import { SUPPORT, useMessages } from "../../../../lib/MessageContext.jsx";
import { useAuth } from "../../../../hooks/useAuth";

const quickReplies = ["Track my order", "Payment problem", "Delivery question"];
const MAX_CHARS = 500;
const RATE_LIMIT_MS = 2000;

function sanitizeMessage(text) {
  if (typeof text !== "string") return "";
  return text
    .trim()
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "") // strip control characters
    .replace(/<[^>]*>?/gm, "") // strip HTML tags
    .slice(0, MAX_CHARS);
}

// Bubble that pops up from the bottom when it appears (same motion as the typing-indicator demo).
function PopIn({ className = "", children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.animate(
      [
        { opacity: 0, transform: "translateY(8px) scale(0.94)", transformOrigin: "0 100%" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 587, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

// Three dots that pulse while the other side is typing.
function TypingBubble({ initials }) {
  return (
    <PopIn className="flex items-start gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0284C7] dark:bg-amber-400 text-[10px] font-bold text-white dark:text-slate-950 mt-0.5 shadow-sm">
        {initials}
      </span>
      <div className="flex items-center gap-[5px] rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-3 shadow-sm">
        {[0, 0.16, 0.32].map((delay) => (
          <i
            key={delay}
            className="block h-[7px] w-[7px] rounded-full bg-[#4FA3FF]"
            style={{ animation: "msgTypingDot 1.2s ease-in-out infinite", animationDelay: `${delay}s` }}
          />
        ))}
      </div>
    </PopIn>
  );
}

export default function MessageWidget() {
  const { isMuted } = useAuth();
  const { open, setOpen, view, setView, activeId, contacts, threads, typing, loadThread, openChat, sendText } = useMessages();
  const [minimized, setMinimized] = useState(false);
  const [draft, setDraft] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const [closing, setClosing] = useState(false);
  const panelRef = useRef(null);

  // Rate limiting / debounce state
  const lastSentRef = useRef(0);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);

  function close() {
    if (closing) return;
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 180);
  }

  useEffect(() => {
    if (!open) return;
    function onDown(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) close();
    }
    function onKey(e) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, closing]);

  const isSupport = activeId === SUPPORT;
  const activeContact = contacts.find((c) => c.id === activeId);
  const activeMessages = threads[activeId] ?? [];

  useEffect(() => setSelectedOrderId(""), [activeId]);

  // Cooldown countdown effect
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const timer = setInterval(() => {
      const elapsed = Date.now() - lastSentRef.current;
      const remaining = Math.max(0, Math.ceil((RATE_LIMIT_MS - elapsed) / 1000));
      setCooldownRemaining(remaining);
    }, 200);
    return () => clearInterval(timer);
  }, [cooldownRemaining]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [threads, typing, view, activeId, open, minimized]);

  // Guardrail flags
  const isRateLimited = cooldownRemaining > 0 || (Date.now() - lastSentRef.current < RATE_LIMIT_MS);
  const isBotGenerating = isSupport && typing;
  const isMutedOrderChat = !isSupport && isMuted;
  const isBlocked = isRateLimited || isBotGenerating || isMutedOrderChat;

  useEffect(() => {
    if (open && view === "chat" && !minimized && !isBlocked) inputRef.current?.focus();
  }, [open, view, activeId, minimized, isBlocked]);

  useEffect(() => {
    if (open && view === "chat" && activeId) {
      loadThread?.(activeId);
    }
  }, [open, view, activeId, loadThread]);

  const handleSend = (textToSend) => {
    if (isBlocked) return;
    const clean = sanitizeMessage(textToSend);
    if (!clean) return;

    lastSentRef.current = Date.now();
    setCooldownRemaining(2);
    sendText(activeId, clean, selectedOrderId || undefined);
    setDraft("");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-8 z-50 flex items-center gap-2 rounded-full border border-white/20 bg-sky-500/80 dark:bg-slate-900/90 dark:border-white/10 px-4 py-2.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm transition hover:bg-sky-600 dark:hover:bg-slate-800"
      >
        <Icon name="chat" className="h-4 w-4" />
        <span>Messages</span>
        <span className="h-2 w-2 rounded-full bg-amber-300" />
      </button>
    );
  }

  const listItems = contacts.map((c) => {
    const msgs = threads[c.id] ?? [];
    const last = msgs.filter((m) => m.type !== "system").at(-1);
    return { ...c, preview: last?.text ?? "Start a conversation", time: last?.time ?? "" };
  });

  return (
    <div
      role="dialog"
      aria-label="Messages"
      ref={panelRef}
      className={`fixed bottom-6 right-8 z-50 flex w-[380px] flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl ${closing ? "anim-out" : "anim-in"}`}
      style={{ maxHeight: minimized ? undefined : "min(580px, calc(100vh - 3rem))" }}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 bg-[#0284C7] dark:bg-[#0b1120] dark:border-b dark:border-white/10 px-4 py-3 text-white transition-colors">
        {view === "chat" && !minimized ? (
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Back to conversations"
              onClick={() => setView("list")}
              className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/10 dark:hover:bg-slate-800"
            >
              <Icon name="chevronLeft" className="h-4 w-4" />
            </button>
            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0284C7] dark:bg-amber-400 dark:text-slate-950 text-xs font-bold shadow-sm">
              {activeContact?.initials}
              {isSupport && (
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0284C7] dark:ring-[#0b1120]" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-white">{activeContact?.name}</span>
              <span className="block text-[11px] text-sky-100 dark:text-slate-400">
                {isSupport ? "Live agent · Online" : "Seller"}
              </span>
            </span>
          </div>
        ) : (
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0284C7] dark:bg-amber-400 dark:text-slate-950 shadow-sm">
              <Icon name="chat" className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold text-white">Messages</span>
          </div>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label={minimized ? "Expand" : "Minimize"}
            onClick={() => setMinimized((m) => !m)}
            className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/10 dark:hover:bg-slate-800"
          >
            <span className="block h-0.5 w-3.5 rounded bg-white" />
          </button>
          <button
            type="button"
            aria-label="Close"
            onClick={() => close()}
            className="rounded-lg p-1.5 text-white/90 transition hover:bg-white/10 dark:hover:bg-slate-800"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      </div>

      {!minimized && view === "list" && (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {listItems.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => openChat(c.id)}
              className="flex w-full items-center gap-3 border-b border-slate-100 dark:border-slate-800 px-4 py-3.5 text-left transition hover:bg-sky-50/60 dark:hover:bg-sky-950/40"
            >
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  c.id === SUPPORT
                    ? "bg-[#0284C7] text-white dark:bg-amber-400 dark:text-slate-950"
                    : "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300"
                }`}
              >
                {c.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{c.name}</span>
                  <span className="shrink-0 text-[10px] text-slate-400 dark:text-slate-500">{c.time}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">{c.preview}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {!minimized && view === "chat" && (
        <>
          <style>{"@keyframes msgTypingDot { 0%, 70%, 100% { opacity: 0.3; transform: scale(0.8); } 35% { opacity: 1; transform: scale(1.15); } }"}</style>
          <div
            ref={scrollRef}
            className="space-y-3 overflow-y-auto bg-slate-50 dark:bg-slate-950 p-4 text-xs"
            style={{ maxHeight: "min(400px, calc(100vh - 14rem))" }}
          >
            {activeContact?.orders?.map((order) => <a key={order.id} href={`/orders/${order.id}`} className="mr-1 inline-block rounded-full border border-sky-200 dark:border-sky-800 px-2 py-1 text-[10px] font-semibold text-sky-700 dark:text-sky-300">Ticket #{order.ticket?.id?.slice(0, 8)} · Order #{order.orderNumber} · {order.orderStatus}</a>)}
            {activeMessages.map((m) =>
              m.type === "system" ? (
                <div key={m.id} className="flex justify-center">
                  <span className="rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 shadow-sm">
                    {m.text}
                  </span>
                </div>
              ) : m.from === "me" ? (
                <PopIn key={m.id} className="flex justify-end">
                  <div className="inline-block max-w-[80%]">
                    {m.orderNumber && <span className="mb-1 block text-[10px] font-semibold text-sky-700 dark:text-amber-300">Ticket #{m.ticketId?.slice(0, 8)} · Order #{m.orderNumber}</span>}
                    <div className="rounded-2xl rounded-br-sm bg-[#0284C7] px-3.5 py-2.5 leading-relaxed text-white shadow-sm break-words">
                      {m.text}
                    </div>
                    <span className="mr-1 mt-1 block text-right text-[10px] text-slate-400 dark:text-slate-500">
                      {m.time}
                    </span>
                  </div>
                </PopIn>
              ) : (
                <PopIn key={m.id} className="flex items-start gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-600 text-[10px] font-bold text-white mt-0.5 shadow-sm">
                    {activeContact?.initials}
                  </span>
                  <div className="inline-block max-w-[85%]">
                    {m.orderNumber && <span className="mb-1 block text-[10px] font-semibold text-sky-700 dark:text-amber-300">Ticket #{m.ticketId?.slice(0, 8)} · Order #{m.orderNumber}</span>}
                    <div className="rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 leading-relaxed text-slate-800 dark:text-slate-100 shadow-sm break-words">
                      {m.text}
                    </div>
                    <span className="ml-1 mt-1 block text-[10px] text-slate-400 dark:text-slate-500">
                      {m.time}
                    </span>
                  </div>
                </PopIn>
              )
            )}
            {typing && isSupport && <TypingBubble initials="BQ" />}
          </div>

          {/* Quick replies with disabled state */}
          {isSupport && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 pt-3">
              {quickReplies.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isBlocked}
                  onClick={() => handleSend(q)}
                  className="rounded-full border border-sky-200 dark:border-sky-800/80 bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 transition hover:bg-sky-100 dark:hover:bg-sky-900/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input Form with Character Counter, Debounce/Rate-limit, and Disabled state */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend(draft);
            }}
            className="border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
          >
            {activeContact?.orders?.length > 0 && <select value={selectedOrderId} onChange={(e) => setSelectedOrderId(e.target.value)} aria-label="Associate message with ticket" className="mb-2 w-full rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"><option value="">Direct message · No ticket</option>{activeContact.orders.map((order) => <option key={order.id} value={order.id}>Ticket #{order.ticket?.id?.slice(0, 8)} · Order #{order.orderNumber} · {order.orderStatus}</option>)}</select>}
            <div className="flex items-center gap-2">
              <input
                ref={inputRef}
                value={draft}
                maxLength={MAX_CHARS}
                disabled={isBlocked}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.length <= MAX_CHARS) {
                    setDraft(val);
                  }
                }}
                placeholder={
                  isMutedOrderChat
                    ? "Your messaging is muted by an administrator"
                    : isBotGenerating
                    ? "Agent is replying..."
                    : isRateLimited
                    ? `Please wait ${cooldownRemaining}s...`
                    : isSupport
                    ? "Type your message..."
                    : `Message ${activeContact?.name ?? "seller"}...`
                }
                aria-label={isSupport ? "Message BizzyQCU support" : `Message ${activeContact?.name ?? "seller"}`}
                className="flex-1 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              />
              <button
                type="submit"
                aria-label="Send message"
                disabled={!draft.trim() || isBlocked}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0284C7] text-white shadow-sm transition hover:bg-[#0369A1] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Icon name="send" className="h-4 w-4" fill />
              </button>
            </div>

            {/* Live Character Counter & Cooldown Status Indicator */}
            <div className="mt-1.5 flex items-center justify-between px-2 text-[10px] text-slate-400 dark:text-slate-500">
              <span>
                {cooldownRemaining > 0 ? (
                  <span className="text-amber-500 font-medium">Rate limit active: {cooldownRemaining}s</span>
                ) : isBotGenerating ? (
                  <span className="text-sky-500 font-medium">Agent responding...</span>
                ) : (
                  <span>Max 500 characters</span>
                )}
              </span>
              <span
                className={`font-mono transition-colors ${
                  draft.length >= MAX_CHARS
                    ? "text-rose-500 font-bold"
                    : draft.length >= 450
                    ? "text-amber-500 font-semibold"
                    : "text-slate-400 dark:text-slate-500"
                }`}
              >
                {draft.length}/{MAX_CHARS}
              </span>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
