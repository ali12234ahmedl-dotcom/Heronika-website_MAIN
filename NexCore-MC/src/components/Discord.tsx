import { motion } from "framer-motion";
import CountUp from "react-countup";
import { useEffect, useState } from "react";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function Discord() {
  const { discordUrl } = useServerSettings();
  const [inView, setInView] = useState(false);
  const [live, setLive] = useState<{ members: number | null; online: number | null }>({ members: null, online: null });

  useEffect(() => {
    const invite =
      (discordUrl || "").match(/discord\.gg\/([\w-]+)/)?.[1] ||
      (discordUrl || "").match(/discord(?:\.[a-z]+)?\.(?:gg|com)\/invite\/([\w-]+)/)?.[1] ||
      "heronika";
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`${BASE}/api/discord-stats?invite=${encodeURIComponent(invite)}`);
        const d = await res.json();
        if (!alive) return;
        setLive({ members: typeof d.members === "number" ? d.members : null, online: typeof d.online === "number" ? d.online : null });
      } catch {
      }
    };
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [discordUrl]);

  const liveOnline = live.online != null ? live.online : live.members;

  return (
    <section className="py-32 relative overflow-hidden bg-background">
      <div 
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat opacity-10 mix-blend-screen"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/discord-bg.png)` }}
      />
      <div className="absolute inset-0 z-0 bg-gradient-to-t from-background via-background/90 to-background" />
      
      {/* Huge blurred Discord watermark */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] opacity-5 pointer-events-none flex items-center justify-center blur-md z-0">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36" className="w-full h-full fill-white">
          <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.3,46,96.19,53,91.08,65.69,84.69,65.69Z"/>
        </svg>
      </div>

      {/* Floating particles */}
      <div className="absolute top-20 left-1/4 w-4 h-4 bg-[#5865F2] rounded-full blur-[2px] animate-blob opacity-60" />
      <div className="absolute bottom-32 right-1/4 w-6 h-6 bg-[#4752C4] rounded-full blur-[3px] animate-blob animate-blob-delay opacity-50" />
      <div className="absolute top-1/2 right-10 w-3 h-3 bg-[#5865F2] rounded-full blur-[1px] animate-float opacity-70" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          onViewportEnter={() => setInView(true)}
          className="relative bg-white/[0.03] backdrop-blur-2xl border border-[#5865F2]/20 rounded-[3rem] p-12 md:p-24 shadow-[0_0_80px_rgba(88,101,242,0.1)] overflow-hidden group"
        >
          {/* Subtle sweep bg */}
          <div className="absolute inset-0 bg-gradient-to-tr from-[#5865F2]/5 to-transparent pointer-events-none" />
          
          {/* Pulsing glow behind card */}
          <div className="absolute inset-0 bg-[#5865F2]/10 opacity-0 group-hover:opacity-100 transition-opacity duration-1000 animate-pulse-glow pointer-events-none" style={{ animationDuration: '4s' }} />

          <div className="relative z-10 flex flex-col items-center">
            {/* Live Member Count Pill */}
            <div className="mb-10 inline-flex items-center gap-3 px-6 py-2 rounded-full bg-[#5865F2]/10 border border-[#5865F2]/30 shadow-[0_0_20px_rgba(88,101,242,0.2)]">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
              </span>
              <span className="text-xl font-display font-bold text-white tracking-wide">
                {liveOnline != null ? (
                  <>{inView ? <CountUp end={liveOnline} duration={2} separator="," /> : liveOnline.toLocaleString()}{live.online != null ? " Online" : " Members"}</>
                ) : (
                  <>Join The Community</>
                )}
              </span>
            </div>

            <div className="w-28 h-28 bg-[#5865F2] rounded-[2rem] flex items-center justify-center mb-8 shadow-[0_0_40px_rgba(88,101,242,0.6)] rotate-3 group-hover:rotate-12 group-hover:scale-110 transition-all duration-500 animate-float">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36" className="w-16 h-16 fill-white">
                <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.3,46,96.19,53,91.08,65.69,84.69,65.69Z"/>
              </svg>
            </div>
            
            <h2 className="text-5xl md:text-7xl font-display font-black text-white mb-6 uppercase tracking-tight">
              Join The <span className="text-[#5865F2] drop-shadow-[0_0_20px_rgba(88,101,242,0.8)]">Discord</span>
            </h2>
            
            <p className="text-2xl text-muted-foreground font-sans mb-12 max-w-3xl mx-auto leading-relaxed">
              The heart of our community. Chat, party up, get sneak peeks, and participate in exclusive massive giveaways!
            </p>

            <a 
              href={discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-4 px-12 py-6 rounded-2xl font-display font-black uppercase tracking-widest text-lg text-white bg-[#5865F2] hover:bg-[#4752C4] shadow-[0_15px_40px_rgba(88,101,242,0.4)] hover:shadow-[0_20px_60px_rgba(88,101,242,0.6)] hover:-translate-y-2 transition-all duration-300 group/btn"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36" className="w-8 h-8 fill-white group-hover/btn:rotate-12 transition-transform duration-300">
                <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.3,46,96.19,53,91.08,65.69,84.69,65.69Z"/>
              </svg>
              Connect to Discord
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}