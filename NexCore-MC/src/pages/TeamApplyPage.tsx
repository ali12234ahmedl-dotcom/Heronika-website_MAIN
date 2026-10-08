import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Hammer, Code2, Loader2, CheckCircle, XCircle, Send,
  Clock, PartyPopper,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { AuthGateCard } from "@/components/AuthGateCard";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export type TeamKind = "staff" | "builder" | "developer";

const TEAM_META: Record<TeamKind, {
  endpoint: string;
  lsKey: string;
  badge: string;
  heading: string;
  gradient: string;
  tagline: string;
  icon: ReactNode;
  team: string;
  teamTag: string;
}> = {
  staff: {
    endpoint: "staff-applications",
    lsKey: "nexcore_staff_ign",
    badge: "Staff Applications",
    heading: "Join the Team",
    gradient: "from-primary to-accent",
    tagline: "Help us keep the server fun, fair, and running smoothly. We review all applications carefully.",
    icon: <Shield className="w-4 h-4 text-primary" />,
    team: "staff team",
    teamTag: "Staff",
  },
  builder: {
    endpoint: "builder-applications",
    lsKey: "nexcore_builder_ign",
    badge: "Builder Applications",
    heading: "Join the Build Team",
    gradient: "from-primary to-accent",
    tagline: "Shape our worlds! If you love building, we want to hear from you. We review all applications carefully.",
    icon: <Hammer className="w-4 h-4 text-primary" />,
    team: "build team",
    teamTag: "Builder",
  },
  developer: {
    endpoint: "developer-applications",
    lsKey: "nexcore_developer_ign",
    badge: "Developer Applications",
    heading: "Join the Dev Team",
    gradient: "from-primary to-accent",
    tagline: "Code with us! If you know your way around plugins and servers, apply below.",
    icon: <Code2 className="w-4 h-4 text-primary" />,
    team: "development team",
    teamTag: "Developer",
  },
};

interface FormField {
  id: string; label: string; type: "text" | "textarea" | "select";
  placeholder: string; required: boolean; active: boolean; core?: boolean; options?: string[];
}
interface FormConfig { fields: FormField[]; }
interface StatusResult {
  found: boolean;
  status: string;
  submittedAt?: string;
  reviewNote?: string;
  adminNotes?: string;
  inCooldown?: boolean;
  cooldownRemainingDays?: number;
  canReapply?: boolean;
}


function StatusBadge({ status, ign, submittedAt, reviewNote, meta, cooldownRemainingDays }: {
  status: string;
  ign: string;
  submittedAt?: string;
  reviewNote?: string;
  meta: (typeof TEAM_META)["staff"];
  cooldownRemainingDays?: number;
}) {
  const cfg = {
    pending:  {
      border: "border-amber-500/30", bar: "from-amber-500 to-yellow-400",
      icon: <Clock className="w-12 h-12 text-amber-400 mx-auto" />,
      badge: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Under Review",
      heading: "Application Under Review",
      body: `Your application is being reviewed by our ${meta.team}. We'll reach out on Discord once a decision has been made.`,
    },
    accepted: {
      border: "border-green-500/30", bar: "from-green-500 to-emerald-400",
      icon: <PartyPopper className="w-12 h-12 text-green-400 mx-auto" />,
      badge: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted",
      heading: "Congratulations!",
      body: `You've been accepted to the ${meta.team}! Check your Discord for the next steps and onboarding instructions.`,
    },
    rejected: {
      border: "border-red-500/30", bar: "from-red-600 to-red-400",
      icon: <XCircle className="w-12 h-12 text-red-400 mx-auto" />,
      badge: "text-red-400 bg-red-500/10 border-red-500/30", label: "Not Selected",
      heading: "Not Selected",
      body: "Thank you for applying. Unfortunately your application was not selected. All staff, builder, and developer applications have a mandatory 10-day cooldown period.",
    },
  }[status] ?? {
    border: "border-border/40", bar: "from-primary to-accent",
    icon: <Clock className="w-12 h-12 text-muted-foreground mx-auto" />,
    badge: "text-muted-foreground bg-white/5 border-border/30", label: status,
    heading: "Application Submitted", body: "Your application has been received.",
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
            <p className="text-[11px] font-heading uppercase tracking-wider font-bold text-amber-400 mb-1 flex items-center gap-1.5">
              <span>Review Note:</span>
            </p>
            <p className="text-sm font-sans text-white/90 whitespace-pre-wrap leading-relaxed">
              {reviewNote}
            </p>
          </div>
        )}

        {status === "rejected" && cooldownRemainingDays !== undefined && cooldownRemainingDays > 0 && (
          <div className="mt-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-left max-w-md mx-auto">
            <p className="text-xs font-heading uppercase tracking-wider font-bold text-amber-400 mb-1 flex items-center gap-1.5">
              <Clock className="w-4 h-4 shrink-0" />
              <span>10-Day Application Cooldown Active</span>
            </p>
            <p className="text-xs font-sans text-amber-200/90 leading-relaxed">
              You must wait 10 days between application submissions. You will be able to re-apply in <span className="font-bold text-white">{cooldownRemainingDays} day(s)</span>.
            </p>
          </div>
        )}

        <p className="text-xs text-muted-foreground/40 font-sans pt-1">
          Application for: <span className="text-white/60 font-semibold">{ign}</span>
        </p>
      </div>
    </div>
  );
}


export default function TeamApplyPage({ kind }: { kind: TeamKind }) {
  const meta = TEAM_META[kind];
  const { player } = usePlayerAuth();
  const [appsOpen, setAppsOpen] = useState<boolean | null>(null);
  const [formConfig, setFormConfig] = useState<FormConfig | null>(null);
  
  const [myIgn, setMyIgn] = useState<string | null>(null);
  const [myStatus, setMyStatus] = useState<StatusResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [pageReady, setPageReady] = useState(false);

  const currentUserIgn = player?.minecraftUsername || player?.username || null;
  const currentUserToken = player?.token || null;

  useEffect(() => {
    if (currentUserIgn) {
      setAnswers(a => a.minecraftUsername ? a : { ...a, minecraftUsername: currentUserIgn });
    }

    Promise.all([
      fetch(`${BASE}/api/${meta.endpoint}/status`).then(r => r.json()).catch(() => ({ open: false })),
      fetch(`${BASE}/api/${meta.endpoint}/form`).then(r => r.json()).catch(() => null),
      currentUserIgn
        ? fetch(`${BASE}/api/${meta.endpoint}/check?username=${encodeURIComponent(currentUserIgn)}`, currentUserToken ? { headers: { Authorization: `Bearer ${currentUserToken}` } } : undefined).then(r => r.json()).catch(() => null)
        : Promise.resolve(null),
    ]).then(([status, config, checkData]) => {
      if (config?.fields) setFormConfig(config);
      setAppsOpen(status.open ?? false);
      if (currentUserIgn && checkData?.found) {
        setMyIgn(currentUserIgn);
        setMyStatus(checkData);
      } else {
        setMyIgn(null);
        setMyStatus(null);
      }
      setPageReady(true);
    });
  }, [meta.endpoint, currentUserIgn, currentUserToken]);

  const set = (id: string, v: string) => setAnswers(a => ({ ...a, [id]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError("");
    try {
      const payload: Record<string, string> = { ...answers };
      if (formConfig?.fields) {
        for (const field of formConfig.fields) {
          if (field.label && answers[field.id]) {
            payload[field.label] = answers[field.id];
          }
        }
      }
      const r = await fetch(`${BASE}/api/${meta.endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(currentUserToken ? { Authorization: `Bearer ${currentUserToken}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      const ign = answers.minecraftUsername?.trim() || "";

      if (r.status === 409 || r.status === 429) {
        setError(d.error || "Application submission is currently unavailable.");
        return;
      }
      if (!r.ok) { setError(d.error || "Failed to submit."); return; }

      
      setMyIgn(ign);
      setMyStatus({ found: true, status: "pending", submittedAt: new Date().toISOString() });
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  };

  const activeFields = formConfig?.fields.filter(f => f.active) ?? [];
  const inputCls = "w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60";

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
            {meta.icon}
            <span className="text-primary font-heading font-semibold uppercase tracking-wider text-sm">{meta.badge}</span>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
            className="text-5xl md:text-6xl font-display font-black text-white uppercase mb-4">
            {meta.heading.split(" ").slice(0, -1).join(" ")} <span className={`text-transparent bg-clip-text bg-gradient-to-r ${meta.gradient}`}>{meta.heading.split(" ").slice(-1)}</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
            className="text-muted-foreground font-heading text-lg">
            {meta.tagline}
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
                <StatusBadge
                  status={myStatus.status}
                  ign={myIgn}
                  submittedAt={myStatus.submittedAt}
                  reviewNote={myStatus.reviewNote || myStatus.adminNotes}
                  meta={meta}
                  cooldownRemainingDays={myStatus.cooldownRemainingDays}
                />

                {myStatus.status === "rejected" && (
                  <div className="mt-6 text-center">
                    {myStatus.inCooldown || (myStatus.cooldownRemainingDays !== undefined && myStatus.cooldownRemainingDays > 0) ? (
                      <button
                        disabled
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-white/5 border border-white/10 text-muted-foreground cursor-not-allowed opacity-70"
                      >
                        <Clock className="w-4 h-4" />
                        Cooldown Active ({myStatus.cooldownRemainingDays ?? 10}d remaining)
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setMyStatus(null);
                          setMyIgn(null);
                          localStorage.removeItem(meta.lsKey);
                        }}
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all shadow-[0_0_20px_hsl(var(--primary)_/_0.3)]"
                      >
                        <Send className="w-4 h-4" />
                        Submit New Application
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            )}

            {}
            {pageReady && !myIgn && (
              <motion.div key="no-app" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>

                {}
                {!appsOpen && (
                  <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                    <XCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
                    <h2 className="font-display font-black text-white text-2xl uppercase mb-2">Applications Closed</h2>
                    <p className="text-muted-foreground font-sans">{meta.teamTag} applications are currently closed. Check back later or follow our Discord for updates.</p>
                  </div>
                )}

                {appsOpen && (
                  <>
                    {!player ? (
                      <AuthGateCard
                        title={`Sign In to Apply for ${meta.teamTag}`}
                        description={`You must be logged in to your account to submit a ${meta.teamTag} application. This allows us to track your status and notify you on decision.`}
                        typeLabel={`${meta.teamTag} Application Locked`}
                      />
                    ) : formConfig ? (
                      <form onSubmit={handleSubmit}
                        className="bg-card border border-border/40 rounded-2xl overflow-hidden">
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
                            {loading ? "Submitting..." : "Submit Application"}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex justify-center py-20">
                        <Loader2 className="w-8 h-8 animate-spin text-primary" />
                      </div>
                    )}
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
