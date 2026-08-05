import { motion } from "framer-motion";
import { Copy, Check, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Particles } from "./Particles";
import { useToast } from "@/hooks/use-toast";
import { useServerStatus } from "@/hooks/useServerStatus";
import { useServerSettings } from "@/contexts/ServerSettingsContext";
import CountUp from "react-countup";

const DEFAULT_TICKER_ITEMS = [
  "⚔️ LifeSteal Season 1 is LIVE",
  "🛏️ BedWars is LIVE",
  "⚔️ Duels Coming Soon",
  "💎 Season 1 Prizes Available",
];

export function Hero() {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();
  const server = useServerStatus();
  const { serverName, serverIp: serverIP, tickerText } = useServerSettings();

  const handleCopy = () => {
    navigator.clipboard.writeText(serverIP);
    setCopied(true);
    toast({
      title: "IP Copied to Clipboard!",
      description: "Paste it in your Minecraft client to join us.",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  const tickerItems = tickerText
    ? tickerText.split("|").map(s => s.trim()).filter(Boolean)
    : DEFAULT_TICKER_ITEMS;

  const doubled = [...tickerItems, ...tickerItems];

  return (
    <section id="home" className="relative min-h-screen flex items-center justify-center pt-20 overflow-hidden" style={{ background: "#0a0a0a" }}>
      {/* Clean dot grid texture */}
      <div className="absolute inset-0 z-0 opacity-[0.07]" style={{
        backgroundImage: "radial-gradient(circle, #ffffff 1px, transparent 1px)",
        backgroundSize: "28px 28px",
      }} />

      {/* Single focused top-center brand glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] rounded-full blur-[120px] z-0"
        style={{ background: "radial-gradient(ellipse, hsl(var(--primary) / 0.18) 0%, transparent 70%)" }} />

      {/* Subtle bottom-left accent */}
      <div className="absolute bottom-0 left-0 w-[400px] h-[300px] rounded-full blur-[100px] z-0"
        style={{ background: "radial-gradient(ellipse, hsl(var(--secondary) / 0.10) 0%, transparent 70%)" }} />

      {/* Bottom fade to blend with next section */}
      <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-background to-transparent z-0" />

      {/* Decorative vertical line */}
      <div className="absolute left-8 top-0 h-full w-px bg-gradient-to-b from-transparent via-primary/30 to-transparent z-10" />

      <Particles />

      {/* Marquee Ticker */}
      <div className="absolute top-20 left-0 w-full overflow-hidden bg-primary/10 border-y border-primary/20 py-2 backdrop-blur-sm z-20">
        <div className="animate-marquee whitespace-nowrap text-sm font-heading tracking-widest text-primary/80">
          {doubled.map((item, i) => (
            <span key={i}>
              <span className="mx-4">{item}</span>
              {i < doubled.length - 1 && " • "}
            </span>
          ))}
        </div>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center text-center mt-12">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="mb-6 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 backdrop-blur-sm shadow-[0_0_15px_hsl(var(--primary)_/_0.2)]"
        >
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_hsl(var(--primary)_/_0.8)]" />
          <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">
            {tickerItems[0] || "LifeSteal Season 1 is Live Now"}
          </span>
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="text-5xl md:text-7xl lg:text-8xl font-display font-black text-white mb-2 tracking-tight drop-shadow-2xl"
        >
          WELCOME TO <br className="hidden md:block" />
          <span 
            className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-secondary to-accent block mt-2"
            style={{ textShadow: "0 0 80px hsl(var(--primary) / 0.8)" }}
          >
            {serverName}
          </span>
        </motion.h1>

        <motion.div 
          initial={{ opacity: 0, scaleX: 0 }}
          animate={{ opacity: 1, scaleX: 1 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="w-32 h-px bg-gradient-to-r from-transparent via-primary to-transparent my-6"
        />

        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.35 }}
          className="text-base md:text-lg text-muted-foreground font-sans max-w-xl mb-10 leading-relaxed"
        >
          The ultimate Minecraft experience. Epic gamemodes, active community, and non-stop events. Join thousands of players today.
        </motion.p>

        {/* Server IP copy */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.45 }}
          className="flex flex-col sm:flex-row items-center gap-4 mb-14"
        >
          <button
            onClick={handleCopy}
            className="group flex items-center gap-3 px-6 py-3.5 rounded-2xl bg-card border border-border/60 hover:border-primary/40 transition-all duration-300 hover:shadow-[0_0_20px_hsl(var(--primary)_/_0.15)]"
          >
            <span className="font-mono text-white font-semibold tracking-wider">{serverIP}</span>
            <span className="w-px h-4 bg-border/60" />
            {copied
              ? <Check className="w-4 h-4 text-green-400" />
              : <Copy className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />}
          </button>

          <a
            href="/store"
            className="flex items-center gap-2 px-7 py-3.5 rounded-2xl font-display font-bold uppercase tracking-wider text-sm text-white bg-gradient-to-r from-primary to-secondary hover:opacity-90 transition-all duration-300 shadow-[0_0_25px_hsl(var(--primary)_/_0.4)] hover:shadow-[0_0_35px_hsl(var(--primary)_/_0.6)]"
          >
            Shop Ranks <ChevronRight className="w-4 h-4" />
          </a>
        </motion.div>

        {/* Live stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55 }}
          className="grid grid-cols-3 gap-8 sm:gap-16"
        >
          {[
            { label: "Players Online", value: server?.players?.online ?? 0, suffix: "" },
            { label: "Total Joins", value: 48291, suffix: "+" },
            { label: "Gamemodes", value: 6, suffix: "" },
          ].map(({ label, value, suffix }) => (
            <div key={label} className="text-center">
              <div className="text-3xl md:text-4xl font-display font-black text-white mb-1">
                <CountUp end={value} duration={2} separator="," />{suffix}
              </div>
              <div className="text-xs font-heading uppercase tracking-widest text-muted-foreground">{label}</div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
