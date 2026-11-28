import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import useLiveSync from "../hooks/useLiveSync.js";
import { emitLiveSync } from "./liveSync.js";
import { getMyOrders, getOrderMessages, sendOrderMessage } from "../subsystems/orders/api.js";
import { ORDER_STATUS_LABELS } from "./constants.js";
import { getErrorMessage } from "./api-client.js";
import { toast } from "../components/toast";

export const SUPPORT = "support";

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function initialsFrom(name) {
  const parts = String(name || "CS")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "CS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const SUPPORT_CONTACT = {
  id: SUPPORT,
  name: "BizzyQCU Support",
  initials: "BQ",
};

const SUPPORT_INITIAL_THREAD = [
  {
    id: "support-welcome",
    from: "agent",
    text: "Hi! Select an order conversation to message a seller directly, or visit Support Center (/marketplace/support) to file a formal ticket.",
    time: "Help Desk",
  },
];

const MessageContext = createContext(null);

export function MessageProvider({ children }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("list");
  const [activeId, setActiveId] = useState(SUPPORT);
  const [typing] = useState(false);
  const [contacts, setContacts] = useState(() => [SUPPORT_CONTACT]);
  const [threads, setThreads] = useState(() => ({
    [SUPPORT]: SUPPORT_INITIAL_THREAD,
  }));
  const [lastActive, setLastActive] = useState(() => ({ [SUPPORT]: 1 }));

  const canUseBuyerMessaging = Boolean(isAuthenticated && !isAdmin);

  useEffect(() => {
    if (!isAuthenticated) {
      if (open) setOpen(false);
      setContacts([SUPPORT_CONTACT]);
      setThreads({ [SUPPORT]: SUPPORT_INITIAL_THREAD });
      setLastActive({ [SUPPORT]: 1 });
      setActiveId(SUPPORT);
    }
  }, [isAuthenticated, open]);

  const setOpenGuarded = useCallback(
    (next) => {
      if (!isAuthenticated) {
        setOpen(false);
        return;
      }
      setOpen(next);
    },
    [isAuthenticated]
  );

  const appendTo = useCallback((id, msg) => {
    setThreads((t) => ({ ...t, [id]: [...(t[id] ?? []), msg] }));
    setLastActive((a) => ({ ...a, [id]: Date.now() }));
  }, []);

  const syncOrderContacts = useCallback(async () => {
    if (!canUseBuyerMessaging) return;
    if (
      typeof window !== "undefined" &&
      /^\/(enterprise|individual|organization)(\/|$)/.test(window.location.pathname)
    ) {
      return;
    }

    try {
      const res = await getMyOrders();
      const rawOrders = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      const orderContacts = rawOrders.map((order) => {
        const storeName = order.store?.name || "Campus Seller";
        const statusLabel = ORDER_STATUS_LABELS[order.orderStatus] || order.orderStatus;
        return {
          id: `order-${order.id}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          storeId: order.storeId || order.store?.id || null,
          storeName,
          name: order.orderNumber ? `${storeName} (#${order.orderNumber})` : storeName,
          initials: initialsFrom(storeName),
          orderStatus: order.orderStatus,
          statusLabel,
          updatedTs: new Date(order.updatedAt || order.createdAt || Date.now()).getTime(),
        };
      });

      setContacts((prev) => {
        const localOnly = prev.filter(
          (c) => c.id !== SUPPORT && !String(c.id).startsWith("order-")
        );
        return [SUPPORT_CONTACT, ...orderContacts, ...localOnly];
      });

      setThreads((prev) => {
        const next = { ...prev };
        for (const c of orderContacts) {
          if (!next[c.id]) {
            next[c.id] = [
              {
                id: `sys-${c.id}`,
                type: "system",
                text: `Order #${c.orderNumber || c.orderId} · ${c.statusLabel}`,
              },
            ];
          }
        }
        return next;
      });

      setLastActive((prev) => {
        const next = { ...prev };
        for (const c of orderContacts) {
          if (!next[c.id] || c.updatedTs > next[c.id]) {
            next[c.id] = c.updatedTs || Date.now();
          }
        }
        return next;
      });
    } catch {
      // Keep current threads silently on transient errors
    }
  }, [canUseBuyerMessaging]);

  const loadThread = useCallback(
    async (contactId) => {
      if (!canUseBuyerMessaging || !contactId || !String(contactId).startsWith("order-")) {
        return;
      }
      const orderId = String(contactId).replace(/^order-/, "");
      if (!orderId) return;

      try {
        const res = await getOrderMessages(orderId);
        const rawMessages = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const formatted = rawMessages.map((msg) => ({
          id: msg.id,
          from:
            user?.id && msg.senderId
              ? msg.senderId === user.id
                ? "me"
                : "agent"
              : msg.sender?.role === "BUYER"
                ? "me"
                : "agent",
          text: msg.message,
          time: formatTime(msg.createdAt),
          createdAt: msg.createdAt,
        }));

        setThreads((prev) => {
          const existingSystem = (prev[contactId] ?? []).find((m) => m.type === "system");
          const header = existingSystem ? [existingSystem] : [];
          return {
            ...prev,
            [contactId]: [...header, ...formatted],
          };
        });

        const latest = formatted[formatted.length - 1];
        if (latest?.createdAt) {
          const ts = new Date(latest.createdAt).getTime();
          if (!Number.isNaN(ts)) {
            setLastActive((prev) => ({ ...prev, [contactId]: Math.max(prev[contactId] ?? 0, ts) }));
          }
        }
      } catch {
        // Keep current thread silently on background poll failure
      }
    },
    [canUseBuyerMessaging, user?.id]
  );

  useEffect(() => {
    if (canUseBuyerMessaging) {
      syncOrderContacts();
    }
  }, [canUseBuyerMessaging, syncOrderContacts]);

  useEffect(() => {
    if (activeId && String(activeId).startsWith("order-")) {
      loadThread(activeId);
    }
  }, [activeId, loadThread]);

  const syncLive = useCallback(() => {
    syncOrderContacts();
    if (activeId && String(activeId).startsWith("order-")) {
      loadThread(activeId);
    }
  }, [syncOrderContacts, activeId, loadThread]);

  useLiveSync(syncLive, {
    topics: ["messages", "orders"],
    intervalMs: 5000,
    enabled: canUseBuyerMessaging,
  });

  // Most recently active conversation first, keeping Support accessible.
  const sortedContacts = useMemo(
    () => [...contacts].sort((a, b) => (lastActive[b.id] ?? 0) - (lastActive[a.id] ?? 0)),
    [contacts, lastActive]
  );

  const openChat = useCallback(
    (id) => {
      if (!isAuthenticated) return false;
      setActiveId(id);
      setView("chat");
      setOpen(true);
      if (String(id).startsWith("order-")) {
        loadThread(id);
      }
      return true;
    },
    [isAuthenticated, loadThread]
  );

  // Opens the chat on a seller's order thread when available, or informs the buyer to place an order first.
  const openSeller = useCallback(
    (seller) => {
      if (!isAuthenticated) return false;
      const requestedKey = String(seller?.key || "");
      let targetKey = requestedKey;

      if (requestedKey.startsWith("store-")) {
        const storeId = requestedKey.replace(/^store-/, "");
        const matchingOrder = contacts.find(
          (c) =>
            String(c.id).startsWith("order-") &&
            ((storeId && c.storeId === storeId) || (seller?.name && c.storeName === seller.name))
        );
        if (matchingOrder) {
          targetKey = matchingOrder.id;
        }
      }

      if (targetKey.startsWith("order-")) {
        const existing = contacts.find((c) => c.id === targetKey);
        if (!existing) {
          setContacts((list) => [
            ...list,
            {
              id: targetKey,
              orderId: targetKey.replace(/^order-/, ""),
              name: seller.name,
              storeName: seller.name,
              initials: seller.initials || initialsFrom(seller.name),
            },
          ]);
        }
        setThreads((t) =>
          t[targetKey]
            ? t
            : {
                ...t,
                [targetKey]: [
                  {
                    id: Date.now(),
                    type: "system",
                    text: `Order chat with ${seller.name}`,
                  },
                ],
              }
        );
        openChat(targetKey);
        return true;
      }

      setContacts((list) =>
        list.some((c) => c.id === targetKey)
          ? list
          : [
              ...list,
              {
                id: targetKey,
                name: seller.name,
                initials: seller.initials || initialsFrom(seller.name),
              },
            ]
      );
      setThreads((t) =>
        t[targetKey]
          ? t
          : {
              ...t,
              [targetKey]: [
                {
                  id: Date.now(),
                  type: "system",
                  text: `Place an order with ${seller.name} first to unlock direct order messaging.`,
                },
              ],
            }
      );
      openChat(targetKey);
      return true;
    },
    [isAuthenticated, contacts, openChat]
  );

  const sendText = useCallback(
    async (id, text) => {
      if (!isAuthenticated) return false;
      const clean = text.trim();
      if (!clean) return false;

      if (String(id).startsWith("order-")) {
        const orderId = String(id).replace(/^order-/, "");
        try {
          const res = await sendOrderMessage(orderId, clean);
          const created = res?.data || res;
          appendTo(id, {
            id: created?.id || Date.now(),
            from: "me",
            text: created?.message || clean,
            time: formatTime(created?.createdAt || new Date()),
            createdAt: created?.createdAt || new Date().toISOString(),
          });
          emitLiveSync("messages", { orderId });
          return true;
        } catch (err) {
          toast.error(getErrorMessage(err, "Failed to send message."));
          return false;
        }
      }

      if (String(id).startsWith("store-")) {
        appendTo(id, {
          id: Date.now(),
          type: "system",
          text: "No order found for this store yet. Add items to cart and place an order to message the seller.",
        });
        return false;
      }

      appendTo(id, { id: Date.now(), from: "me", text: clean, time: formatTime(new Date()) });
      if (id === SUPPORT) {
        appendTo(SUPPORT, {
          id: Date.now() + 1,
          type: "system",
          text: "For disputes or refunds, open Support Center (/marketplace/support) to submit a formal complaint.",
        });
      }
      return true;
    },
    [isAuthenticated, appendTo]
  );

  const value = useMemo(
    () => ({
      open: isAuthenticated ? open : false,
      setOpen: setOpenGuarded,
      view,
      setView,
      activeId,
      setActiveId,
      contacts: sortedContacts,
      threads,
      typing,
      loadThread,
      syncOrderContacts,
      openChat,
      openSeller,
      sendText,
    }),
    [
      isAuthenticated,
      open,
      setOpenGuarded,
      view,
      activeId,
      sortedContacts,
      threads,
      typing,
      loadThread,
      syncOrderContacts,
      openChat,
      openSeller,
      sendText,
    ]
  );

  return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
}

export function useMessages() {
  const ctx = useContext(MessageContext);
  if (!ctx) throw new Error("useMessages must be used inside MessageProvider");
  return ctx;
}
