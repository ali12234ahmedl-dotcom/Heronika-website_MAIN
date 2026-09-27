import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Check,
  Minus,
  Sparkles,
  Swords,
  Crown,
  Shield,
  Zap,
  Tag,
  Star,
  ShoppingCart,
  ChevronRight
} from "lucide-react";

interface RankComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectRank: (rank: { name: string; price: string; gamemode: string; icon: string }) => void;
  gamemode?: string;
}

interface PerkRow {
  name: string;
  category: "commands" | "gameplay" | "rewards" | "cosmetics";
  description: string;
  vip: string | boolean;
  mvp: string | boolean;
  elite: string | boolean;
  heronika: string | boolean;
}

const PERK_DATA: PerkRow[] = [
  // ── Commands ──
  { name: "/nick (Nickname)", category: "commands", description: "Change your display nickname in chat", vip: true, mvp: true, elite: true, heronika: true },
  { name: "/fly in Lobby", category: "commands", description: "Fly freely inside the main hub and lobby", vip: false, mvp: true, elite: true, heronika: true },
  { name: "/feed", category: "commands", description: "Instantly restore hunger bar without food", vip: false, mvp: false, elite: true, heronika: true },
  { name: "/workbench & /anvil", category: "commands", description: "Open portable crafting table and anvil anywhere", vip: false, mvp: false, elite: true, heronika: true },
  { name: "/near (Radar)", category: "commands", description: "Detect nearby players within 50 blocks", vip: false, mvp: false, elite: false, heronika: true },
  { name: "/condense & /trash", category: "commands", description: "Auto-condense ingots into blocks and portable trash bin", vip: false, mvp: false, elite: false, heronika: true },

  // ── Gameplay ──
  { name: "Coin & XP Multiplier", category: "gameplay", description: "Boost to in-game currency earned from kills/votes", vip: "1.5x", mvp: "2.0x", elite: "2.5x", heronika: "3.5x" },
  { name: "Maximum Set Homes", category: "gameplay", description: "Number of /sethome teleport locations allowed", vip: "5 Homes", mvp: "10 Homes", elite: "20 Homes", heronika: "Unlimited" },
  { name: "Private Ender Vaults", category: "gameplay", description: "Extra secure double chests of storage (/pv)", vip: "2 Vaults", mvp: "5 Vaults", elite: "10 Vaults", heronika: "25 Vaults" },
  { name: "Priority Queue Bypass", category: "gameplay", description: "Skip waiting lines when servers are full", vip: true, mvp: true, elite: true, heronika: true },
  { name: "Death Item Recovery", category: "gameplay", description: "Keep 1 random item upon death in combat", vip: false, mvp: false, elite: true, heronika: true },

  // ── Rewards & Crates ──
  { name: "Monthly Mystery Crates", category: "rewards", description: "Exclusive mystery crate keys delivered each month", vip: "3 Crates", mvp: "6 Crates", elite: "12 Crates", heronika: "25 Crates" },
  { name: "Rank Monthly Coin Bonus", category: "rewards", description: "Free bonus server coins given upon month renewal", vip: "2,500", mvp: "7,500", elite: "20,000", heronika: "50,000" },
  { name: "Discord Exclusive Role & Channels", category: "rewards", description: "Discord rank role, private lounge & giveaways access", vip: true, mvp: true, elite: true, heronika: true },

  // ── Cosmetics ──
  { name: "Chat Prefix & Name Color", category: "cosmetics", description: "Custom glow color and animated tag in chat", vip: "Cyan", mvp: "Red Gold", elite: "Emerald", heronika: "Rainbow Animated" },
  { name: "Custom Join Announcement", category: "cosmetics", description: "Server-wide broadcast audio and title when entering", vip: false, mvp: true, elite: true, heronika: true },
  { name: "Particle Trails & Wings", category: "cosmetics", description: "Flame, heart, spiral, and wing cosmetics", vip: "Basic (3)", mvp: "Pro (8)", elite: "Elite (15)", heronika: "All Unlocked (30+)" },
  { name: "Kill Effects & Sounds", category: "cosmetics", description: "Lightning, fireworks, and explosion effects on kill", vip: false, mvp: false, elite: true, heronika: true },
];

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
  gamemode = "LifeSteal",
}) => {
  const [activeCategory, setActiveCategory] = useState<"all" | "commands" | "gameplay" | "rewards" | "cosmetics">("all");

  if (!isOpen) return null;

  const filteredPerks = activeCategory === "all"
    ? PERK_DATA
    : PERK_DATA.filter(p => p.category === activeCategory);

  const ranks = [
    {
      id: "vip",
      name: "VIP",
      price: "500",
      color: "from-cyan-500 to-blue-500",
      textColor: "text-cyan-400",
      borderColor: "border-cyan-500/40",
      badge: "Starter Tier",
      icon: "⭐",
    },
    {
      id: "mvp",
      name: "MVP",
      price: "1,000",
      color: "from-primary to-accent",
      textColor: "text-primary",
      borderColor: "border-primary/60",
      badge: "Most Popular",
      featured: true,
      icon: "💎",
    },
    {
      id: "elite",
      name: "ELITE",
      price: "2,500",
      color: "from-emerald-400 to-teal-500",
      textColor: "text-emerald-400",
      borderColor: "border-emerald-400/40",
      badge: "High Tier",
      icon: "👑",
    },
    {
      id: "heronika",
      name: "HERONIKA",
      price: "5,000",
      color: "from-amber-400 via-orange-500 to-red-500",
      textColor: "text-amber-400",
      borderColor: "border-amber-400/60",
      badge: "Ultimate",
      icon: "🔥",
    },
  ];

  const renderValue = (val: string | boolean, highlightColor: string) => {
    if (typeof val === "boolean") {
      return val ? (
        <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
          <Check className="w-3.5 h-3.5" />
        </div>
      ) : (
        <div className="w-6 h-6 rounded-full bg-white/5 text-muted-foreground/40 flex items-center justify-center mx-auto">
          <Minus className="w-3 h-3" />
        </div>
      );
    }
    return (
      <span className={`font-heading font-bold text-xs uppercase tracking-wider ${highlightColor}`}>
        {val}
      </span>
    );
  };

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
              <Sparkles className="w-3.5 h-3.5" /> Official Rank Perks Matrix
            </div>
            <h2 className="font-display font-black text-2xl sm:text-3xl text-white uppercase tracking-wider">
              Compare Server Ranks
            </h2>
            <p className="text-muted-foreground text-sm font-sans mt-1">
              Explore side-by-side perks, multipliers, commands, and rewards for {gamemode}.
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
            All Features
          </button>
          {(["commands", "gameplay", "rewards", "cosmetics"] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-bold uppercase tracking-wider transition-all shrink-0 ${
                activeCategory === cat
                  ? "bg-primary text-white shadow-lg shadow-primary/25"
                  : "bg-white/5 text-muted-foreground hover:text-white"
              }`}
            >
              {CATEGORY_NAMES[cat]}
            </button>
          ))}
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto flex-1 p-6 scrollbar-thin scrollbar-thumb-white/10">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-border/50">
                <th className="pb-4 pt-1 px-4 w-2/5 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                  Feature / Perk
                </th>
                {ranks.map((rank) => (
                  <th key={rank.id} className="pb-4 pt-1 px-3 text-center w-[15%]">
                    <div className="relative">
                      {rank.featured && (
                        <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-primary text-[9px] font-heading font-bold text-white uppercase tracking-widest whitespace-nowrap shadow-md">
                          ★ Popular
                        </span>
                      )}
                      <div className="text-xl mb-1">{rank.icon}</div>
                      <div className={`font-display font-black text-sm uppercase tracking-wider ${rank.textColor}`}>
                        {rank.name}
                      </div>
                      <div className="text-xs text-white font-bold font-sans mt-0.5">
                        {rank.price} <span className="text-[10px] text-muted-foreground">Coins</span>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredPerks.map((perk, idx) => (
                <tr
                  key={perk.name}
                  className={`border-b border-border/20 transition-colors hover:bg-white/[0.02] ${
                    idx % 2 === 0 ? "bg-white/[0.01]" : ""
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="font-heading font-bold text-sm text-white">{perk.name}</div>
                    <div className="text-xs text-muted-foreground/70 font-sans mt-0.5">{perk.description}</div>
                  </td>
                  <td className="py-3 px-3 text-center">{renderValue(perk.vip, "text-cyan-400")}</td>
                  <td className="py-3 px-3 text-center bg-primary/[0.03]">{renderValue(perk.mvp, "text-primary")}</td>
                  <td className="py-3 px-3 text-center">{renderValue(perk.elite, "text-emerald-400")}</td>
                  <td className="py-3 px-3 text-center">{renderValue(perk.heronika, "text-amber-400")}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="pt-6 px-4"></td>
                {ranks.map((rank) => (
                  <td key={rank.id} className="pt-6 px-3 text-center">
                    <button
                      onClick={() => {
                        onSelectRank({
                          name: rank.name,
                          price: rank.price,
                          gamemode,
                          icon: rank.icon,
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
