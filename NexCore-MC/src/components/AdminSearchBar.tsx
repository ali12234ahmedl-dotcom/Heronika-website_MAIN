import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  X,
  ChevronRight,
  Sparkles,
  Command,
  CornerDownLeft,
  Store,
  BarChart3,
  Megaphone,
  ShoppingCart,
  Users,
  MessageCircle,
  Swords,
  Globe,
  HelpCircle,
  Ticket,
  Shield,
  KeyRound,
  ClipboardList,
  Hammer,
  Code2,
  BookOpen,
  Ban,
  MessageCircleMore,
  Flag,
  MessageSquareText,
  Star,
  Send,
  Trophy,
  Settings,
  ScrollText,
  Tag,
  DollarSign,
  Palette,
  Radio,
  Lock,
  UserCheck,
  Package,
  Layers,
  FileQuestion,
  LucideIcon
} from "lucide-react";

export type TabId =
  | "dashboard"
  | "new-features"
  | "announcements"
  | "orders"
  | "players"
  | "public-chat"
  | "store"
  | "gamemodes"
  | "vote-sites"
  | "faq"
  | "coupons"
  | "staff"
  | "permissions"
  | "settings"
  | "staff-apps"
  | "builder-apps"
  | "developer-apps"
  | "rules"
  | "ban-appeals"
  | "mute-appeals"
  | "reports"
  | "suggestions"
  | "feedback"
  | "partners"
  | "partner-apps"
  | "tier-tests"
  | "link"
  | "logs";

export interface SearchEntry {
  id: string;
  tabId: TabId;
  title: string;
  category: string;
  subCategory?: string;
  description: string;
  keywords: string[];
  icon: LucideIcon;
  badge?: string;
}

const SEARCH_ENTRIES: SearchEntry[] = [
  // ── 0. WHAT'S NEW & FEATURE GUIDES ──
  {
    id: "whats-new-guide",
    tabId: "new-features",
    title: "Newly Added Features & How-To Guides",
    category: "Overview",
    subCategory: "Guides",
    description: "Explore all recent features, step-by-step how-to use instructions, and changelogs",
    keywords: ["what's new", "new features", "changelog", "guide", "how to use", "instructions", "updates", "tutorial", "docs"],
    icon: Sparkles,
    badge: "New",
  },
  // ── 1. CORE OVERVIEW & ANALYTICS ──
  {
    id: "dash-overview",
    tabId: "dashboard",
    title: "Dashboard Overview",
    category: "Overview",
    subCategory: "Analytics",
    description: "Server overview, real-time player counters, and operational statistics",
    keywords: ["dashboard", "overview", "analytics", "stats", "metrics", "server stats", "home", "summary"],
    icon: BarChart3,
    badge: "Core",
  },
  {
    id: "dash-registrations",
    tabId: "dashboard",
    title: "Recent Registrations",
    category: "Overview",
    subCategory: "Players",
    description: "View newest player registrations and Minecraft IGN logins",
    keywords: ["recent registrations", "new players", "signups", "player accounts", "registered"],
    icon: UserCheck,
    badge: "Dashboard",
  },
  {
    id: "dash-orders-summary",
    tabId: "dashboard",
    title: "Recent Orders & Revenue",
    category: "Overview",
    subCategory: "Sales",
    description: "Recent store transactions, orders by status (pending, completed, confirmed)",
    keywords: ["recent orders", "revenue", "sales", "transactions summary", "orders by status"],
    icon: Package,
    badge: "Dashboard",
  },
  {
    id: "audit-logs",
    tabId: "logs",
    title: "Audit Logs",
    category: "Overview",
    subCategory: "Security",
    description: "Track staff actions, admin changes, login events, and security logs",
    keywords: ["audit", "logs", "activity", "admin actions", "security logs", "history", "staff logs", "audit trail"],
    icon: ScrollText,
    badge: "Logs",
  },

  // ── 2. E-COMMERCE & STORE ──
  {
    id: "store-main",
    tabId: "store",
    title: "Store Items & Catalog",
    category: "Store",
    subCategory: "E-Commerce",
    description: "Manage items, packages, pricing, sale prices, icons, and categories",
    keywords: ["store", "shop", "items", "packages", "catalog", "products", "categories", "pricing", "sales"],
    icon: Store,
    badge: "Store",
  },
  {
    id: "store-ranks",
    tabId: "store",
    title: "Ranks & Memberships",
    category: "Store",
    subCategory: "Store Items",
    description: "VIP, MVP, Elite, Heronika ranks, rank upgrades, and perk packages",
    keywords: ["ranks", "rank", "vip", "mvp", "elite", "heronika rank", "memberships", "subscriptions", "roles purchase", "kits", "perks"],
    icon: Tag,
    badge: "Store > Ranks",
  },
  {
    id: "store-coins",
    tabId: "store",
    title: "Coins & Currency Bundles",
    category: "Store",
    subCategory: "Store Items",
    description: "Coin top-ups, token packages, gem bundles, and store currency multipliers",
    keywords: ["coins", "tokens", "currency", "gem bundles", "coin packs", "money", "credits", "topup"],
    icon: DollarSign,
    badge: "Store > Currency",
  },
  {
    id: "store-categories",
    tabId: "store",
    title: "Store Category Manager",
    category: "Store",
    subCategory: "Catalog Structure",
    description: "Add, reorder, or customize store categories (Lifesteal, Global, Cosmetics)",
    keywords: ["store categories", "category manager", "lifesteal store", "bundles category", "cosmetics category"],
    icon: Layers,
    badge: "Store Config",
  },
  {
    id: "orders-main",
    tabId: "orders",
    title: "Customer Orders",
    category: "Store",
    subCategory: "Transactions",
    description: "View purchase orders, transaction statuses, customer IGNs, and order notes",
    keywords: ["orders", "purchases", "invoices", "transactions", "sales history", "receipts", "pending orders", "completed orders", "refunds"],
    icon: ShoppingCart,
    badge: "Orders",
  },
  {
    id: "coupons-main",
    tabId: "coupons",
    title: "Discount Coupons & Promos",
    category: "Store",
    subCategory: "Promotions",
    description: "Create promo codes, discount percentages, usage limits, and expiration dates",
    keywords: ["coupons", "promo codes", "discounts", "vouchers", "sale codes", "promotions", "coupon creator"],
    icon: Ticket,
    badge: "Coupons",
  },

  // ── 3. PLAYERS & COMMUNITY ──
  {
    id: "players-management",
    tabId: "players",
    title: "Player Accounts",
    category: "Community",
    subCategory: "Player Base",
    description: "Search registered players, edit Minecraft IGNs, reset passwords, change player roles",
    keywords: ["players", "player accounts", "users", "minecraft ign", "reset password", "player roles", "accounts", "player overrides", "search players"],
    icon: Users,
    badge: "Players",
  },
  {
    id: "public-chat-logs",
    tabId: "public-chat",
    title: "Public Chat Moderation",
    category: "Community",
    subCategory: "Live Chat",
    description: "Live public chat messages, message history, search chat logs, and delete messages",
    keywords: ["public chat", "chat logs", "live chat", "chat messages", "chat moderation", "chat history", "player messages"],
    icon: MessageCircle,
    badge: "Chat",
  },
  {
    id: "tier-tests-ranking",
    tabId: "tier-tests",
    title: "PvP Tier Tests",
    category: "Community",
    subCategory: "Competitions",
    description: "Manage combat tier test records, player IGN photos, tester names, and tier ranking",
    keywords: ["tier tests", "pvp tier", "combat tier", "tier 1", "tier 2", "tier 3", "tier 4", "tier 5", "testers", "duels tier", "ranking"],
    icon: Trophy,
    badge: "Tier Tests",
  },

  // ── 4. CONTENT & ENGAGEMENT ──
  {
    id: "announcements-main",
    tabId: "announcements",
    title: "Announcements & News",
    category: "Content",
    subCategory: "Broadcasts",
    description: "Create server news, patch notes, updates, pin announcements, broadcast emails",
    keywords: ["announcements", "news", "updates", "broadcast", "email broadcast", "pinned news", "patch notes", "posts"],
    icon: Megaphone,
    badge: "Announcements",
  },
  {
    id: "gamemodes-main",
    tabId: "gamemodes",
    title: "Gamemodes & Realms",
    category: "Content",
    subCategory: "Server Modes",
    description: "Configure Lifesteal, Survival, Skyblock, Bedwars, custom features and themes",
    keywords: ["gamemodes", "servers", "lifesteal", "survival", "skyblock", "bedwars", "duels", "game modes", "realms", "server list"],
    icon: Swords,
    badge: "Gamemodes",
  },
  {
    id: "vote-sites-main",
    tabId: "vote-sites",
    title: "Vote Sites & Rewards",
    category: "Content",
    subCategory: "Voting",
    description: "Manage voting links, daily rewards, cooldowns, TopG, Planet Minecraft links",
    keywords: ["vote sites", "voting", "vote rewards", "top voters", "planet minecraft", "topg", "daily cooldown", "vote links"],
    icon: Globe,
    badge: "Vote Sites",
  },
  {
    id: "faq-main",
    tabId: "faq",
    title: "FAQ & Help Center",
    category: "Content",
    subCategory: "Support",
    description: "Add and organize frequently asked questions, answers, and help articles",
    keywords: ["faq", "help", "questions", "answers", "knowledge base", "support guide", "common issues"],
    icon: HelpCircle,
    badge: "FAQ",
  },
  {
    id: "rules-main",
    tabId: "rules",
    title: "Rules & Server Info",
    category: "Content",
    subCategory: "Guidelines",
    description: "Manage official server rules, categories, chat guidelines, and punishable offenses",
    keywords: ["rules", "info", "guidelines", "server rules", "terms", "chat rules", "gameplay rules", "punishments info"],
    icon: BookOpen,
    badge: "Rules",
  },
  {
    id: "suggestions-main",
    tabId: "suggestions",
    title: "Player Suggestions",
    category: "Content",
    subCategory: "Community Ideas",
    description: "Review community feature suggestions, player upvotes, ideas, and approval status",
    keywords: ["suggestions", "ideas", "community suggestions", "feature requests", "upvotes", "feedback ideas"],
    icon: Sparkles,
    badge: "Suggestions",
  },
  {
    id: "feedback-main",
    tabId: "feedback",
    title: "Player Feedback & Reviews",
    category: "Content",
    subCategory: "Surveys",
    description: "Review player feedback submissions, satisfaction ratings, and server opinions",
    keywords: ["feedback", "reviews", "ratings", "surveys", "comments", "player satisfaction"],
    icon: MessageSquareText,
    badge: "Feedback",
  },

  // ── 5. STAFF & ACCESS CONTROL ──
  {
    id: "staff-team-members",
    tabId: "staff",
    title: "Team Members & Staff List",
    category: "Administration",
    subCategory: "Staff Team",
    description: "Add new staff, assign roles (Owner, Admin, Mod, Apprentice), manage public visibility",
    keywords: ["team members", "staff", "staff list", "admins", "moderators", "helpers", "apprentices", "add staff", "staff visibility", "team"],
    icon: Shield,
    badge: "Staff",
  },
  {
    id: "permissions-roles",
    tabId: "permissions",
    title: "Permissions & Role Hierarchy",
    category: "Administration",
    subCategory: "Access Control",
    description: "Customize role gradients, base permissions, manage access keys, and overrides",
    keywords: ["permissions", "roles", "role colors", "gradients", "role hierarchy", "access control", "custom roles", "permission overrides", "privileges"],
    icon: KeyRound,
    badge: "Permissions",
  },

  // ── 6. APPLICATIONS & RECRUITMENT ──
  {
    id: "apps-staff",
    tabId: "staff-apps",
    title: "Staff Applications",
    category: "Applications",
    subCategory: "Recruitment",
    description: "Review helper/moderator staff applications, change status, custom form builder",
    keywords: ["staff apps", "staff applications", "helper application", "mod app", "staff form builder", "apply for staff", "recruitment"],
    icon: ClipboardList,
    badge: "Applications",
  },
  {
    id: "apps-builder",
    tabId: "builder-apps",
    title: "Builder Applications",
    category: "Applications",
    subCategory: "Recruitment",
    description: "Review build team submissions, builder portfolios, and configure builder forms",
    keywords: ["builder apps", "builder applications", "build team", "architect app", "portfolio submissions", "builder form"],
    icon: Hammer,
    badge: "Applications",
  },
  {
    id: "apps-developer",
    tabId: "developer-apps",
    title: "Developer Applications",
    category: "Applications",
    subCategory: "Recruitment",
    description: "Review plugin developer applications, technical skill submissions, dev form",
    keywords: ["developer apps", "dev apps", "developer applications", "plugin dev", "coder application", "dev recruitment"],
    icon: Code2,
    badge: "Applications",
  },
  {
    id: "apps-partner",
    tabId: "partner-apps",
    title: "Partner Applications",
    category: "Applications",
    subCategory: "Creators",
    description: "Review content creator & streamer partner applications, YouTube channels",
    keywords: ["partner apps", "creator applications", "streamer apps", "youtube partner", "twitch application", "media app"],
    icon: Send,
    badge: "Partners",
  },
  {
    id: "partners-roster",
    tabId: "partners",
    title: "Media Partners Roster",
    category: "Applications",
    subCategory: "Creators",
    description: "Manage official YouTuber and Twitch partners, channel links, subscriber badges",
    keywords: ["partners", "media partners", "creators", "streamers", "youtubers", "affiliates", "partner list"],
    icon: Star,
    badge: "Partners",
  },

  // ── 7. MODERATION & APPEALS ──
  {
    id: "appeals-ban",
    tabId: "ban-appeals",
    title: "Ban Appeals",
    category: "Moderation",
    subCategory: "Appeals",
    description: "Review ban appeals, accept/deny unban requests, appeal notes, form settings",
    keywords: ["ban appeals", "unban", "ban requests", "punishments", "blacklists", "appeal form", "unban request", "banned"],
    icon: Ban,
    badge: "Appeals",
  },
  {
    id: "appeals-mute",
    tabId: "mute-appeals",
    title: "Mute Appeals",
    category: "Moderation",
    subCategory: "Appeals",
    description: "Review chat mute appeals, unmute requests, review chat offense context",
    keywords: ["mute appeals", "unmute", "chat mute", "chat punishment", "silenced", "mute appeal review"],
    icon: MessageCircleMore,
    badge: "Appeals",
  },
  {
    id: "reports-management",
    tabId: "reports",
    title: "Player Reports",
    category: "Moderation",
    subCategory: "Violations",
    description: "Review player incident reports, cheater reports, griefing evidence, and flags",
    keywords: ["reports", "player reports", "cheaters", "hackers", "griefing", "rule breakers", "report evidence", "flags"],
    icon: Flag,
    badge: "Reports",
  },

  // ── 8. SERVER SETTINGS & INTEGRATIONS ──
  {
    id: "settings-general",
    tabId: "settings",
    title: "General Server Settings",
    category: "Settings",
    subCategory: "Configuration",
    description: "Configure server name, IP address (Play.heronika.com), maintenance mode, banners",
    keywords: ["settings", "server name", "ip address", "server ip", "maintenance mode", "banner", "ticker text", "general config"],
    icon: Settings,
    badge: "Settings",
  },
  {
    id: "settings-discord",
    tabId: "settings",
    title: "Discord Bot & Webhook Settings",
    category: "Settings",
    subCategory: "Integrations",
    description: "Configure Discord bot token, guild ID, channel ID, staff role ID, and test webhooks",
    keywords: ["discord", "bot token", "webhooks", "discord webhook", "guild id", "discord integration", "staff role id", "test webhook"],
    icon: Radio,
    badge: "Settings > Discord",
  },
  {
    id: "settings-branding",
    tabId: "settings",
    title: "Branding, Logo & Theme Colors",
    category: "Settings",
    subCategory: "Appearance",
    description: "Customize primary & secondary theme colors, website logo URL, favicon URL",
    keywords: ["branding", "theme colors", "primary color", "secondary color", "logo url", "favicon", "appearance", "palette"],
    icon: Palette,
    badge: "Settings > Theme",
  },
];

interface AdminSearchBarProps {
  onNavigate: (tabId: TabId) => void;
  hasTabAccess: (tabId: TabId) => boolean;
  className?: string;
}

export const AdminSearchBar: React.FC<AdminSearchBarProps> = ({
  onNavigate,
  hasTabAccess,
  className = "",
}) => {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut Ctrl+K / Cmd+K to open & focus
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter items matching query and user permission
  const filteredResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    
    // Only include entries the user has permission to view
    const accessible = SEARCH_ENTRIES.filter((entry) => hasTabAccess(entry.tabId));

    if (!q) {
      // Default: show top recommended quick jumps
      return accessible.slice(0, 8);
    }

    return accessible
      .map((entry) => {
        let score = 0;
        const titleMatch = entry.title.toLowerCase().includes(q);
        const subCatMatch = entry.subCategory?.toLowerCase().includes(q);
        const catMatch = entry.category.toLowerCase().includes(q);
        const descMatch = entry.description.toLowerCase().includes(q);
        const kwMatch = entry.keywords.some((k) => k.toLowerCase().includes(q));

        if (entry.title.toLowerCase().startsWith(q)) score += 100;
        else if (titleMatch) score += 60;

        if (subCatMatch) score += 40;
        if (kwMatch) score += 50;
        if (catMatch) score += 30;
        if (descMatch) score += 15;

        return { entry, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.entry);
  }, [query, hasTabAccess]);

  // Reset selected index when filtered results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredResults]);

  const handleSelect = (entry: SearchEntry) => {
    onNavigate(entry.tabId);
    setIsOpen(false);
    setQuery("");
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === "ArrowDown" || e.key === "Enter")) {
      setIsOpen(true);
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredResults.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredResults.length) % Math.max(1, filteredResults.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filteredResults[selectedIndex]) {
        handleSelect(filteredResults[selectedIndex]);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
      inputRef.current?.blur();
    }
  };

  const clearQuery = () => {
    setQuery("");
    inputRef.current?.focus();
  };

  // Group results by category for clean visual hierarchy
  const groupedResults = useMemo(() => {
    const map = new Map<string, SearchEntry[]>();
    for (const item of filteredResults) {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [filteredResults]);

  let globalCounter = 0;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Search Bar Input Container */}
      <div className="relative flex items-center group">
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground group-focus-within:text-primary transition-colors">
          <Search className="w-4 h-4" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search categories, items, or pages... (e.g. ranks, webhooks, coupons)"
          className="w-full bg-[#111115] hover:bg-[#15151c] focus:bg-[#13131a] border border-border/60 hover:border-border focus:border-primary/60 rounded-xl pl-10 pr-24 py-2 text-sm text-white placeholder-muted-foreground/60 transition-all outline-none focus:ring-2 focus:ring-primary/20 shadow-inner"
        />

        {/* Right side indicators (Clear X button + Ctrl K badge) */}
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {query ? (
            <button
              type="button"
              onClick={clearQuery}
              className="p-1 rounded-md text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/5 border border-border/40 text-[10px] font-heading font-semibold text-muted-foreground uppercase tracking-wider">
              <Command className="w-2.5 h-2.5" />
              <span>K</span>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Results Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 top-full mt-2 z-50 bg-[#0e0e12]/95 backdrop-blur-xl border border-border/70 rounded-2xl shadow-[0_15px_50px_rgba(0,0,0,0.7)] overflow-hidden max-h-[480px] flex flex-col"
          >
            {/* Header info bar */}
            <div className="px-4 py-2 border-b border-border/40 bg-white/[0.02] flex items-center justify-between text-xs text-muted-foreground font-sans">
              <span className="font-heading uppercase font-bold tracking-wider text-[11px] text-muted-foreground/80 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                {query ? `Search Results for "${query}"` : "Quick Navigation & Tools"}
              </span>
              <span className="text-[10px] hidden sm:inline text-muted-foreground/60">
                Use <kbd className="px-1 py-0.5 rounded bg-white/5 border border-border/30">↑</kbd> <kbd className="px-1 py-0.5 rounded bg-white/5 border border-border/30">↓</kbd> to navigate · <kbd className="px-1 py-0.5 rounded bg-white/5 border border-border/30">↵</kbd> to select
              </span>
            </div>

            {/* List of categorized results */}
            <div className="overflow-y-auto p-2 space-y-3 flex-1 scrollbar-thin scrollbar-thumb-white/10">
              {filteredResults.length === 0 ? (
                <div className="py-10 text-center px-4">
                  <div className="w-10 h-10 rounded-2xl bg-white/5 border border-border/40 flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                    <FileQuestion className="w-5 h-5" />
                  </div>
                  <p className="text-white font-heading font-bold text-sm">No matches found for "{query}"</p>
                  <p className="text-muted-foreground text-xs mt-1 max-w-xs mx-auto font-sans">
                    Try searching for tabs like <strong>Ranks</strong>, <strong>Discord</strong>, <strong>Coupons</strong>, or <strong>Permissions</strong>.
                  </p>
                </div>
              ) : (
                groupedResults.map(([category, items]) => (
                  <div key={category} className="space-y-1">
                    <div className="px-3 pt-1.5 pb-1 text-[10px] font-heading font-bold uppercase tracking-widest text-primary/80 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                      {category}
                    </div>

                    <div className="space-y-1">
                      {items.map((item) => {
                        const currentIndex = globalCounter++;
                        const isSelected = selectedIndex === currentIndex;
                        const ItemIcon = item.icon;

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelect(item)}
                            onMouseEnter={() => setSelectedIndex(currentIndex)}
                            className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 transition-all duration-150 ${
                              isSelected
                                ? "bg-primary/15 border border-primary/40 text-white shadow-[0_0_15px_hsl(var(--primary)_/_0.15)]"
                                : "hover:bg-white/5 text-muted-foreground hover:text-white border border-transparent"
                            }`}
                          >
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                                isSelected
                                  ? "bg-primary text-white border-primary/80 shadow-[0_0_10px_hsl(var(--primary)_/_0.4)]"
                                  : "bg-white/5 border-border/40 text-muted-foreground"
                              }`}
                            >
                              <ItemIcon className="w-4 h-4" />
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={`font-heading font-bold text-sm truncate ${isSelected ? "text-white" : "text-white/90"}`}>
                                  {item.title}
                                </span>
                                {item.badge && (
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-heading font-semibold uppercase tracking-wider shrink-0 border ${
                                      isSelected
                                        ? "bg-primary/20 text-primary border-primary/40"
                                        : "bg-white/5 text-muted-foreground border-border/40"
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground/80 font-sans line-clamp-1 mt-0.5">
                                {item.description}
                              </p>
                            </div>

                            <div className="shrink-0 text-muted-foreground/60 flex items-center gap-1">
                              {isSelected ? (
                                <span className="flex items-center gap-1 text-[11px] font-heading uppercase text-primary font-bold">
                                  Go <CornerDownLeft className="w-3 h-3" />
                                </span>
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 opacity-40" />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer quick hint */}
            <div className="px-4 py-2 bg-[#0a0a0d] border-t border-border/30 flex items-center justify-between text-[11px] text-muted-foreground font-sans">
              <span className="flex items-center gap-1 text-muted-foreground/70">
                <span>Heronika Admin Suite</span>
              </span>
              <span className="text-[10px] text-muted-foreground/50">
                Press <kbd className="px-1 py-0.5 rounded bg-white/5 border border-border/30">Esc</kbd> to close
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
