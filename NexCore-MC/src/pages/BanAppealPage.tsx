import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import {
  Gavel, Loader2, XCircle, Send, Clock,
  CheckCircle, PartyPopper,
} from "lucide-react";
import { useEffect, useState } from "react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface StatusResult { found: boolean; status: string; submittedAt?: string; reviewNote?: string; adminNotes?: string; }
interface FormField {
  id: string; label: string; type: "text" | "textarea" | "select";
  placeholder: string; required: boolean; active: boolean; core?: boolean; options?: string[];
}


function StatusBadge({ status, ign, submittedAt, reviewNote }: { status: string; ign: string; submittedAt?: string; reviewNote?: string }) {
  const cfg = {
    pending:  {
      border: "border-amber-500/30", bar: "from-amber-500 to-yellow-400",
      icon: <Clock className="w-12 h-12 text-amber-400 mx-auto" />,
      badge: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Under Review",
      heading: "Appeal Under Review",
      body: "Your ban appeal is being reviewed by our staff team. We'll reach out via Discord once a decision is made.",
    },
    accepted: {
      border: "border-green-500/30", bar: "from-green-500 to-emerald-400",
      icon: <PartyPopper className="w-12 h-12 text-green-400 mx-auto" />,
      badge: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted",
      heading: "Appeal Accepted!",
      body: "Your appeal has been accepted and your ban has been lifted. Check your Discord for further information. Welcome back!",
    },
    rejected: {
      border: "border-red-500/30", bar: "from-red-600 to-red-400",
      icon: <XCircle className="w-12 h-12 text-red-400 mx-auto" />,
      badge: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected",
      heading: "Appeal Rejected",
      body: "After review, your appeal was not successful. If you believe this is a mistake, please contact a senior staff member on our Discord.",
    },
  }[status] ?? {
    border: "border-border/40", bar: "from-primary to-accent",
    icon: <Clock className="w-12 h-12 text-muted-foreground mx-auto" />,
    badge: "text-muted-foreground bg-white/5 border-border/30", label: status,
    heading: "Appeal Submitted", body: "Your appeal has been received.",
  };

  return (
    <div className={`bg-card border ${cfg.border} rounded-2xl overflow-hidden`}>
      <div className={`h-1 bg-gradient-to-r ${cfg.bar}`} />
      <div className="p-8 sm:p-10 text-center space-y-4">
        {cfg.icon}
        <div>
          <span className={`inline-block text-xs font-heading font-bold uppercase tracking-widest px-3 py-1 rounded-full border mb-3 ${cfg.badge}`}>
            {cfg.label}
          </span>
          <h2 className="font-display font-black text-white text-2xl uppercase">{cfg.heading}</h2>
          {submittedAt && (
            <p className="text-muted-foreground/50 text-xs font-sans mt-1">
              Submitted {new Date(submittedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
            </p>
          )}
        </div>
        <p className="text-muted-foreground font-sans text-sm max-w-md mx-auto">{cfg.body}</p>

        {reviewNote && (
          <div className="mt-4 p-4 rounded-xl bg-white/[0.04] border border-white/10 text-left max-w-md mx-auto shadow-sm">
            <p className="text-[11px] font-heading uppercase tracking-wider font-bold text-amber-400 mb-1">
              Review Note:
            </p>
            <p className="text-sm font-sans text-white/90 whitespace-pre-wrap leading-relaxed">
              {reviewNote}
            </p>
          </div>
        )}

        <p className="text-xs text-muted-foreground/40 font-sans pt-1">
          Appeal for: <span className="text-white/60 font-semibold">{ign}</span>
        </p>
      </div>
    </div>
  );
}


const inputCls = "w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60";


export default function BanAppealPage() {
  const { player } = usePlayerAuth();
  const [appealsOpen, setAppealsOpen] = useState<boolean | null>(null);
  const [myIgn, setMyIgn] = useState<string | null>(null);
  const [myStatus, setMyStatus] = useState<StatusResult | null>(null);
  const [pageReady, setPageReady] = useState(false);

  const [formConfig, setFormConfig] = useState<{ fields: FormField[] } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const currentUserIgn = player?.minecraftUsername || player?.username || null;

  const set = (id: string, v: string) => setAnswers(a => ({ ...a, [id]: v }));

  useEffect(() => {
    if (currentUserIgn) {
      setAnswers(a => a.minecraftUsername ? a : { ...a, minecraftUsername: currentUserIgn });
    }

    Promise.all([
      fetch(`${BASE}/api/ban-appeals/status`).then(r => r.json()).catch(() => ({ open: false })),
      fetch(`${BASE}/api/ban-appeals/form`).then(r => r.json()).catch(() => null),
      currentUserIgn
        ? fetch(`${BASE}/api/ban-appeals/check?username=${encodeURIComponent(currentUserIgn)}`).then(r => r.json()).catch(() => null)
        : Promise.resolve(null),
    ]).then(([status, config, checkData]) => {
      if (config?.fields) setFormConfig(config);
      setAppealsOpen(status.open ?? false);
      if (currentUserIgn && checkData?.found) {
        setMyIgn(currentUserIgn);
        setMyStatus(checkData);
      } else {
        setMyIgn(null);
        setMyStatus(null);
      }
      setPageReady(true);
    });
  }, [currentUserIgn]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const r = await fetch(`${BASE}/api/ban-appeals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(answers),
      });
      const d = await r.json();
      const ign = answers.minecraftUsername?.trim() || "";

      if (r.status === 409) {
        setError(d.error || "An active appeal for this Minecraft username already exists.");
        return;
      }
      setMyIgn(ign);
      setMyStatus({ found: true, status: "pending", submittedAt: new Date().toISOString() });
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  };

  const activeFields = formConfig?.fields.filter(f => f.active) ?? [];
  const renderField = (field: FormField) => {
    const val = answers[field.id] ?? "";
    const labelEl = (
      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">
        {field.label}
        {field.required ? <span className="text-red-400 ml-1">*</span> : <span className="text-muted-foreground/50 ml-1">(optional)</span>}
      </label>
    );
    if (field.type === "textarea") return (
      <div key={field.id}>{labelEl}
        <textarea required={field.required} value={val} onChange={e => set(field.id, e.target.value)}
          rows={4} placeholder={field.placeholder} className={`${inputCls} resize-none`} style={{ minHeight: "96px" }} />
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
        <input required={field.required} value={val} onChange={e => set(field.id, e.target.value)}
          placeholder={field.placeholder} className={inputCls} />
      </div>
    );
  };

  const pairableFields = activeFields.filter(f => f.type === "text");
  const textareaFields = activeFields.filter(f => f.type !== "text");
  const pairedRows: FormField[][] = [];
  for (let i = 0; i < pairableFields.length; i += 2) pairedRows.push(pairableFields.slice(i, i + 2));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="relative pt-32 pb-8 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-primary/30 bg-primary/10 mb-6">
            <Gavel className="w-4 h-4 text-primary" />
            <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">Ban Appeals</span>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-5xl md:text-6xl font-display font-black text-white uppercase mb-4">
            Appeal Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">Ban</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="text-muted-foreground font-heading text-lg">
            Believe your ban was unfair? Submit an appeal and our staff team will review it.
          </motion.p>
        </div>
      </section>

      <section className="py-12">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">

            {}
            {!pageReady && (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </motion.div>
            )}

            {}
            {pageReady && myIgn && myStatus && (
              <motion.div key="my-status" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <StatusBadge status={myStatus.status} ign={myIgn} submittedAt={myStatus.submittedAt} reviewNote={myStatus.reviewNote || myStatus.adminNotes} />
                {myStatus.status === "rejected" && (
                  <div className="mt-6 text-center">
                    <button
                      onClick={() => {
                        setMyStatus(null);
                        setMyIgn(null);
                        localStorage.removeItem(LS_KEY);
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all shadow-[0_0_20px_hsl(var(--primary)_/_0.3)]"
                    >
                      <Send className="w-4 h-4" />
                      Submit New Appeal
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {}
            {pageReady && !myIgn && (
              <motion.div key="no-appeal" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>

                {}
                {!appealsOpen && (
                  <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                    <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
                    <h2 className="font-display font-black text-white text-2xl uppercase mb-2">Appeals Closed</h2>
                    <p className="text-muted-foreground font-sans">Ban appeals are currently closed. Contact a staff member on Discord for assistance.</p>
                    <div className="mt-6">
                      <button onClick={() => setShowLookup(v => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-muted-foreground/60 hover:text-muted-foreground transition-colors">
                        <Search className="w-3 h-3" /> Already submitted? Check your status
                        {showLookup ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </div>
                    <AnimatePresence>
                      {showLookup && (
                        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                          <LookupBox />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {}
                {appealsOpen && (
                  <>
                    {formConfig ? (
                      <form onSubmit={handleSubmit} className="bg-card border border-border/40 rounded-2xl overflow-hidden">
                        <div className="h-1 bg-gradient-to-r from-primary to-accent" />
                        <div className="p-8 space-y-6">
                          {pairedRows.map((row, ri) => (
                            <div key={ri} className={`grid gap-5 ${row.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"}`}>
                              {row.map(renderField)}
                            </div>
                          ))}
                          {textareaFields.map(renderField)}

                          {error && (
                            <p className="text-red-400 text-sm font-sans bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">{error}</p>
                          )}

                          <button type="submit" disabled={loading}
                            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60 shadow-[0_0_20px_hsl(var(--primary)_/_0.3)]">
                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                            {loading ? "Submitting..." : "Submit Appeal"}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 animate-spin text-primary" />
                      </div>
                    )}

                    <div className="mt-4 text-center">
                      <button onClick={() => setShowLookup(v => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-heading uppercase tracking-wider text-muted-foreground/60 hover:text-muted-foreground transition-colors">
                        <Search className="w-3 h-3" /> Already submitted? Check your status
                        {showLookup ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                    </div>
                    <AnimatePresence>
                      {showLookup && (
                        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
                          <LookupBox />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                )}

              </motion.div>
            )}

          </AnimatePresence>
        </div>
      </section>

      <Footer />
    </div>
  );
}
