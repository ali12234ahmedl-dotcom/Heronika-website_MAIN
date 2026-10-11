import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { AuthGateCard } from "@/components/AuthGateCard";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type SupportActionPageProps = {
  storageKey: string;
  /**
   * The API path this form submits to, e.g. "mute-appeals".
   *
   * Until this existed the page only ever wrote a draft to localStorage and
   * showed a tick, so mute appeals, reports, suggestions and feedback never
   * reached staff at all.
   */
  endpoint: string;
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  accentClass: string;
  icon: JSX.Element;
  /** Extra inputs this particular form needs on top of the shared ones. */
  extraFields?: FormField[];
};

type FormField = {
  id: string;
  label: string;
  type: "text" | "textarea" | "select";
  placeholder: string;
  required: boolean;
  active: boolean;
  core?: boolean;
  options?: string[];
};

type FormConfig = { fields: FormField[] };

const DEFAULT_FORM_CONFIG: FormConfig = {
  fields: [
    { id: "name", label: "Your name", type: "text", placeholder: "Enter your name", required: false, active: true, core: true },
    { id: "minecraftUsername", label: "Minecraft username", type: "text", placeholder: "Enter your Minecraft username", required: false, active: true, core: true },
    { id: "discordContact", label: "Discord contact", type: "text", placeholder: "Discord name or tag", required: false, active: true, core: true },
    { id: "reason", label: "Reason", type: "text", placeholder: "Short summary of the request", required: false, active: true, core: true },
    { id: "details", label: "Request details", type: "textarea", placeholder: "Explain what you need help with", required: false, active: true, core: true },
    { id: "evidence", label: "Proof or extra context", type: "textarea", placeholder: "Paste screenshots, clips, logs, or anything useful", required: false, active: true, core: true },
  ],
};

const EMPTY_FORM: Record<string, string> = DEFAULT_FORM_CONFIG.fields.reduce((acc, field) => {
  acc[field.id] = "";
  return acc;
}, {} as Record<string, string>);

export function SupportActionPage({
  storageKey,
  endpoint,
  eyebrow,
  title,
  highlight,
  description,
  accentClass,
  icon,
  extraFields,
}: SupportActionPageProps) {
  const { player } = usePlayerAuth();
  const [formConfig, setFormConfig] = useState<FormConfig | null>(null);
  const [form, setForm] = useState<Record<string, string>>(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (player) {
      setForm(prev => ({
        ...prev,
        name: prev.name || player.username,
        minecraftUsername: prev.minecraftUsername || player.minecraftUsername || player.username,
      }));
    }
  }, [player]);

  useEffect(() => {
    fetch(`${BASE}/api/support/form`)
      .then((response) => response.json())
      .then((config) => {
        if (config?.fields) setFormConfig(config);
      })
      .catch(() => {
        // Fall back to the built-in support form if the API is unavailable.
      });

    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setForm({ ...EMPTY_FORM, ...JSON.parse(saved) });
    } catch {
      // Ignore malformed draft data.
    }
  }, [storageKey]);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(form));
  }, [form, storageKey]);

  const update = (field: string, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending || !player) return;
    setError(null);
    setSending(true);
    try {
      const response = await fetch(`${BASE}/api/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${player.token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data?.error || "Could not send that. Please try again in a moment.");
        return;
      }
      setSubmitted(true);
      // The draft existed so nothing was lost before sending. Now that staff
      // have it, clear it so reopening the page does not look like it failed.
      setForm(EMPTY_FORM);
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // Private browsing - nothing to clear.
      }
    } catch {
      setError("Network error. Please check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const activeFields = [
    ...(formConfig ?? DEFAULT_FORM_CONFIG).fields,
    ...(extraFields ?? []),
  ].filter((field) => field.active);

  const renderField = (field: FormField) => {
    const value = form[field.id] ?? "";
    const label = (
      <label className="block text-xs font-heading uppercase tracking-wider text-muted-foreground mb-1.5">
        {field.label}
      </label>
    );

    if (field.type === "textarea") {
      return (
        <label key={field.id} className="grid gap-2 md:col-span-2">
          {label}
          <textarea
            value={value}
            onChange={(event) => update(field.id, event.target.value)}
            rows={field.id === "details" ? 5 : 4}
            className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none"
            placeholder={field.placeholder}
          />
        </label>
      );
    }

    if (field.type === "select") {
      return (
        <label key={field.id} className="grid gap-2 md:col-span-2">
          {label}
          <select
            value={value}
            onChange={(event) => update(field.id, event.target.value)}
            className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
          >
            <option value="">Select an option...</option>
            {(field.options ?? []).map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
      );
    }

    return (
      <label key={field.id} className="grid gap-2">
        {label}
        <input
          value={value}
          onChange={(event) => update(field.id, event.target.value)}
          className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
          placeholder={field.placeholder}
        />
      </label>
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden">
      <Navbar />

      <section className="relative pt-32 pb-14">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(168,85,247,0.12),_transparent_35%),radial-gradient(circle_at_80%_20%,_rgba(59,130,246,0.12),_transparent_25%)] pointer-events-none" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-white/5 mb-6">
            <span className={accentClass}>{icon}</span>
            <span className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">{eyebrow}</span>
          </motion.div>

          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }} className="text-5xl md:text-6xl font-display font-black text-white uppercase leading-[0.95]">
            {title} <span className="text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 via-purple-300 to-sky-300">{highlight}</span>
          </motion.h1>

          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="mt-6 text-muted-foreground font-sans text-base md:text-lg leading-relaxed max-w-2xl">
            {description}
          </motion.p>
        </div>
      </section>

      <section className="pb-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-6">
          {!player ? (
            <AuthGateCard
              title={`Sign In to Submit ${eyebrow}`}
              description={`You must be signed in to your account to submit a ${eyebrow} request. This ensures our support staff can process your request accurately.`}
              typeLabel={`${eyebrow} Form Locked`}
            />
          ) : (
            <motion.form onSubmit={handleSubmit} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="rounded-2xl border border-border/50 bg-card p-6 md:p-8 space-y-6">
              <div>
                <h2 className="font-display font-black text-white text-2xl uppercase mb-2">Request details</h2>
                <p className="text-sm text-muted-foreground font-sans">Use the same fields for every request. Staff can read the context faster when you keep it simple and complete.</p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {activeFields.map(renderField)}
              </div>

              {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                  <p className="text-sm text-red-200 font-sans leading-relaxed">{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-heading font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white hover:scale-[1.02] transition-transform disabled:opacity-60 disabled:hover:scale-100 disabled:cursor-not-allowed"
              >
                {sending ? "Sending…" : "Send to staff"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.form>
          )}

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="rounded-2xl border border-border/50 bg-card p-6 md:p-8">
            <h2 className="font-display font-black text-white text-2xl uppercase mb-4">Next step</h2>
            {submitted ? (
              <div className="flex items-start gap-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4 mb-6">
                <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                <p className="text-sm text-muted-foreground font-sans leading-relaxed">Sent to staff. They will review it and reply to you — you do not need to send it again.</p>
              </div>
            ) : (
              <p className="text-muted-foreground font-sans leading-relaxed mb-6">Fill out the form above and send it. Staff will see it straight away, and what you type is kept on this device until you do.</p>
            )}
            <div className="flex flex-col sm:flex-row gap-3">
              <Link href="/support" className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-heading font-bold uppercase tracking-wider text-sm border border-white/10 bg-white/5 text-white hover:bg-white/10 transition-colors">
                Back to support
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}