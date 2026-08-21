import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, LogIn, UserPlus, Eye, EyeOff, Loader2, User, Shield, MailCheck, ArrowLeft, RotateCcw } from "lucide-react";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { Turnstile } from "./Turnstile";

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string) || "";

interface AuthModalProps {
  onClose: () => void;
  defaultTab?: "login" | "register";
}

interface AuthFields {
  username: string;
  password: string;
  minecraftUsername: string;
  email: string;
}

function CodeStep({ code, setCode, email, onBack, onResend, isLoading, resendIn }: {
  code: string;
  setCode: (v: string) => void;
  email: string;
  onBack: () => void;
  onResend: () => void;
  isLoading: boolean;
  resendIn: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-center mb-4">
        <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/40 flex items-center justify-center">
          <MailCheck className="w-7 h-7 text-primary" />
        </div>
      </div>
      <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
        Enter 6-Digit Code
      </label>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={e => setCode(e.target.value.replace(/\D/g, ""))}
        required
        placeholder="••••••"
        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-center text-2xl tracking-[0.5em] text-white font-display font-bold placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/60 transition-colors"
      />
      <p className="text-xs text-muted-foreground/60 mt-2 font-sans text-center">
        We sent a code to <span className="text-white">{email}</span>. It expires in 15 minutes.
      </p>
      <div className="flex items-center justify-center gap-4 mt-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-white transition-colors font-heading uppercase tracking-wider"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back
        </button>
        <button
          type="button"
          onClick={onResend}
          disabled={isLoading || resendIn > 0}
          className="inline-flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors font-heading uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCcw className="w-3.5 h-3.5" /> {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend Code"}
        </button>
      </div>
    </div>
  );
}

function AccountFields({ form, set, tab, showPw, setShowPw, onForgot }: {
  form: AuthFields;
  set: (k: keyof AuthFields) => (e: React.ChangeEvent<HTMLInputElement>) => void;
  tab: "login" | "register" | "forgot";
  showPw: boolean;
  setShowPw: (v: boolean | ((p: boolean) => boolean)) => void;
  onForgot?: () => void;
}) {
  if (tab === "forgot") {
    return (
      <div>
        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
          Email or Username
        </label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={form.email || form.username}
            onChange={e => {
              set("email")(e);
              set("username")(e);
            }}
            required
            placeholder="Your email or username"
            className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
          />
        </div>
        <p className="text-xs text-muted-foreground/60 mt-1.5 font-sans">
          We will send a 6-digit reset code to your registered email.
        </p>
      </div>
    );
  }

  return (
    <>
      <div>
        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
          {tab === "login" ? "Username or Email" : "Username"}
        </label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            value={form.username}
            onChange={set("username")}
            required
            placeholder={tab === "login" ? "YourUsername or email" : "YourUsername"}
            className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
          />
        </div>
      </div>

      {tab === "register" && (
        <div>
          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
            Minecraft Username
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm">⛏️</span>
            <input
              type="text"
              value={form.minecraftUsername}
              onChange={set("minecraftUsername")}
              required
              placeholder="YourMCName"
              className="w-full bg-black/40 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
            />
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block">
            Password
          </label>
          {tab === "login" && onForgot && (
            <button
              type="button"
              onClick={onForgot}
              className="text-xs text-primary/90 hover:text-primary hover:underline transition-colors font-sans"
            >
              Forgot password?
            </button>
          )}
        </div>
        <div className="relative">
          <input
            type={showPw ? "text" : "password"}
            value={form.password}
            onChange={set("password")}
            required
            placeholder="••••••••"
            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 pr-10 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
          />
          <button
            type="button"
            onClick={() => setShowPw(p => !p)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
          >
            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {tab === "register" && (
          <p className="text-xs text-muted-foreground/60 mt-1 font-sans">Minimum 6 characters</p>
        )}
      </div>

      {tab === "register" && (
        <div>
          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
            Email
          </label>
          <input
            type="email"
            value={form.email}
            onChange={set("email")}
            required
            placeholder="you@email.com"
            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
          />
          <p className="text-xs text-muted-foreground/60 mt-1 font-sans">
            A verification code will be sent to this email.
          </p>
        </div>
      )}
    </>
  );
}

export function AuthModal({ onClose, defaultTab = "login" }: AuthModalProps) {
  const [tab, setTab] = useState<"login" | "register" | "forgot">(defaultTab);
  const [step, setStep] = useState<"form" | "code">("form");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [forgotTargetEmail, setForgotTargetEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileTick, setTurnstileTick] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const { login, register, sendRegisterCode, sendForgotPasswordCode, resetPasswordWithCode, isLoading } = usePlayerAuth();

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  const [form, setForm] = useState({
    username: "", password: "", minecraftUsername: "", email: "",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleTab = (t: "login" | "register" | "forgot") => {
    setTab(t);
    setStep("form");
    setCode("");
    setNewPassword("");
    setConfirmPassword("");
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (tab === "login") {
        if (TURNSTILE_SITE_KEY && !turnstileToken) throw new Error("Please complete the security check.");
        await login(form.username, form.password, turnstileToken ?? undefined);
        onClose();
      } else if (tab === "register") {
        if (!form.email.trim()) throw new Error("Email is required to register.");
        if (TURNSTILE_SITE_KEY && !turnstileToken) throw new Error("Please complete the security check.");
        await sendRegisterCode(form.email.trim(), form.username, turnstileToken ?? undefined);
        setResendIn(45);
        setStep("code");
        setError("");
      } else if (tab === "forgot") {
        const target = form.email.trim() || form.username.trim();
        if (!target) throw new Error("Please enter your email or username.");
        if (TURNSTILE_SITE_KEY && !turnstileToken) throw new Error("Please complete the security check.");
        const res = await sendForgotPasswordCode(target, turnstileToken ?? undefined);
        setForgotTargetEmail(res.email);
        setResendIn(45);
        setStep("code");
        setError("");
      }
    } catch (err: unknown) {
      setTurnstileToken(null);
      setTurnstileTick(t => t + 1);
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (tab === "register") {
        await register(form.username, form.password, form.minecraftUsername, form.email.trim(), code.trim());
        onClose();
      } else if (tab === "forgot") {
        if (newPassword !== confirmPassword) throw new Error("Passwords do not match.");
        if (newPassword.length < 6) throw new Error("New password must be at least 6 characters.");
        await resetPasswordWithCode(forgotTargetEmail || form.email.trim() || form.username.trim(), code.trim(), newPassword);
        onClose();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const handleResend = async () => {
    if (resendIn > 0) return;
    setError("");
    try {
      if (tab === "register") {
        await sendRegisterCode(form.email.trim());
      } else if (tab === "forgot") {
        const target = forgotTargetEmail || form.email.trim() || form.username.trim();
        const res = await sendForgotPasswordCode(target);
        setForgotTargetEmail(res.email);
      }
      setResendIn(45);
      setError("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  const isCodeStep = (tab === "register" || tab === "forgot") && step === "code";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: "spring", damping: 20, stiffness: 300 }}
        className="relative z-10 w-full max-w-md bg-[#111] border border-white/10 rounded-2xl overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="relative bg-gradient-to-br from-primary/20 via-transparent to-accent/10 p-6 pb-4">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-muted-foreground hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="font-display font-black text-white text-xl uppercase tracking-wider">
                {tab === "login"
                  ? "Welcome Back"
                  : tab === "forgot"
                  ? isCodeStep ? "Set New Password" : "Reset Password"
                  : isCodeStep ? "Verify Your Email" : "Create Account"}
              </h2>
              <p className="text-xs text-muted-foreground font-sans">
                {tab === "login"
                  ? "Sign in to your account"
                  : tab === "forgot"
                  ? isCodeStep ? `Code sent to ${forgotTargetEmail || "your email"}` : "Recover access to your account"
                  : isCodeStep ? `Code sent to ${form.email}` : "Join the community"}
              </p>
            </div>
          </div>

          {tab !== "forgot" && (
            <div className="flex gap-1 bg-black/40 rounded-xl p-1">
              {(["login", "register"] as const).map(t => (
                <button
                  key={t}
                  onClick={() => handleTab(t)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-sm font-heading font-bold uppercase tracking-wider transition-all ${
                    tab === t
                      ? "bg-primary text-white shadow-lg shadow-primary/30"
                      : "text-muted-foreground hover:text-white"
                  }`}
                >
                  {t === "login" ? <LogIn className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                  {t === "login" ? "Sign In" : "Register"}
                </button>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={isCodeStep ? handleVerify : handleSubmit} className="p-6 pt-4 space-y-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${tab}-${isCodeStep ? "code" : "form"}`}
              initial={{ opacity: 0, x: isCodeStep ? 10 : -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-3"
            >
              {isCodeStep ? (
                <>
                  <CodeStep
                    code={code}
                    setCode={setCode}
                    email={tab === "forgot" ? (forgotTargetEmail || form.email || form.username) : form.email}
                    onBack={() => { setStep("form"); setError(""); }}
                    onResend={handleResend}
                    isLoading={isLoading}
                    resendIn={resendIn}
                  />
                  {tab === "forgot" && (
                    <div className="space-y-3 pt-2">
                      <div>
                        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
                          New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showPw ? "text" : "password"}
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            required
                            placeholder="••••••••"
                            className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 pr-10 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPw(p => !p)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white transition-colors"
                          >
                            {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
                          Confirm New Password
                        </label>
                        <input
                          type={showPw ? "text" : "password"}
                          value={confirmPassword}
                          onChange={e => setConfirmPassword(e.target.value)}
                          required
                          placeholder="••••••••"
                          className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm font-sans placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60 transition-colors"
                        />
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <AccountFields
                    form={form}
                    set={set}
                    tab={tab}
                    showPw={showPw}
                    setShowPw={setShowPw}
                    onForgot={() => handleTab("forgot")}
                  />
                  {TURNSTILE_SITE_KEY && (
                    <Turnstile key={turnstileTick} siteKey={TURNSTILE_SITE_KEY} onToken={setTurnstileToken} />
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>

          {error && (
            <motion.p
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 font-sans"
            >
              {error}
            </motion.p>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 disabled:opacity-50 text-white font-heading font-bold uppercase tracking-widest text-sm py-3 rounded-xl transition-all shadow-lg shadow-primary/30"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : tab === "login" ? (
              <><LogIn className="w-4 h-4" /> Sign In</>
            ) : tab === "forgot" ? (
              isCodeStep ? <><Shield className="w-4 h-4" /> Reset Password & Sign In</> : <><MailCheck className="w-4 h-4" /> Send Reset Code</>
            ) : isCodeStep ? (
              <><Shield className="w-4 h-4" /> Verify & Create Account</>
            ) : (
              <><UserPlus className="w-4 h-4" /> Send Code</>
            )}
          </button>

          <p className="text-center text-xs text-muted-foreground font-sans">
            {tab === "login" ? (
              <>
                Don't have an account?{" "}
                <button
                  type="button"
                  onClick={() => handleTab("register")}
                  className="text-primary hover:underline"
                >
                  Register here
                </button>
              </>
            ) : tab === "forgot" ? (
              <>
                Remember your password?{" "}
                <button
                  type="button"
                  onClick={() => handleTab("login")}
                  className="text-primary hover:underline"
                >
                  Sign in
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => handleTab("login")}
                  className="text-primary hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>
      </motion.div>
    </div>
  );
}
