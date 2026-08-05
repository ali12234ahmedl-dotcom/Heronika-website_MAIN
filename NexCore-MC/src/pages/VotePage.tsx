import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import { ExternalLink, Gift, Star, Zap, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useServerSettings } from "@/contexts/ServerSettingsContext";
import { useEffect, useState } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface VoteSite {
  id: number;
  name: string;
  url: string;
  icon: string;
  description: string;
  reward: string;
  cooldown: string;
  colorGradient: string;
  displayOrder: number;
}

const FALLBACK_SITES: VoteSite[] = [
  { id: 1, name: "Planet Minecraft", url: "https://www.planetminecraft.com", icon: "🌍", description: "Vote on Planet Minecraft and earn 2 Vote Keys + 500 Coins", reward: "2 Vote Keys + 500 Coins", cooldown: "Every 24 hours", colorGradient: "from-green-500 to-emerald-600", displayOrder: 1 },
  { id: 2, name: "Minecraft Servers", url: "https://minecraft-server-list.com", icon: "🗳️", description: "Vote on Minecraft Servers to help us grow and get bonus rewards", reward: "1 Vote Key + 250 Coins", cooldown: "Every 24 hours", colorGradient: "from-primary to-accent", displayOrder: 2 },
  { id: 3, name: "Top Minecraft Servers", url: "https://topminecraftservers.org", icon: "🏆", description: "Support us on Top Minecraft Servers for exclusive Vote Party rewards", reward: "1 Vote Key + Boost Token", cooldown: "Every 24 hours", colorGradient: "from-amber-500 to-yellow-600", displayOrder: 3 },
];

const voteRewards = [
  { icon: <Gift className="w-6 h-6" />, title: "Vote Keys", desc: "Open Vote Crates for exclusive cosmetics, boosters, and rare items." },
  { icon: <Star className="w-6 h-6" />, title: "Vote Party", desc: "Every 50 votes triggers a Vote Party — everyone online gets bonus rewards!" },
  { icon: <Zap className="w-6 h-6" />, title: "Coin Bonus", desc: "Coins help you buy items in the in-game shop. Voting is the best free way to earn them." },
];

export default function VotePage() {
  const { toast } = useToast();
  const { serverName } = useServerSettings();
  const [sites, setSites] = useState<VoteSite[]>(FALLBACK_SITES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/vote-sites`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (Array.isArray(d) && d.length > 0) setSites(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleVote = (site: string, url: string) => {
    toast({
      title: `Voting on ${site}`,
      description: "Opening vote page in a new tab. Thank you for supporting our server!",
    });
    window.open(url, "_blank", "noopener noreferrer");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="relative pt-32 pb-12 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-amber-500/5 to-transparent pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-amber-500/30 bg-amber-500/10 mb-6"
          >
            <Star className="w-4 h-4 text-amber-400" />
            <span className="text-amber-400 font-heading font-semibold uppercase tracking-wider text-sm">Vote For Us</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl md:text-7xl font-display font-black text-white uppercase mb-4"
          >
            Support <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
              {serverName}
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-muted-foreground font-heading text-xl max-w-2xl mx-auto mb-6"
          >
            Voting is 100% free and helps us reach more players. You get rewarded every time!
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
          </motion.div>
        </div>
      </section>

      <section className="py-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
            {voteRewards.map((reward, i) => (
              <motion.div
                key={reward.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-card border border-border/40 rounded-2xl p-6 text-center"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/20 text-primary flex items-center justify-center mx-auto mb-4">
                  {reward.icon}
                </div>
                <h3 className="text-lg font-display font-bold text-white mb-2">{reward.title}</h3>
                <p className="text-muted-foreground text-sm font-sans">{reward.desc}</p>
              </motion.div>
            ))}
          </div>

          <h2 className="text-2xl font-display font-bold text-white uppercase text-center mb-8">
            Vote on These Sites
          </h2>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-6">
              {sites.map((site, i) => (
                <motion.div
                  key={site.id}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className={`relative bg-card border border-border/40 rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center gap-6 overflow-hidden`}
                >
                  <div className={`absolute inset-0 bg-gradient-to-r ${site.colorGradient} opacity-5 pointer-events-none`} />
                  <div className="text-5xl">{site.icon}</div>
                  <div className="flex-1">
                    <h3 className="text-2xl font-display font-bold text-white mb-1">{site.name}</h3>
                    <p className="text-muted-foreground text-sm font-sans mb-3">{site.description}</p>
                    <div className="flex flex-wrap gap-3">
                      <span className="flex items-center gap-1.5 text-xs font-heading font-bold uppercase tracking-wider text-primary bg-primary/10 border border-primary/30 px-3 py-1 rounded-full">
                        <Gift className="w-3 h-3" /> {site.reward}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-muted-foreground bg-muted/20 border border-border/30 px-3 py-1 rounded-full">
                        ⏰ {site.cooldown}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleVote(site.name, site.url)}
                    className={`shrink-0 flex items-center gap-2 px-6 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r ${site.colorGradient} text-white hover:scale-105 hover:shadow-lg transition-all duration-300`}
                  >
                    Vote Now <ExternalLink className="w-4 h-4" />
                  </button>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="py-16" />
      <Footer />
    </div>
  );
}
