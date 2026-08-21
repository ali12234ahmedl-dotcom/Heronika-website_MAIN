import { motion, AnimatePresence } from "framer-motion";
import {
  MessageCircle,
  Send,
  X,
  Shield,
  Bot,
  User,
  ChevronDown,
  Trash2,
  Edit2,
  CornerUpLeft,
  Pin,
  Smile,
  Paperclip,
  Sparkles,
  Check,
  AlertCircle,
  Search,
  Loader2,
} from "lucide-react";
import { useEffect, useRef, useState, useCallback } from "react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";

type ReplyInfo = {
  id: string;
  author: string;
  text: string;
};

type ChatAttachment = {
  type: "image" | "gif";
  url: string;
  name?: string;
};

type ChatMessage = {
  id: string;
  author: string;
  role: "staff" | "player" | "system";
  text: string;
  time: number;
  replyTo?: ReplyInfo | null;
  reactions?: Record<string, string[]>;
  pinned?: boolean;
  attachment?: ChatAttachment | null;
  edited?: boolean;
  pending?: boolean;
};

type GifItem = {
  id: string;
  name: string;
  url: string;
  previewUrl?: string;
  tags?: string[];
};

const STORAGE_KEY = "heronika_public_chat_messages";
const LAST_SEEN_KEY = "heronika_chat_last_seen";
const MY_SENT_KEY = "heronika_my_sent_message_ids";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CHARACTERS = 350;
const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const getApiUrl = (path: string) => `${API_BASE || ""}/api/${path}`;

const POPULAR_EMOJIS = ["🔥", "❤️", "👍", "😂", "⚔️", "💎", "👑", "🎮", "⚡", "🚀", "🎉", "😎", "👋", "💀", "🛡️", "✨"];

const GIF_CATEGORIES = [
  "Trending",
  "Minecraft",
  "Gaming",
  "Anime",
  "Reactions",
  "Memes",
  "Dance",
  "Hype",
  "GG",
];

// Rich instant curated fallback database for instant response
const DEFAULT_CURATED_GIFS: GifItem[] = [
  { id: "mc-diamond", name: "Minecraft Diamond", url: "https://media.giphy.com/media/13HgwGsXF0aiGY/giphy.gif", previewUrl: "https://media.giphy.com/media/13HgwGsXF0aiGY/200w.gif", tags: ["minecraft", "diamond", "game", "gaming"] },
  { id: "mc-parrot", name: "Party Parrot", url: "https://media.giphy.com/media/5wWf7H0qoWaNnkZBucU/giphy.gif", previewUrl: "https://media.giphy.com/media/5wWf7H0qoWaNnkZBucU/200w.gif", tags: ["parrot", "dance", "party", "minecraft", "hype"] },
  { id: "hype-dance", name: "Hype Dance", url: "https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif", previewUrl: "https://media.giphy.com/media/blSTtZehjAZ8I/200w.gif", tags: ["dance", "hype", "happy", "celebrate"] },
  { id: "gg-victory", name: "GG Victory", url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif", previewUrl: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif", tags: ["gg", "victory", "win", "gaming"] },
  { id: "mind-blown", name: "Mind Blown", url: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif", previewUrl: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/200w.gif", tags: ["mind blown", "shocked", "wow", "meme"] },
  { id: "lets-go", name: "Let's Go", url: "https://media.giphy.com/media/NEvPzZ8bd1V4Y/giphy.gif", previewUrl: "https://media.giphy.com/media/NEvPzZ8bd1V4Y/200w.gif", tags: ["nod", "yes", "lets go", "agree", "meme"] },
  { id: "laugh-crying", name: "Laugh Crying", url: "https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif", previewUrl: "https://media.giphy.com/media/10JhviFuU2gWD6/200w.gif", tags: ["laugh", "lol", "funny", "meme", "reactions"] },
  { id: "popcorn", name: "Eating Popcorn", url: "https://media.giphy.com/media/gl0mkIZOW6Nwc/giphy.gif", previewUrl: "https://media.giphy.com/media/gl0mkIZOW6Nwc/200w.gif", tags: ["popcorn", "drama", "watching", "reactions"] },
  { id: "clap", name: "Applause", url: "https://media.giphy.com/media/7rj2ZgttvgomY/giphy.gif", previewUrl: "https://media.giphy.com/media/7rj2ZgttvgomY/200w.gif", tags: ["clap", "applause", "bravo", "reactions"] },
  { id: "cat-jam", name: "Cat Jamming", url: "https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/giphy.gif", previewUrl: "https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/200w.gif", tags: ["cat", "jam", "music", "dance", "meme"] },
  { id: "creeper-boom", name: "Creeper Explosion", url: "https://media.giphy.com/media/OJac5MRF6xsp2/giphy.gif", previewUrl: "https://media.giphy.com/media/OJac5MRF6xsp2/200w.gif", tags: ["minecraft", "creeper", "boom", "gaming"] },
  { id: "anime-wow", name: "Anime Wow", url: "https://media.giphy.com/media/c5skRQb3BXp8Y/giphy.gif", previewUrl: "https://media.giphy.com/media/c5skRQb3BXp8Y/200w.gif", tags: ["anime", "wow", "cute", "reactions"] },
  { id: "steve-dance", name: "Steve Groove", url: "https://media.giphy.com/media/10vXSmTzjd259K/giphy.gif", previewUrl: "https://media.giphy.com/media/10vXSmTzjd259K/200w.gif", tags: ["minecraft", "steve", "dance", "gaming"] },
  { id: "sword-fight", name: "Sword Battle", url: "https://media.giphy.com/media/wMjdN9hF53iQU/giphy.gif", previewUrl: "https://media.giphy.com/media/wMjdN9hF53iQU/200w.gif", tags: ["minecraft", "sword", "pvp", "gaming"] },
  { id: "ez-clap", name: "EZ Clap", url: "https://media.giphy.com/media/3o7TKrEzvLbsVAud8I/giphy.gif", previewUrl: "https://media.giphy.com/media/3o7TKrEzvLbsVAud8I/200w.gif", tags: ["gg", "ez", "win", "gaming"] },
  { id: "poggers", name: "Poggers Hype", url: "https://media.giphy.com/media/SLFpMFqFJCPqbBQRrP/giphy.gif", previewUrl: "https://media.giphy.com/media/SLFpMFqFJCPqbBQRrP/200w.gif", tags: ["hype", "pog", "poggers", "reactions"] },
];

const GIF_MEMORY_CACHE = new Map<string, GifItem[]>();

const DEFAULT_WELCOME_MESSAGES: ChatMessage[] = [
  {
    id: "system-welcome",
    author: "Heronika Network",
    role: "system",
    text: "Welcome to Heronika! 👋 Free for all chat • Messages stay active for 7 days.",
    time: Date.now() - 60000,
    pinned: true,
  },
];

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
  if (typeof rawTime === "number" && rawTime > 0 && rawTime < 1e12) {
    time = rawTime * 1000;
  }

  let replyTo: ReplyInfo | null = null;
  if (message.replyTo || message.reply_to) {
    const raw = message.replyTo || message.reply_to;
    try {
      replyTo = typeof raw === "string" ? JSON.parse(raw) : raw;
    } catch {}
  }

  let reactions: Record<string, string[]> = {};
  if (message.reactions) {
    try {
      reactions = typeof message.reactions === "string" ? JSON.parse(message.reactions) : message.reactions;
    } catch {}
  }

  let attachment: ChatAttachment | null = null;
  if (message.attachment) {
    try {
      attachment =
        typeof message.attachment === "string" && message.attachment.startsWith("{")
          ? JSON.parse(message.attachment)
          : { type: "image", url: String(message.attachment) };
    } catch {
      attachment = { type: "image", url: String(message.attachment) };
    }
  }

  return {
    id: typeof message.id === "number" ? `server-${message.id}` : `server-${String(message.id || Math.random())}`,
    author: String(message.author || "Guest"),
    role: message.role === "staff" ? "staff" : message.role === "system" ? "system" : "player",
    text: String(message.text || ""),
    time,
    replyTo,
    reactions,
    pinned: Boolean(message.pinned),
    attachment,
    edited: Boolean(message.edited),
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
  const [isOnline, setIsOnline] = useState(true);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [cooldown, setCooldown] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Action states
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [selectedAttachment, setSelectedAttachment] = useState<ChatAttachment | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [reactionMenuMessageId, setReactionMenuMessageId] = useState<string | null>(null);

  // High-performance GIF Search states
  const [gifQuery, setGifQuery] = useState("");
  const [selectedGifCategory, setSelectedGifCategory] = useState("Trending");
  const [gifResults, setGifResults] = useState<GifItem[]>(DEFAULT_CURATED_GIFS);
  const [loadingGifs, setLoadingGifs] = useState(false);

  const messagesRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const gifSearchInputRef = useRef<HTMLInputElement | null>(null);
  const lastY = useRef(0);
  const isScrolledNearBottom = useRef(true);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const gifDebounceRef = useRef<NodeJS.Timeout | null>(null);
  const gifAbortControllerRef = useRef<AbortController | null>(null);

  const staffRoles = ["admin", "owner", "co-owner", "staff", "apex", "administrator", "supervisor", "developer", "developer+", "builder"];
  const isStaff = player && staffRoles.includes(String(player.role || "").toLowerCase());
  const currentUsername = player?.minecraftUsername || player?.username || "Guest";

  const getActiveAuthToken = useCallback(() => {
    if (player?.token) return player.token;
    try {
      const adminToken = window.localStorage.getItem("admin_token");
      if (adminToken) return adminToken;
    } catch {}
    return null;
  }, [player]);

  const showNotification = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(null), 4000);
  };

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  // Online status detection
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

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
    } catch {}
    setMessages(DEFAULT_WELCOME_MESSAGES);
  }, []);

  // Save to local storage on message update
  useEffect(() => {
    if (!hydrated || messages.length === 0) return;
    try {
      const pruned = pruneOldMessages(messages);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pruned));
    } catch {}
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

  // When chat opens, immediately scroll to bottom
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
    } catch {}
  }, [visible]);

  // Fetch messages from backend
  const fetchMessages = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    try {
      const response = await fetch(getApiUrl("public-chat"));
      if (response.ok) {
        setIsOnline(true);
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

            const combined =
              prunedServer.length > 0
                ? [...DEFAULT_WELCOME_MESSAGES, ...prunedServer, ...pendingDeduped]
                : [...DEFAULT_WELCOME_MESSAGES, ...pendingDeduped];

            const sorted = pruneOldMessages(combined).sort((a, b) => a.time - b.time);

            if (!open) {
              const lastSeen = Number(window.localStorage.getItem(LAST_SEEN_KEY) || "0");
              const newCount = sorted.filter((m) => m.time > lastSeen && m.role !== "system").length;
              setUnreadCount(newCount);
            }

            return sorted;
          });
        }
      }
    } catch {
      // Graceful offline mode
    } finally {
      if (isInitial) setLoading(false);
    }
  }, [open]);

  // Polling: every 3s when open, 20s when closed
  useEffect(() => {
    fetchMessages(true);
    const intervalMs = open ? 3000 : 20000;
    const interval = setInterval(() => {
      fetchMessages(false);
    }, intervalMs);
    return () => clearInterval(interval);
  }, [open, fetchMessages]);

  // Fast Hybrid GIF Search (Instant Cache + Direct Tenor CDN)
  const searchGifs = useCallback(async (query: string) => {
    const q = query.trim().toLowerCase() || "trending";
    const cacheKey = q;

    // 1. Check in-memory cache for instant 0ms result
    if (GIF_MEMORY_CACHE.has(cacheKey)) {
      const cached = GIF_MEMORY_CACHE.get(cacheKey)!;
      setGifResults(cached);
      setLoadingGifs(false);
      return;
    }

    // 2. Show instant matching curated GIFs immediately (0ms delay)
    const quickMatch = DEFAULT_CURATED_GIFS.filter(
      (g) =>
        q === "trending" ||
        g.name.toLowerCase().includes(q) ||
        g.tags?.some((t) => t.includes(q))
    );
    if (quickMatch.length > 0) {
      setGifResults(quickMatch);
    }

    // Cancel previous ongoing fetch
    if (gifAbortControllerRef.current) {
      gifAbortControllerRef.current.abort();
    }
    const controller = new AbortController();
    gifAbortControllerRef.current = controller;

    setLoadingGifs(true);

    try {
      // Fetch directly from Tenor's ultra-fast public CDN endpoint
      const tenorUrl = `https://g.tenor.com/v1/search?q=${encodeURIComponent(q)}&key=LIVDSRZULELA&limit=24&media_filter=minimal`;
      const response = await fetch(tenorUrl, { signal: controller.signal });
      if (response.ok) {
        const data: any = await response.json();
        if (Array.isArray(data.results) && data.results.length > 0) {
          const items: GifItem[] = data.results
            .map((item: any) => ({
              id: String(item.id),
              name: item.title || item.content_description || q,
              url: item.media?.[0]?.gif?.url || item.media?.[0]?.mediumgif?.url || item.url,
              previewUrl:
                item.media?.[0]?.tinygif?.url ||
                item.media?.[0]?.nanogif?.url ||
                item.media?.[0]?.gif?.url,
            }))
            .filter((g: GifItem) => Boolean(g.url));

          if (items.length > 0) {
            GIF_MEMORY_CACHE.set(cacheKey, items);
            setGifResults(items);
            setLoadingGifs(false);
            return;
          }
        }
      }
    } catch (err: any) {
      if (err.name === "AbortError") return;
    }

    // 3. Fallback to /api/gifs proxy
    try {
      const localRes = await fetch(getApiUrl(`gifs?q=${encodeURIComponent(q)}&limit=24`));
      if (localRes.ok) {
        const data = await localRes.json();
        if (Array.isArray(data) && data.length > 0) {
          GIF_MEMORY_CACHE.set(cacheKey, data);
          setGifResults(data);
          setLoadingGifs(false);
          return;
        }
      }
    } catch {}

    setGifResults(quickMatch.length > 0 ? quickMatch : DEFAULT_CURATED_GIFS);
    setLoadingGifs(false);
  }, []);

  // When GIF picker opens, focus search and load trending
  useEffect(() => {
    if (showGifPicker) {
      searchGifs(gifQuery || selectedGifCategory || "trending");
      setTimeout(() => gifSearchInputRef.current?.focus(), 50);
    }
  }, [showGifPicker, searchGifs]);

  // Snappy debounced search query (150ms)
  const handleGifSearchChange = (text: string) => {
    setGifQuery(text);
    if (gifDebounceRef.current) clearTimeout(gifDebounceRef.current);
    gifDebounceRef.current = setTimeout(() => {
      searchGifs(text || selectedGifCategory || "trending");
    }, 150);
  };

  // Category click handler
  const handleCategorySelect = (category: string) => {
    setSelectedGifCategory(category);
    setGifQuery("");
    searchGifs(category.toLowerCase());
  };

  // Typing status handling
  const handleInputChange = (text: string) => {
    setDraft(text);
    if (!typingUsers.includes(currentUsername) && text.trim().length > 0) {
      setTypingUsers((prev) => [...prev.filter((u) => u !== currentUsername), currentUsername]);
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setTypingUsers((prev) => prev.filter((u) => u !== currentUsername));
    }, 2000);
  };

  // Permissions check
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

  const canEditMessage = (message: ChatMessage) => {
    if (message.role === "system") return false;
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

  const canPinMessage = () => Boolean(isStaff);

  // Send or Edit message handler
  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed && !selectedAttachment) return;
    if (cooldown > 0 && !editingMessage) {
      showNotification(`Please wait ${cooldown}s before sending another message.`);
      return;
    }

    const token = getActiveAuthToken();

    // IF EDITING EXISTING MESSAGE
    if (editingMessage) {
      const messageId = editingMessage.id;
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, text: trimmed, edited: true } : m))
      );
      setEditingMessage(null);
      setDraft("");

      const numericPart = messageId.replace(/^server-/, "");
      if (/^\d+$/.test(numericPart)) {
        try {
          const res = await fetch(getApiUrl(`public-chat/${numericPart}`), {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ text: trimmed }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            if (errData?.error) showNotification(errData.error);
          }
        } catch {}
      }
      return;
    }

    // NEW MESSAGE
    const authorName = currentUsername;
    const role: "staff" | "player" = isStaff ? "staff" : "player";
    const localMessageId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const localMessage: ChatMessage = {
      id: localMessageId,
      author: authorName,
      role,
      text: trimmed,
      time: Date.now(),
      replyTo: replyingTo
        ? {
            id: replyingTo.id,
            author: replyingTo.author,
            text: replyingTo.text.length > 50 ? `${replyingTo.text.slice(0, 50)}...` : replyingTo.text,
          }
        : null,
      attachment: selectedAttachment,
      reactions: {},
      pending: true,
    };

    saveMySentId(localMessageId);
    setMySentIds((prev) => [...prev, localMessageId]);

    setMessages((prev) => pruneOldMessages([...prev, localMessage]));
    setDraft("");
    setReplyingTo(null);
    setSelectedAttachment(null);
    setShowEmojiPicker(false);
    setShowGifPicker(false);
    setTypingUsers((prev) => prev.filter((u) => u !== currentUsername));
    setCooldown(3); // 3-second anti-spam cooldown

    isScrolledNearBottom.current = true;
    requestAnimationFrame(() => scrollToBottom(true));

    try {
      const response = await fetch(getApiUrl("public-chat"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          author: localMessage.author,
          role: localMessage.role,
          text: localMessage.text,
          replyTo: localMessage.replyTo,
          attachment: localMessage.attachment,
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => null);
        if (errData?.error) {
          showNotification(errData.error);
        }
      } else {
        const resData = await response.json().catch(() => null);
        if (resData?.message?.id) {
          const serverId = `server-${resData.message.id}`;
          saveMySentId(serverId);
          setMySentIds((prev) => [...prev, serverId]);
        }
        await fetchMessages(false);
        requestAnimationFrame(() => scrollToBottom(true));
      }
    } catch {}
  };

  // Delete message
  const handleDeleteMessage = async (messageId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    setMySentIds((prev) => prev.filter((id) => id !== messageId));

    const token = getActiveAuthToken();
    const numericPart = messageId.replace(/^server-/, "");
    if (/^\d+$/.test(numericPart)) {
      try {
        await fetch(getApiUrl(`public-chat/${numericPart}`), {
          method: "DELETE",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
      } catch {}
    }
  };

  // Toggle Reaction on message
  const handleToggleReaction = async (messageId: string, emoji: string) => {
    setReactionMenuMessageId(null);
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        const currentReactions = { ...(m.reactions || {}) };
        const userList = currentReactions[emoji] || [];
        const hasReacted = userList.includes(currentUsername);

        if (hasReacted) {
          currentReactions[emoji] = userList.filter((u) => u !== currentUsername);
          if (currentReactions[emoji].length === 0) delete currentReactions[emoji];
        } else {
          currentReactions[emoji] = [...userList, currentUsername];
        }

        const token = getActiveAuthToken();
        const numericPart = messageId.replace(/^server-/, "");
        if (/^\d+$/.test(numericPart)) {
          fetch(getApiUrl(`public-chat/${numericPart}`), {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ reactions: currentReactions }),
          }).catch(() => {});
        }

        return { ...m, reactions: currentReactions };
      })
    );
  };

  // Pin/Unpin message (Staff only)
  const handleTogglePin = async (message: ChatMessage) => {
    if (!isStaff) return;
    const nextPinned = !message.pinned;
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, pinned: nextPinned } : m))
    );

    const token = getActiveAuthToken();
    const numericPart = message.id.replace(/^server-/, "");
    if (/^\d+$/.test(numericPart)) {
      try {
        await fetch(getApiUrl(`public-chat/${numericPart}`), {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ pinned: nextPinned ? 1 : 0 }),
        });
      } catch {}
    }
  };

  // File upload handler (Max 2.5MB image)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showNotification("Only image attachments (.png, .jpg, .webp, .gif) are supported.");
      return;
    }
    if (file.size > 2.5 * 1024 * 1024) {
      showNotification("Image size exceeds 2.5MB limit.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setSelectedAttachment({
        type: "image",
        url: result,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  // Highlight @mentions in text
  const renderMessageText = (text: string) => {
    const parts = text.split(/(@\w+)/g);
    return parts.map((part, i) => {
      if (part.startsWith("@")) {
        const isMyMention =
          player &&
          (part.toLowerCase() === `@${player.username.toLowerCase()}` ||
            part.toLowerCase() === `@${(player.minecraftUsername || "").toLowerCase()}` ||
            part.toLowerCase() === "@everyone");

        return (
          <span
            key={i}
            className={`inline-block px-1.5 py-0.2 rounded-md font-bold text-[11px] mx-0.5 ${
              isMyMention
                ? "bg-primary text-primary-foreground shadow-[0_0_8px_hsl(var(--primary)_/_0.6)]"
                : "bg-primary/20 text-primary"
            }`}
          >
            {part}
          </span>
        );
      }
      return part;
    });
  };

  const pinnedMessages = messages.filter((m) => m.pinned);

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
              className="w-[min(440px,calc(100vw-2rem))] rounded-[2rem] border border-white/10 bg-[#0f0f17]/95 p-4 shadow-[0_40px_120px_rgba(0,0,0,0.6)] backdrop-blur-xl relative flex flex-col max-h-[85vh]"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 mb-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-9 w-9 rounded-xl bg-primary/20 border border-primary/30 flex items-center justify-center text-primary shadow-[0_0_15px_hsl(var(--primary)_/_0.2)]">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs uppercase tracking-[0.25em] text-primary font-heading font-semibold">
                        Heronika Live Chat
                      </p>
                      <span
                        className={`flex h-2 w-2 rounded-full ${
                          isOnline ? "bg-emerald-500 animate-pulse" : "bg-zinc-500"
                        }`}
                      />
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

              {/* Error / Cooldown Banner */}
              <AnimatePresence>
                {errorMessage && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mb-2 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-200 shadow-md"
                  >
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span className="flex-1">{errorMessage}</span>
                    <button
                      type="button"
                      onClick={() => setErrorMessage(null)}
                      className="text-red-400/80 hover:text-red-200 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Pinned Messages Banner */}
              {pinnedMessages.length > 0 && (
                <div className="mb-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2 shadow-[0_0_15px_rgba(245,158,11,0.1)]">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <div className="truncate">
                      <span className="font-bold text-amber-400 mr-1.5">
                        {pinnedMessages[pinnedMessages.length - 1].author}:
                      </span>
                      <span className="opacity-90">{pinnedMessages[pinnedMessages.length - 1].text}</span>
                    </div>
                  </div>
                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => handleTogglePin(pinnedMessages[pinnedMessages.length - 1])}
                      title="Unpin message"
                      className="text-amber-400/70 hover:text-amber-300 p-0.5 rounded transition cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Messages Container */}
              <div className="relative flex-1 min-h-[220px] max-h-[360px] flex flex-col">
                <div
                  ref={messagesRef}
                  onScroll={handleScrollContainer}
                  className="flex-1 overflow-y-auto space-y-3 rounded-2xl border border-white/5 bg-[#09090f]/80 p-3 shadow-[inset_0_0_20px_rgba(0,0,0,0.4)] scrollbar-thin"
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
                      const editable = canEditMessage(message);
                      const pinnable = canPinMessage();

                      return (
                        <motion.div
                          key={message.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          className={`group/msg rounded-2xl border p-3 transition-all relative ${
                            message.pinned
                              ? "border-amber-500/40 bg-amber-500/[0.07] text-white shadow-[0_0_15px_rgba(245,158,11,0.08)]"
                              : isSystem
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-100"
                              : isMessageStaff
                              ? "border-primary/40 bg-primary/15 text-white"
                              : "border-white/10 bg-white/[0.04] text-white/95"
                          } ${message.pending ? "opacity-75" : ""}`}
                        >
                          {/* Reply Quote Header */}
                          {message.replyTo && (
                            <div className="mb-2 flex items-center gap-1.5 rounded-lg border-l-2 border-primary bg-white/5 px-2 py-1 text-[11px] text-muted-foreground">
                              <CornerUpLeft className="w-3 h-3 text-primary shrink-0" />
                              <span className="font-bold text-primary/90">@{message.replyTo.author}:</span>
                              <span className="truncate">{message.replyTo.text}</span>
                            </div>
                          )}

                          {/* Message Header */}
                          <div className="flex items-center justify-between gap-2 text-[10px] font-semibold tracking-wider text-muted-foreground mb-1.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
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
                              {message.pinned && (
                                <span className="flex items-center gap-0.5 text-amber-400 text-[9px] uppercase font-bold">
                                  <Pin className="w-2.5 h-2.5" /> Pinned
                                </span>
                              )}
                              {message.edited && (
                                <span className="text-[9px] text-muted-foreground/70 italic">(edited)</span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] opacity-70">{formatTime(message.time)}</span>

                              {/* Action Buttons on Hover */}
                              <div className="flex items-center gap-1 opacity-80 sm:opacity-0 group-hover/msg:opacity-100 transition-opacity">
                                {/* Reply */}
                                {!isSystem && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setReplyingTo(message);
                                      inputRef.current?.focus();
                                    }}
                                    title="Reply"
                                    className="p-1 rounded text-muted-foreground hover:text-white hover:bg-white/10 transition cursor-pointer"
                                  >
                                    <CornerUpLeft className="w-3 h-3" />
                                  </button>
                                )}

                                {/* Reaction button */}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReactionMenuMessageId(
                                      reactionMenuMessageId === message.id ? null : message.id
                                    )
                                  }
                                  title="Add reaction"
                                  className="p-1 rounded text-muted-foreground hover:text-amber-400 hover:bg-white/10 transition cursor-pointer"
                                >
                                  <Smile className="w-3 h-3" />
                                </button>

                                {/* Pin (Staff Only) */}
                                {pinnable && (
                                  <button
                                    type="button"
                                    onClick={() => handleTogglePin(message)}
                                    title={message.pinned ? "Unpin message" : "Pin message"}
                                    className={`p-1 rounded transition cursor-pointer ${
                                      message.pinned
                                        ? "text-amber-400 hover:bg-amber-500/20"
                                        : "text-muted-foreground hover:text-amber-300 hover:bg-white/10"
                                    }`}
                                  >
                                    <Pin className="w-3 h-3" />
                                  </button>
                                )}

                                {/* Edit */}
                                {editable && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMessage(message);
                                      setDraft(message.text);
                                      inputRef.current?.focus();
                                    }}
                                    title="Edit message"
                                    className="p-1 rounded text-muted-foreground hover:text-blue-400 hover:bg-white/10 transition cursor-pointer"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </button>
                                )}

                                {/* Delete */}
                                {deletable && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMessage(message.id)}
                                    title="Delete message"
                                    className="p-1 rounded text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Quick Reaction Popup Menu */}
                          {reactionMenuMessageId === message.id && (
                            <div className="my-1.5 flex items-center gap-1 rounded-xl border border-white/10 bg-[#161622] p-1.5 shadow-xl">
                              {["🔥", "❤️", "👍", "😂", "⚔️", "💎"].map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => handleToggleReaction(message.id, em)}
                                  className="h-7 w-7 rounded-lg text-sm hover:bg-white/10 transition flex items-center justify-center cursor-pointer hover:scale-125"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Message Text */}
                          {message.text && (
                            <p className="text-xs leading-relaxed break-words font-sans select-text">
                              {renderMessageText(message.text)}
                            </p>
                          )}

                          {/* Image/GIF Attachment */}
                          {message.attachment && (
                            <div className="mt-2 overflow-hidden rounded-xl border border-white/10 bg-black/40 max-w-[260px]">
                              <img
                                src={message.attachment.url}
                                alt={message.attachment.name || "Attachment"}
                                onClick={() => setPreviewImage(message.attachment?.url || null)}
                                className="w-full max-h-48 object-cover cursor-pointer hover:opacity-90 transition rounded-lg"
                              />
                            </div>
                          )}

                          {/* Reaction Badges */}
                          {message.reactions && Object.keys(message.reactions).length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {Object.entries(message.reactions).map(([emoji, users]) => {
                                if (!users || users.length === 0) return null;
                                const hasReacted = users.includes(currentUsername);
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => handleToggleReaction(message.id, emoji)}
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition cursor-pointer border ${
                                      hasReacted
                                        ? "border-primary/50 bg-primary/20 text-primary-foreground shadow-[0_0_8px_hsl(var(--primary)_/_0.3)]"
                                        : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10"
                                    }`}
                                  >
                                    <span>{emoji}</span>
                                    <span>{users.length}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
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

              {/* Typing Indicator */}
              {typingUsers.length > 0 && (
                <div className="px-2 py-1 text-[11px] text-muted-foreground flex items-center gap-1.5 italic">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }} />
                  </span>
                  <span>
                    {typingUsers.slice(0, 2).join(", ")} {typingUsers.length > 1 ? "are" : "is"} typing...
                  </span>
                </div>
              )}

              {/* Replying Banner */}
              {replyingTo && (
                <div className="mt-2 flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs text-primary-foreground">
                  <div className="flex items-center gap-1.5 truncate">
                    <CornerUpLeft className="w-3.5 h-3.5 text-primary" />
                    <span className="font-bold text-primary">Replying to @{replyingTo.author}:</span>
                    <span className="truncate text-white/80">{replyingTo.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReplyingTo(null)}
                    className="p-1 text-white/60 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Editing Banner */}
              {editingMessage && (
                <div className="mt-2 flex items-center justify-between rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs text-blue-200">
                  <div className="flex items-center gap-1.5 truncate">
                    <Edit2 className="w-3.5 h-3.5 text-blue-400" />
                    <span className="font-bold text-blue-400">Editing message:</span>
                    <span className="truncate">{editingMessage.text}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMessage(null);
                      setDraft("");
                    }}
                    className="p-1 text-blue-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Attachment Preview Banner */}
              {selectedAttachment && (
                <div className="mt-2 relative inline-block rounded-xl border border-white/10 bg-black/60 p-1">
                  <img
                    src={selectedAttachment.url}
                    alt="Preview"
                    className="h-16 w-24 object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedAttachment(null)}
                    className="absolute -top-1.5 -right-1.5 rounded-full bg-red-500 p-0.5 text-white shadow cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Emoji Picker Popup */}
              {showEmojiPicker && (
                <div className="mt-2 grid grid-cols-8 gap-1.5 rounded-2xl border border-white/10 bg-[#161622] p-2 shadow-2xl">
                  {POPULAR_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setDraft((prev) => (prev + emoji).slice(0, MAX_CHARACTERS));
                        setShowEmojiPicker(false);
                      }}
                      className="h-8 w-8 rounded-lg hover:bg-white/10 text-lg flex items-center justify-center transition cursor-pointer hover:scale-125"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* Discord-like Searchable GIF Picker Modal */}
              {showGifPicker && (
                <div className="mt-2 rounded-2xl border border-white/10 bg-[#14141f] p-3 shadow-2xl max-h-72 flex flex-col gap-2.5">
                  {/* Header & Search Bar */}
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                      <input
                        ref={gifSearchInputRef}
                        type="text"
                        value={gifQuery}
                        onChange={(e) => handleGifSearchChange(e.target.value)}
                        placeholder="Search Tenor GIFs (e.g. minecraft, dance)..."
                        className="w-full rounded-xl border border-white/10 bg-[#09090f] py-1.5 pl-8 pr-7 text-xs text-white placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
                      />
                      {gifQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setGifQuery("");
                            searchGifs(selectedGifCategory.toLowerCase());
                          }}
                          className="absolute right-2 top-2.5 text-muted-foreground hover:text-white"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowGifPicker(false)}
                      className="p-1 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Category Pills (Discord-style) */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none no-scrollbar">
                    {GIF_CATEGORIES.map((cat) => {
                      const isActive = !gifQuery && selectedGifCategory.toLowerCase() === cat.toLowerCase();
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => handleCategorySelect(cat)}
                          className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition cursor-pointer ${
                            isActive
                              ? "bg-primary text-primary-foreground shadow-[0_0_8px_hsl(var(--primary)_/_0.4)]"
                              : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>

                  {/* GIF Results Grid */}
                  <div className="overflow-y-auto max-h-44 pr-1 grid grid-cols-2 gap-2 scrollbar-thin">
                    {loadingGifs && gifResults.length === 0 ? (
                      <div className="col-span-2 flex h-32 flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin text-primary" />
                        <span>Searching GIFs...</span>
                      </div>
                    ) : gifResults.length === 0 ? (
                      <div className="col-span-2 flex h-32 flex-col items-center justify-center text-xs text-muted-foreground">
                        <p>No GIFs found for &ldquo;{gifQuery}&rdquo;</p>
                      </div>
                    ) : (
                      gifResults.map((gif, index) => (
                        <div
                          key={`${gif.id}-${index}`}
                          onClick={() => {
                            setSelectedAttachment({ type: "gif", url: gif.url, name: gif.name });
                            setShowGifPicker(false);
                          }}
                          className="group relative cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-black/40 hover:border-primary transition aspect-video"
                        >
                          <img
                            src={gif.previewUrl || gif.url}
                            alt={gif.name}
                            loading="lazy"
                            className="h-full w-full object-cover group-hover:scale-105 transition duration-200"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-1.5">
                            <span className="truncate text-[9px] font-medium text-white">
                              {gif.name}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Input Box & Toolbar */}
              <div className="mt-3 flex flex-col gap-2">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-1">
                    {/* Emoji Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowEmojiPicker(!showEmojiPicker);
                        setShowGifPicker(false);
                      }}
                      title="Insert Emoji"
                      className="h-7 w-7 rounded-lg text-muted-foreground hover:text-amber-400 hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
                    >
                      <Smile className="w-4 h-4" />
                    </button>

                    {/* GIF Button (Discord style search) */}
                    <button
                      type="button"
                      onClick={() => {
                        setShowGifPicker(!showGifPicker);
                        setShowEmojiPicker(false);
                      }}
                      title="Search GIFs"
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition cursor-pointer ${
                        showGifPicker
                          ? "bg-primary text-primary-foreground shadow-[0_0_10px_hsl(var(--primary)_/_0.5)]"
                          : "text-muted-foreground hover:text-primary hover:bg-white/10"
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>GIF</span>
                    </button>

                    {/* Attachment Button */}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Attach Image (Max 2.5MB)"
                      className="h-7 w-7 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </div>

                  {/* Character Counter */}
                  {draft.length > 250 && (
                    <span className={`text-[10px] font-mono ${draft.length >= MAX_CHARACTERS ? "text-red-400 font-bold" : "text-muted-foreground"}`}>
                      {draft.length}/{MAX_CHARACTERS}
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    maxLength={MAX_CHARACTERS}
                    value={draft}
                    onChange={(e) => handleInputChange(e.target.value)}
                    placeholder={
                      editingMessage
                        ? "Edit your message..."
                        : player
                        ? `Chat as ${currentUsername}... (use @name)`
                        : "Type as Guest... (use @name)"
                    }
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#111118] px-3.5 py-2.5 text-xs text-white placeholder:text-muted-foreground focus:border-primary/50 focus:outline-none focus:ring-1 focus:ring-primary/20"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (draft.trim() || selectedAttachment) && (cooldown === 0 || editingMessage)) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={(!draft.trim() && !selectedAttachment) || (cooldown > 0 && !editingMessage)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-accent px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]"
                  >
                    <span>
                      {editingMessage ? "Save" : cooldown > 0 ? `${cooldown}s` : "Send"}
                    </span>
                    {editingMessage ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Lightbox Image Preview Modal */}
        <AnimatePresence>
          {previewImage && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewImage(null)}
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md cursor-pointer"
            >
              <div className="relative max-w-3xl max-h-[90vh]">
                <img
                  src={previewImage}
                  alt="Enlarged preview"
                  className="max-h-[85vh] max-w-full rounded-2xl border border-white/20 object-contain shadow-2xl"
                />
                <button
                  type="button"
                  onClick={() => setPreviewImage(null)}
                  className="absolute -top-3 -right-3 rounded-full bg-white/20 p-2 text-white hover:bg-white/40 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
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
          <span
            className={`flex h-2 w-2 rounded-full ml-0.5 ${
              isOnline ? "bg-emerald-400 animate-pulse" : "bg-zinc-400"
            }`}
          />
          {unreadCount > 0 && !open && (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white shadow-md animate-bounce">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </motion.button>
      </div>
    </>
  );
}
