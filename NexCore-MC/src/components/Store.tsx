import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check, Swords, Bed, Star, Zap, Shield, Gift, X,
  ChevronDown, Table2, Truck, Lock, HeadphonesIcon, Sparkles, ShoppingCart,
} from "lucide-react";

import { OrderModal } from "@/components/OrderModal";
import { AuthModal } from "@/components/AuthModal";
import { RankComparisonModal } from "@/components/RankComparisonModal";
import { useCart } from "@/contexts/CartContext";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const COLOR_THEMES: Record<string, { gradient: string; textColor: string; glowColor: string; borderColor: string }> = {
  red:     { gradient: "from-primary to-accent",      textColor: "text-primary",    glowColor: "hsl(var(--primary) / 0.4)",   borderColor: "border-primary/60" },
  cyan:    { gradient: "from-cyan-500 to-blue-500",   textColor: "text-cyan-400",   glowColor: "rgba(6,182,212,0.35)",  borderColor: "border-cyan-500/40" },
  amber:   { gradient: "from-amber-400 to-yellow-500",textColor: "text-amber-400",  glowColor: "rgba(251,191,36,0.35)", borderColor: "border-amber-400/40" },
  green:   { gradient: "from-green-500 to-emerald-500",textColor: "text-green-400", glowColor: "rgba(34,197,94,0.25)",  borderColor: "border-green-500/40" },
  emerald: { gradient: "from-emerald-400 to-teal-500",textColor: "text-emerald-400",glowColor: "rgba(52,211,153,0.25)", borderColor: "border-emerald-400/40" },
  teal:    { gradient: "from-teal-400 to-cyan-500",   textColor: "text-teal-400",   glowColor: "rgba(45,212,191,0.25)", borderColor: "border-teal-400/40" },
  blue:    { gradient: "from-sky-400 to-blue-500",    textColor: "text-sky-400",    glowColor: "rgba(56,189,248,0.3)",  borderColor: "border-sky-400/40" },
  indigo:  { gradient: "from-blue-400 to-indigo-500", textColor: "text-blue-400",   glowColor: "rgba(96,165,250,0.3)",  borderColor: "border-blue-400/40" },
  orange:  { gradient: "from-orange-400 to-red-500",  textColor: "text-orange-400", glowColor: "rgba(251,146,60,0.35)", borderColor: "border-orange-400/40" },
  yellow:  { gradient: "from-yellow-400 to-amber-500",textColor: "text-yellow-400", glowColor: "rgba(250,204,21,0.4)",  borderColor: "border-yellow-400/50" },
  purple:  { gradient: "from-purple-500 to-violet-600",textColor: "text-purple-400",glowColor: "rgba(168,85,247,0.3)",  borderColor: "border-purple-400/40" },
  zinc:    { gradient: "from-zinc-500 to-zinc-600",   textColor: "text-zinc-300",   glowColor: "rgba(161,161,170,0.2)", borderColor: "border-zinc-500/40" },
};

type BuyItem = { id?: number; name: string; price: string; type: string; gamemode: string; icon: string };

type TabId = "lifesteal" | "bedwars" | "ls-money" | "bw-coins";

const tabs: { id: TabId; label: string; icon: React.ReactNode; color: string }[] = [
  { id: "lifesteal", label: "LifeSteal Ranks", icon: <Swords className="w-4 h-4" />, color: "from-red-500 to-orange-500" },
  { id: "bedwars",  label: "BedWars Ranks",   icon: <Bed className="w-4 h-4" />,      color: "from-sky-500 to-blue-500" },
  { id: "ls-money", label: "LifeSteal Money", icon: <Sparkles className="w-4 h-4" />, color: "from-green-500 to-emerald-500" },
  { id: "bw-coins", label: "BedWars Coins",   icon: <Zap className="w-4 h-4" />,      color: "from-amber-400 to-yellow-500" },
];

const lifeStealRanks = [
  {
    name: "VIP",
    price: "500",
    gradient: "from-cyan-500 to-blue-500",
    textColor: "text-cyan-400",
    glowColor: "rgba(6,182,212,0.35)",
    borderColor: "border-cyan-500/40",
    icon: "⭐",
    tier: 1,
    features: ["Cyan Chat Color", "/nick command", "1.5x Coin Multiplier", "Join Full Server", "3 Vote Crates/mo", "VIP Tag in Chat"],
    perks: {
      cosmetics: ["Cyan Chat Color", "VIP Tag in Chat", "/nick command"],
      gameplay: ["1.5x Coin Multiplier", "Join Full Server"],
      rewards: ["3 Vote Crates/mo"],
    },
  },
  {
    name: "MVP",
    price: "1,000",
    gradient: "from-primary to-accent",
    textColor: "text-primary",
    glowColor: "hsl(var(--primary) / 0.4)",
    borderColor: "border-primary/60",
    icon: "💎",
    tier: 2,
    featured: true,
    badge: "Most Popular",
    features: ["Red Chat Color", "/fly in Lobby", "2x Coin Multiplier", "Priority Queue", "5 Vote Crates/mo", "Custom Join Message", "MVP Tag in Chat"],
    perks: {
      cosmetics: ["Red Chat Color", "MVP Tag in Chat", "Custom Join Message"],
      gameplay: ["2x Coin Multiplier", "Priority Queue", "/fly in Lobby"],
      rewards: ["5 Vote Crates/mo"],
    },
  },
  {
    name: "LEGEND",
    price: "2,000",
    gradient: "from-amber-400 to-yellow-500",
    textColor: "text-amber-400",
    glowColor: "rgba(251,191,36,0.35)",
    borderColor: "border-amber-400/40",
    icon: "👑",
    tier: 3,
    badge: "Best Value",
    features: ["Gold Chat Color", "/vanish command", "3x Coin Multiplier", "Highest Priority", "10 Vote Crates/mo", "Exclusive Pets & Tags", "LEGEND Tag in Chat"],
    perks: {
      cosmetics: ["Gold Chat Color", "LEGEND Tag in Chat", "Exclusive Pets & Tags"],
      gameplay: ["3x Coin Multiplier", "Highest Priority", "/vanish command"],
      rewards: ["10 Vote Crates/mo"],
    },
  },
];

const bedwarsRanks = [
  {
    name: "VIP",
    price: "300",
    gradient: "from-sky-400 to-blue-500",
    textColor: "text-sky-400",
    glowColor: "rgba(56,189,248,0.3)",
    borderColor: "border-sky-400/40",
    icon: "⭐",
    tier: 1,
    features: ["Blue Prefix [VIP]", "1.2x Coins Boost", "2 Extra Forge Slots", "Custom Death Messages", "VIP Kit Access"],
    perks: {
      cosmetics: ["Blue Prefix [VIP]", "Custom Death Messages"],
      gameplay: ["1.2x Coins Boost", "2 Extra Forge Slots"],
      rewards: ["VIP Kit Access"],
    },
  },
  {
    name: "VIP+",
    price: "500",
    gradient: "from-blue-400 to-indigo-500",
    textColor: "text-blue-400",
    glowColor: "rgba(96,165,250,0.3)",
    borderColor: "border-blue-400/40",
    icon: "🌟",
    tier: 2,
    features: ["Blue Prefix [VIP+]", "1.5x Coins Boost", "3 Extra Forge Slots", "Custom Win Animations", "VIP+ Kit Access", "Bonus Armor Kit"],
    perks: {
      cosmetics: ["Blue Prefix [VIP+]", "Custom Win Animations"],
      gameplay: ["1.5x Coins Boost", "3 Extra Forge Slots"],
      rewards: ["VIP+ Kit Access", "Bonus Armor Kit"],
    },
  },
  {
    name: "MVP",
    price: "800",
    gradient: "from-primary to-accent",
    textColor: "text-primary",
    glowColor: "hsl(var(--primary) / 0.4)",
    borderColor: "border-primary/60",
    icon: "💎",
    tier: 3,
    featured: true,
    badge: "Most Popular",
    features: ["Red Prefix [MVP]", "2x Coins Boost", "5 Extra Forge Slots", "Custom Kill Effects", "MVP Kit Access", "Exclusive Bed Skins", "Win Streak Tracker"],
    perks: {
      cosmetics: ["Red Prefix [MVP]", "Custom Kill Effects", "Exclusive Bed Skins"],
      gameplay: ["2x Coins Boost", "5 Extra Forge Slots", "Win Streak Tracker"],
      rewards: ["MVP Kit Access"],
    },
  },
  {
    name: "MVP+",
    price: "1,200",
    gradient: "from-orange-400 to-red-500",
    textColor: "text-orange-400",
    glowColor: "rgba(251,146,60,0.35)",
    borderColor: "border-orange-400/40",
    icon: "🔥",
    tier: 4,
    features: ["Orange Prefix [MVP+]", "2.5x Coins Boost", "Unlimited Forge Slots", "Custom Projectile Trail", "All Kit Access", "Exclusive Auras", "Priority Matchmaking"],
    perks: {
      cosmetics: ["Orange Prefix [MVP+]", "Custom Projectile Trail", "Exclusive Auras"],
      gameplay: ["2.5x Coins Boost", "Unlimited Forge Slots", "Priority Matchmaking"],
      rewards: ["All Kit Access"],
    },
  },
  {
    name: "MVP++",
    price: "2,000",
    gradient: "from-yellow-400 to-amber-500",
    textColor: "text-yellow-400",
    glowColor: "rgba(250,204,21,0.4)",
    borderColor: "border-yellow-400/50",
    icon: "👑",
    tier: 5,
    badge: "Ultimate",
    features: ["Gold Prefix [MVP++]", "3x Coins Boost", "Unlimited Everything", "Legendary Particle Effects", "All Kits + Exclusive Kit", "Custom Island Theme", "Priority Support", "Season Badge"],
    perks: {
      cosmetics: ["Gold Prefix [MVP++]", "Legendary Particle Effects", "Custom Island Theme"],
      gameplay: ["3x Coins Boost", "Unlimited Everything"],
      rewards: ["All Kits + Exclusive Kit", "Priority Support", "Season Badge"],
    },
  },
];

const lsMoneyPacks = [
  {
    name: "Small Bundle",
    coins: "5,000",
    unit: "Money",
    price: "150",
    bonus: "",
    icon: "💵",
    gradient: "from-green-500 to-emerald-500",
    textColor: "text-green-400",
    borderColor: "border-green-500/40",
    glowColor: "rgba(34,197,94,0.25)",
    perCoin: "0.03",
  },
  {
    name: "Value Bundle",
    coins: "15,000",
    unit: "Money",
    price: "400",
    bonus: "+2,000 Bonus",
    bonusCoins: 2000,
    icon: "💳",
    gradient: "from-emerald-400 to-teal-500",
    textColor: "text-emerald-400",
    borderColor: "border-emerald-400/40",
    glowColor: "rgba(52,211,153,0.25)",
    perCoin: "0.024",
  },
  {
    name: "Rich Bundle",
    coins: "35,000",
    unit: "Money",
    price: "800",
    bonus: "+7,500 Bonus",
    bonusCoins: 7500,
    icon: "🏦",
    gradient: "from-teal-400 to-cyan-500",
    textColor: "text-teal-400",
    borderColor: "border-teal-400/40",
    glowColor: "rgba(45,212,191,0.25)",
    featured: true,
    badge: "Best Deal",
    perCoin: "0.019",
  },
  {
    name: "Millionaire",
    coins: "100,000",
    unit: "Money",
    price: "2,000",
    bonus: "+25,000 Bonus",
    bonusCoins: 25000,
    icon: "👑",
    gradient: "from-cyan-400 to-green-500",
    textColor: "text-cyan-400",
    borderColor: "border-cyan-400/40",
    glowColor: "rgba(34,211,238,0.25)",
    perCoin: "0.016",
  },
];

const bwCoinPacks = [
  {
    name: "Starter Pack",
    coins: "1,000",
    unit: "Coins",
    price: "150",
    bonus: "",
    icon: "🪙",
    gradient: "from-zinc-500 to-zinc-600",
    textColor: "text-zinc-300",
    borderColor: "border-zinc-500/40",
    glowColor: "rgba(161,161,170,0.2)",
    perCoin: "0.15",
  },
  {
    name: "Value Pack",
    coins: "5,000",
    unit: "Coins",
    price: "600",
    bonus: "+500 Bonus",
    bonusCoins: 500,
    icon: "💰",
    gradient: "from-amber-400 to-yellow-500",
    textColor: "text-amber-400",
    borderColor: "border-amber-400/40",
    glowColor: "rgba(251,191,36,0.25)",
    perCoin: "0.11",
  },
  {
    name: "Premium Pack",
    coins: "50,000",
    unit: "Coins",
    price: "1,000",
    bonus: "+5,000 Bonus",
    bonusCoins: 5000,
    icon: "💎",
    gradient: "from-primary to-accent",
    textColor: "text-primary",
    borderColor: "border-primary/60",
    glowColor: "hsl(var(--primary) / 0.3)",
    featured: true,
    badge: "Best Deal",
    perCoin: "0.08",
  },
  {
    name: "Mega Pack",
    coins: "100,000",
    unit: "Coins",
    price: "2,000",
    bonus: "+15,000 Bonus",
    bonusCoins: 15000,
    icon: "👑",
    gradient: "from-yellow-400 to-amber-500",
    textColor: "text-yellow-400",
    borderColor: "border-yellow-400/40",
    glowColor: "rgba(250,204,21,0.3)",
    perCoin: "0.06",
  },
];

const trustBadges = [
  { icon: <Truck className="w-5 h-5" />, label: "Instant Delivery", sub: "Rank applied within minutes" },
  { icon: <Lock className="w-5 h-5" />, label: "Lifetime Access", sub: "Never expires, ever" },
  { icon: <Shield className="w-5 h-5" />, label: "Secure Payment", sub: "Encrypted & safe checkout" },
  { icon: <HeadphonesIcon className="w-5 h-5" />, label: "24/7 Support", sub: "We're always here to help" },
];

const faqs = [
  {
    q: "How do I receive my rank after purchasing?",
    a: "Your rank is applied automatically within a few minutes of payment confirmation. Join the server and it will be active. If you don't receive it within 10 minutes, contact our support on Discord.",
  },
  {
    q: "Are ranks permanent?",
    a: "Yes! All ranks are a one-time purchase and last forever. They won't disappear between seasons unless stated otherwise.",
  },
  {
    q: "What currency are prices in?",
    a: "All prices are in USD ($). Payment methods include card and PayPal.",
  },
  {
    q: "Can I upgrade my rank later?",
    a: "Yes, upgrades are available at a discounted price. Contact a staff member on our Discord server for upgrade pricing.",
  },
  {
    q: "Do coins carry over between seasons?",
    a: "Coins are tied to your account and persist across seasons unless a full economy reset is announced with advance notice.",
  },
];

function toRankDef(item: Record<string, unknown>, idx: number): RankDef {
  const theme = COLOR_THEMES[(item.colorTheme as string) ?? (item.color_theme as string) ?? "red"] ?? COLOR_THEMES.red;
  const isFeatured = !!(item.featured) || !!(item.badge);
  return {
    id: typeof item.id === "number" ? item.id : undefined,
    name: item.name as string,
    price: item.price as string,
    salePrice: (item.salePrice as string | undefined) || (item.sale_price as string | undefined) || undefined,
    icon: (item.icon as string) || "⭐",
    badge: (item.badge as string | undefined) || undefined,
    featured: isFeatured,
    featuredLabel: (item.featuredLabel as string | undefined) || (item.featured_label as string | undefined) || undefined,
    features: (item.features as string[]) || [],
    perks: { cosmetics: [], gameplay: [], rewards: [] },
    tier: idx + 1,
    gradient: theme.gradient,
    textColor: theme.textColor,
    glowColor: theme.glowColor,
    borderColor: theme.borderColor,
  };
}

function toCoinPack(item: Record<string, unknown>): CoinPack {
  const theme = COLOR_THEMES[(item.colorTheme as string) ?? (item.color_theme as string) ?? "green"] ?? COLOR_THEMES.green;
  const meta = (item.meta as Record<string, string | number>) || {};
  const bonusCoinsRaw = meta.bonusCoins;
  const isFeatured = !!(item.featured) || !!(item.badge);
  return {
    id: typeof item.id === "number" ? item.id : undefined,
    name: item.name as string,
    price: item.price as string,
    salePrice: (item.salePrice as string | undefined) || (item.sale_price as string | undefined) || undefined,
    icon: (item.icon as string) || "🪙",
    badge: (item.badge as string | undefined) || undefined,
    featured: isFeatured,
    featuredLabel: (item.featuredLabel as string | undefined) || (item.featured_label as string | undefined) || undefined,
    coins: (meta.amount as string) || "0",
    unit: (meta.unit as string) || "Coins",
    bonus: (meta.bonus as string) || "",
    bonusCoins: bonusCoinsRaw ? parseInt(String(bonusCoinsRaw)) : undefined,
    perCoin: (meta.perUnit as string) || "0",
    gradient: theme.gradient,
    textColor: theme.textColor,
    glowColor: theme.glowColor,
    borderColor: theme.borderColor,
  };
}

const ICON_MAP: Record<string, React.ReactNode> = {
  Swords: <Swords className="w-4 h-4" />,
  Bed: <Bed className="w-4 h-4" />,
  Sparkles: <Sparkles className="w-4 h-4" />,
  Zap: <Zap className="w-4 h-4" />,
  Star: <Star className="w-4 h-4" />,
  Gift: <Gift className="w-4 h-4" />,
  Shield: <Shield className="w-4 h-4" />,
};

export function Store() {
  const { storeCategories } = useServerSettings();
  const [activeTab, setActiveTab] = useState<string>("lifesteal");
  const [showComparison, setShowComparison] = useState(false);
  const [showMatrixModal, setShowMatrixModal] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [buyItem, setBuyItem] = useState<BuyItem | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [apiItems, setApiItems] = useState<Record<string, unknown>[] | null>(null);

  // Combine storeCategories with any categories found in active API items so no category is ever lost
  const displayCategories = useMemo(() => {
    const list = [...storeCategories];
    if (apiItems) {
      apiItems.forEach(item => {
        const cat = String(item.category || "").trim();
        if (cat && !list.some(c => c.id.toLowerCase().trim() === cat.toLowerCase().trim())) {
          list.push({
            id: cat,
            label: cat.charAt(0).toUpperCase() + cat.slice(1),
            icon: "Swords",
            color: "from-blue-500 to-indigo-500",
          });
        }
      });
    }
    return list;
  }, [storeCategories, apiItems]);

  // Keep activeTab in sync with displayCategories
  useEffect(() => {
    if (displayCategories.length > 0 && !displayCategories.some(c => c.id.toLowerCase().trim() === activeTab.toLowerCase().trim())) {
      setActiveTab(displayCategories[0].id);
    }
  }, [displayCategories, activeTab]);

  useEffect(() => {
    fetch(`${BASE}/api/store-items`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => setApiItems(data))
      .catch(() => setApiItems(null));
  }, []);

  const handleBuy = (item: BuyItem) => {
    setBuyItem(item);
  };

  const { addItem, openCart } = useCart();
  const handleAddToCart = (item: BuyItem) => {
    addItem({ name: item.name, price: item.price, type: item.type, gamemode: item.gamemode, icon: item.icon });
    openCart();
  };

  const isRankTab = activeTab.toLowerCase().trim() === "lifesteal" || activeTab.toLowerCase().trim() === "bedwars";

  const lsRanks = apiItems
    ? apiItems.filter(i => String(i.category || "").toLowerCase().trim() === "lifesteal").map((item, idx) => toRankDef(item, idx))
    : lifeStealRanks;
  const bwRanks = apiItems
    ? apiItems.filter(i => String(i.category || "").toLowerCase().trim() === "bedwars").map((item, idx) => toRankDef(item, idx))
    : bedwarsRanks;
  const lsMoney = apiItems
    ? apiItems.filter(i => String(i.category || "").toLowerCase().trim() === "ls-money").map(toCoinPack)
    : lsMoneyPacks;
  const bwCoins = apiItems
    ? apiItems.filter(i => String(i.category || "").toLowerCase().trim() === "bw-coins").map(toCoinPack)
    : bwCoinPacks;
  // For custom categories, pull matching items from apiItems
  const getTabItems = (tabId: string) => {
    if (apiItems) return apiItems.filter(i => String(i.category || "").toLowerCase().trim() === tabId.toLowerCase().trim());
    return [];
  };

  const currentRanks = activeTab === "lifesteal" ? lsRanks : bwRanks;

  return (
    <section id="store" className="py-24 relative overflow-hidden">

      <AnimatePresence>
        {buyItem && (
          <OrderModal
            item={buyItem}
            onClose={() => setBuyItem(null)}
            onLoginRequired={() => { setBuyItem(null); setShowAuthModal(true); }}
          />
        )}
        {showAuthModal && (
          <AuthModal onClose={() => setShowAuthModal(false)} />
        )}
      </AnimatePresence>
      {}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[400px] bg-gradient-to-b from-primary/8 to-transparent rounded-full blur-3xl" />
        <div className="absolute top-1/3 left-1/4 w-72 h-72 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 right-1/4 w-72 h-72 bg-accent/5 rounded-full blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">

        {}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-10 relative overflow-hidden rounded-2xl border border-primary/40 bg-gradient-to-r from-primary/15 via-accent/10 to-primary/15"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 to-accent/5" />
          <div className="relative flex flex-col sm:flex-row items-center justify-center gap-3 py-4 px-6 text-center">
            <span className="text-2xl">🎉</span>
            <div>
              <span className="font-display font-black text-white uppercase tracking-wider text-sm sm:text-base">
                Season 1 Launch — All ranks are now live!
              </span>
              <span className="text-muted-foreground text-sm font-sans ml-2">
                Limited time perks for early supporters.
              </span>
            </div>
            <span className="hidden sm:block text-2xl">🎉</span>
          </div>
          {}
          <motion.div
            animate={{ x: ["-100%", "200%"] }}
            transition={{ duration: 3, repeat: Infinity, repeatDelay: 4, ease: "linear" }}
            className="absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-12 pointer-events-none"
          />
        </motion.div>

        {}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="flex justify-center mb-12"
        >
          <div className="inline-flex bg-card border border-border/50 rounded-2xl p-1.5 gap-1 flex-wrap justify-center">
            {displayCategories.map((tab) => {
              const isActive = activeTab.toLowerCase().trim() === tab.id.toLowerCase().trim();
              return (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); setShowComparison(false); }}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-heading font-bold uppercase tracking-wider text-sm transition-all duration-300 ${
                    isActive
                      ? `bg-gradient-to-r ${tab.color || "from-primary to-accent"} text-white shadow-[0_0_18px_hsl(var(--primary)_/_0.35)]`
                      : "text-muted-foreground hover:text-white"
                  }`}
                >
                  {ICON_MAP[tab.icon] ?? <Sparkles className="w-4 h-4" />}
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.label.split(" ")[0]}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {}
        {/* Compare Ranks Matrix Buttons */}
        {isRankTab && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-wrap items-center justify-center gap-3 mb-8"
          >
            <button
              onClick={() => setShowMatrixModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary/20 via-primary/30 to-accent/20 hover:from-primary/30 hover:to-accent/30 border border-primary/50 text-white text-sm font-heading font-bold uppercase tracking-wider transition-all shadow-[0_0_15px_hsl(var(--primary)_/_0.2)] hover:scale-105"
            >
              <Sparkles className="w-4 h-4 text-primary" />
              Full Perks Comparison Matrix
            </button>
            <button
              onClick={() => setShowComparison((v) => !v)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-heading font-bold uppercase tracking-wider transition-all duration-300 ${
                showComparison
                  ? "bg-primary/20 border-primary/60 text-primary"
                  : "border-border/50 text-muted-foreground hover:text-white hover:border-white/30 bg-card/60"
              }`}
            >
              {showComparison ? <X className="w-4 h-4" /> : <Table2 className="w-4 h-4" />}
              {showComparison ? "Hide Quick Table" : "Quick Table"}
            </button>
          </motion.div>
        )}

        {}
        <AnimatePresence>
          {showComparison && isRankTab && (
            <motion.div
              key="comparison"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.35 }}
              className="mb-12 overflow-hidden"
            >
              <ComparisonTable ranks={currentRanks} />
            </motion.div>
          )}
        </AnimatePresence>

        {}
        <AnimatePresence mode="wait">

          {activeTab === "lifesteal" && (
            <motion.div
              key="lifesteal"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start max-w-5xl mx-auto mb-12">
                {lsRanks.map((rank, i) => (
                  <RankCard key={rank.name} rank={rank} index={i} onBuy={handleBuy} onAddToCart={handleAddToCart} gamemode="LifeSteal" />
                ))}
              </div>
              {lsRanks.some(r => r.perks.cosmetics.length > 0) && <PerkBreakdown ranks={lsRanks} />}
            </motion.div>
          )}

          {activeTab === "bedwars" && (
            <motion.div
              key="bedwars"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5 mb-12">
                {bwRanks.map((rank, i) => (
                  <RankCard key={rank.name} rank={rank} index={i} onBuy={handleBuy} onAddToCart={handleAddToCart} gamemode="BedWars" compact />
                ))}
              </div>
              {bwRanks.some(r => r.perks.cosmetics.length > 0) && <PerkBreakdown ranks={bwRanks} />}
            </motion.div>
          )}

          {activeTab === "ls-money" && (
            <motion.div
              key="ls-money"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto mb-12">
                {lsMoney.map((pack, i) => (
                  <CoinCard key={pack.name} pack={pack} index={i} onBuy={handleBuy} onAddToCart={handleAddToCart} />
                ))}
              </div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="max-w-3xl mx-auto bg-card border border-border/50 rounded-2xl p-6 mb-12"
              >
                <h3 className="font-display font-black text-white text-lg mb-4 text-center uppercase tracking-wider">What is LifeSteal <span className="text-green-400">Money</span>?</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { icon: "🏪", label: "Player Market", desc: "Buy & sell items from other players" },
                    { icon: "⚔️", label: "Shop Items", desc: "Purchase gear, food & supplies in-game" },
                    { icon: "💰", label: "Economy", desc: "The main currency of the LifeSteal world" },
                  ].map((u) => (
                    <div key={u.label} className="text-center p-4 rounded-xl bg-background/40 border border-border/30">
                      <div className="text-3xl mb-2">{u.icon}</div>
                      <div className="font-heading font-bold text-white text-sm uppercase tracking-wider mb-1">{u.label}</div>
                      <div className="text-xs text-muted-foreground font-sans">{u.desc}</div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}

          {activeTab === "bw-coins" && (
            <motion.div
              key="bw-coins"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto mb-12">
                {bwCoins.map((pack, i) => (
                  <CoinCard key={pack.name} pack={pack} index={i} onBuy={handleBuy} onAddToCart={handleAddToCart} />
                ))}
              </div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="max-w-3xl mx-auto bg-card border border-border/50 rounded-2xl p-6 mb-12"
              >
                <h3 className="font-display font-black text-white text-lg mb-4 text-center uppercase tracking-wider">What are BedWars <span className="text-amber-400">Coins</span>?</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { icon: "🎨", label: "Cosmetics", desc: "Unlock custom skins, trails, auras & tags" },
                    { icon: "🎁", label: "Crate Keys", desc: "Open crates for rare items and perks" },
                    { icon: "⚡", label: "Power-Ups", desc: "Purchase temporary boosts in-game" },
                  ].map((u) => (
                    <div key={u.label} className="text-center p-4 rounded-xl bg-background/40 border border-border/30">
                      <div className="text-3xl mb-2">{u.icon}</div>
                      <div className="font-heading font-bold text-white text-sm uppercase tracking-wider mb-1">{u.label}</div>
                      <div className="text-xs text-muted-foreground font-sans">{u.desc}</div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}

          {!["lifesteal", "bedwars", "ls-money", "bw-coins"].includes(activeTab.toLowerCase().trim()) && (() => {
            const currentCat = displayCategories.find(c => c.id.toLowerCase().trim() === activeTab.toLowerCase().trim());
            const catLabel = currentCat?.label || activeTab;
            const items = getTabItems(activeTab);
            return (
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                {items.length === 0 ? (
                  <div className="py-16 text-center max-w-md mx-auto bg-card border border-border/40 rounded-2xl p-8 mb-12">
                    <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-3 text-2xl">
                      📦
                    </div>
                    <h3 className="font-display font-bold text-white text-lg uppercase tracking-wider mb-1">No Packages Yet</h3>
                    <p className="text-muted-foreground text-xs font-sans">
                      There are no items currently listed in {catLabel}. Check back soon!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-start max-w-6xl mx-auto mb-12">
                    {items.map((item, i) => {
                      const isPack = item.meta && (item.meta as Record<string, unknown>).amount;
                      if (isPack) {
                        const pack = toCoinPack(item);
                        return <CoinCard key={pack.name + i} pack={pack} index={i} onBuy={handleBuy} onAddToCart={handleAddToCart} />;
                      }
                      const rank = toRankDef(item, i);
                      return <RankCard key={rank.name + i} rank={rank} index={i} onBuy={handleBuy} onAddToCart={handleAddToCart} gamemode={catLabel} />;
                    })}
                  </div>
                )}
              </motion.div>
            );
          })()}
        </AnimatePresence>

        {}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-16"
        >
          {trustBadges.map((badge, i) => (
            <motion.div
              key={badge.label}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="flex items-center gap-3 bg-card border border-border/40 rounded-xl p-4"
            >
              <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0">
                {badge.icon}
              </div>
              <div>
                <div className="font-heading font-bold text-white text-sm">{badge.label}</div>
                <div className="text-xs text-muted-foreground font-sans">{badge.sub}</div>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-3xl mx-auto mb-10"
        >
          <h3 className="font-display font-black text-white text-2xl uppercase tracking-wider text-center mb-6">
            Frequently Asked <span className="text-primary">Questions</span>
          </h3>
          <div className="space-y-3">
            {faqs.map((faq, i) => (
              <div key={i} className="bg-card border border-border/50 rounded-xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between gap-4 p-5 text-left hover:bg-white/3 transition-colors"
                >
                  <span className="font-heading font-bold text-white text-sm">{faq.q}</span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-300 ${openFaq === i ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence>
                  {openFaq === i && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <p className="px-5 pb-5 text-sm text-muted-foreground font-sans leading-relaxed border-t border-border/30 pt-4">
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </motion.div>

        {}
        <p className="text-center text-muted-foreground text-xs font-sans">
          Prices shown in USD ($) · All purchases are final and non-refundable · Ranks apply to the purchased gamemode only
        </p>

        {/* Full Perks Matrix Modal */}
        <RankComparisonModal
          isOpen={showMatrixModal}
          onClose={() => setShowMatrixModal(false)}
          ranks={currentRanks}
          onSelectRank={(rank) => handleBuy({ id: (rank as RankDef).id, name: rank.name, price: rank.price, type: "rank", gamemode: rank.gamemode, icon: rank.icon })}
          gamemode={activeTab === "bedwars" ? "BedWars" : "LifeSteal"}
        />
      </div>
    </section>
  );
}


interface RankDef {
  id?: number;
  name: string; price: string; salePrice?: string; gradient: string; textColor: string;
  glowColor: string; borderColor: string; icon: string;
  featured?: boolean; badge?: string; featuredLabel?: string; features: string[];
  perks: { cosmetics: string[]; gameplay: string[]; rewards: string[] };
  tier: number;
}

function RankCard({ rank, index, onBuy, onAddToCart, gamemode, compact }: {
  rank: RankDef; index: number; onBuy: (item: BuyItem) => void; onAddToCart: (item: BuyItem) => void;
  gamemode: string; compact?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setGlow({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.08 }}
      className={`relative bg-card border ${rank.borderColor} rounded-2xl flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-2 group
        ${rank.featured ? "md:-mt-4" : ""}`}
      style={rank.featured ? { boxShadow: `0 0 40px ${rank.glowColor}` } : {}}
      whileHover={{ boxShadow: `0 0 40px ${rank.glowColor}` }}
    >
      {}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none rounded-2xl"
        style={{
          background: `radial-gradient(circle at ${glow.x}% ${glow.y}%, ${rank.glowColor} 0%, transparent 60%)`,
        }}
      />

      {}
      <div className={`h-1.5 w-full bg-gradient-to-r ${rank.gradient}`} />

      {(rank.featured || rank.badge) && (
        <div className={`absolute top-4 right-4 bg-gradient-to-r ${rank.gradient} text-white text-xs font-heading font-bold px-3 py-1 rounded-full uppercase tracking-widest shadow-lg z-10`}>
          {rank.featuredLabel || rank.badge || "Featured"}
        </div>
      )}

      <div className={`${compact ? "p-5" : "p-8"} flex flex-col flex-1 relative z-10`}>
        {}
        <div className="text-center mb-5">
          <motion.div
            animate={{ y: [0, -4, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: index * 0.3 }}
            className="text-4xl mb-2"
          >
            {rank.icon}
          </motion.div>
          <h3
            className={`font-display font-black tracking-widest text-2xl ${rank.textColor}`}
            style={{ textShadow: `0 0 24px ${rank.glowColor}` }}
          >
            {rank.name}
          </h3>
          <p className="text-xs text-muted-foreground font-heading uppercase tracking-widest mt-1">{gamemode} Rank</p>
        </div>

        {}
        <div className="text-center mb-6 pb-6 border-b border-border/40">
          {rank.salePrice ? (
            <div>
              <div className="flex items-center justify-center gap-2 mb-1">
                <span className="text-sm text-muted-foreground line-through font-heading">$ {rank.price}</span>
                <span className="text-xs font-heading font-bold text-green-400 bg-green-500/10 border border-green-500/30 px-2 py-0.5 rounded-full uppercase tracking-wider">Sale</span>
              </div>
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-muted-foreground font-heading font-bold text-sm">$</span>
                <span className={`text-3xl font-display font-black ${rank.textColor}`}>{rank.salePrice}</span>
              </div>
            </div>
          ) : (
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-muted-foreground font-heading font-bold text-sm">$</span>
              <span className="text-3xl font-display font-black text-white">{rank.price}</span>
            </div>
          )}
          <span className="text-xs text-muted-foreground font-sans">one-time · lifetime</span>
        </div>

        {}
        <div className="space-y-2.5 flex-1 mb-6">
          {rank.features.map((feat, j) => (
            <div key={j} className="flex items-start gap-2.5">
              <div className={`w-4 h-4 rounded-full bg-gradient-to-br ${rank.gradient} flex items-center justify-center shrink-0 mt-0.5`}>
                <Check className="w-2.5 h-2.5 text-white" />
              </div>
              <span className="text-gray-300 text-sm font-sans leading-tight">{feat}</span>
            </div>
          ))}
        </div>

        {}
        <button
          onClick={() => onAddToCart({ name: `${rank.name} Rank`, price: rank.salePrice || rank.price, type: "rank", gamemode, icon: rank.icon })}
          className={`w-full py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm transition-all duration-300 flex items-center justify-center gap-2
            ${rank.featured
              ? `bg-gradient-to-r ${rank.gradient} text-white hover:scale-105 hover:shadow-lg`
              : `border ${rank.borderColor} text-white hover:bg-white/5 hover:border-white/50`
            }`}
        >
          <ShoppingCart className="w-4 h-4" /> Add to Cart
        </button>
      </div>
    </motion.div>
  );
}


interface CoinPack {
  id?: number;
  name: string; coins: string; unit: string; price: string; salePrice?: string; bonus: string;
  bonusCoins?: number; icon: string; gradient: string; textColor: string;
  borderColor: string; glowColor: string; featured?: boolean; badge?: string; featuredLabel?: string;
  perCoin: string;
}

function CoinCard({ pack, index, onBuy, onAddToCart }: {
  pack: CoinPack; index: number; onBuy: (item: BuyItem) => void; onAddToCart: (item: BuyItem) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setGlow({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
  };

  const totalCoins = parseInt(pack.coins.replace(/,/g, "")) + (pack.bonusCoins ?? 0);

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.1 }}
      className={`relative bg-card border ${pack.borderColor} rounded-2xl overflow-hidden flex flex-col transition-all duration-300 hover:-translate-y-2 group`}
      style={pack.featured ? { boxShadow: `0 0 35px ${pack.glowColor}` } : {}}
      whileHover={{ boxShadow: `0 0 35px ${pack.glowColor}` }}
    >
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
        style={{ background: `radial-gradient(circle at ${glow.x}% ${glow.y}%, ${pack.glowColor} 0%, transparent 60%)` }}
      />
      <div className={`h-1.5 w-full bg-gradient-to-r ${pack.gradient}`} />

      {(pack.featured || pack.badge) && (
        <div className={`absolute top-4 right-4 bg-gradient-to-r ${pack.gradient} text-white text-xs font-heading font-bold px-3 py-1 rounded-full uppercase tracking-widest z-10`}>
          {pack.featuredLabel || pack.badge || "Featured"}
        </div>
      )}

      <div className="p-6 flex flex-col flex-1 text-center relative z-10">
        <motion.div
          animate={{ rotate: [0, 10, -10, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut", delay: index * 0.5 }}
          className="text-5xl mb-3"
        >
          {pack.icon}
        </motion.div>
        <h3 className={`font-display font-black text-xl ${pack.textColor} mb-1`}>{pack.name}</h3>

        <div className="my-4">
          <div className="text-3xl font-display font-black text-white">
            {pack.bonusCoins ? totalCoins.toLocaleString() : pack.coins}
          </div>
          <div className="text-xs font-heading uppercase tracking-widest text-muted-foreground">{pack.unit}</div>
          {pack.bonus && (
            <div className="mt-2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-heading font-bold">
              <Zap className="w-3 h-3" />
              {pack.bonus}
            </div>
          )}
        </div>

        {}
        <div className="mb-3 inline-flex items-center justify-center gap-1 text-xs text-muted-foreground font-sans">
          <span className={`${pack.textColor} font-bold`}>$ {pack.perCoin}</span>
          <span>per coin</span>
        </div>

        <div className="border-t border-border/40 pt-4 mb-5">
          {pack.salePrice ? (
            <div>
              <div className="flex items-center justify-center gap-2 mb-1">
                <span className="text-xs text-muted-foreground line-through font-heading">$ {pack.price}</span>
                <span className="text-xs font-heading font-bold text-green-400 bg-green-500/10 border border-green-500/30 px-1.5 py-0.5 rounded-full uppercase">Sale</span>
              </div>
              <div className="flex items-baseline justify-center gap-1">
                <span className="text-muted-foreground font-heading font-bold text-sm">$</span>
                <span className={`text-2xl font-display font-black ${pack.textColor}`}>{pack.salePrice}</span>
              </div>
            </div>
          ) : (
            <div className="flex items-baseline justify-center gap-1">
              <span className="text-muted-foreground font-heading font-bold text-sm">$</span>
              <span className="text-2xl font-display font-black text-white">{pack.price}</span>
            </div>
          )}
        </div>

        <div className="space-y-2 text-left mb-6 flex-1">
          {["Usable in all gamemodes", "Never expires", "Instant delivery"].map((f, i) => (
            <div key={i} className="flex items-center gap-2">
              <Star className={`w-3.5 h-3.5 ${pack.textColor} shrink-0`} />
              <span className="text-xs text-gray-400 font-sans">{f}</span>
            </div>
          ))}
        </div>

        <button
          onClick={() => onAddToCart({
            name: `${pack.name} (${pack.coins} ${pack.unit})`,
            price: pack.salePrice || pack.price,
            type: pack.unit === "Money" ? "money" : "coins",
            gamemode: pack.unit === "Money" ? "LifeSteal" : "BedWars",
            icon: pack.icon,
          })}
          className={`w-full py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm transition-all duration-300 flex items-center justify-center gap-2
            ${pack.featured
              ? `bg-gradient-to-r ${pack.gradient} text-white hover:scale-105 hover:shadow-lg`
              : `border ${pack.borderColor} text-white hover:bg-white/5`
            }`}
        >
          <ShoppingCart className="w-4 h-4" /> Add to Cart
        </button>
      </div>
    </motion.div>
  );
}


function ComparisonTable({ ranks }: { ranks: RankDef[] }) {
  const allFeatures = Array.from(new Set(ranks.flatMap((r) => r.features)));

  return (
    <div className="overflow-x-auto rounded-2xl border border-border/50 bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border/50">
            <th className="text-left p-4 font-heading font-bold text-muted-foreground uppercase tracking-wider text-xs">Feature</th>
            {ranks.map((r) => (
              <th key={r.name} className={`p-4 text-center font-display font-black ${r.textColor} uppercase tracking-wider`}>
                {r.icon} {r.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {allFeatures.map((feat, i) => (
            <tr key={i} className={`border-b border-border/20 ${i % 2 === 0 ? "bg-white/2" : ""}`}>
              <td className="p-4 text-gray-400 font-sans">{feat}</td>
              {ranks.map((r) => (
                <td key={r.name} className="p-4 text-center">
                  {r.features.includes(feat)
                    ? <div className={`inline-flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-br ${r.gradient}`}>
                        <Check className="w-3.5 h-3.5 text-white" />
                      </div>
                    : <span className="text-border font-bold">—</span>
                  }
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t-2 border-border/50 bg-white/2">
            <td className="p-4 font-heading font-bold text-white uppercase tracking-wider text-xs">Price ($)</td>
            {ranks.map((r) => (
              <td key={r.name} className={`p-4 text-center font-display font-black text-xl ${r.textColor}`}>
                {r.price}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}


const perkCategories = [
  { key: "cosmetics" as const, icon: <Sparkles className="w-4 h-4" />, label: "Cosmetics", color: "text-pink-400", bg: "bg-pink-500/10 border-pink-500/30" },
  { key: "gameplay" as const, icon: <Zap className="w-4 h-4" />, label: "Gameplay", color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/30" },
  { key: "rewards" as const, icon: <Gift className="w-4 h-4" />, label: "Rewards", color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/30" },
];

function PerkBreakdown({ ranks }: { ranks: RankDef[] }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="mb-12"
    >
      <h3 className="font-display font-black text-white text-xl uppercase tracking-wider text-center mb-6">
        Perk <span className="text-primary">Breakdown</span>
      </h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {perkCategories.map((cat) => (
          <div key={cat.key} className={`bg-card border rounded-2xl p-5 border-border/40`}>
            <div className={`flex items-center gap-2 ${cat.color} font-heading font-bold uppercase tracking-wider text-sm mb-4`}>
              <span className={`p-1.5 rounded-lg ${cat.bg} border`}>{cat.icon}</span>
              {cat.label}
            </div>
            <div className="space-y-3">
              {ranks.map((rank) => (
                <div key={rank.name}>
                  <div className={`text-xs font-heading font-bold uppercase tracking-wider ${rank.textColor} mb-1`}>{rank.name}</div>
                  <div className="space-y-1">
                    {rank.perks[cat.key].map((perk, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${rank.gradient} shrink-0`} />
                        <span className="text-xs text-gray-400 font-sans">{perk}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
