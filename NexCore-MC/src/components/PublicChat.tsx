import { motion } from "framer-motion";
import { MessageCircle, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
    id: typeof message.id === "number" ? `server-${message.id}` : `server-${String(message.id)}`,
    author: String(message.author || "Guest"),
    role: message.role === "staff" ? "staff" : "player",
    text: String(message.text || ""),
    time,
  };
};

const formatTime = (timestamp: number) => {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export function PublicChat() {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const lastY = useRef(0);

  useEffect(() => {
    setHydrated(true);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed)) {
          setMessages(pruneOldMessages(parsed));
        }
      }
    } catch {
      // Ignore invalid stored data.
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const pruned = pruneOldMessages(messages);
      if (pruned.length !== messages.length) {
        setMessages(pruned);
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pruned));
    } catch {
      // Local storage may be unavailable.
    }
  }, [messages, hydrated]);

  useEffect(() => {
    if (open) {
      messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: "smooth" });
      setVisible(true);
    }
  }, [messages, open]);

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
      // ignore environments without window.CustomEvent
    }
  }, [visible]);

  const fetchMessages = async () => {
    setLoading(true);
    setSyncError("");
    try {
      const response = await fetch(getApiUrl("public-chat"));
      if (!response.ok) {
        const text = await response.text().catch(() => "Failed to load chat history.");
        let message = text;
        try {
          const parsed = JSON.parse(text);
          if (parsed?.error) message = parsed.error;
        } catch {
          // ignore invalid JSON
        }
        throw new Error(message);
      }
      const data = (await response.json()) as any[];
      if (!Array.isArray(data)) {
        throw new Error("Invalid chat data received.");
      }
      const serverMessages = data.map(normalizeServerMessage).sort((a, b) => a.time - b.time);
      setMessages((current) => {
        const pendingLocal = current.filter((message) => message.id.startsWith("local-"));
        const pendingDeduped = pendingLocal.filter((pending) =>
          !serverMessages.some((server) =>
            server.author === pending.author
            && server.text === pending.text
            && Math.abs(server.time - pending.time) < 5000
          )
        );
        return pruneOldMessages([...serverMessages, ...pendingDeduped].sort((a, b) => a.time - b.time));
      });
    } catch (error) {
      if (error instanceof Error) {
        setSyncError(error.message);
      } else {
        setSyncError("Unable to load chat history.");
      }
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

    const localMessage: ChatMessage = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      author: "Guest",
      role: "player",
      text: trimmed,
      time: Date.now(),
      pending: true,
    };

    setMessages((prev) => [...prev, localMessage]);
    setDraft("");
    setSyncError("");

    try {
      const response = await fetch(getApiUrl("public-chat"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author: localMessage.author, role: localMessage.role, text: localMessage.text }),
      });
      if (!response.ok) {
        const text = await response.text().catch(() => "Failed to save message.");
        let message = text;
        try {
          const parsed = JSON.parse(text);
          if (parsed?.error) message = parsed.error;
        } catch {
          // ignore invalid JSON
        }
        setSyncError(message);
        return;
      }
      await fetchMessages();
    } catch (error) {
      if (error instanceof Error) {
        setSyncError(error.message);
      } else {
        setSyncError("Failed to send chat message.");
      }
    }
  };

  return (
    <>
      <div className={`fixed bottom-6 left-6 z-50 flex flex-col items-start gap-3 transition-transform duration-300 ease-in-out ${!visible && !open ? "translate-y-8 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"}`}>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="w-[min(420px,calc(100vw-2rem))] rounded-[2rem] border border-white/10 bg-[#0f0f17]/95 p-4 shadow-[0_40px_120px_rgba(0,0,0,0.35)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4 mb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-primary font-heading font-semibold">Heronika Chat</p>
                <h3 className="text-lg font-bold text-white">Ask anything — staff may answer.</h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              ref={messagesRef}
              className="min-h-[250px] max-h-[320px] overflow-y-auto rounded-3xl border border-white/10 bg-[#09090f] p-4 shadow-[inset_0_0_30px_rgba(0,0,0,0.35)]"
            >
              {loading && messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                  <p>Loading chat...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                  <p className="mb-2">No messages yet.</p>
                  <p className="text-xs">Type your question below to start the chat.</p>
                </div>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={`mb-4 rounded-3xl border px-4 py-3 ${
                      message.role === "staff"
                        ? "border-primary/20 bg-primary/10 text-white"
                        : "border-white/10 bg-white/5 text-white"
                    } ${message.pending ? "opacity-80" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.24em] font-semibold text-muted-foreground mb-1">
                      <span>{message.author}</span>
                      <span>{formatTime(message.time)}</span>
                    </div>
                    <p className="text-sm leading-6">{message.text}</p>
                  </div>
                ))
              )}
            </div>

            {syncError && <p className="mt-3 text-xs text-red-300">{syncError}</p>}

            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Type your question..."
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-[#111118] px-4 py-3 text-sm text-white placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/10"
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handleSend();
                  }
                }}
              />
              <button
                type="button"
                onClick={handleSend}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-secondary px-5 py-3 text-sm font-semibold uppercase tracking-widest text-white transition hover:opacity-90"
              >
                Send
                <Send className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        <motion.button
          type="button"
          onClick={() => setOpen((current) => !current)}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold uppercase tracking-widest text-white shadow-[0_20px_60px_rgba(0,0,0,0.35)] transition cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          {open ? "Close chat" : "Open chat"}
        </motion.button>
      </div>
    </>
  );
}
