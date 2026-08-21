import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useState, useEffect } from "react";
import { Link } from "wouter";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const GM_COLOR_THEMES: Record<string, string> = {
  red: "from-primary to-red-900",
  orange: "from-orange-500 to-amber-700",
  blue: "from-blue-500 to-cyan-700",
  green: "from-green-500 to-emerald-700",
  purple: "from-purple-500 to-violet-800",
  cyan: "from-cyan-500 to-blue-700",
  yellow: "from-yellow-500 to-amber-700",
};

export function Gamemodes() {
  const [modes, setModes] = useState<Array<{
    title: string;
    desc: string;
    icon: string;
    color: string;
  }>>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/gamemodes`)
      .then(r => r.ok ? r.json() : [])
      .then((data: Array<Record<string, unknown>>) => {
        const mapped = (Array.isArray(data) ? data : []).map(gm => {
          const themeKey = String(gm.colorTheme || gm.color_theme || "red").toLowerCase();
          return {
            title: String(gm.title || ""),
            desc: String(gm.description || ""),
            icon: String(gm.icon || "⚔️"),
            color: GM_COLOR_THEMES[themeKey] ?? GM_COLOR_THEMES.red,
          };
        });
        setModes(mapped);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
  }, []);

  if (loaded && modes.length === 0) return null;

  return (
    <section id="gamemodes" className="py-24 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl font-display font-bold text-white mb-4 uppercase"
          >
            Our <span className="text-primary text-glow">Gamemodes</span>
          </motion.h2>
          <motion.div 
            initial={{ opacity: 0, scaleX: 0 }}
            whileInView={{ opacity: 1, scaleX: 1 }}
            viewport={{ once: true }}
            className="h-1 w-24 bg-gradient-to-r from-primary to-accent mx-auto rounded-full"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modes.map((mode, i) => (
            <motion.div
              key={mode.title}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.1 }}
              className={`group bg-card border border-border/50 rounded-2xl p-8 hover:border-primary/50 transition-all duration-300 relative overflow-hidden ${i === 4 ? 'lg:col-span-2' : ''}`}
            >
              <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${mode.color} opacity-10 blur-3xl rounded-full group-hover:opacity-30 transition-opacity`} />
              
              <div className="text-4xl mb-6">{mode.icon}</div>
              <h3 className="text-2xl font-display font-bold text-white mb-3 tracking-wide">{mode.title}</h3>
              <p className="text-muted-foreground font-sans leading-relaxed mb-6">
                {mode.desc}
              </p>
              
              <button className="flex items-center gap-2 text-sm font-heading font-bold uppercase tracking-wider text-white group-hover:text-primary transition-colors">
                Learn More <ArrowRight className="w-4 h-4 group-hover:translate-x-2 transition-transform" />
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
