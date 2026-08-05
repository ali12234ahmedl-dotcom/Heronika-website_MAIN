import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Youtube, ExternalLink, Users, Star, Send, Loader2, AlertTriangle, CheckCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Partner {
  id: number;
  name: string;
  platform: string;
  channelUrl: string;
  subscriberCount: string;
  avatarUrl: string;
  description: string;
}

interface AppForm {
  name: string;
  discord: string;
  channelUrl: string;
  platform: string;
  subscriberCount: string;
  contentType: string;
  whyPartner: string;
  additionalInfo: string;
}

const EMPTY_FORM: AppForm = {
  name: "", discord: "", channelUrl: "", platform: "YouTube",
  subscriberCount: "", contentType: "", whyPartner: "", additionalInfo: "",
};

function getPlatformIcon(platform: string) {
  if (platform === "YouTube") return <Youtube className="w-4 h-4 text-red-500" />;
  return <Star className="w-4 h-4 text-primary" />;
}

export default function PartnersPage() {
  const { partnerAppsOpen } = useServerSettings();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<AppForm>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/partners`)
      .then(r => r.ok ? r.json() : [])
      .then(setPartners)
      .catch(() => setPartners([]))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE}/api/partners/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to submit");
      }
      setSubmitted(true);
      setShowForm(false);
      setForm(EMPTY_FORM);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="pt-20">
        {/* Hero */}
        <section className="relative py-20 overflow-hidden">
          <div className="absolute inset-0 z-0 opacity-[0.05]" style={{
            backgroundImage: "radial-gradient(circle, #ffffff 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }} />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full blur-[100px] z-0"
            style={{ background: "radial-gradient(ellipse, hsl(var(--primary) / 0.15) 0%, transparent 70%)" }} />
          <div className="relative z-10 max-w-4xl mx-auto px-4 text-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-6">
                <Star className="w-4 h-4 text-primary" />
                <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">Content Creators</span>
              </div>
              <h1 className="text-5xl md:text-6xl font-display font-black text-white mb-4 tracking-tight">
                PARTNERS &<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-secondary to-accent">YOUTUBERS</span>
              </h1>
              <p className="text-muted-foreground font-sans text-lg max-w-xl mx-auto">
                Meet our official content creators and community partners. They create amazing content for our community.
              </p>
            </motion.div>
          </div>
        </section>

        {/* Partner cards */}
        <section className="max-w-6xl mx-auto px-4 pb-16">
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : partners.length === 0 ? (
            <div className="text-center py-20">
              <Star className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground font-heading uppercase tracking-wider text-sm">No partners yet</p>
              <p className="text-muted-foreground/60 font-sans text-sm mt-1">Check back soon — more creators joining!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {partners.map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.07 }}
                  className="bg-card border border-border/40 rounded-2xl p-6 hover:border-primary/30 transition-all group"
                >
                  <div className="flex items-center gap-4 mb-4">
                    {p.avatarUrl ? (
                      <img src={p.avatarUrl} alt={p.name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-border/40 group-hover:border-primary/40 transition-colors" />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center">
                        <Star className="w-7 h-7 text-primary/60" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display font-bold text-white text-base uppercase tracking-wide truncate">{p.name}</h3>
                      <div className="flex items-center gap-1.5 mt-1">
                        {getPlatformIcon(p.platform)}
                        <span className="text-xs text-muted-foreground font-heading">{p.platform}</span>
                      </div>
                    </div>
                  </div>

                  {p.subscriberCount && (
                    <div className="flex items-center gap-1.5 mb-3">
                      <Users className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground font-heading">{p.subscriberCount} subscribers</span>
                    </div>
                  )}

                  {p.description && (
                    <p className="text-sm text-muted-foreground font-sans mb-4 leading-relaxed line-clamp-3">{p.description}</p>
                  )}

                  {p.channelUrl && (
                    <a href={p.channelUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-primary/30 bg-primary/10 text-primary text-sm font-heading font-semibold hover:bg-primary/20 transition-all">
                      <ExternalLink className="w-4 h-4" />
                      Visit Channel
                    </a>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </section>

        {/* Apply to Partner section */}
        <section className="max-w-2xl mx-auto px-4 pb-20">
          <div className="bg-card border border-border/40 rounded-2xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4">
              <Send className="w-5 h-5 text-primary" />
            </div>
            <h2 className="font-display font-black text-white text-xl uppercase tracking-wide mb-2">Want to Partner?</h2>
            <p className="text-muted-foreground font-sans text-sm mb-6">
              Are you a content creator interested in partnering with us? Fill out an application and our team will review it.
            </p>

            {submitted && (
              <div className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 font-heading text-sm mb-4">
                <CheckCircle className="w-4 h-4" /> Application submitted! We'll review it soon.
              </div>
            )}

            {!partnerAppsOpen ? (
              <div className="py-3 px-4 rounded-xl bg-muted/20 border border-border/40 text-muted-foreground font-heading text-sm">
                Partner applications are currently closed. Check back later!
              </div>
            ) : !showForm ? (
              <button onClick={() => setShowForm(true)}
                className="px-8 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all">
                Apply to Partner
              </button>
            ) : (
              <form onSubmit={handleSubmit} className="text-left space-y-4">
                {[
                  { key: "name", label: "Your Name / Channel Name", placeholder: "e.g. CoolMCPlayer", required: true },
                  { key: "discord", label: "Discord Username", placeholder: "e.g. username#0000", required: false },
                  { key: "channelUrl", label: "Channel / Profile URL", placeholder: "https://youtube.com/@...", required: true },
                  { key: "subscriberCount", label: "Subscriber / Follower Count", placeholder: "e.g. 10,000", required: false },
                  { key: "contentType", label: "Content Type", placeholder: "e.g. Minecraft Survival, PvP, Reviews", required: false },
                ].map(({ key, label, placeholder, required }) => (
                  <div key={key}>
                    <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">{label}</label>
                    <input
                      type="text" required={required} placeholder={placeholder}
                      value={(form as unknown as Record<string, string>)[key]}
                      onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                    />
                  </div>
                ))}

                <div>
                  <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Platform</label>
                  <select value={form.platform} onChange={e => setForm(f => ({ ...f, platform: e.target.value }))}
                    className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                    {["YouTube", "TikTok", "Twitch", "Instagram", "Twitter", "Other"].map(p => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Why do you want to partner?</label>
                  <textarea required value={form.whyPartner} onChange={e => setForm(f => ({ ...f, whyPartner: e.target.value }))}
                    rows={3} placeholder="Tell us about yourself and why you'd be a great partner..."
                    className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                </div>

                <div>
                  <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Additional Info (optional)</label>
                  <textarea value={form.additionalInfo} onChange={e => setForm(f => ({ ...f, additionalInfo: e.target.value }))}
                    rows={2} placeholder="Anything else you'd like us to know..."
                    className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                </div>

                {submitError && (
                  <p className="text-red-400 text-sm font-sans flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> {submitError}
                  </p>
                )}

                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowForm(false)}
                    className="flex-1 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:border-border hover:text-white transition-all">
                    Cancel
                  </button>
                  <button type="submit" disabled={submitting}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Submit
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
