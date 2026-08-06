import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import { Shield, Hammer, Code2, Star, ArrowRight, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface ApplyOption {
  key: "staff" | "builder" | "developer" | "partner";
  icon: React.ReactNode;
  title: string;
  description: string;
  href: string;
  statusUrl: string;
  accent: string;
}

const OPTIONS: ApplyOption[] = [
  {
    key: "staff",
    icon: <Shield className="w-6 h-6" />,
    title: "Staff",
    description: "Help moderate, support players and keep the server fair for everyone.",
    href: "/staff-apply",
    statusUrl: `${BASE}/api/staff-applications/status`,
    accent: "text-sky-400 bg-sky-400/10 border-sky-400/30",
  },
  {
    key: "builder",
    icon: <Hammer className="w-6 h-6" />,
    title: "Builder",
    description: "Shape our worlds. Bring your creativity and build alongside our team.",
    href: "/builder-apply",
    statusUrl: `${BASE}/api/builder-applications/status`,
    accent: "text-emerald-400 bg-emerald-400/10 border-emerald-400/30",
  },
  {
    key: "developer",
    icon: <Code2 className="w-6 h-6" />,
    title: "Developer",
    description: "Write code, fix bugs and help develop plugins and features for the server.",
    href: "/developer-apply",
    statusUrl: `${BASE}/api/developer-applications/status`,
    accent: "text-violet-400 bg-violet-400/10 border-violet-400/30",
  },
  {
    key: "partner",
    icon: <Star className="w-6 h-6" />,
    title: "Partner",
    description: "Content creator? Partner with us and grow together.",
    href: "/partners#apply",
    statusUrl: `${BASE}/api/partners/applications/status`,
    accent: "text-amber-400 bg-amber-400/10 border-amber-400/30",
  },
];

export default function ApplyPage() {
  const [statuses, setStatuses] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all(
      OPTIONS.map(o => fetch(o.statusUrl).then(r => r.json()).catch(() => ({ open: false })))
    ).then(results => {
      if (!alive) return;
      const map: Record<string, boolean> = {};
      OPTIONS.forEach((o, i) => { map[o.key] = results[i]?.open ?? false; });
      setStatuses(map);
      setReady(true);
    });
    return () => { alive = false; };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="relative pt-32 pb-8 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-6">
            <Star className="w-4 h-4 text-primary" />
            <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">Join The Team</span>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-5xl md:text-6xl font-display font-black text-white uppercase mb-4">
            Apply to Join <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">HERONIKA</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="text-muted-foreground font-heading text-lg">
            Pick the team that fits you. We review every application carefully — good luck!
          </motion.p>
        </div>
      </section>

      <section className="py-12 pb-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          {!ready ? (
            <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {OPTIONS.map((o, i) => {
                const open = statuses[o.key];
                return (
                  <motion.div
                    key={o.key}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="group bg-card border border-border/40 rounded-2xl overflow-hidden hover:border-primary/40 transition-all"
                  >
                    <div className="h-1 bg-gradient-to-r from-primary to-accent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="p-8">
                      <div className="flex items-start justify-between mb-5">
                        <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${o.accent}`}>
                          {o.icon}
                        </div>
                        {ready && (
                          <span className={`text-xs font-heading font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border ${
                            open ? "text-green-400 bg-green-500/10 border-green-500/30" : "text-red-400 bg-red-500/10 border-red-500/30"
                          }`}>
                            {open ? "Open" : "Closed"}
                          </span>
                        )}
                      </div>
                      <h2 className="font-display font-black text-white text-2xl uppercase mb-2">{o.title}</h2>
                      <p className="text-muted-foreground font-sans text-sm mb-6">{o.description}</p>
                      <Link href={o.href}>
                        <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all cursor-pointer">
                          {o.key === "partner" ? "View Partners" : "Apply now"}
                          <ArrowRight className="w-4 h-4" />
                        </span>
                      </Link>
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