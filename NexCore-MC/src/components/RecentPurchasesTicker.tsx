import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShoppingBag, Zap, Shield, Crown, Sparkles, X } from "lucide-react";

interface RecentPurchase {
  id: string;
  player: string;
  item: string;
  gamemode: string;
  timeAgo: string;
  icon: string;
}

const SAMPLE_PURCHASES: RecentPurchase[] = [
  { id: "1", player: "DragonSlayer99", item: "MVP Rank", gamemode: "LifeSteal", timeAgo: "2m ago", icon: "💎" },
  { id: "2", player: "ShadowKnight_MC", item: "50,000 Coins", gamemode: "BedWars", timeAgo: "5m ago", icon: "🪙" },
  { id: "3", player: "AlexValkyrie", item: "HERONIKA Rank", gamemode: "LifeSteal", timeAgo: "8m ago", icon: "🔥" },
  { id: "4", player: "CryoFreeze", item: "VIP Rank", gamemode: "BedWars", timeAgo: "12m ago", icon: "⭐" },
  { id: "5", player: "Vortex_Gaming", item: "Mythic Crate Bundle", gamemode: "LifeSteal", timeAgo: "15m ago", icon: "📦" },
  { id: "6", player: "PixelPhantom", item: "ELITE Rank", gamemode: "LifeSteal", timeAgo: "21m ago", icon: "👑" },
];

export const RecentPurchasesTicker: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused || !isVisible) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % SAMPLE_PURCHASES.length);
    }, 6500);
    return () => clearInterval(interval);
  }, [isPaused, isVisible]);

  if (!isVisible) return null;

  const current = SAMPLE_PURCHASES[currentIndex];

  return (
    <div
      className="fixed bottom-6 left-6 z-40 max-w-sm hidden sm:block"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 20, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -15, scale: 0.92 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="relative bg-[#0d0d12]/95 backdrop-blur-xl border border-primary/40 rounded-2xl p-3.5 shadow-[0_15px_40px_rgba(0,0,0,0.6),0_0_20px_hsl(var(--primary)_/_0.15)] flex items-center gap-3.5 group"
        >
          {/* Avatar Icon */}
          <div className="relative shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/50 flex items-center justify-center text-lg shadow-inner">
              {current.icon}
            </div>
            <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#0d0d12] flex items-center justify-center" />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-heading font-bold text-xs text-white truncate">
                {current.player}
              </span>
              <span className="text-[10px] text-muted-foreground/60">·</span>
              <span className="text-[10px] text-emerald-400 font-sans font-semibold">
                {current.timeAgo}
              </span>
            </div>
            <div className="flex items-center gap-1 text-xs mt-0.5">
              <span className="text-muted-foreground">Unlocked</span>
              <span className="font-heading font-bold text-primary truncate">
                {current.item}
              </span>
            </div>
            <div className="text-[10px] text-muted-foreground/70 font-sans">
              on {current.gamemode}
            </div>
          </div>

          {/* Close button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsVisible(false);
            }}
            className="p-1 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-all shrink-0"
            title="Dismiss ticker"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
