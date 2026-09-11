import { useState } from "react";
import { Lock, LogIn, UserPlus } from "lucide-react";
import { AuthModal } from "./AuthModal";

interface AuthGateCardProps {
  title?: string;
  description?: string;
  typeLabel?: string;
  icon?: React.ReactNode;
}

export function AuthGateCard({
  title = "Sign In Required",
  description = "You must be logged in to your account to submit an application or appeal. This ensures we can process your request and update you on your status.",
  typeLabel = "Account Required",
  icon = <Lock className="w-8 h-8 text-primary" />,
}: AuthGateCardProps) {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "register">("login");

  return (
    <>
      <div className="bg-card border border-primary/30 rounded-2xl p-8 sm:p-12 text-center shadow-xl space-y-6 max-w-xl mx-auto my-8">
        <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/40 flex items-center justify-center mx-auto text-primary">
          {icon}
        </div>

        <div className="space-y-2">
          <span className="inline-block text-xs font-heading font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary">
            {typeLabel}
          </span>
          <h3 className="text-2xl md:text-3xl font-display font-black text-white uppercase">
            {title}
          </h3>
          <p className="text-muted-foreground font-sans text-sm max-w-md mx-auto leading-relaxed">
            {description}
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => {
              setAuthTab("login");
              setShowAuthModal(true);
            }}
            className="px-6 py-3 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-display font-bold uppercase tracking-wider text-sm hover:scale-105 transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" /> Sign In / Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab("register");
              setShowAuthModal(true);
            }}
            className="px-6 py-3 rounded-xl border border-border/60 bg-white/5 text-white font-display font-bold uppercase tracking-wider text-sm hover:bg-white/10 transition-all flex items-center justify-center gap-2"
          >
            <UserPlus className="w-4 h-4 text-primary" /> Register Account
          </button>
        </div>
      </div>

      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          defaultTab={authTab}
        />
      )}
    </>
  );
}
