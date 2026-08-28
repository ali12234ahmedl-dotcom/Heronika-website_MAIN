import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useServerSettings } from "@/contexts/ServerSettingsContext";
import { motion } from "framer-motion";
import {
  Flag,
  MessageCircleMore,
  MessageSquareText,
  Search,
  ShieldAlert,
  Sparkles,
  Ticket,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";

type SupportLink = {
  title: string;
  description: string;
  action: string;
  href: string;
  count: string;
  accent: string;
  icon: JSX.Element;
};

export default function SupportPage() {
  const { discordUrl } = useServerSettings();
  const [query, setQuery] = useState("");
  const [stats, setStats] = useState<{ bans: number; mutes: number; reports: number; suggestions: number; feedback: number }>({
    bans: 0, mutes: 0, reports: 0, suggestions: 0, feedback: 0
  });

  useEffect(() => {
    fetch(`/api/support/stats`).then(r => r.json()).then(d => {
      if (d && !d.error) setStats(d);
    }).catch(() => {});
  }, []);

  const supportLinks = useMemo<SupportLink[]>(() => ([
    {
      title: "Mutes",
      description: "Muted in chat? Check the reason, duration, and whether it is eligible for an appeal.",
      action: "Open mute appeal",
      href: "/mute-appeal",
      count: `${stats.mutes} active`,
      accent: "border-amber-500/70 text-amber-400 bg-amber-500/10",
      icon: <MessageCircleMore className="w-5 h-5" />,
    },
    {
      title: "Bans",
      description: "Banned from Heronika? Review the punishment record and submit an appeal.",
      action: "Appeal a ban",
      href: "/ban-appeal",
      count: `${stats.bans} pending`,
      accent: "border-rose-500/70 text-rose-400 bg-rose-500/10",
      icon: <ShieldAlert className="w-5 h-5" />,
    },
    {
      title: "Reports",
      description: "Caught a hacker or a griefer? Send proof and the staff team will investigate.",
      action: "Open report page",
      href: "/report-player",
      count: `${stats.reports} open`,
      accent: "border-blue-500/70 text-blue-400 bg-blue-500/10",
      icon: <Flag className="w-5 h-5" />,
    },
    {
      title: "Suggestions",
      description: "Have an idea for a gamemode, kit, event, or quality-of-life change? Pitch it here.",
      action: "Open suggestions",
      href: "/suggestion",
      count: `${stats.suggestions} ideas`,
      accent: "border-emerald-500/70 text-emerald-400 bg-emerald-500/10",
      icon: <Sparkles className="w-5 h-5" />,
    },
    {
      title: "Feedback",
      description: "Tell us what is working, what is not, and how the latest update felt.",
      action: "Open feedback",
      href: "/feedback",
      count: `${stats.feedback} replies`,
      accent: "border-violet-500/70 text-violet-400 bg-violet-500/10",
      icon: <MessageSquareText className="w-5 h-5" />,
    },
  ]), [discordUrl, stats]);

  const filteredLinks = supportLinks.filter(link => {
    const text = `${link.title} ${link.description} ${link.action}`.toLowerCase();
    return text.includes(query.toLowerCase().trim());
  });

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden">
      <Navbar />

      <section className="relative pt-32 pb-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(168,85,247,0.12),_transparent_35%),radial-gradient(circle_at_80%_20%,_rgba(59,130,246,0.12),_transparent_25%)] pointer-events-none" />
        <div className="absolute inset-0 opacity-40 pointer-events-none" style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)", backgroundSize: "34px 34px" }} />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-3xl"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-fuchsia-400/30 bg-fuchsia-500/10 mb-6 shadow-[0_0_30px_rgba(168,85,247,0.18)]">
              <Ticket className="w-4 h-4 text-fuchsia-300" />
              <span className="text-fuchsia-200 font-heading font-semibold uppercase tracking-wider text-sm">Support Center</span>
            </div>
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-display font-black text-white uppercase leading-[0.95] drop-shadow-[0_0_28px_rgba(168,85,247,0.45)]">
              Need Help <span className="text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 via-purple-300 to-sky-300">With?</span>
            </h1>
            <p className="mt-6 text-base md:text-lg text-muted-foreground font-sans max-w-2xl leading-relaxed">
              Report a player, appeal a punishment, or tell us how to make Heronika better. Pick a category below to get started.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="mt-10 max-w-3xl"
          >
            <div className="relative">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search threads, rules, or a player name..."
                className="w-full h-14 rounded-2xl bg-[#111118] border border-white/10 pl-12 pr-4 text-sm text-white placeholder:text-muted-foreground/50 focus:outline-none focus:border-fuchsia-400/60 focus:ring-2 focus:ring-fuchsia-400/10 transition-colors shadow-[0_12px_40px_rgba(0,0,0,0.35)]"
              />
            </div>
          </motion.div>
        </div>
      </section>

      <section className="pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredLinks.map((link, index) => {
              const card = (
                <motion.div
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`group relative rounded-2xl border bg-[#15151d] p-6 overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(0,0,0,0.3)] ${link.accent}`}
                >
                  <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="absolute -right-8 -top-8 w-24 h-24 rounded-full bg-white/5 blur-2xl" />

                  <div className="flex items-start justify-between gap-4 mb-6">
                    <div className="w-12 h-12 rounded-xl border border-white/10 bg-white/5 flex items-center justify-center text-current shadow-[0_0_24px_rgba(255,255,255,0.04)]">
                      {link.icon}
                    </div>
                    <span className="text-xs font-heading uppercase tracking-[0.28em] text-muted-foreground pt-2">
                      {link.count}
                    </span>
                  </div>

                  <h2 className="text-2xl font-display font-black text-white uppercase mb-3">{link.title}</h2>
                  <p className="text-sm text-muted-foreground font-sans leading-relaxed mb-8">
                    {link.description}
                  </p>
                  <div className="inline-flex items-center gap-2 font-heading font-bold uppercase tracking-wider text-sm text-current">
                    {link.action}
                    <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                  </div>
                </motion.div>
              );

              return (
                <Link key={link.title} href={link.href} className="block">
                  {card}
                </Link>
              );
            })}
          </div>

          {filteredLinks.length === 0 && (
            <div className="mt-10 rounded-2xl border border-border/50 bg-card/60 px-6 py-10 text-center text-muted-foreground font-sans">
              No support category matched your search.
            </div>
          )}

          <div className="mt-6 rounded-2xl border border-white/10 bg-[#111118] px-6 py-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-[0_12px_40px_rgba(0,0,0,0.25)]">
            <p className="text-sm text-muted-foreground font-sans">
              Can't find what you need? <span className="text-white font-semibold">Join our Discord and open a support ticket.</span>
            </p>
            <a
              href={discordUrl || "https://discord.gg/heronika"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-heading font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white hover:scale-[1.02] transition-transform whitespace-nowrap"
            >
              Join Discord
            </a>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}