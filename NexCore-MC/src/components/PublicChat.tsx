import { motion, AnimatePresence } from "framer-motion";
import { MessageCircle, Send, X, Shield, Bot, User, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
const ONE_WEEK = 1000 * 60 * 60 * 24 * 7;
const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const getApiUrl = (path: string) => `${API_BASE || ""}/api/${path}`;

const DEFAULT_WELCOME_MESSAGES: ChatMessage[] = [
  {
    id: "system-welcome",
    author: "Heronika Network",
    role: "system",
    text: "Welcome to Heronika Network! 👋 Feel free to chat, ask questions, or connect with our community and staff team.",
    time: Date.now() - 60000,
  },
];

const pruneOldMessages = (messages: ChatMessage[]) => {
  const cutoff = Date.now() - ONE_WEEK;
  return messages.filter((message) => message.time >= cutoff);
};

const normalizeServerMessage = (message: any): ChatMessage => {
  const rawTime = message.createdAt ?? message.created_at ?? Date.now();
  let time = typeof rawTime === "number" ? rawTime : Date.parse(String(rawTime)) || Date.now();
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
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export function PublicChat() {
  const { player } = usePlayerAuth();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [syncNotice, setSyncNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const lastY = useRef(0);

  // Initialize and load saved messages
  useEffect(() => {
    setHydrated(true);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(pruneOldMessages(parsed));
          return;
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

  // Auto-scroll to bottom on new message or when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => {
        messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: "smooth" });
      }, 50);
      setVisible(true);
    }
  }, [messages, open]);

  // Auto-hide button on downward scroll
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

  // Fetch messages from server with graceful offline/dev fallback
  const fetchMessages = async () => {
    setLoading(true);
    try {
      const response = await fetch(getApiUrl("public-chat"));
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          const serverMessages = data.map(normalizeServerMessage).sort((a, b) => a.time - b.time);
          setMessages((current) => {
            const pendingLocal = current.filter((message) => message.id.startsWith("local-"));
            const pendingDeduped = pendingLocal.filter(
              (pending) =>
                !serverMessages.some(
                  (server) =>
                    server.author === pending.author &&
                    server.text === pending.text &&
                    Math.abs(server.time - pending.time) < 10000
                )
            );
            const combined = [...DEFAULT_WELCOME_MESSAGES, ...serverMessages, ...pendingDeduped];
            return pruneOldMessages(combined.sort((a, b) => a.time - b.time));
          });
          setSyncNotice("");
        }
      }
    } catch {
      // Graceful dev / offline fallback: keep local messages without showing broken error
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages();
  }, []);

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;

    const authorName = player?.minecraftUsername || player?.username || "Guest";
    const staffRoles = ["admin", "owner", "co-owner", "staff", "apex", "administrator", "supervisor", "developer", "developer+", "builder"];
    const isStaff = player && staffRoles.includes(String(player.role || "").toLowerCase());
    const role: "staff" | "player" = isStaff ? "staff" : "player";

    const localMessage: ChatMessage = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      author: authorName,
      role,
      text: trimmed,
      time: Date.now(),
    };

    setMessages((prev) => pruneOldMessages([...prev, localMessage]));
    setDraft("");
    setSyncNotice("");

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
        await fetchMessages();
      }
    } catch {
      // Message is safely stored locally in localStorage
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
              className="w-[min(420px,calc(100vw-2rem))] rounded-[2rem] border border-white/10 bg-[#0f0f17]/95 p-4 shadow-[0_40px_120px_rgba(0,0,0,0.5)] backdrop-blur-xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs uppercase tracking-[0.25em] text-primary font-heading font-semibold">
                        Heronika Chat
                      </p>
                      <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    </div>
                    <p className="text-xs text-muted-foreground">Community & Live Support</p>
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
              <div
                ref={messagesRef}
                className="min-h-[220px] max-h-[300px] overflow-y-auto space-y-3 rounded-2xl border border-white/5 bg-[#09090f]/80 p-3 shadow-[inset_0_0_20px_rgba(0,0,0,0.4)]"
              >
                {loading && messages.length === 0 ? (
                  <div className="flex h-32 flex-col items-center justify-center text-center text-xs text-muted-foreground">
                    <p>Loading conversation...</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-32 flex-col items-center justify-center text-center text-xs text-muted-foreground">
                    <p className="mb-1 text-sm font-medium text-white/70">No messages yet</p>
                    <p>Type your question below to start chatting!</p>
                  </div>
                ) : (
                  messages.map((message) => {
                    const isSystem = message.role === "system";
                    const isStaff = message.role === "staff";
                    return (
                      <div
                        key={message.id}
                        className={`rounded-2xl border p-3 transition-all ${
                          isSystem
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-100"
                            : isStaff
                            ? "border-primary/40 bg-primary/15 text-white"
                            : "border-white/10 bg-white/[0.04] text-white/95"
                        } ${message.pending ? "opacity-75" : ""}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-muted-foreground mb-1.5">
                          <div className="flex items-center gap-1.5">
                            {isSystem ? (
                              <Bot className="w-3.5 h-3.5 text-amber-400" />
                            ) : isStaff ? (
                              <Shield className="w-3.5 h-3.5 text-primary" />
                            ) : (
                              <User className="w-3.5 h-3.5 text-muted-foreground" />
                            )}
                            <span className={isSystem ? "text-amber-400 font-bold" : isStaff ? "text-primary font-bold" : "text-white/80"}>
                              {message.author}
                            </span>
                            {isStaff && (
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
                          <span className="text-[10px] opacity-70">{formatTime(message.time)}</span>
                        </div>
                        <p className="text-xs leading-relaxed break-words">{message.text}</p>
                      </div>
                    );
                  })
                )}
              </div>

              {syncNotice && (
                <div className="mt-2 flex items-center gap-1.5 px-2 text-[11px] text-amber-300/90">
                  <Sparkles className="w-3 h-3" />
                  <span>{syncNotice}</span>
                </div>
              )}

              {/* Input box */}
              <div className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={player ? `Chat as ${player.username}...` : "Type your message as Guest..."}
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
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-[0_10px_30px_hsl(var(--primary)_/_0.4)] transition cursor-pointer border border-white/20 hover:shadow-[0_10px_40px_hsl(var(--primary)_/_0.6)]"
        >
          <MessageCircle className="w-4 h-4" />
          <span>{open ? "Close Chat" : "Live Chat"}</span>
          <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse ml-0.5" />
        </motion.button>
      </div>
    </>
  );
}
