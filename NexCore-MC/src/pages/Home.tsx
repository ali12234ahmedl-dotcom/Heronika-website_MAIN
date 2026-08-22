import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/Hero";
import { PublicChat } from "@/components/PublicChat";
import { Stats } from "@/components/Stats";
import { Features } from "@/components/Features";
import { Announcements } from "@/components/Announcements";
import { Discord } from "@/components/Discord";
import { Footer } from "@/components/Footer";
import { FloatingIP } from "@/components/FloatingIP";
import { motion } from "framer-motion";
import { Link } from "wouter";
import { useState, useEffect } from "react";
import { ArrowRight, Clock, Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const GM_COLOR_THEMES: Record<string, { color: string; bgFill: string }> = {
  red:    { color: "from-red-600 to-red-900",       bgFill: "bg-red-500" },
  orange: { color: "from-orange-500 to-amber-700",  bgFill: "bg-orange-500" },
  blue:   { color: "from-blue-500 to-cyan-700",     bgFill: "bg-blue-500" },
  green:  { color: "from-green-500 to-emerald-700", bgFill: "bg-green-500" },
  purple: { color: "from-purple-500 to-violet-800", bgFill: "bg-purple-500" },
  cyan:   { color: "from-cyan-500 to-blue-700",     bgFill: "bg-cyan-500" },
  yellow: { color: "from-yellow-500 to-amber-700",  bgFill: "bg-yellow-500" },
};

export default function Home() {
  const { serverIp } = useServerSettings();
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [gamemodes, setGamemodes] = useState<Array<{
    id?: number;
    title: string;
    desc: string;
    icon: string;
    color: string;
    bgFill: string;
    active: boolean;
    label: string;
  }>>([]);
  const [gamemodesLoaded, setGamemodesLoaded] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/gamemodes`)
      .then(r => r.ok ? r.json() : [])
      .then((data: Array<Record<string, unknown>>) => {
        const mapped = (Array.isArray(data) ? data : []).map(gm => {
          const themeKey = String(gm.colorTheme || gm.color_theme || "red").toLowerCase();
          const theme = GM_COLOR_THEMES[themeKey] ?? GM_COLOR_THEMES.red;
          const isActive = gm.status === "active";
          return {
            id: typeof gm.id === "number" ? gm.id : undefined,
            title: String(gm.title || ""),
            desc: String(gm.description || ""),
            icon: String(gm.icon || "⚔️"),
            color: theme.color,
            bgFill: theme.bgFill,
            active: isActive,
            label: isActive ? "LIVE NOW" : "COMING SOON",
          };
        });
        setGamemodes(mapped);
        setGamemodesLoaded(true);
      })
      .catch(() => {
        setGamemodesLoaded(true);
      });
  }, []);

  const handlePlay = (i: number) => {
    navigator.clipboard.writeText(serverIp);
    setCopiedId(i);
    toast({
      title: "IP Copied!",
      description: `Ready to join ${serverIp}`,
    });
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main>
        <Hero />
        <PublicChat />
        <Stats />

        {/* Gamemodes Section (Live from Database) */}
        {(!gamemodesLoaded || gamemodes.length > 0) && (
          <section className="py-32 relative bg-background overflow-hidden">
            <div className="absolute inset-0 bg-stripe-pattern opacity-50" />
            
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
              <div className="text-center mb-20">
                <motion.h2
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="text-5xl md:text-6xl font-display font-black text-white mb-6 uppercase tracking-tight"
                >
                  Our <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent" style={{ textShadow: "0 0 30px hsl(var(--primary) / 0.4)" }}>Gamemodes</span>
                </motion.h2>
                <motion.div
                  initial={{ opacity: 0, scaleX: 0 }}
                  whileInView={{ opacity: 1, scaleX: 1 }}
                  viewport={{ once: true }}
                  className="h-1 w-32 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mb-6"
                />
                <p className="text-xl text-muted-foreground font-sans max-w-2xl mx-auto">
                  Experience our customized, high-performance gameplay modes!
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16 perspective-card">
                {!gamemodesLoaded ? (
                  /* Skeleton loader */
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="rounded-2xl border border-white/10 bg-card/50 p-6 animate-pulse">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="w-12 h-12 rounded-xl bg-white/10" />
                        <div className="space-y-2 flex-1">
                          <div className="h-4 bg-white/10 rounded w-2/3" />
                          <div className="h-3 bg-white/10 rounded w-1/3" />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 bg-white/10 rounded w-full" />
                        <div className="h-3 bg-white/10 rounded w-4/5" />
                      </div>
                      <div className="mt-6 h-10 bg-white/10 rounded-xl w-full" />
                    </div>
                  ))
                ) : (
                gamemodes.map((mode, i) => (
                  <motion.div
                    key={mode.id ?? mode.title}
                    initial={{ opacity: 0, rotateX: 10, y: 50 }}
                    whileInView={{ opacity: 1, rotateX: 0, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6, delay: i * 0.15, type: "spring", stiffness: 100 }}
                    whileHover={{ scale: 1.02, y: -10 }}
                    className={`group relative rounded-3xl min-h-[340px] p-10 transition-all duration-300 overflow-hidden flex flex-col justify-between
                      ${mode.active
                        ? "bg-white/5 border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)] hover:shadow-[0_30px_60px_hsl(var(--primary)_/_0.2)] hover:border-primary/50"
                        : "bg-white/5 border border-white/5 opacity-80 hover:opacity-100 hover:border-white/20"
                      }`}
                  >
                    {/* Large Diagonal Gradient Fill */}
                    <div className={`absolute -right-20 -top-20 w-64 h-64 bg-gradient-to-br ${mode.color} rounded-full blur-[80px] opacity-20 group-hover:opacity-40 transition-opacity duration-500`} />
                    
                    {/* Sweep Shimmer Effect */}
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite] pointer-events-none" />

                    {/* HUGE Decorative Icon */}
                    <div className="absolute -top-6 -right-6 text-8xl opacity-20 group-hover:opacity-30 group-hover:scale-110 transition-all duration-500 rotate-12 select-none pointer-events-none">
                      {mode.icon}
                    </div>

                    <div>
                      {/* Status Badge */}
                      <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-heading font-bold uppercase tracking-widest mb-8 border relative z-10
                        ${mode.active
                          ? "bg-secondary/10 text-secondary border-secondary/30 shadow-[0_0_15px_hsl(var(--secondary)_/_0.2)]"
                          : "bg-white/5 text-gray-400 border-white/10"
                        }`}>
                        {mode.active ? (
                          <>
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary/75 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary"></span>
                            </span>
                          </>
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {mode.label}
                      </div>

                      <div className="text-5xl mb-6 relative z-10">{mode.icon}</div>
                      <h3 className="text-3xl font-display font-black text-white mb-4 tracking-tight relative z-10">{mode.title}</h3>
                      <p className="text-gray-400 font-sans leading-relaxed text-base relative z-10 max-w-[90%]">{mode.desc}</p>
                    </div>

                    <div className="mt-8 pt-6 border-t border-white/10 relative z-10">
                      {mode.active ? (
                        <button
                          onClick={() => handlePlay(i)}
                          className="inline-flex items-center gap-2 font-display font-bold uppercase tracking-wider text-sm text-white group-hover:text-primary transition-colors cursor-pointer text-left"
                        >
                          {copiedId === i ? "IP Copied!" : "Play Now"}
                          {copiedId === i ? <Check className="w-4 h-4" /> : <ArrowRight className={`w-4 h-4 group-hover:translate-x-2 transition-transform`} />}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-2 font-display font-bold uppercase tracking-wider text-sm text-gray-500">
                          Coming Soon <ArrowRight className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                  </motion.div>
                ))}
                )}
              </div>

              <div className="text-center">
                <Link
                  href="/gamemodes"
                  className="inline-flex items-center gap-3 px-10 py-5 rounded-2xl font-display font-bold uppercase tracking-wider text-sm border-2 border-primary/50 text-white bg-primary/10 hover:bg-primary transition-all duration-300 shadow-[0_0_30px_hsl(var(--primary)_/_0.2)] hover:shadow-[0_0_50px_hsl(var(--primary)_/_0.4)] group"
                >
                  View All Gamemodes 
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-2 transition-transform" />
                </Link>
              </div>
            </div>
          </section>
        )}

        <Features />
        <Announcements />
        <Discord />
      </main>
      <Footer />
      <FloatingIP />
    </div>
  );
}