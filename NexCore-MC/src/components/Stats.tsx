import { motion } from "framer-motion";
import CountUp from "react-countup";
import { Users, MessageCircle, Gamepad2, Shield } from "lucide-react";
import { useServerStatus } from "@/hooks/useServerStatus";

const colorMap: Record<string, { icon: string; number: string; bar: string; glow: string }> = {
  red:     { icon: "text-primary",    number: "text-primary",    bar: "bg-primary",    glow: "hsl(var(--primary) / 0.15)" },
  orange:  { icon: "text-secondary",  number: "text-secondary",  bar: "bg-secondary",  glow: "hsl(var(--secondary) / 0.15)" },
  blue:    { icon: "text-primary",    number: "text-primary",    bar: "bg-primary",    glow: "hsl(var(--primary) / 0.15)" },
  emerald: { icon: "text-secondary",  number: "text-secondary",  bar: "bg-secondary",  glow: "hsl(var(--secondary) / 0.15)" },
};

export function Stats() {
  const server = useServerStatus();
  const livePlayerCount = server.online && server.players ? server.players.online : null;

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
    { icon: <MessageCircle className="w-6 h-6" />, value: 100, suffix: "+", label: "Discord Members",  color: "orange",  live: false, isLoading: false },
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
                    <CountUp end={stat.value} duration={2} enableScrollSpy scrollSpyOnce />
                    <span className="text-2xl ml-0.5 opacity-80">{stat.suffix}</span>
                  </div>
                )}

                {/* Label */}
                <p className="text-xs font-heading uppercase tracking-widest text-white/40 flex items-center gap-1.5">
                  {stat.live && server.online && (
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse inline-block" />
                  )}
                  {stat.label}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
