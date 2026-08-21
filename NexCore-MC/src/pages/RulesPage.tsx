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
  displayOrder: number;
}

function renderFormattedLine(line: string) {
  const parts: (string | React.ReactNode)[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|__[^_]+__|~~[^~]+~~)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.substring(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={match.index} className="font-bold text-white">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={match.index} className="italic text-gray-200">{token.slice(1, -1)}</em>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(<code key={match.index} className="px-1.5 py-0.5 rounded bg-white/10 text-primary font-mono text-xs border border-white/10">{token.slice(1, -1)}</code>);
    } else if (token.startsWith("__") && token.endsWith("__")) {
      parts.push(<u key={match.index} className="underline underline-offset-2 text-white">{token.slice(2, -2)}</u>);
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      parts.push(<s key={match.index} className="line-through text-muted-foreground">{token.slice(2, -2)}</s>);
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    parts.push(line.substring(lastIndex));
  }
  return parts.length > 0 ? parts : line;
}

export function FormattedRuleText({ text }: { text: string }) {
  const lines = (text || "").split("\n");
  return (
    <div className="space-y-1 whitespace-pre-wrap font-sans text-sm leading-relaxed text-gray-300">
      {lines.map((line, idx) => {
        const isBullet = /^(\s*)[-*•]\s+(.*)$/.test(line);
        if (isBullet) {
          const content = line.replace(/^(\s*)[-*•]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="text-primary mt-1 text-xs select-none">•</span>
              <span className="flex-1">{renderFormattedLine(content)}</span>
            </div>
          );
        }
        return (
          <div key={idx} className={line.trim() === "" ? "h-2" : ""}>
            {renderFormattedLine(line)}
          </div>
        );
      })}
    </div>
  );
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
                    className="bg-card border border-border/40 rounded-2xl overflow-hidden shadow-lg shadow-black/20"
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
                          <div className="flex-1 pt-0.5">
                            <FormattedRuleText text={rule.rule} />
                          </div>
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
