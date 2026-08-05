import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, Pin, Calendar, User, Shield, Crown, Wrench, Megaphone, Zap, Star } from "lucide-react";
import { useAnnouncements, type AnnouncementType } from "@/hooks/useAnnouncements";
import { useState } from "react";

const typeConfig: Record<AnnouncementType, { label: string; color: string; bg: string; border: string; icon: React.ReactNode }> = {
  announcement: {
    label: "Announcement",
    color: "text-primary",
    bg: "bg-primary/10",
    border: "border-primary/40",
    icon: <Megaphone className="w-4 h-4" />,
  },
  update: {
    label: "Update",
    color: "text-blue-400",
    bg: "bg-blue-400/10",
    border: "border-blue-400/40",
    icon: <Zap className="w-4 h-4" />,
  },
  maintenance: {
    label: "Maintenance",
    color: "text-yellow-400",
    bg: "bg-yellow-400/10",
    border: "border-yellow-400/40",
    icon: <Wrench className="w-4 h-4" />,
  },
  event: {
    label: "Event",
    color: "text-purple-400",
    bg: "bg-purple-400/10",
    border: "border-purple-400/40",
    icon: <Star className="w-4 h-4" />,
  },
};

const roleConfig: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  owner: { color: "text-yellow-400", bg: "bg-yellow-400/10 border-yellow-400/30", icon: <Crown className="w-3 h-3" /> },
  "co-owner": { color: "text-orange-400", bg: "bg-orange-400/10 border-orange-400/30", icon: <Crown className="w-3 h-3" /> },
  admin: { color: "text-primary", bg: "bg-primary/10 border-primary/30", icon: <Shield className="w-3 h-3" /> },
  staff: { color: "text-blue-400", bg: "bg-blue-400/10 border-blue-400/30", icon: <User className="w-3 h-3" /> },
};

const FILTERS = ["all", "announcement", "update", "maintenance", "event"] as const;

export default function AnnouncementsPage() {
  const { announcements, loading, error } = useAnnouncements();
  const [filter, setFilter] = useState<typeof FILTERS[number]>("all");

  const filtered = filter === "all" ? announcements : announcements.filter((a) => a.type === filter);
  const pinned = filtered.filter((a) => a.pinned);
  const regular = filtered.filter((a) => !a.pinned);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* Page Header */}
      <section className="relative pt-36 pb-12 overflow-hidden">
        <div className="absolute inset-0 bg-hex-pattern opacity-30 pointer-events-none" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-primary/10 blur-[100px] rounded-full pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-6"
          >
            <Bell className="w-4 h-4 text-primary" />
            <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">Server Updates</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-display font-black text-white uppercase mb-4"
          >
            Announce<span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">ments</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-muted-foreground font-heading text-lg max-w-xl mx-auto"
          >
            Stay up to date with server news, updates, scheduled maintenance, and events.
          </motion.p>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-wrap gap-2"
        >
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-full font-heading font-bold uppercase tracking-wider text-sm transition-all duration-200 border
                ${filter === f
                  ? "bg-gradient-to-r from-primary to-accent text-white border-transparent shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]"
                  : "border-border/50 text-muted-foreground hover:text-white hover:border-white/20 bg-card/50"
                }`}
            >
              {f === "all" ? "All" : typeConfig[f as AnnouncementType]?.label ?? f}
            </button>
          ))}
        </motion.div>
      </div>

      {/* Content */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground font-heading">Loading announcements...</p>
          </div>
        )}

        {error && (
          <div className="text-center py-24">
            <p className="text-red-400 font-heading">{error}</p>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="text-center py-24">
            <Bell className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground font-heading text-lg">No announcements yet.</p>
          </div>
        )}

        {!loading && !error && (
          <AnimatePresence>
            {pinned.length > 0 && (
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <Pin className="w-4 h-4 text-primary" />
                  <span className="text-primary font-heading font-bold uppercase tracking-wider text-sm">Pinned</span>
                </div>
                <div className="flex flex-col gap-4">
                  {pinned.map((a, i) => (
                    <AnnouncementCard key={a.id} announcement={a} index={i} />
                  ))}
                </div>
              </div>
            )}

            {regular.length > 0 && (
              <div className="flex flex-col gap-4">
                {regular.map((a, i) => (
                  <AnnouncementCard key={a.id} announcement={a} index={i + pinned.length} />
                ))}
              </div>
            )}
          </AnimatePresence>
        )}
      </section>

      <Footer />
    </div>
  );
}

function AnnouncementCard({ announcement: a, index }: { announcement: ReturnType<typeof useAnnouncements>["announcements"][number]; index: number }) {
  const type = typeConfig[a.type as AnnouncementType] ?? typeConfig.announcement;
  const role = roleConfig[a.authorRole] ?? roleConfig.staff;
  const date = new Date(a.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className={`group relative bg-card border border-border/50 rounded-2xl overflow-hidden transition-all duration-300 hover:border-white/10 hover:shadow-[0_0_30px_rgba(0,0,0,0.3)]
        ${a.pinned ? "border-primary/30 shadow-[0_0_20px_hsl(var(--primary)_/_0.08)]" : ""}`}
    >
      {/* Color-matched top bar */}
      <div className={`h-1 w-full bg-gradient-to-r ${
        a.type === "announcement" ? "from-primary to-accent" :
        a.type === "update" ? "from-blue-500 to-cyan-400" :
        a.type === "maintenance" ? "from-yellow-400 to-amber-500" :
        "from-purple-500 to-pink-500"
      }`} />

      <div className="p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            {/* Type badge */}
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-heading font-bold uppercase tracking-wider border ${type.bg} ${type.color} ${type.border}`}>
              {type.icon}
              {type.label}
            </span>
            {a.pinned && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-heading font-bold bg-primary/10 text-primary border border-primary/30">
                <Pin className="w-3 h-3" /> Pinned
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-sans">
            <Calendar className="w-3.5 h-3.5" />
            {date}
          </div>
        </div>

        <h3 className="text-xl md:text-2xl font-display font-bold text-white mb-3 group-hover:text-primary transition-colors duration-200">
          {a.title}
        </h3>

        <p className={`text-muted-foreground font-sans leading-relaxed text-sm ${!expanded && a.body.length > 280 ? "line-clamp-3" : ""}`}>
          {a.body}
        </p>

        {a.body.length > 280 && (
          <button
            onClick={() => setExpanded(!expanded)}
            className="mt-2 text-xs font-heading text-primary hover:text-accent transition-colors uppercase tracking-wider"
          >
            {expanded ? "Show Less ↑" : "Read More ↓"}
          </button>
        )}

        <div className="mt-5 pt-4 border-t border-border/30 flex items-center gap-2">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-heading font-bold border ${role.bg} ${role.color}`}>
            {role.icon}
            {a.authorRole.toUpperCase()}
          </div>
          <span className="text-white font-heading font-semibold text-sm">{a.authorName}</span>
        </div>
      </div>
    </motion.div>
  );
}
