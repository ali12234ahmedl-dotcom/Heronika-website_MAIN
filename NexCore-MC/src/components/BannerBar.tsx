import { motion, AnimatePresence } from "framer-motion";
import { X, ExternalLink } from "lucide-react";
import { useState } from "react";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BANNER_BG: Record<string, string> = {
  primary:  "from-primary/20 via-primary/10 to-primary/5 border-primary/30",
  accent:   "from-accent/20 via-accent/10 to-accent/5 border-accent/30",
  amber:    "from-amber-500/20 via-amber-500/10 to-amber-500/5 border-amber-500/30",
  green:    "from-green-500/20 via-green-500/10 to-green-500/5 border-green-500/30",
  blue:     "from-blue-500/20 via-blue-500/10 to-blue-500/5 border-blue-500/30",
  purple:   "from-purple-500/20 via-purple-500/10 to-purple-500/5 border-purple-500/30",
  red:      "from-red-500/20 via-red-500/10 to-red-500/5 border-red-500/30",
};

const BANNER_TEXT: Record<string, string> = {
  primary: "text-primary",
  accent: "text-accent",
  amber: "text-amber-400",
  green: "text-green-400",
  blue: "text-blue-400",
  purple: "text-purple-400",
  red: "text-red-400",
};

export function BannerBar() {
  const { bannerEnabled, bannerText, bannerColor, bannerLink } = useServerSettings();
  const [dismissed, setDismissed] = useState(false);

  if (!bannerEnabled || !bannerText || dismissed) return null;

  const bgClass = BANNER_BG[bannerColor ?? "primary"] ?? BANNER_BG.primary;
  const textClass = BANNER_TEXT[bannerColor ?? "primary"] ?? BANNER_TEXT.primary;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.3 }}
        className={`relative overflow-hidden bg-gradient-to-r ${bgClass} border-b`}
      >
        {/* Shimmer */}
        <motion.div
          animate={{ x: ["-100%", "200%"] }}
          transition={{ duration: 4, repeat: Infinity, repeatDelay: 5, ease: "linear" }}
          className="absolute inset-0 w-1/3 bg-gradient-to-r from-transparent via-white/4 to-transparent skew-x-12 pointer-events-none"
        />
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-center gap-3 text-center relative">
          <span className="text-sm font-heading font-bold text-white/90 leading-tight flex-1">
            {bannerLink ? (
              <a
                href={bannerLink}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 hover:underline ${textClass} transition-colors`}
              >
                {bannerText}
                <ExternalLink className="w-3.5 h-3.5 opacity-70" />
              </a>
            ) : (
              <span className={textClass}>{bannerText}</span>
            )}
          </span>
          <button
            onClick={() => setDismissed(true)}
            className="shrink-0 p-1 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-colors ml-2"
            aria-label="Dismiss banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
