import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useAnnouncements, type AnnouncementType } from "@/hooks/useAnnouncements";

const typeStyles: Record<AnnouncementType, { color: string; bgTint: string; badgeColor: string }> = {
  announcement: {
    color: "from-primary to-secondary",
    bgTint: "bg-primary/5",
    badgeColor: "bg-primary/20 text-primary border-primary/30",
  },
  update: {
    color: "from-blue-500 to-cyan-500",
    bgTint: "bg-blue-500/5",
    badgeColor: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  },
  maintenance: {
    color: "from-yellow-500 to-amber-500",
    bgTint: "bg-yellow-500/5",
    badgeColor: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
  },
  event: {
    color: "from-purple-500 to-pink-500",
    bgTint: "bg-purple-500/5",
    badgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  },
};

export function Announcements() {
  const { announcements, loading } = useAnnouncements();

  if (!loading && announcements.length === 0) {
    return null;
  }

  const displayAnnouncements = [...announcements]
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    .slice(0, 3);

  if (displayAnnouncements.length === 0) {
    return null;
  }

  return (
    <section className="py-32 relative bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-20">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-5xl md:text-6xl font-display font-black text-white mb-6 uppercase tracking-tight"
          >
            Server <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">News</span>
          </motion.h2>
          <div className="h-1 w-24 bg-gradient-to-r from-primary to-accent mx-auto rounded-full mb-6" />
          <p className="text-lg text-muted-foreground font-sans max-w-xl mx-auto">
            Stay up to date with the latest developments and announcements.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {displayAnnouncements.map((news, i) => {
            const style = typeStyles[news.type] || typeStyles.announcement;
            const formattedDate = news.createdAt
              ? new Date(news.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })
              : "Recent";

            return (
              <motion.div
                key={news.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className={`group relative bg-[#0a0a0a] ${style.bgTint} border border-white/5 rounded-2xl overflow-hidden hover:-translate-y-2 hover:shadow-[0_20px_40px_rgba(0,0,0,0.6)] transition-all duration-300 flex flex-col h-full min-h-[380px]`}
              >
                <div className={`h-3 w-full bg-gradient-to-r ${style.color}`} />
                <div className={`absolute top-0 left-0 w-full h-32 bg-gradient-to-b ${style.color} opacity-[0.03] pointer-events-none`} />

                <div className="p-8 flex flex-col h-full flex-grow">
                  <div className="flex items-center justify-between gap-2 mb-6">
                    <div className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-heading font-bold uppercase tracking-wider ${style.badgeColor}`}>
                      {formattedDate}
                    </div>
                    {news.pinned && (
                      <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        Pinned
                      </span>
                    )}
                  </div>
                  
                  <h3 className="text-2xl font-display font-black text-white mb-4 leading-snug group-hover:text-primary transition-colors line-clamp-2">
                    {news.title}
                  </h3>
                  
                  <p className="text-muted-foreground font-sans leading-relaxed text-base flex-grow line-clamp-4">
                    {news.body}
                  </p>

                  <div className="mt-8 pt-6 border-t border-white/5">
                    <Link href="/announcements" className="inline-flex items-center gap-2 font-display font-bold text-sm text-white opacity-0 group-hover:opacity-100 group-hover:text-primary transition-all transform translate-y-2 group-hover:translate-y-0 uppercase tracking-widest cursor-pointer">
                      Read More <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}