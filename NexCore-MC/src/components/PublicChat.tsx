import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, Send, X, Shield, Bot, User, ChevronDown, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useCallback } from "react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";

type ChatMessage = {
  id: string;
  author: string;
  role: "staff" | "player" | "system";
  text: string;
  time: number;
  pending?: boolean;
};

const STORAGE_KEY = "heronika_public_chat_messages";
const LAST_SEEN_KEY = "heronika_chat_last_seen";
const MY_SENT_KEY = "heronika_my_sent_message_ids";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const getApiUrl = (path: string) => `${API_BASE || ""}/api/${path}`;

const DEFAULT_WELCOME_MESSAGES: ChatMessage[] = [
  {
    id: "system-welcome",
    author: "Heronika Network",
    role: "system",
    text: "Welcome to Heronika Network free-for-all chat! 👋 Everyone can chat here freely. Messages stay active for 7 days.",
    time: Date.now() - 60000,
  },
];

// Prune messages older than 7 days
const pruneOldMessages = (messages: ChatMessage[]) => {
  const cutoff = Date.now() - SEVEN_DAYS_MS;
  return messages.filter((message) => message.time >= cutoff);
};

function getStoredMySentIds(): string[] {
  try {
    const raw = window.localStorage.getItem(MY_SENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveMySentId(id: string) {
  try {
    const current = getStoredMySentIds();
    if (!current.includes(id)) {
      window.localStorage.setItem(MY_SENT_KEY, JSON.stringify([...current.slice(-200), id]));
    }
  } catch {}
}

const normalizeServerMessage = (message: any): ChatMessage => {
  const rawTime = message.createdAt ?? message.created_at ?? Date.now();
  let time = typeof rawTime === "number" ? rawTime : Date.parse(String(rawTime)) || Date.now();
  // If in seconds (<1e12), convert to milliseconds
  if (typeof rawTime === "number" && rawTime > 0 && rawTime < 1e12) {
    time = rawTime * 1000;
  }
  return {
    id: typeof message.id === "number" ? `server-${message.id}` : `server-${String(message.id || Math.random())}`,
    author: String(message.author || "Guest"),
    role: message.role === "staff" ? "staff" : message.role === "system" ? "system" : "player",
    text: String(message.text || ""),
    time,
  };
};

const formatTime = (timestamp: number) => {
  const date = new Date(timestamp);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const timeStr = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isToday) return timeStr;
  const monthDay = date.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${monthDay} ${timeStr}`;
};

export function PublicChat() {
  const { player } = usePlayerAuth();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [mySentIds, setMySentIds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const lastY = useRef(0);
  const isScrolledNearBottom = useRef(true);

  const staffRoles = ["admin", "owner", "co-owner", "staff", "apex", "administrator", "supervisor", "developer", "developer+", "builder"];
  const isStaff = player && staffRoles.includes(String(player.role || "").toLowerCase());

  // Initialize and load saved messages
  useEffect(() => {
    setHydrated(true);
    setMySentIds(getStoredMySentIds());
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = pruneOldMessages(parsed);
          if (valid.length > 0) {
            setMessages(valid);
            return;
          }
        }
      }
    } catch {
      // Ignore localStorage parse errors
    }
    setMessages(DEFAULT_WELCOME_MESSAGES);
  }, []);

  // Save to local storage on message update
  useEffect(() => {
    if (!hydrated || messages.length === 0) return;
    try {
      const pruned = pruneOldMessages(messages);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pruned));
    } catch {
      // Ignore localStorage write errors
    }
  }, [messages, hydrated]);

  // Scroll to bottom helper
  const scrollToBottom = useCallback((smooth = true) => {
    if (!messagesRef.current) return;
    const el = messagesRef.current;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  // When chat opens, immediately scroll to the bottom to see latest message
  useEffect(() => {
    if (open) {
      setUnreadCount(0);
      try {
        window.localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
      } catch {}
      requestAnimationFrame(() => {
        scrollToBottom(false);
        setTimeout(() => scrollToBottom(true), 80);
      });
      setVisible(true);
    }
  }, [open, scrollToBottom]);

  // When messages change, auto-scroll to bottom if already near bottom
  useEffect(() => {
    if (open && isScrolledNearBottom.current) {
      scrollToBottom(true);
    }
  }, [messages, open, scrollToBottom]);

  // Track scroll position inside message container
  const handleScrollContainer = () => {
    if (!messagesRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    const isNearBottom = distanceFromBottom < 80;
    isScrolledNearBottom.current = isNearBottom;
    setShowScrollBottom(!isNearBottom);
  };

  // Auto-hide toggle button on downward window scroll
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      const y = typeof window !== "undefined" ? window.scrollY || window.pageYOffset : 0;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        if (!open) {
          if (y > lastY.current && y > 200) setVisible(false);
          else setVisible(true);
        } else {
          setVisible(true);
        }
        lastY.current = y;
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll as any);
  }, [open]);

  useEffect(() => {
    try {
      const ev = new CustomEvent("heronika:popups-visibility", { detail: { visible } });
      window.dispatchEvent(ev);
    } catch {
      // ignore
    }
  }, [visible]);

  // Fetch messages from backend
  const fetchMessages = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    try {
      const response = await fetch(getApiUrl("public-chat"));
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          const serverMessages = data.map(normalizeServerMessage).sort((a, b) => a.time - b.time);
          const prunedServer = pruneOldMessages(serverMessages);

          setMessages((current) => {
            const pendingLocal = current.filter((message) => message.id.startsWith("local-"));
            const pendingDeduped = pendingLocal.filter(
              (pending) =>
                !prunedServer.some(
                  (server) =>
                    server.author === pending.author &&
                    server.text === pending.text &&
                    Math.abs(server.time - pending.time) < 15000
                )
            );

            // Merge server and pending local messages
            const combined =
              prunedServer.length > 0
                ? [...DEFAULT_WELCOME_MESSAGES, ...prunedServer, ...pendingDeduped]
                : [...DEFAULT_WELCOME_MESSAGES, ...pendingDeduped];

            const sorted = pruneOldMessages(combined).sort((a, b) => a.time - b.time);

            // Check if there are new unread messages when chat is closed
            if (!open) {
              const lastSeen = Number(window.localStorage.getItem(LAST_SEEN_KEY) || "0");
              const newCount = sorted.filter(
                (m) => m.time > lastSeen && m.role !== "system"
              ).length;
              setUnreadCount(newCount);
            }

            return sorted;
          });
        }
      }
    } catch {
      // Graceful offline fallback
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [open]);

  // Initial fetch and real-time polling:
  // Polls every 3s when open (for live chat with other players), and every 20s when closed
  useEffect(() => {
    fetchMessages(true);
    const intervalMs = open ? 3000 : 20000;
    const interval = setInterval(() => {
      fetchMessages(false);
    }, intervalMs);
    return () => clearInterval(interval);
  }, [open, fetchMessages]);

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;

    const authorName = player?.minecraftUsername || player?.username || "Guest";
    const role: "staff" | "player" = isStaff ? "staff" : "player";

    const localMessageId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const localMessage: ChatMessage = {
      id: localMessageId,
      author: authorName,
      role,
      text: trimmed,
      time: Date.now(),
      pending: true,
    };

    saveMySentId(localMessageId);
    setMySentIds((prev) => [...prev, localMessageId]);

    // Instantly append to messages so UI is lightning fast
    setMessages((prev) => pruneOldMessages([...prev, localMessage]));
    setDraft("");
    isScrolledNearBottom.current = true;
    requestAnimationFrame(() => scrollToBottom(true));

    try {
      const response = await fetch(getApiUrl("public-chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author: localMessage.author,
          role: localMessage.role,
          text: localMessage.text,
        }),
      });
      if (response.ok) {
        const resData = await response.json().catch(() => null);
        if (resData?.message?.id) {
          const serverId = `server-${resData.message.id}`;
          saveMySentId(serverId);
          setMySentIds((prev) => [...prev, serverId]);
        }
        await fetchMessages(false);
        requestAnimationFrame(() => scrollToBottom(true));
      }
    } catch {
      // Message remains safely cached in localStorage
    }
  };

  const canDeleteMessage = (message: ChatMessage) => {
    if (message.role === "system") return false;
    if (isStaff) return true;
    if (
      player &&
      (message.author.toLowerCase() === (player.minecraftUsername || "").toLowerCase() ||
        message.author.toLowerCase() === (player.username || "").toLowerCase())
    ) {
      return true;
    }
    if (mySentIds.includes(message.id)) return true;
    return false;
  };

  const handleDeleteMessage = async (messageId: string) => {
    // Optimistically remove from state
    setMessages((prev) => prev.filter((m) => m.id !== messageId));

    // Remove from local tracked sent IDs
    setMySentIds((prev) => prev.filter((id) => id !== messageId));

    // If it's a server message or has an ID, request deletion from backend
    const numericPart = messageId.replace(/^server-/, "");
    if (/^\d+$/.test(numericPart)) {
      try {
        await fetch(getApiUrl(`public-chat/${numericPart}`), {
          method: "DELETE",
          headers: player?.token ? { Authorization: `Bearer ${player.token}` } : undefined,
        });
      } catch {
        // Handled locally
      }
    }
  };

  return (
    <>
      <div
        className={`fixed bottom-6 left-6 z-50 flex flex-col items-start gap-3 transition-transform duration-300 ease-in-out ${
          !visible && !open ? "translate-y-8 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"
        }`}
      >
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="w-[min(420px,calc(100vw-2rem))] rounded-[2rem] border border-white/10 bg-[#0f0f17]/95 p-4 shadow-[0_40px_120px_rgba(0,0,0,0.5)] backdrop-blur-xl relative"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary shadow-[0_0_15px_hsl(var(--primary)_/_0.2)]">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs uppercase tracking-[0.25em] text-primary font-heading font-semibold">
                        Heronika Live Chat
                      </p>
                      <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                    <p className="text-[11px] text-muted-foreground">Free for all • 7-day auto cleanup</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/80 transition hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Messages list */}
              <div className="relative">
                <div
                  ref={messagesRef}
                  onScroll={handleScrollContainer}
                  className="min-h-[240px] max-h-[320px] overflow-y-auto space-y-3 rounded-2xl border border-white/5 bg-[#09090f]/80 p-3 shadow-[inset_0_0_20px_rgba(0,0,0,0.4)] scrollbar-thin"
                >
                  {loading && messages.length === 0 ? (
                    <div className="flex h-36 flex-col items-center justify-center text-center text-xs text-muted-foreground">
                      <p>Loading messages...</p>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-36 flex-col items-center justify-center text-center text-xs text-muted-foreground">
                      <p className="mb-1 text-sm font-medium text-white/70">No messages yet</p>
                      <p>Send a message to start the conversation!</p>
                    </div>
                  ) : (
                    messages.map((message) => {
                      const isSystem = message.role === "system";
                      const isMessageStaff = message.role === "staff";
                      const deletable = canDeleteMessage(message);

                      return (
                        <motion.div
                          key={message.id}
                          layout
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          className={`group/msg rounded-2xl border p-3 transition-all relative ${
                            isSystem
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-100"
                              : isMessageStaff
                              ? "border-primary/40 bg-primary/15 text-white"
                              : "border-white/10 bg-white/[0.04] text-white/95"
                          } ${message.pending ? "opacity-75" : ""}`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-muted-foreground mb-1.5">
                            <div className="flex items-center gap-1.5">
                              {isSystem ? (
                                <Bot className="w-3.5 h-3.5 text-amber-400" />
                              ) : isMessageStaff ? (
                                <Shield className="w-3.5 h-3.5 text-primary" />
                              ) : (
                                <User className="w-3.5 h-3.5 text-muted-foreground" />
                              )}
                              <span
                                className={
                                  isSystem
                                    ? "text-amber-400 font-bold"
                                    : isMessageStaff
                                    ? "text-primary font-bold"
                                    : "text-white/85 font-medium"
                                }
                              >
                                {message.author}
                              </span>
                              {isMessageStaff && (
                                <span className="rounded bg-primary/30 px-1.5 py-0.2 text-[9px] uppercase tracking-wider text-primary-foreground font-bold">
                                  Staff
                                </span>
                              )}
                              {isSystem && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[9px] uppercase tracking-wider text-amber-300 font-bold">
                                  System
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-[10px] opacity-70">{formatTime(message.time)}</span>
                              {deletable && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteMessage(message.id)}
                                  title="Delete this message"
                                  className="opacity-70 group-hover/msg:opacity-100 hover:text-red-400 p-0.5 rounded transition cursor-pointer text-muted-foreground hover:bg-red-500/10"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="text-xs leading-relaxed break-words">{message.text}</p>
                        </motion.div>
                      );
                    })
                  )}
                </div>

                {/* Quick Scroll to Bottom Button */}
                {showScrollBottom && (
                  <button
                    type="button"
                    onClick={() => scrollToBottom(true)}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-primary/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-lg backdrop-blur hover:bg-primary transition cursor-pointer border border-white/20"
                  >
                    <span>Latest</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Input box */}
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    player
                      ? `Chat as ${player.minecraftUsername || player.username}...`
                      : "Type a message as Guest..."
                  }
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#111118] px-3.5 py-2.5 text-xs text-white placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!draft.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]"
                >
                  <span>Send</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toggle Button */}
        <motion.button
          type="button"
          onClick={() => setOpen((current) => !current)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="relative inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-[0_10px_30px_hsl(var(--primary)_/_0.4)] transition cursor-pointer border border-white/20 hover:shadow-[0_10px_40px_hsl(var(--primary)_/_0.6)]"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{open ? "Close Chat" : "Live Chat"}</span>
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
          {unreadCount > 0 && !open && (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-md">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </motion.button>
      </div>
    </>
  );
}
