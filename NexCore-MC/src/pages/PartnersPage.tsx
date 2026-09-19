import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Youtube, ExternalLink, Users, Star, Send, Loader2, AlertTriangle, CheckCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useServerSettings } from "@/contexts/ServerSettingsContext";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { AuthGateCard } from "@/components/AuthGateCard";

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

interface AppFormField {
  id: string; label: string; type: "text" | "textarea" | "select";
  placeholder: string; required: boolean; active: boolean; core?: boolean; options?: string[];
}

function getPlatformIcon(platform: string) {
  if (platform === "YouTube") return <Youtube className="w-4 h-4 text-red-500" />;
  return <Star className="w-4 h-4 text-primary" />;
}

export default function PartnersPage() {
  const { partnerAppsOpen } = useServerSettings();
  const { player } = usePlayerAuth();
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formConfig, setFormConfig] = useState<{ fields: AppFormField[] } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/api/partners`)
      .then(r => r.ok ? r.json() : [])
      .then(setPartners)
      .catch(() => setPartners([]))
      .finally(() => setLoading(false));
    fetch(`${BASE}/api/partners/applications/form`)
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.fields) setFormConfig(d); })
      .catch(() => null);
  }, []);

  const set = (id: string, v: string) => setAnswers(a => ({ ...a, [id]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitting(true);
    try {
      const payload: Record<string, string> = { ...answers };
      if (formConfig?.fields) {
        for (const field of formConfig.fields) {
          if (field.label && answers[field.id]) {
            payload[field.label] = answers[field.id];
          }
        }
      }
      const res = await fetch(`${BASE}/api/partners/applications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Failed to submit");
      }
      setSubmitted(true);
      setShowForm(false);
      setAnswers({});
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  };

  const activeFields = formConfig?.fields.filter(f => f.active) ?? [];
  const inputCls = "w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60";
  const renderField = (field: AppFormField) => {
    const val = answers[field.id] ?? "";
    const labelEl = (
      <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
        {field.label}
        {field.required ? <span className="text-red-400 ml-1">*</span> : <span className="text-muted-foreground/50 ml-1">(optional)</span>}
      </label>
    );
    if (field.type === "textarea") return (
      <div key={field.id}>{labelEl}
        <textarea required={field.required} value={val} onChange={e => set(field.id, e.target.value)}
          rows={3} placeholder={field.placeholder} className={`${inputCls} resize-none`} />
      </div>
    );
    if (field.type === "select") return (
      <div key={field.id}>{labelEl}
        <select required={field.required} value={val} onChange={e => set(field.id, e.target.value)} className={inputCls}>
          <option value="">Select an option...</option>
          {(field.options ?? []).map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>
    );
    return (
      <div key={field.id}>{labelEl}
        <input type="text" required={field.required} value={val} onChange={e => set(field.id, e.target.value)}
          placeholder={field.placeholder} className={inputCls} />
      </div>
    );
  };

  const pairableFields = activeFields.filter(f => f.type === "text");
  const textareaFields = activeFields.filter(f => f.type !== "text");
  const pairedRows: AppFormField[][] = [];
  for (let i = 0; i < pairableFields.length; i += 2) pairedRows.push(pairableFields.slice(i, i + 2));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />
      <main className="pt-20">
        {}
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

        {}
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

        {}
        <section id="apply" className="max-w-2xl mx-auto px-4 pb-20 scroll-mt-28">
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
            ) : !player ? (
              <AuthGateCard
                title="Sign In to Apply for Partnership"
                description="You must be signed in to your account to submit a partner application. This allows our team to contact you directly."
                typeLabel="Partner Application Locked"
              />
            ) : !showForm ? (
              <button onClick={() => setShowForm(true)}
                className="px-8 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all">
                Apply to Partner
              </button>
            ) : (
              <form onSubmit={handleSubmit} className="text-left space-y-4">
                {formConfig ? (
                  <>
                    {pairedRows.map((row, ri) => (
                      <div key={ri} className={`grid gap-4 ${row.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
                        {row.map(renderField)}
                      </div>
                    ))}
                    {textareaFields.map(renderField)}
                  </>
                ) : (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  </div>
                )}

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
