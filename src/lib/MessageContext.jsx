import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../hooks/useAuth";

export const SUPPORT = "support";
const agentReplies = [
  "Thanks for reaching out. Let me check that for you.",
  "I can help with orders, payments, and delivery questions.",
  "Please share your order number so I can look it up for you.",
];
const timeNow = () => new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const MessageContext = createContext(null);

export function MessageProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState("list");
  const [activeId, setActiveId] = useState(SUPPORT);
  const [typing, setTyping] = useState(false);
  const [contacts, setContacts] = useState(() => [
    { id: SUPPORT, name: "BizzyQCU Support", initials: "BQ" },
  ]);
  const [threads, setThreads] = useState(() => ({
    [SUPPORT]: [
      {
        id: 0,
        from: "agent",
        text: "Hi! Welcome to BizzyQCU support. How can we help you today?",
        time: "Now",
      },
    ],
  }));
  const replyIndex = useRef(0);
  const [lastActive, setLastActive] = useState(() => ({ [SUPPORT]: Date.now() }));

  useEffect(() => {
    if (!isAuthenticated && open) {
      setOpen(false);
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

  // Most recently active conversation first.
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
      return true;
    },
    [isAuthenticated]
  );

  // Opens the chat on a seller's thread. Reuses an existing contact when the key or name matches.
  const openSeller = useCallback(
    (seller) => {
      if (!isAuthenticated) return false;
      const existing = contacts.find((c) => c.id === seller.key || c.name === seller.name);
      const key = existing ? existing.id : seller.key;
      setContacts((list) =>
        list.some((c) => c.id === key)
          ? list
          : [...list, { id: key, name: seller.name, initials: seller.initials }]
      );
      setThreads((t) =>
        t[key]
          ? t
          : {
              ...t,
              [key]: [
                {
                  id: Date.now(),
                  type: "system",
                  text: `Chat with ${seller.name} about their products`,
                },
              ],
            }
      );
      openChat(key);
      return true;
    },
    [isAuthenticated, contacts, openChat]
  );

  const sendText = useCallback(
    (id, text) => {
      if (!isAuthenticated) return false;
      const clean = text.trim();
      if (!clean) return false;
      appendTo(id, { id: Date.now(), from: "me", text: clean, time: timeNow() });
      if (id === SUPPORT) {
        setTyping(true);
        setTimeout(() => {
          const reply = agentReplies[replyIndex.current % agentReplies.length];
          replyIndex.current += 1;
          setTyping(false);
          appendTo(SUPPORT, { id: Date.now() + 1, from: "agent", text: reply, time: timeNow() });
        }, 1200);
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
      openChat,
      openSeller,
      sendText,
    }),
    [isAuthenticated, open, setOpenGuarded, view, activeId, sortedContacts, threads, typing, openChat, openSeller, sendText]
  );

  return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
}

export function useMessages() {
  const ctx = useContext(MessageContext);
  if (!ctx) throw new Error("useMessages must be used inside MessageProvider");
  return ctx;
}
