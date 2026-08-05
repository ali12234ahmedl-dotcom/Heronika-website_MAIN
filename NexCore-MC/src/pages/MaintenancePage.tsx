import { motion } from "framer-motion";
import { Wrench, ExternalLink } from "lucide-react";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

export default function MaintenancePage() {
  const { serverName, discordUrl, maintenanceMessage, maintenanceSubtitle } = useServerSettings();

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center relative overflow-hidden px-4">
      {/* Atmospheric backgrounds */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-gradient-to-b from-primary/8 to-transparent rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-gradient-to-t from-accent/5 to-transparent rounded-full blur-3xl" />
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMSIgY3k9IjEiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4wMikiLz48L3N2Zz4=')] opacity-40" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="relative z-10 text-center max-w-lg"
      >
        {/* Icon */}
        <motion.div
          animate={{ rotate: [0, -10, 10, -5, 5, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
          className="inline-flex items-center justify-center w-24 h-24 rounded-3xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/30 mb-8 shadow-[0_0_60px_rgba(var(--primary)/0.2)]"
        >
          <Wrench className="w-12 h-12 text-primary" />
        </motion.div>

        {/* Title */}
        <h1 className="font-display font-black text-white text-4xl sm:text-5xl uppercase tracking-wider mb-2">
          Back <span className="text-primary">Soon</span>
        </h1>
        <div className="w-16 h-1 bg-gradient-to-r from-primary to-accent rounded-full mx-auto mb-6" />

        {/* Server name */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/25 mb-8">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-sm font-heading font-bold text-white uppercase tracking-widest">{serverName}</span>
        </div>

        {/* Message */}
        <div className="bg-card/60 backdrop-blur-sm border border-border/40 rounded-3xl p-8 mb-8 shadow-xl">
          <p className="text-white font-heading font-bold text-lg mb-3 leading-snug">
            {maintenanceMessage}
          </p>
          <p className="text-muted-foreground font-sans text-sm leading-relaxed">
            {maintenanceSubtitle}
          </p>
        </div>

        {/* Animated dots */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[0, 1, 2, 3, 4].map(i => (
            <motion.div
              key={i}
              animate={{ opacity: [0.2, 1, 0.2], scale: [0.8, 1.2, 0.8] }}
              transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.2 }}
              className="w-2 h-2 rounded-full bg-primary"
            />
          ))}
        </div>

        {/* Discord link */}
        {discordUrl && discordUrl !== "https://discord.gg/servername" && (
          <a
            href={discordUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#5865F2]/15 border border-[#5865F2]/30 text-[#7289da] font-heading font-bold text-sm uppercase tracking-wider hover:bg-[#5865F2]/25 hover:scale-105 transition-all"
          >
            <ExternalLink className="w-4 h-4" />
            Join Our Discord for Updates
          </a>
        )}
      </motion.div>

      {/* Floating particles */}
      {[...Array(6)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-1.5 h-1.5 rounded-full bg-primary/30"
          style={{ left: `${15 + i * 14}%`, top: `${20 + (i % 3) * 20}%` }}
          animate={{ y: [0, -20, 0], opacity: [0.3, 0.8, 0.3] }}
          transition={{ duration: 3 + i * 0.5, repeat: Infinity, delay: i * 0.4 }}
        />
      ))}
    </div>
  );
}
