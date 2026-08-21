import { useState, useEffect } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import { Clock, Users, Swords, Heart } from "lucide-react";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const GM_COLOR_THEMES: Record<string, { color: string; borderColor: string; glowColor: string }> = {
  red:    { color: "from-primary to-red-900",       borderColor: "border-primary/60",     glowColor: "hsl(var(--primary) / 0.2)" },
  orange: { color: "from-orange-500 to-amber-700",  borderColor: "border-orange-500/60",  glowColor: "hsl(var(--secondary) / 0.2)" },
  blue:   { color: "from-blue-500 to-cyan-600",     borderColor: "border-blue-500/30",    glowColor: "rgba(59,130,246,0.1)" },
  green:  { color: "from-green-500 to-emerald-700", borderColor: "border-green-500/50",   glowColor: "rgba(34,197,94,0.2)" },
  purple: { color: "from-purple-500 to-violet-800", borderColor: "border-purple-500/40",  glowColor: "rgba(168,85,247,0.2)" },
  cyan:   { color: "from-cyan-500 to-blue-700",     borderColor: "border-cyan-500/40",    glowColor: "rgba(6,182,212,0.2)" },
  yellow: { color: "from-yellow-500 to-amber-700",  borderColor: "border-yellow-400/50",  glowColor: "rgba(250,204,21,0.2)" },
};

const FALLBACK_GAMEMODES = [
  {
    title: "LifeSteal SMP",
    desc: "The ultimate hardcore survival experience. When you kill a player, you steal one of their hearts, adding it to your own max health. Die and you lose a heart permanently — fall to zero hearts and you're out. Build alliances, set traps, and dominate the server.",
    icon: "❤️",
    color: "from-primary to-red-900",
    borderColor: "border-primary/60",
    glowColor: "hsl(var(--primary) / 0.2)",
    active: true,
    label: "LIVE NOW",
    players: "Open",
    features: ["Steal hearts on kill", "Permanent heart loss on death", "Alliance system", "Custom enchants", "Seasonal resets", "Heart shards & crafting"],
  },
  {
    title: "BedWars",
    desc: "Protect your bed at all costs while destroying the beds of enemy teams. Once your bed is destroyed you can't respawn — so when you die, you're eliminated. Gather resources, buy upgrades, and work with your team to be the last standing.",
    icon: "🛏️",
    color: "from-orange-500 to-amber-700",
    borderColor: "border-orange-500/60",
    glowColor: "rgba(249,115,22,0.2)",
    active: true,
    label: "LIVE NOW",
    players: "Open",
    features: ["Solo & Team modes", "Custom maps", "Item shop system", "Ranked ladder", "Team upgrades", "Cosmetic unlocks"],
  },
  {
    title: "Duels",
    desc: "Challenge other players to 1v1 battles in custom arenas. Pick your kit, prove your skill, and climb the competitive ranked ladder. Seasonal tournaments, custom kits, and spectator mode make this the ultimate PvP experience.",
    icon: "⚔️",
    color: "from-blue-500 to-cyan-600",
    borderColor: "border-blue-500/30",
    glowColor: "rgba(59,130,246,0.1)",
    active: false,
    label: "COMING SOON",
    players: "Coming Soon",
    features: ["1v1 custom arenas", "Multiple kit types", "Ranked ELO system", "Seasonal tournaments", "Spectator mode", "Win streak rewards"],
  },
];

export default function GamemodesPage() {
  const { serverIp } = useServerSettings();
  const [gamemodes, setGamemodes] = useState<Array<{
    title: string;
    desc: string;
    icon: string;
    color: string;
    borderColor: string;
    glowColor: string;
    active: boolean;
    label: string;
    players: string;
    features: string[];
  }>>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/gamemodes`)
      .then(r => r.ok ? r.json() : [])
      .then((data: Array<Record<string, unknown>>) => {
        const mapped = (Array.isArray(data) ? data : []).map(gm => {
          const themeKey = String(gm.colorTheme || gm.color_theme || "red").toLowerCase();
          const theme = GM_COLOR_THEMES[themeKey] ?? GM_COLOR_THEMES.red;
          const isActive = gm.status === "active";
          return {
            title: gm.title as string,
            desc: (gm.description as string) || "",
            icon: (gm.icon as string) || "⚔️",
            color: theme.color,
            borderColor: theme.borderColor,
            glowColor: theme.glowColor,
            active: isActive,
            label: isActive ? "LIVE NOW" : "COMING SOON",
            players: (gm.players as string) || "Open",
            features: Array.isArray(gm.features) ? (gm.features as string[]) : [],
          };
        });
        setGamemodes(mapped);
        setLoaded(true);
      })
      .catch(() => {
        setLoaded(true);
      });
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {}
      <section className="relative pt-32 pb-16 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-6"
          >
            <Swords className="w-4 h-4 text-primary" />
            <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">Game Modes</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl md:text-7xl font-display font-black text-white uppercase mb-4"
          >
            Choose Your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent" style={{ WebkitTextStroke: "0" }}>
              Battleground
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-muted-foreground font-heading text-xl max-w-2xl mx-auto"
          >
            We're a brand new server. LifeSteal SMP is live now — more gamemodes dropping soon!
          </motion.p>
        </div>
      </section>

      {/* Gamemodes */}
      <section className="py-8 pb-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {loaded && gamemodes.length === 0 ? (
            <div className="text-center py-20 text-muted-foreground font-sans bg-card border border-white/5 rounded-3xl p-12">
              No gamemodes are active right now. Please check back soon!
            </div>
          ) : (
            gamemodes.map((mode, i) => (
              <motion.div
                key={mode.title}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className={`relative bg-card border ${mode.borderColor} rounded-3xl overflow-hidden transition-all duration-300`}
                style={mode.active ? { boxShadow: `0 0 40px ${mode.glowColor}` } : {}}
              >
                {/* Glow blob */}
                    <div className={`hidden md:block absolute top-0 right-0 w-64 h-64 bg-gradient-to-br ${mode.color} opacity-10 blur-3xl rounded-full pointer-events-none`} />

                <div className="p-8 md:p-10 flex flex-col md:flex-row gap-8">
                {/* Icon + Title */}
                <div className="md:w-56 shrink-0">
                  <div className="text-6xl mb-4">{mode.icon}</div>
                  <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-heading font-bold uppercase tracking-widest mb-4 border
                    ${mode.active
                      ? "bg-primary/20 text-primary border-primary/40"
                      : "bg-muted/20 text-muted-foreground border-border/30"
                    }`}>
                    {mode.active ? <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" /> : <Clock className="w-3 h-3" />}
                    {mode.label}
                  </div>
                  <h2 className="text-3xl font-display font-black text-white leading-tight">{mode.title}</h2>
                  <div className="flex items-center gap-2 mt-3 text-muted-foreground text-sm">
                    <Users className="w-4 h-4" />
                    <span className="font-heading">{mode.players}</span>
                  </div>
                </div>

                {/* Description + Features */}
                <div className="flex-1">
                  <p className="text-muted-foreground font-sans leading-relaxed mb-6 text-base">
                    {mode.desc}
                  </p>

                  <h4 className="text-xs font-heading font-bold uppercase tracking-widest text-muted-foreground mb-3">Key Features</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {mode.features.map((feat) => (
                      <div key={feat} className="flex items-center gap-2">
                        <Heart className={`w-3.5 h-3.5 shrink-0 ${mode.active ? "text-primary" : "text-muted-foreground"}`} />
                        <span className="text-sm font-sans text-gray-300">{feat}</span>
                      </div>
                    ))}
                  </div>

                  {mode.active && (
                    <div className="mt-8">
                      <div className="inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-display font-bold uppercase tracking-wider text-sm shadow-[0_0_20px_hsl(var(--primary)_/_0.4)] cursor-default select-none">
                        <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                        Server is LIVE — Join {serverIp}
                      </div>
                    </div>
                  )}

                  {!mode.active && (
                    <div className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-border/40 text-muted-foreground font-display font-bold uppercase tracking-wider text-sm cursor-default">
                      <Clock className="w-4 h-4" />
                      In Development — Stay Tuned!
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )))}
        </div>
      </section>

      <Footer />
    </div>
  );
}
