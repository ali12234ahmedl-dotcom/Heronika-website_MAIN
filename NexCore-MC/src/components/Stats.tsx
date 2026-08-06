import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import CountUp from "react-countup";
import { Users, MessageCircle, Gamepad2, Shield } from "lucide-react";
import { useServerStatus } from "@/hooks/useServerStatus";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const colorMap: Record<string, { icon: string; number: string; bar: string; glow: string }> = {
  red:     { icon: "text-primary",    number: "text-primary",    bar: "bg-primary",    glow: "hsl(var(--primary) / 0.15)" },
  orange:  { icon: "text-secondary",  number: "text-secondary",  bar: "bg-secondary",  glow: "hsl(var(--secondary) / 0.15)" },
  blue:    { icon: "text-primary",    number: "text-primary",    bar: "bg-primary",    glow: "hsl(var(--primary) / 0.15)" },
  emerald: { icon: "text-secondary",  number: "text-secondary",  bar: "bg-secondary",  glow: "hsl(var(--secondary) / 0.15)" },
};

export function Stats() {
  const server = useServerStatus();
  const { discordUrl } = useServerSettings();
  const livePlayerCount = server.online && server.players ? server.players.online : null;

  const invite =
    (discordUrl || "").match(/discord(?:\.[a-z]+)?\.(?:gg|com)\/invite\/([\w-]+)/)?.[1] ||
    (discordUrl || "").match(/discord\.gg\/([\w-]+)/)?.[1] ||
    "heronika";

  const [discord, setDiscord] = useState<{ members: number | null; online: number | null }>({ members: null, online: null });
  const [discordLoading, setDiscordLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`${BASE}/api/discord-stats?invite=${encodeURIComponent(invite)}`);
        const d = await res.json();
        if (!alive) return;
        if (typeof d.members === "number") {
          setDiscord({ members: d.members, online: typeof d.online === "number" ? d.online : null });
        }
      } catch {
        // keep last known numbers
      } finally {
        if (alive) setDiscordLoading(false);
      }
    };
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [invite]);

  const stats = [
    {
      icon: <Users className="w-6 h-6" />,
      value: livePlayerCount !== null ? livePlayerCount : 0,
      suffix: "",
      label: "Players Online Now",
      color: "red",
      live: true,
      isLoading: server.loading,
    },
    {
      icon: <MessageCircle className="w-6 h-6" />,
      value: discord.members,
      suffix: "+",
      label: "Discord Members",
      sub: discord.online != null ? `${discord.online} online now` : null,
      color: "orange",
      live: discord.online != null,
      isLoading: discordLoading,
    },
    { icon: <Gamepad2 className="w-6 h-6" />,      value: 2,   suffix: " Live", label: "Active Gamemodes",  color: "blue",    live: false, isLoading: false },
    { icon: <Shield className="w-6 h-6" />,         value: 24,  suffix: "/7", label: "Active Protection", color: "emerald", live: false, isLoading: false },
  ];

  return (
    <section className="relative z-20 -mt-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => {
          const c = colorMap[stat.color];
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className="group relative rounded-2xl overflow-hidden"
              style={{ background: "#111111", border: "1px solid rgba(255,255,255,0.06)" }}
              whileHover={{ borderColor: "rgba(255,255,255,0.12)", y: -3 }}
            >
              {/* Top colour accent bar */}
              <div className={`h-[3px] w-full ${c.bar}`} />

              {/* Subtle colour wash on hover */}
              <div
                className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                style={{ background: `radial-gradient(ellipse at 50% 0%, ${c.glow} 0%, transparent 70%)` }}
              />

              <div className="relative p-6 flex flex-col gap-3">
                {/* Icon */}
                <div className={`${c.icon} w-fit`}>
                  {stat.icon}
                </div>

                {/* Number */}
                {stat.isLoading ? (
                  <div className="flex items-center gap-1 h-10">
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="w-2 h-2 rounded-full bg-white/30 animate-bounce" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                ) : (
                  <div className={`font-display font-black text-4xl ${c.number} flex items-baseline leading-none`}>
                    {stat.value != null ? (
                      <>
                        <CountUp end={stat.value} duration={2} enableScrollSpy scrollSpyOnce />
                        <span className="text-2xl ml-0.5 opacity-80">{stat.suffix}</span>
                      </>
                    ) : (
                      <span className="text-2xl opacity-50">—</span>
                    )}
                  </div>
                )}

                {/* Label */}
                <p className="text-xs font-heading uppercase tracking-widest text-white/40 flex items-center gap-1.5">
                  {stat.live && (server.online || discord.online != null) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                  )}
                  {stat.label}
                </p>
                {"sub" in stat && stat.sub && (
                  <p className="text-[10px] text-white/30 font-sans flex items-center gap-1.5 -mt-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                    {stat.sub}
                  </p>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
