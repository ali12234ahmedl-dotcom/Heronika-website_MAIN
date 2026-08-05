import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

export function Announcements() {
  const { serverIp } = useServerSettings();
  const announcements = [
    {
      title: "🎮 LifeSteal Season 1 Launch!",
      desc: `We are thrilled to announce the launch of LifeSteal Season 1! Steal hearts, build alliances, and dominate. Join now at ${serverIp}`,
      date: "March 2025",
      color: "from-primary to-secondary",
      bgTint: "bg-primary/5",
      badgeColor: "bg-primary/20 text-primary border-primary/30"
    },
    {
      title: "🛏️ BedWars is Now LIVE!",
      desc: "BedWars has officially launched on our server! Jump into solo or team matches, protect your bed, and dominate the leaderboard. New ranks available in the store!",
      date: "March 2026",
      color: "from-secondary to-accent",
      bgTint: "bg-secondary/5",
      badgeColor: "bg-secondary/20 text-secondary border-secondary/30"
    },
    {
      title: "⚔️ Duels Arena In Development",
      desc: "Our custom 1v1 Duels arena is under construction. Expect multiple kit types, ELO ranking, and seasonal tournaments.",
      date: "Coming Soon",
      color: "from-gray-600 to-gray-400",
      bgTint: "bg-gray-900/10",
      badgeColor: "bg-gray-500/20 text-gray-300 border-gray-500/30"
    }
  ];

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
          {announcements.map((news, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className={`group relative bg-[#0a0a0a] ${news.bgTint} border border-white/5 rounded-2xl overflow-hidden hover:-translate-y-2 hover:shadow-[0_20px_40px_rgba(0,0,0,0.6)] transition-all duration-300 flex flex-col h-full min-h-[380px]`}
            >
              {/* Dramatic Gradient Top Section */}
              <div className={`h-3 w-full bg-gradient-to-r ${news.color}`} />
              <div className={`absolute top-0 left-0 w-full h-32 bg-gradient-to-b ${news.color} opacity-[0.03] pointer-events-none`} />

              <div className="p-8 flex flex-col h-full flex-grow">
                <div className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-heading font-bold uppercase tracking-wider mb-6 w-fit ${news.badgeColor}`}>
                  {news.date}
                </div>
                
                <h3 className="text-2xl font-display font-black text-white mb-4 leading-snug group-hover:text-primary transition-colors">
                  {news.title}
                </h3>
                
                <p className="text-muted-foreground font-sans leading-relaxed text-base flex-grow">
                  {news.desc}
                </p>

                <div className="mt-8 pt-6 border-t border-white/5">
                  <Link href="/announcements" className="inline-flex items-center gap-2 font-display font-bold text-sm text-white opacity-0 group-hover:opacity-100 group-hover:text-primary transition-all transform translate-y-2 group-hover:translate-y-0 uppercase tracking-widest cursor-pointer">
                    Read More <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}