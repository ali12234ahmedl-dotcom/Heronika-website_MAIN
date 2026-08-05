import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import { BookOpen, Shield, Loader2, AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Rule {
  id: number;
  category: string;
  rule: string;
  display_order: number;
}

export default function RulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/rules`)
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => { setRules(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const categories = Array.from(new Set(rules.map(r => r.category)));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="relative pt-32 pb-8 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-accent/5 to-transparent pointer-events-none" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-accent/30 bg-accent/10 mb-6"
          >
            <BookOpen className="w-4 h-4 text-accent" />
            <span className="text-accent font-heading font-semibold uppercase tracking-wider text-sm">Server Rules</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-6xl font-display font-black text-white uppercase mb-4"
          >
            Play <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">Fair</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-muted-foreground font-heading text-lg max-w-2xl mx-auto"
          >
            Read and follow these rules to keep the community fun and fair for everyone.
          </motion.p>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : rules.length === 0 ? (
            <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
              <Shield className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider">No rules added yet</p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Warning banner */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 flex items-start gap-3"
              >
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-amber-400 font-heading font-bold uppercase tracking-wider text-sm mb-1">Important</p>
                  <p className="text-muted-foreground font-sans text-sm">Breaking these rules may result in a warning, mute, kick, or permanent ban depending on severity. Ignorance is not an excuse.</p>
                </div>
              </motion.div>

              {categories.map((cat, catIdx) => {
                const catRules = rules.filter(r => r.category === cat);
                return (
                  <motion.div
                    key={cat}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: catIdx * 0.08 }}
                    className="bg-card border border-border/40 rounded-2xl overflow-hidden"
                  >
                    <div className="flex items-center gap-3 px-6 py-4 border-b border-border/30 bg-white/2">
                      <Shield className="w-4 h-4 text-primary shrink-0" />
                      <h2 className="font-display font-black text-white uppercase tracking-wider">{cat}</h2>
                      <span className="ml-auto text-xs font-heading text-muted-foreground">{catRules.length} rule{catRules.length !== 1 ? "s" : ""}</span>
                    </div>
                    <div className="divide-y divide-border/20">
                      {catRules.map((rule, i) => (
                        <div key={rule.id} className="flex items-start gap-4 px-6 py-4 hover:bg-white/2 transition-colors">
                          <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                            <span className="text-primary font-display font-black text-xs">{i + 1}</span>
                          </div>
                          <p className="text-muted-foreground font-sans text-sm leading-relaxed pt-1">{rule.rule}</p>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}
