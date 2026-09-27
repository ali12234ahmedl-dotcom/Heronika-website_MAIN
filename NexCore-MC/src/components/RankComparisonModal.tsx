import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Check,
  Minus,
  Sparkles,
  ShoppingCart,
} from "lucide-react";

export interface RankDef {
  name: string;
  price: string;
  salePrice?: string;
  gradient: string;
  textColor: string;
  glowColor: string;
  borderColor: string;
  icon: string;
  featured?: boolean;
  badge?: string;
  featuredLabel?: string;
  features: string[];
  perks?: { cosmetics: string[]; gameplay: string[]; rewards: string[] };
  tier?: number;
}

interface RankComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectRank: (rank: { name: string; price: string; gamemode: string; icon: string }) => void;
  ranks?: RankDef[];
  gamemode?: string;
}

const DEFAULT_FALLBACK_RANKS: RankDef[] = [
  {
    name: "VIP",
    price: "500",
    gradient: "from-cyan-500 to-blue-500",
    textColor: "text-cyan-400",
    glowColor: "rgba(6,182,212,0.35)",
    borderColor: "border-cyan-500/40",
    icon: "⭐",
    features: ["Cyan Chat Color", "/nick command", "1.5x Coin Multiplier", "Join Full Server", "3 Vote Crates/mo", "VIP Tag in Chat"],
  },
  {
    name: "MVP",
    price: "1,000",
    gradient: "from-primary to-accent",
    textColor: "text-primary",
    glowColor: "hsl(var(--primary) / 0.4)",
    borderColor: "border-primary/60",
    icon: "💎",
    featured: true,
    badge: "Most Popular",
    features: ["Red Chat Color", "/fly in Lobby", "2x Coin Multiplier", "Priority Queue", "6 Vote Crates/mo", "Custom Join Message", "MVP Tag in Chat"],
  },
  {
    name: "ELITE",
    price: "2,500",
    gradient: "from-emerald-400 to-teal-500",
    textColor: "text-emerald-400",
    glowColor: "rgba(52,211,153,0.3)",
    borderColor: "border-emerald-400/40",
    icon: "👑",
    badge: "High Tier",
    features: ["Emerald Chat Color", "/feed & /workbench", "/fly in Lobby", "2.5x Coin Multiplier", "12 Vote Crates/mo", "Particle Wings Cosmetic", "Keep Inventory Perk"],
  },
  {
    name: "HERONIKA",
    price: "5,000",
    gradient: "from-amber-400 via-orange-500 to-red-500",
    textColor: "text-amber-400",
    glowColor: "rgba(251,191,36,0.4)",
    borderColor: "border-amber-400/60",
    icon: "🔥",
    badge: "Ultimate",
    features: ["Rainbow Animated Chat", "/near Radar command", "/feed & /workbench", "/fly in Lobby", "3.5x Coin Multiplier", "25 Vote Crates/mo", "All Particle Trails", "Unlimited SetHomes"],
  },
];

function categorizeFeature(feat: string): "commands" | "gameplay" | "rewards" | "cosmetics" {
  const lower = feat.toLowerCase();
  if (lower.startsWith("/") || lower.includes("command") || lower.includes("fly") || lower.includes("feed") || lower.includes("nick") || lower.includes("workbench") || lower.includes("near")) {
    return "commands";
  }
  if (lower.includes("color") || lower.includes("tag") || lower.includes("prefix") || lower.includes("trail") || lower.includes("wing") || lower.includes("sound") || lower.includes("cosmetic") || lower.includes("join message") || lower.includes("animated")) {
    return "cosmetics";
  }
  if (lower.includes("crate") || lower.includes("key") || lower.includes("bonus") || lower.includes("giveaway") || lower.includes("discord") || lower.includes("reward") || lower.includes("coin bonus")) {
    return "rewards";
  }
  return "gameplay";
}

const CATEGORY_NAMES = {
  commands: "⚡ Special Commands",
  gameplay: "⚔️ Gameplay & Economy",
  rewards: "🎁 Monthly Rewards",
  cosmetics: "✨ Cosmetics & Visuals",
};

export const RankComparisonModal: React.FC<RankComparisonModalProps> = ({
  isOpen,
  onClose,
  onSelectRank,
  ranks: propRanks,
  gamemode = "LifeSteal",
}) => {
  const [activeCategory, setActiveCategory] = useState<"all" | "commands" | "gameplay" | "rewards" | "cosmetics">("all");

  // Dynamic rank list (automatically reflects any new ranks added via Admin Panel or database)
  const activeRanks = useMemo(() => {
    if (propRanks && propRanks.length > 0) {
      return propRanks;
    }
    return DEFAULT_FALLBACK_RANKS;
  }, [propRanks]);

  // Dynamically extract and deduplicate all unique features across all active ranks
  const uniqueFeatures = useMemo(() => {
    const featureSet = new Set<string>();
    for (const rank of activeRanks) {
      for (const feat of rank.features || []) {
        if (feat.trim()) featureSet.add(feat.trim());
      }
    }
    return Array.from(featureSet);
  }, [activeRanks]);

  // Filter features according to selected category
  const filteredFeatures = useMemo(() => {
    if (activeCategory === "all") return uniqueFeatures;
    return uniqueFeatures.filter((feat) => categorizeFeature(feat) === activeCategory);
  }, [uniqueFeatures, activeCategory]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/85 backdrop-blur-md"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 20 }}
        transition={{ duration: 0.2 }}
        className="relative z-10 w-full max-w-5xl bg-[#0e0e13] border border-border/70 rounded-3xl shadow-[0_25px_70px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-border/40 bg-gradient-to-r from-primary/10 via-background to-accent/10 flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/20 border border-primary/40 text-primary text-xs font-heading font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" /> Dynamic Rank Perks Matrix
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl text-white uppercase tracking-wider">
              Compare {gamemode} Ranks ({activeRanks.length} Tiers)
            </h2>
            <p className="text-muted-foreground text-sm font-sans mt-1">
              Side-by-side feature comparison. All newly added ranks automatically appear here.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs Filter */}
        <div className="px-6 py-3 border-b border-border/30 bg-[#0a0a0e] flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveCategory("all")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-bold uppercase tracking-wider transition-all shrink-0 ${
              activeCategory === "all"
                ? "bg-primary text-white shadow-lg shadow-primary/25"
                : "bg-white/5 text-muted-foreground hover:text-white"
            }`}
          >
            All Perks ({uniqueFeatures.length})
          </button>
          {(["commands", "gameplay", "rewards", "cosmetics"] as const).map((cat) => {
            const count = uniqueFeatures.filter((f) => categorizeFeature(f) === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-bold uppercase tracking-wider transition-all shrink-0 flex items-center gap-1.5 ${
                  activeCategory === cat
                    ? "bg-primary text-white shadow-lg shadow-primary/25"
                    : "bg-white/5 text-muted-foreground hover:text-white"
                }`}
              >
                <span>{CATEGORY_NAMES[cat]}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/10">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto flex-1 p-6 scrollbar-thin scrollbar-thumb-white/10">
          <table className="w-full text-left border-collapse min-w-[650px]">
            <thead>
              <tr className="border-b border-border/50">
                <th className="pb-4 pt-1 px-4 text-xs font-heading uppercase tracking-wider text-muted-foreground min-w-[220px]">
                  Feature / Perk
                </th>
                {activeRanks.map((rank) => (
                  <th key={rank.name} className="pb-4 pt-1 px-3 text-center min-w-[130px]">
                    <div className="relative">
                      {rank.featured && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-primary text-[9px] font-heading font-bold text-white uppercase tracking-widest whitespace-nowrap shadow-md">
                          ★ {rank.badge || "Featured"}
                        </span>
                      )}
                      <div className="text-xl mb-1">{rank.icon || "⭐"}</div>
                      <div className={`font-display font-black text-sm uppercase tracking-wider ${rank.textColor}`}>
                        {rank.name}
                      </div>
                      <div className="text-xs text-white font-bold font-sans mt-0.5">
                        {rank.salePrice ? (
                          <span className="flex items-center justify-center gap-1">
                            <span className="line-through text-muted-foreground text-[10px]">{rank.price}</span>
                            <span className="text-emerald-400">${rank.salePrice}</span>
                          </span>
                        ) : (
                          <span>${rank.price}</span>
                        )}
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredFeatures.length === 0 ? (
                <tr>
                  <td colSpan={activeRanks.length + 1} className="py-8 text-center text-muted-foreground text-sm font-sans">
                    No perks found in this category.
                  </td>
                </tr>
              ) : (
                filteredFeatures.map((feat, idx) => (
                  <tr
                    key={feat}
                    className={`border-b border-border/20 transition-colors hover:bg-white/[0.02] ${
                      idx % 2 === 0 ? "bg-white/[0.01]" : ""
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-heading font-bold text-sm text-white">{feat}</div>
                    </td>
                    {activeRanks.map((rank) => {
                      const hasPerk = rank.features?.some(
                        (f) => f.toLowerCase().trim() === feat.toLowerCase().trim()
                      );

                      return (
                        <td key={rank.name} className="py-3 px-3 text-center">
                          {hasPerk ? (
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
                              <Check className="w-3.5 h-3.5" />
                            </div>
                          ) : (
                            <div className="w-6 h-6 rounded-full bg-white/5 text-muted-foreground/30 flex items-center justify-center mx-auto">
                              <Minus className="w-3 h-3" />
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr>
                <td className="pt-6 px-4"></td>
                {activeRanks.map((rank) => (
                  <td key={rank.name} className="pt-6 px-3 text-center">
                    <button
                      onClick={() => {
                        onSelectRank({
                          name: rank.name,
                          price: rank.salePrice || rank.price,
                          gamemode,
                          icon: rank.icon || "⭐",
                        });
                        onClose();
                      }}
                      className={`w-full py-2.5 px-2 rounded-xl font-heading font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-1.5 transition-all shadow-md hover:scale-105 ${
                        rank.featured
                          ? "bg-gradient-to-r from-primary to-accent text-white shadow-primary/30"
                          : "bg-white/10 hover:bg-white/20 text-white border border-white/15"
                      }`}
                    >
                      <ShoppingCart className="w-3.5 h-3.5" /> Unlock
                    </button>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Footer info note */}
        <div className="px-6 py-3 bg-[#0a0a0e] border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground font-sans">
          <span>⚡ All rank perks activate automatically within 60 seconds in-game.</span>
          <button
            onClick={onClose}
            className="text-white hover:underline font-heading uppercase font-bold text-xs"
          >
            Close Matrix
          </button>
        </div>
      </motion.div>
    </div>
  );
};
