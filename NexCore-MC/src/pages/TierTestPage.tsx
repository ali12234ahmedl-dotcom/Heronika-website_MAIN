import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import { Trophy, Search, Medal, X, Camera, User, Crown, Shield } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface TierRow {
  id: number;
  ign: string;
  tier: string;
  tester: string;
  photo: string | null;
  createdAt: number;
}

const TIER_ORDER = ["S+", "S", "A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F"];
const TIER_RANK: Record<string, number> = Object.fromEntries(TIER_ORDER.map((t, i) => [t, i]));

const FILTERS = ["All", "S", "A", "B", "C", "D"] as const;

const TIER_STYLES: Record<string, { text: string; bg: string }> = {
  "S+": { text: "text-purple-300", bg: "bg-purple-500/15 border-purple-500/40" },
  "S": { text: "text-yellow-300", bg: "bg-yellow-500/15 border-yellow-500/40" },
  "A+": { text: "text-amber-200", bg: "bg-amber-500/15 border-amber-500/40" },
  "A": { text: "text-red-300", bg: "bg-red-500/15 border-red-500/40" },
  "A-": { text: "text-blue-200", bg: "bg-blue-500/15 border-blue-500/40" },
  "B+": { text: "text-lime-300", bg: "bg-lime-500/15 border-lime-500/40" },
  "B": { text: "text-orange-300", bg: "bg-orange-500/15 border-orange-500/40" },
  "B-": { text: "text-orange-200", bg: "bg-orange-700/15 border-orange-700/40" },
  "C+": { text: "text-pink-300", bg: "bg-pink-500/15 border-pink-500/40" },
  "C": { text: "text-purple-300", bg: "bg-purple-500/15 border-purple-500/40" },
  "C-": { text: "text-fuchsia-200", bg: "bg-fuchsia-500/15 border-fuchsia-500/40" },
};

function tierStyle(tier: string) {
  return TIER_STYLES[tier] ?? { text: "text-gray-300", bg: "bg-gray-500/15 border-gray-500/40" };
}

function photoSrc(p: TierRow) {
  if (!p.photo) return null;
  return p.photo.startsWith("data:") ? p.photo : `${BASE}/tier-test/${p.photo}`;
}

function initial(p: TierRow) {
  return (p.ign || "?").charAt(0).toUpperCase();
}

function TierBadge({ tier }: { tier: string }) {
  const s = tierStyle(tier);
  return (
    <span className={`inline-flex items-center px-3 py-0.5 rounded-full border text-xs font-heading font-bold uppercase tracking-wider ${s.bg} ${s.text}`}>
      Tier {tier}
    </span>
  );
}

function Avatar({ p, className }: { p: TierRow; className: string }) {
  const customPhotoSrc = photoSrc(p);
  const [failed, setFailed] = useState(false);
  
  if (failed && !customPhotoSrc) {
    return (
      <span className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-white font-black ${className}`}>
        {initial(p)}
      </span>
    );
  }
  
  const src = customPhotoSrc || `https://mc-heads.net/avatar/${encodeURIComponent(p.ign)}`;
  
  return (
    <img
      src={src}
      alt={p.ign}
      className={`rounded-full object-cover border-2 border-primary/60 ${className}`}
      onError={() => setFailed(true)}
    />
  );
}

function medal(idx: number) {
  if (idx === 0) return "🥇";
  if (idx === 1) return "🥈";
  return "🥉";
}

export default function TierTestPage() {
  const [rows, setRows] = useState<TierRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [showCert, setShowCert] = useState<TierRow | null>(null);
  const [shotHint, setShotHint] = useState(false);

  const load = useMemo(() => {
    return () => {
      fetch(`${BASE}/api/tier-tests`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => setRows(Array.isArray(d) ? d : []))
        .catch(() => setRows([]))
        .finally(() => setLoading(false));
    };
  }, []);

  useEffect(load, [load]);

  const sorted = useMemo(
    () =>
      [...rows]
        .filter((r) => r.ign && r.tier)
        .sort(
          (a, b) =>
            (TIER_RANK[a.tier] ?? 99) - (TIER_RANK[b.tier] ?? 99) ||
            (a.createdAt || 0) - (b.createdAt || 0)
        ),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((p) => {
      const tierOk =
        filter === "All" ||
        (filter === "S" ? p.tier === "S" || p.tier === "S+" : p.tier.startsWith(filter));
      const searchOk = !q || p.ign.toLowerCase().includes(q);
      return tierOk && searchOk;
    });
  }, [sorted, filter, search]);

  const top3 = sorted.slice(0, 3);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {}
      <section className="relative pt-36 pb-12 overflow-hidden">
        <div className="absolute inset-0 bg-hex-pattern opacity-30 pointer-events-none" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-primary/10 blur-[100px] rounded-full pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-6"
          >
            <Trophy className="w-4 h-4 text-primary" />
            <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">Ranked Gameplay</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-5xl md:text-7xl font-display font-black text-white uppercase mb-4"
          >
            Tier <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">Tests</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-muted-foreground font-heading text-lg max-w-xl mx-auto"
          >
            Official ranking board — skill levels proven in-game by our team.
          </motion.p>
        </div>
      </section>

      {}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 mb-10">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by IGN..."
              className="w-full bg-card border border-border/50 rounded-xl pl-10 pr-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
            />
          </div>
          <div className="flex flex-wrap gap-2">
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
                {f}
              </button>
            ))}
          </div>
        </motion.div>
      </div>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-24 space-y-10">
        {loading && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground font-heading">Loading leaderboard...</p>
          </div>
        )}

        {!loading && sorted.length === 0 && (
          <div className="text-center py-24">
            <Trophy className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <p className="text-muted-foreground font-heading text-lg">No tier tests yet.</p>
          </div>
        )}

        {!loading && sorted.length > 0 && (
          <>
            {}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="flex items-center gap-3 mb-5">
                <Medal className="w-5 h-5 text-secondary" />
                <h2 className="font-display font-black text-2xl text-white uppercase tracking-wider">Elite Performers</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {top3.map((p, i) => (
                  <button
                    key={p.id}
                    onClick={() => setShowCert(p)}
                    className="group text-left bg-card border border-border/50 rounded-2xl p-6 hover:border-primary/40 hover:-translate-y-1 transition-all duration-200 text-center"
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-3xl">{medal(i)}</span>
                      <span className="text-sm font-heading font-bold text-muted-foreground">#{i + 1}</span>
                    </span>
                    <div className="flex justify-center my-4">
                      <Avatar p={p} className="w-24 h-24 text-3xl" />
                    </div>
                    <h3 className="font-display font-black text-xl text-white">{p.ign}</h3>
                    <div className="mt-2"><TierBadge tier={p.tier} /></div>
                    <p className="mt-3 text-xs text-muted-foreground font-heading uppercase tracking-wider flex items-center justify-center gap-1">
                      <User className="w-3 h-3" /> {p.tester}
                    </p>
                  </button>
                ))}
              </div>
            </motion.div>

            {}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <div className="flex items-center gap-3 mb-5">
                <Trophy className="w-5 h-5 text-primary" />
                <h2 className="font-display font-black text-2xl text-white uppercase tracking-wider">Full Leaderboard</h2>
                <span className="ml-auto text-sm text-muted-foreground font-heading">{sorted.length} players</span>
              </div>

              <div className="bg-card border border-border/50 rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left min-w-[560px]">
                    <thead className="bg-muted/20 text-[11px] sm:text-xs uppercase text-muted-foreground font-heading">
                      <tr>
                        <th className="p-4">Rank</th>
                        <th className="p-4">IGN</th>
                        <th className="p-4 hidden sm:table-cell">Tested By</th>
                        <th className="p-4">Tier</th>
                        <th className="p-4 text-center">Cert</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {filtered.map((p) => {
                        const rank = sorted.findIndex((x) => x.id === p.id) + 1;
                        return (
                          <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                            <td className="p-4">
                              <span className="inline-block text-xs font-heading font-bold px-3 py-1 rounded-full bg-background border border-border/50 text-muted-foreground">
                                #{rank}
                              </span>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <Avatar p={p} className="w-9 h-9 text-sm" />
                                <span className="font-sans text-white font-medium">{p.ign}</span>
                              </div>
                            </td>
                            <td className="p-4 hidden sm:table-cell text-muted-foreground font-sans text-sm">{p.tester}</td>
                            <td className="p-4"><TierBadge tier={p.tier} /></td>
                            <td className="p-4 text-center">
                              <button
                                onClick={() => setShowCert(p)}
                                title="View certificate"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-heading font-bold uppercase tracking-wider text-primary border border-primary/40 bg-primary/10 hover:bg-primary/20 transition-all"
                              >
                                <Trophy className="w-3.5 h-3.5" /> Cert
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-muted-foreground font-sans">
                            No players match your search.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </section>

      {}
      <AnimatePresence>
        {showCert && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={() => setShowCert(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-card border border-primary/40 rounded-3xl p-8 md:p-10 max-w-md w-full text-center relative overflow-hidden"
            >
              <div className="absolute top-2 right-2">
                <button onClick={() => setShowCert(null)} className="p-2 text-muted-foreground hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-heading font-bold uppercase tracking-widest bg-muted/50 border border-border/50 text-muted-foreground">
                  <Shield className="w-3 h-3 text-primary" /> HERONIKA · Official
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-heading font-bold uppercase tracking-widest bg-green-500/10 border border-green-500/40 text-green-400">
                  <Crown className="w-3 h-3" /> Verified
                </span>
              </div>

              <div className="flex justify-center my-5">
                <Avatar p={showCert} className="w-28 h-28 text-4xl border-4 border-primary/60" />
              </div>

              <h3 className="text-4xl font-display font-black text-white">{showCert.ign}</h3>
              <div className="mt-4 inline-block">
                <TierBadge tier={showCert.tier} />
              </div>
              <p className="mt-3 text-muted-foreground font-heading text-sm">
                Global Rank <span className="text-white font-bold">#{sorted.findIndex((x) => x.id === showCert.id) + 1}</span>
              </p>
              <p className="mt-1 text-muted-foreground font-sans text-sm">Tested by {showCert.tester}</p>

              <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
                <button
                  onClick={() => setShotHint(true)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-heading font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all"
                >
                  <Camera className="w-4 h-4" /> Screenshot
                </button>
                <button
                  onClick={() => setShowCert(null)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-heading font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white hover:border-white/20 transition-all"
                >
                  Close
                </button>
              </div>

              {shotHint && (
                <p className="mt-4 text-xs text-muted-foreground font-sans">
                  📸 Press <span className="text-white">PrtSc</span> (or a screenshot app) to capture your certificate.
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
}