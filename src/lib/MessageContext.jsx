import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import useLiveSync from "../hooks/useLiveSync.js";
import { emitLiveSync } from "./liveSync.js";
import { getConversations, getConversationMessages, openConversation, sendConversationMessage } from "../subsystems/orders/api.js";
import { getErrorMessage } from "./api-client.js";
import { toast } from "../components/toast";

export const SUPPORT = "support";
const formatTime = (value) => value ? new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "";
const initialsFrom = (name = "CU") => String(name).trim().split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "CU";
const SUPPORT_CONTACT = { id: SUPPORT, name: "BizzyQCU Support", initials: "BQ" };
const SUPPORT_INITIAL_THREAD = [{ id: "support-welcome", from: "agent", text: "Visit Support Center (/marketplace/support) to file a formal support ticket.", time: "Help Desk" }];
const MessageContext = createContext(null);

export function MessageProvider({ children }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("list");
  const [activeId, setActiveId] = useState(SUPPORT);
  const [contacts, setContacts] = useState([SUPPORT_CONTACT]);
  const [threads, setThreads] = useState({ [SUPPORT]: SUPPORT_INITIAL_THREAD });
  const [lastActive, setLastActive] = useState({ [SUPPORT]: 1 });
  const canUseMessaging = Boolean(isAuthenticated && !isAdmin);

  const setOpenGuarded = useCallback((next) => { if (isAuthenticated) setOpen(next); else setOpen(false); }, [isAuthenticated]);
  const appendTo = useCallback((id, msg) => {
    setThreads((t) => ({ ...t, [id]: [...(t[id] ?? []), msg] }));
    setLastActive((a) => ({ ...a, [id]: Date.now() }));
  }, []);

  const syncConversations = useCallback(async () => {
    if (!canUseMessaging) return;
    try {
      const res = await getConversations();
      const raw = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const mapped = raw.map((c) => {
        const buyerSide = c.buyerId === user?.id;
        const peer = buyerSide ? c.seller : c.buyer;
        const store = c.seller?.sellerProfile?.store;
        const last = c.messages?.[0];
        return {
          id: `conversation-${c.id}`, conversationId: c.id, name: store?.name || peer?.fullName || "Campus Seller",
          initials: initialsFrom(store?.name || peer?.fullName), peerId: peer?.id, storeId: store?.id,
          orders: c.orders || [], lastMessage: last,
          updatedTs: new Date(last?.createdAt || c.updatedAt || c.createdAt || Date.now()).getTime(),
        };
      });
      setContacts((prev) => [SUPPORT_CONTACT, ...mapped, ...prev.filter((c) => c.id !== SUPPORT && !String(c.id).startsWith("conversation-"))]);
      setLastActive((prev) => ({ ...prev, ...Object.fromEntries(mapped.map((c) => [c.id, c.updatedTs])) }));
    } catch { /* Keep current contacts during transient failures. */ }
  }, [canUseMessaging, user?.id]);

  const loadThread = useCallback(async (contactId) => {
    if (!canUseMessaging || !String(contactId || "").startsWith("conversation-")) return;
    const conversationId = String(contactId).slice("conversation-".length);
    try {
      const res = await getConversationMessages(conversationId);
      const messages = (Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : []).map((msg) => ({
        id: msg.id, from: msg.senderId === user?.id ? "me" : "agent", text: msg.message,
        time: formatTime(msg.createdAt), createdAt: msg.createdAt,
        orderId: msg.orderId, orderNumber: msg.order?.orderNumber, orderStatus: msg.order?.orderStatus, ticketId: msg.order?.ticket?.id,
      }));
      setThreads((prev) => ({ ...prev, [contactId]: messages }));
      const latest = messages.at(-1);
      if (latest?.createdAt) setLastActive((prev) => ({ ...prev, [contactId]: new Date(latest.createdAt).getTime() }));
    } catch { /* Keep the currently displayed thread on a background failure. */ }
  }, [canUseMessaging, user?.id]);

  useEffect(() => {
    if (!isAuthenticated) {
      setOpen(false); setContacts([SUPPORT_CONTACT]); setThreads({ [SUPPORT]: SUPPORT_INITIAL_THREAD });
      setLastActive({ [SUPPORT]: 1 }); setActiveId(SUPPORT);
    } else syncConversations();
  }, [isAuthenticated, syncConversations]);
  useEffect(() => { loadThread(activeId); }, [activeId, loadThread]);
  useLiveSync(() => { syncConversations(); loadThread(activeId); }, { topics: ["messages", "orders"], intervalMs: 5000, enabled: canUseMessaging });

  const openChat = useCallback((id) => {
    if (!isAuthenticated) return false;
    setActiveId(id); setView("chat"); setOpen(true); loadThread(id); return true;
  }, [isAuthenticated, loadThread]);

  const openSeller = useCallback(async (seller) => {
    if (!isAuthenticated) return false;
    const rawKey = String(seller?.key || "");
    const storeId = seller?.storeId || (rawKey.startsWith("store-") ? rawKey.slice("store-".length) : "");
    const existing = contacts.find(
      (c) => (storeId && c.storeId === storeId) || (seller?.orderId && c.orders?.some((o) => o.id === seller.orderId))
    );
    if (!existing && !storeId) {
      toast.error("Unable to open this seller conversation.");
      return false;
    }
    try {
      const res = existing ? { data: { id: existing.conversationId } } : await openConversation(storeId);
      const conversation = res?.data || res;
      const id = `conversation-${conversation.id}`;
      setContacts((prev) => prev.some((c) => c.id === id) ? prev : [{ id, conversationId: conversation.id, storeId: storeId || conversation.seller?.sellerProfile?.store?.id, name: seller.name, initials: seller.initials || initialsFrom(seller.name), orders: [] }, ...prev]);
      openChat(id);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to open this seller conversation."));
      return false;
    }
  }, [isAuthenticated, contacts, openChat]);

  const sendText = useCallback(async (id, text, orderId) => {
    if (!isAuthenticated) return false;
    const clean = text.trim();
    if (!clean) return false;
    if (String(id).startsWith("conversation-")) {
      const conversationId = String(id).slice("conversation-".length);
      try {
        const res = await sendConversationMessage(conversationId, clean, orderId);
        const msg = res?.data || res;
        appendTo(id, { id: msg.id, from: "me", text: msg.message || clean, time: formatTime(msg.createdAt), createdAt: msg.createdAt, orderId: msg.orderId, orderNumber: msg.order?.orderNumber, ticketId: msg.order?.ticket?.id });
        emitLiveSync("messages", { conversationId });
        return true;
      } catch (err) { toast.error(getErrorMessage(err, "Failed to send message.")); return false; }
    }
    if (id === SUPPORT) { appendTo(SUPPORT, { id: Date.now(), from: "me", text: clean, time: formatTime(new Date()) }); return true; }
    return false;
  }, [isAuthenticated, appendTo]);

  const sortedContacts = useMemo(() => [...contacts].sort((a, b) => (lastActive[b.id] || 0) - (lastActive[a.id] || 0)), [contacts, lastActive]);
  const value = useMemo(() => ({ open: isAuthenticated ? open : false, setOpen: setOpenGuarded, view, setView, activeId, setActiveId, contacts: sortedContacts, threads, typing: false, loadThread, syncOrderContacts: syncConversations, openChat, openSeller, sendText }), [isAuthenticated, open, setOpenGuarded, view, activeId, sortedContacts, threads, loadThread, syncConversations, openChat, openSeller, sendText]);
  return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
}

export function useMessages() {
  const ctx = useContext(MessageContext);
  if (!ctx) throw new Error("useMessages must be used inside MessageProvider");
  return ctx;
}
