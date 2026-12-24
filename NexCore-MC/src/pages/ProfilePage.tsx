import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  User, Shield, Mail, KeyRound, Eye, EyeOff, Loader2, AlertTriangle,
  Trash2, Check, Send, LogOut, Gamepad2, Save, UserPlus,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { useServerSettings } from "@/contexts/ServerSettingsContext";
import { AuthModal } from "@/components/AuthModal";
import { Turnstile } from "@/components/Turnstile";

function parseRoles(role?: string | null): string[] {
  if (!role) return ["player"];
  if (role.startsWith("[") && role.endsWith("]")) {
    try {
      const arr = JSON.parse(role);
      if (Array.isArray(arr) && arr.length > 0) return arr.map(r => String(r).toLowerCase().trim());
    } catch {}
  }
  const parts = String(role).split(",").map(r => r.trim().toLowerCase()).filter(Boolean);
  return parts.length > 0 ? parts : ["player"];
}

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string) || "";

function useCountdown(seconds = 45): [number, () => void] {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n <= 0) return;
    const t = setInterval(() => setN((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [n]);
  return [n, () => setN(seconds)];
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted-foreground/60 mt-1 font-sans">{hint}</p>}
    </div>
  );
}

function PasswordField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="new-password"
        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 pr-10 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

function SectionTitle({ icon, title, subtitle, danger }: { icon: React.ReactNode; title: string; subtitle: string; danger?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${danger ? "bg-red-500/15 border border-red-500/40" : "bg-primary/15 border border-primary/40"}`}>
        {icon}
      </div>
      <div>
        <h3 className={`font-heading font-bold uppercase tracking-wider text-sm ${danger ? "text-red-400" : "text-white"}`}>{title}</h3>
        <p className="text-xs text-muted-foreground font-sans mt-0.5">{subtitle}</p>
      </div>
    </div>
  );
}

function Input({ value, onChange, type = "text", placeholder }: { value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
    />
  );
}

function Message({ msg }: { msg: string | null }) {
  if (!msg) return null;
  const ok = msg.startsWith("✔");
  return (
    <p className={`text-xs font-sans rounded-lg px-3 py-2 border ${ok ? "text-green-400 bg-green-500/10 border-green-500/20" : "text-red-400 bg-red-500/10 border-red-500/20"}`}>
      {msg}
    </p>
  );
}

export function ProfilePage() {
  const { player, updateProfile, changePassword, sendAccountCode, sendRegisterCode, deleteAccount, logout, refreshProfile } = usePlayerAuth();
  const { getRoleGradient, getRoleName } = useServerSettings();
  const [showAuth, setShowAuth] = useState(false);

  const [username, setUsername] = useState("");
  const [mc, setMc] = useState("");
  const [accountMsg, setAccountMsg] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailActive, setEmailActive] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailToken, setEmailToken] = useState<string | null>(null);
  const [emailTick, setEmailTick] = useState(0);
  const [emailCooldown, resetEmailCooldown] = useCountdown();

  const [pwVia, setPwVia] = useState<"current" | "code">("current");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [pwCode, setPwCode] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwToken, setPwToken] = useState<string | null>(null);
  const [pwTick, setPwTick] = useState(0);
  const [pwCooldown, resetPwCooldown] = useCountdown();

  const [showDelete, setShowDelete] = useState(false);
  const [delStep, setDelStep] = useState(0);
  const [deleteText, setDeleteText] = useState("");
  const [delMsg, setDelMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    refreshProfile();
    
  }, []);

  useEffect(() => {
    if (!player) return;
    setUsername(player.username ?? "");
    setMc(player.minecraftUsername ?? "");
    setEmail(player.email ?? "");
    if (player.email) setEmailActive(true);
  }, [player?.username, player?.minecraftUsername, player?.email]);

  if (!player) {
    return (
      <div className="min-h-screen bg-[#0b1120] text-white flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-[#111] border border-white/10 rounded-2xl p-8 text-center">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/15 border border-primary/40 flex items-center justify-center mb-4">
              <Shield className="w-8 h-8 text-primary" />
            </div>
            <h1 className="font-display font-black text-2xl uppercase tracking-wider">Not Signed In</h1>
            <p className="text-sm text-muted-foreground font-sans mt-2">
              Sign in to manage your account, change your password and more.
            </p>
            <button
              onClick={() => setShowAuth(true)}
              className="mt-6 inline-flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white font-heading font-bold uppercase tracking-widest text-sm px-6 py-3 rounded-xl transition-all shadow-lg shadow-primary/30"
            >
              <UserPlus className="w-4 h-4" /> Sign In / Register
            </button>
          </div>
        </div>
        <Footer />
        <AnimatePresence>{showAuth && <AuthModal onClose={() => setShowAuth(false)} />}</AnimatePresence>
      </div>
    );
  }

  const saveAccount = async () => {
    setBusy(true);
    setAccountMsg(null);
    try {
      await updateProfile({ username: username.trim(), minecraftUsername: mc.trim() });
      setAccountMsg("✔ Saved");
    } catch (err) {
      setAccountMsg(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const sendEmailCode = async () => {
    if (emailCooldown > 0) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailMsg("Please enter a valid email address.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !emailToken) {
      setEmailMsg("Please complete the security check.");
      return;
    }
    setBusy(true);
    setEmailMsg(null);
    try {
      await sendRegisterCode(email.trim(), "", emailToken ?? undefined);
      resetEmailCooldown();
      setEmailCode("");
      setEmailMsg("✔ Code sent — check your inbox (expires in 15 min)");
    } catch (err) {
      setEmailToken(null);
      setEmailTick((t) => t + 1);
      setEmailMsg(err instanceof Error ? err.message : "Failed to send the code");
    } finally {
      setBusy(false);
    }
  };

  const saveEmail = async () => {
    setBusy(true);
    setEmailMsg(null);
    try {
      await updateProfile({ email: email.trim(), code: emailCode.trim() });
      setEmailMsg("✔ Email updated");
      setEmailCode("");
    } catch (err) {
      setEmailMsg(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const sendPasswordCode = async () => {
    if (pwCooldown > 0) return;
    if (TURNSTILE_SITE_KEY && !pwToken) {
      setPwMsg("Please complete the security check.");
      return;
    }
    setBusy(true);
    setPwMsg(null);
    try {
      await sendAccountCode(pwToken ?? undefined);
      resetPwCooldown();
      setPwCode("");
      setPwMsg("Code sent to your email.");
    } catch (err) {
      setPwToken(null);
      setPwTick((t) => t + 1);
      setPwMsg(err instanceof Error ? err.message : "Failed to send the code");
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async () => {
    setBusy(true);
    setPwMsg(null);
    if (newPw.length < 12) {
      setPwMsg("New password must be at least 12 characters.");
      setBusy(false);
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg("New password and confirmation don't match.");
      setBusy(false);
      return;
    }
    try {
      if (pwVia === "code") {
        await changePassword({ via: "code", code: pwCode.trim(), newPassword: newPw });
      } else {
        await changePassword({ via: "current", currentPassword: curPw, newPassword: newPw });
      }
      setPwMsg("✔ Password changed");
      setCurPw(""); setNewPw(""); setConfirmPw(""); setPwCode("");
    } catch (err) {
      setPwMsg(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const deleteSteps = [
    "Are you really sure? Deleting your account is permanent.",
    "Your profile, Minecraft name, email, rank, tier purchases and all your data on this site will be erased. This cannot be undone.",
    "Last chance. Type DELETE below to confirm.",
  ];

  const confirmDelete = async () => {
    setBusy(true);
    setDelMsg(null);
    try {
      await deleteAccount();
      setShowDelete(false);
      setDelStep(0);
      setDeleteText("");
    } catch (err) {
      setDelMsg(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-white flex flex-col">
      <Navbar />

      {}
      <div className="relative bg-gradient-to-br from-primary/20 via-transparent to-accent/10 border-b border-white/5">
        <div className="max-w-5xl mx-auto px-4 py-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center text-2xl font-display font-black shadow-lg shadow-primary/30">
              {(player.username || "?").charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="font-display font-black text-2xl uppercase tracking-wider">{player.username}</h1>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {parseRoles(player.role).map((r) => {
                    const g = getRoleGradient(r);
                    const displayName = getRoleName(r);
                    return (
                      <span
                        key={r}
                        className="px-3 py-1 text-[10px] font-heading font-black text-white uppercase tracking-widest rounded-full shadow-md"
                        style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})`, textShadow: "0 1px 2px rgba(0,0,0,0.4)" }}
                      >
                        {displayName}
                      </span>
                    );
                  })}
                </div>
              </div>
              <p className="text-sm text-muted-foreground font-sans mt-0.5">
                {player.minecraftUsername || "No Minecraft name"} · {player.email || "No email set"}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 w-full max-w-5xl mx-auto px-4 py-8 space-y-6">
        {}
        <section className="bg-[#111] border border-white/10 rounded-2xl p-6 space-y-5">
          <SectionTitle icon={<User className="w-5 h-5 text-primary" />} title="Account" subtitle="Your public profile details" />
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Username" hint="Shown on the site and in-game.">
              <Input value={username} onChange={setUsername} placeholder="Your username" />
            </Field>
            <Field label="Minecraft Username" hint="The name that receives your unlocks.">
              <div className="relative">
                <Gamepad2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  value={mc}
                  onChange={(e) => setMc(e.target.value)}
                  placeholder="YourMCName"
                  className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
                />
              </div>
            </Field>
          </div>
          <div className="flex items-center justify-between gap-3">
            <Message msg={accountMsg} />
            <button
              onClick={saveAccount}
              disabled={busy}
              className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white font-heading font-bold uppercase tracking-widest text-xs px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-primary/30"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Changes
            </button>
          </div>
        </section>

        {}
        <section className="bg-[#111] border border-white/10 rounded-2xl p-6 space-y-5">
          <SectionTitle icon={<Mail className="w-5 h-5 text-primary" />} title="Email" subtitle="Used for account recovery and codes" />
          {!emailActive ? (
            <p className="text-sm text-muted-foreground font-sans">
              No email is attached to this account yet. <button onClick={() => setEmailActive(true)} className="text-primary hover:underline">Add one</button>
            </p>
          ) : (
            <div className="space-y-4">
              <Field label="Email address">
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input value={email} onChange={setEmail} type="email" placeholder="you@email.com" />
                  <button
                    onClick={sendEmailCode}
                    disabled={busy || emailCooldown > 0}
                    className="inline-flex items-center justify-center gap-2 bg-primary/15 border border-primary/40 hover:bg-primary/25 disabled:opacity-50 text-primary font-heading font-bold uppercase tracking-wider text-xs px-4 py-2.5 rounded-xl transition-colors shrink-0"
                  >
                    <Send className="w-4 h-4" /> {emailCooldown > 0 ? `Resend in ${emailCooldown}s` : "Send code"}
                  </button>
                </div>
              </Field>
              {emailMsg && <Message msg={emailMsg} />}
              {TURNSTILE_SITE_KEY && (
                <Turnstile key={emailTick} siteKey={TURNSTILE_SITE_KEY} onToken={setEmailToken} />
              )}
              <div className="flex items-center justify-between gap-3">
                <Message msg={emailMsg} />
                <button
                  onClick={saveEmail}
                  disabled={busy || !emailCode.trim()}
                  className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white font-heading font-bold uppercase tracking-widest text-xs px-5 py-2.5 rounded-xl transition-colors shadow-lg shadow-primary/30"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Confirm Email
                </button>
              </div>
              <Field label="Verification code" hint="A 6-digit code is sent to the new email to confirm it's yours.">
                <Input value={emailCode} onChange={setEmailCode} placeholder="••••••" />
              </Field>
            </div>
          )}
        </section>

        {}
        <section className="bg-[#111] border border-white/10 rounded-2xl p-6 space-y-5">
          <SectionTitle icon={<KeyRound className="w-5 h-5 text-primary" />} title="Change Password" subtitle="Keep your account secure" />
          <div className="flex gap-1 bg-black/40 rounded-xl p-1 max-w-xs">
            {(["current", "code"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setPwVia(v)}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-heading font-bold uppercase tracking-wider transition-all ${
                  pwVia === v ? "bg-primary text-white shadow-lg shadow-primary/30" : "text-muted-foreground hover:text-white"
                }`}
              >
                {v === "current" ? "Current Password" : "Email Code"}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {pwVia === "current" ? (
              <Field label="Current password">
                <PasswordField value={curPw} onChange={setCurPw} placeholder="Your current password" />
              </Field>
            ) : (
              <>
                <Field label="Send a code to your email">
                  <button
                    onClick={sendPasswordCode}
                    disabled={busy || pwCooldown > 0 || !player.email}
                    className="inline-flex items-center gap-2 bg-primary/15 border border-primary/40 hover:bg-primary/25 disabled:opacity-50 text-primary font-heading font-bold tracking-wider text-xs px-4 py-2.5 rounded-xl transition-colors"
                  >
                    <Send className="w-4 h-4" />
                    {!player.email
                      ? "Add an email to your account first"
                      : pwCooldown > 0
                        ? `Resend in ${pwCooldown}s`
                        : "Send code"}
                  </button>
                </Field>
                {TURNSTILE_SITE_KEY && (
                  <Turnstile key={pwTick} siteKey={TURNSTILE_SITE_KEY} onToken={setPwToken} />
                )}
                <Field label="Verification code">
                  <Input value={pwCode} onChange={setPwCode} placeholder="••••••" />
                </Field>
              </>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="New password">
                <PasswordField value={newPw} onChange={setNewPw} placeholder="New password" />
              </Field>
              <Field label="Confirm new password">
                <PasswordField value={confirmPw} onChange={setConfirmPw} placeholder="Repeat new password" />
              </Field>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <Message msg={pwMsg} />
            <button
              onClick={savePassword}
              disabled={busy}
              className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white font-heading font-bold uppercase tracking-widest text-xs px-5 py-2.5 rounded-xl transition-colors shadow-lg shadow-primary/30"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />} Change Password
            </button>
          </div>
        </section>

        {}
        <section className="bg-[#111] border border-white/10 rounded-2xl p-6 flex items-center justify-between gap-4">
          <SectionTitle icon={<LogOut className="w-5 h-5 text-muted-foreground" />} title="Sign out" subtitle="You can sign back in anytime" />
          <button
            onClick={logout}
            className="inline-flex items-center gap-2 border border-white/15 hover:border-white/30 text-muted-foreground hover:text-white font-heading font-bold uppercase tracking-widest text-xs px-5 py-2.5 rounded-xl transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </section>

        {}
        <section className="bg-red-500/5 border border-red-500/20 rounded-2xl p-6 flex items-center justify-between gap-4">
          <SectionTitle danger icon={<AlertTriangle className="w-5 h-5 text-red-400" />} title="Danger Zone" subtitle="Delete your account permanently" />
          <button
            onClick={() => { setShowDelete(true); setDelStep(0); setDeleteText(""); setDelMsg(null); }}
            className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white font-heading font-bold uppercase tracking-widest text-xs px-5 py-2.5 rounded-xl transition-colors"
          >
            <Trash2 className="w-4 h-4" /> Delete Account
          </button>
        </section>
      </div>

      <Footer />

      {}
      <AnimatePresence>
        {showDelete && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={() => setShowDelete(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", damping: 20, stiffness: 300 }}
              className="relative z-10 w-full max-w-md bg-[#111] border border-red-500/30 rounded-2xl p-6 shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/40 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <h3 className="font-heading font-bold uppercase tracking-wider text-red-400 text-sm">Delete Account</h3>
                  <p className="text-xs text-muted-foreground font-sans">Step {delStep + 1} of 3</p>
                </div>
              </div>

              {delStep < 3 ? (
                <p className="text-sm text-muted-foreground font-sans leading-relaxed">{deleteSteps[delStep]}</p>
              ) : (
                <div className="space-y-4">
                  <Field label="Type DELETE to confirm">
                    <Input value={deleteText} onChange={setDeleteText} placeholder="DELETE" />
                  </Field>
                </div>
              )}

              {delMsg && <Message msg={delMsg} />}

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowDelete(false)}
                  className="text-xs font-heading font-bold uppercase tracking-widest text-muted-foreground hover:text-white px-4 py-2.5 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                {delStep < 3 ? (
                  <button
                    onClick={() => setDelStep((s) => s + 1)}
                    className="inline-flex items-center gap-2 bg-red-500/15 border border-red-500/40 hover:bg-red-500/25 text-red-400 font-heading font-bold uppercase tracking-widest text-xs px-5 py-2.5 rounded-xl transition-colors"
                  >
                    I Understand — Continue
                  </button>
                ) : (
                  <button
                    onClick={confirmDelete}
                    disabled={deleteText.trim() !== "DELETE" || busy}
                    className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white font-heading font-bold uppercase tracking-widest text-xs px-5 py-2.5 rounded-xl transition-colors"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Delete My Account
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}