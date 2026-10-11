import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import { Link2, CheckCircle2, ShieldCheck, Unlink, AlertTriangle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { AuthGateCard } from "@/components/AuthGateCard";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

type Verdict = { allowed: boolean; reason: string; waitUntil?: number | null };

type LinkStatus = {
  linked: boolean;
  minecraft: { uuid: string; name: string } | null;
  discordLinked: boolean;
  punishment: { muted: boolean; banned: boolean } | null;
  appeal: Verdict;
  staff: Verdict;
  media: Verdict;
};

/**
 * heronika.com/link
 *
 * Proves that the person holding this website account also holds the
 * Minecraft account they claim. The proof is a short code: /link in game
 * prints one, and only somebody logged into that Minecraft account can see
 * it, so typing it back here is the proof.
 *
 * Unlinking goes the other way round and needs an emailed code, because the
 * link is what lets a punished player appeal. One borrowed session should
 * not be able to throw that away.
 */
export default function LinkPage() {
  const { player } = usePlayerAuth();
  const [status, setStatus] = useState<LinkStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // Unlink is a two-step: ask for an email code, then confirm it.
  const [unlinking, setUnlinking] = useState(false);
  const [emailCode, setEmailCode] = useState("");
  const [emailSent, setEmailSent] = useState(false);

  const authHeaders = useCallback(
    () => ({
      "Content-Type": "application/json",
      ...(player?.token ? { Authorization: `Bearer ${player.token}` } : {}),
    }),
    [player],
  );

  const refresh = useCallback(async () => {
    if (!player) {
      setLoading(false);
      return;
    }
    try {
      const r = await fetch(`${BASE}/api/link/me`, { headers: authHeaders() });
      if (r.ok) setStatus(await r.json());
    } catch {
      // Leave the last known state on screen rather than blanking the page.
    } finally {
      setLoading(false);
    }
  }, [player, authHeaders]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const claim = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const r = await fetch(`${BASE}/api/link/claim`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ code: code.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d?.error || "Could not link that code.");
        return;
      }
      setCode("");
      setDone(`Linked to ${d?.minecraft?.name ?? "your Minecraft account"}.`);
      await refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const sendUnlinkCode = async () => {
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const r = await fetch(`${BASE}/api/link/unlink/send-code`, { method: "POST", headers: authHeaders() });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d?.error || "Could not send the code.");
        return;
      }
      setEmailSent(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const confirmUnlink = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const r = await fetch(`${BASE}/api/link/unlink/confirm`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ code: emailCode.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d?.error || "Could not unlink.");
        return;
      }
      setUnlinking(false);
      setEmailSent(false);
      setEmailCode("");
      setDone("Your Minecraft account has been unlinked.");
      await refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const Row = ({ label, verdict }: { label: string; verdict: Verdict }) => (
    <div className="flex items-start gap-3 py-3 border-b border-border/40 last:border-0">
      <span className={`mt-0.5 shrink-0 ${verdict.allowed ? "text-green-400" : "text-muted-foreground"}`}>
        {verdict.allowed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-heading font-bold text-white uppercase tracking-wide">{label}</p>
        <p className="text-sm text-muted-foreground font-sans leading-relaxed">
          {verdict.allowed ? "Open to you." : verdict.reason}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden">
      <Navbar />

      <section className="relative pt-32 pb-14">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(168,85,247,0.12),_transparent_35%),radial-gradient(circle_at_80%_20%,_rgba(59,130,246,0.12),_transparent_25%)] pointer-events-none" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 bg-white/5 mb-6"
          >
            <span className="text-fuchsia-400"><Link2 className="w-4 h-4" /></span>
            <span className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">
              Account Link
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 }}
            className="text-5xl md:text-6xl font-display font-black text-white uppercase leading-[0.95]"
          >
            Link your{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 via-purple-300 to-sky-300">
              Minecraft
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="mt-6 text-muted-foreground font-sans text-base md:text-lg leading-relaxed max-w-2xl"
          >
            Linking proves the Minecraft account is really yours. It is what lets you appeal a
            punishment and apply for a rank — and it stops anyone else doing either in your name.
          </motion.p>
        </div>
      </section>

      <section className="pb-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 grid gap-6">
          {!player ? (
            <AuthGateCard
              title="Sign In to Link"
              description="Sign in to your website account first, then link your Minecraft account to it."
              typeLabel="Account Required"
            />
          ) : loading ? (
            <div className="rounded-2xl border border-border/50 bg-card p-8">
              <p className="text-muted-foreground font-sans text-sm">Checking your account…</p>
            </div>
          ) : (
            <>
              {done && (
                <div className="flex items-start gap-3 rounded-2xl border border-green-500/20 bg-green-500/10 p-5">
                  <CheckCircle2 className="w-5 h-5 text-green-400 shrink-0 mt-0.5" />
                  <p className="text-sm text-muted-foreground font-sans leading-relaxed">{done}</p>
                </div>
              )}

              {!status?.linked ? (
                <motion.form
                  onSubmit={claim}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-border/50 bg-card p-6 md:p-8 space-y-6"
                >
                  <div>
                    <h2 className="font-display font-black text-white text-2xl uppercase mb-2">Two steps</h2>
                    <ol className="text-sm text-muted-foreground font-sans leading-relaxed space-y-2 list-decimal list-inside">
                      <li>Join the server and type <span className="text-white font-mono">/link</span> in chat.</li>
                      <li>Type the code it gives you into the box below.</li>
                    </ol>
                  </div>

                  <label className="grid gap-2">
                    <span className="block text-xs font-heading uppercase tracking-wider text-muted-foreground">
                      Code from in game
                    </span>
                    <input
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      placeholder="ABC123"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={16}
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-mono text-lg tracking-[0.3em] uppercase focus:outline-none focus:border-primary/60"
                    />
                  </label>

                  {error && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4">
                      <p className="text-sm text-red-200 font-sans leading-relaxed">{error}</p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || !code.trim()}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-heading font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white hover:scale-[1.02] transition-transform disabled:opacity-60 disabled:hover:scale-100 disabled:cursor-not-allowed"
                  >
                    {busy ? "Linking…" : "Link account"}
                    <Link2 className="w-4 h-4" />
                  </button>

                  <p className="text-xs text-muted-foreground font-sans">
                    The code lasts 10 minutes. Run <span className="font-mono">/link</span> again for a new one.
                  </p>
                </motion.form>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-border/50 bg-card p-6 md:p-8 space-y-6"
                >
                  <div className="flex items-start gap-4">
                    <span className="text-green-400 mt-1"><ShieldCheck className="w-6 h-6" /></span>
                    <div className="min-w-0">
                      <h2 className="font-display font-black text-white text-2xl uppercase">
                        {status.minecraft?.name}
                      </h2>
                      <p className="text-sm text-muted-foreground font-sans">
                        Verified{status.discordLinked ? " · Discord connected" : ""}
                      </p>
                    </div>
                  </div>

                  {(status.punishment?.muted || status.punishment?.banned) && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                      <p className="text-sm text-amber-200 font-sans leading-relaxed">
                        You are currently {status.punishment.banned ? "banned" : "muted"}. You can appeal it
                        from the appeals page.
                      </p>
                    </div>
                  )}

                  <div className="rounded-xl border border-border/40 bg-background/40 px-4">
                    <Row label="Appeal a punishment" verdict={status.appeal} />
                    <Row label="Apply for staff" verdict={status.staff} />
                    <Row label="Apply as media" verdict={status.media} />
                  </div>

                  {!unlinking ? (
                    <button
                      type="button"
                      onClick={() => { setUnlinking(true); setError(null); }}
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-heading font-bold uppercase tracking-wider text-xs border border-white/10 bg-white/5 text-white hover:bg-white/10 transition-colors"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                      Unlink
                    </button>
                  ) : (
                    <form onSubmit={confirmUnlink} className="rounded-xl border border-border/40 bg-background/40 p-5 space-y-4">
                      <p className="text-sm text-muted-foreground font-sans leading-relaxed">
                        Unlinking needs a code from your email. This is deliberate — the link is what
                        proves an appeal is really from you.
                      </p>

                      {!emailSent ? (
                        <button
                          type="button"
                          onClick={sendUnlinkCode}
                          disabled={busy}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-heading font-bold uppercase tracking-wider text-xs bg-white/10 text-white hover:bg-white/15 transition-colors disabled:opacity-60"
                        >
                          {busy ? "Sending…" : "Email me a code"}
                        </button>
                      ) : (
                        <>
                          <label className="grid gap-2">
                            <span className="block text-xs font-heading uppercase tracking-wider text-muted-foreground">
                              Code from your email
                            </span>
                            <input
                              value={emailCode}
                              onChange={(e) => setEmailCode(e.target.value)}
                              placeholder="123456"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-mono text-lg tracking-[0.3em] focus:outline-none focus:border-primary/60"
                            />
                          </label>
                          <button
                            type="submit"
                            disabled={busy || emailCode.trim().length < 6}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-heading font-bold uppercase tracking-wider text-xs bg-red-500/80 text-white hover:bg-red-500 transition-colors disabled:opacity-60"
                          >
                            {busy ? "Unlinking…" : "Confirm unlink"}
                          </button>
                        </>
                      )}

                      {error && <p className="text-sm text-red-200 font-sans">{error}</p>}

                      <button
                        type="button"
                        onClick={() => { setUnlinking(false); setEmailSent(false); setError(null); }}
                        className="block text-xs text-muted-foreground font-sans underline"
                      >
                        Cancel
                      </button>
                    </form>
                  )}
                </motion.div>
              )}
            </>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}
