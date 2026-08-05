import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export function Particles() {
  const [particles, setParticles] = useState<{ id: number; left: string; delay: string; duration: string; size: string; color: string; blur: string; opacity: number; shadow: string }[]>([]);

  useEffect(() => {
    const colors = [
      { color: "hsl(var(--primary))", glow: "hsl(var(--primary) / 0.8)", glowSoft: "hsl(var(--primary) / 0.4)" },
      { color: "hsl(var(--secondary))", glow: "hsl(var(--secondary) / 0.8)", glowSoft: "hsl(var(--secondary) / 0.4)" },
    ];

    const newParticles = Array.from({ length: 50 }).map((_, i) => {
      const color = colors[Math.floor(Math.random() * colors.length)];
      const sizeNum = 2 + Math.random() * 6;
      return {
        id: i,
        left: `${Math.random() * 100}vw`,
        delay: `${Math.random() * 15}s`,
        duration: `${10 + Math.random() * 15}s`,
        size: `${sizeNum}px`,
        color: color.color,
        blur: sizeNum < 4 ? "blur(1px)" : "none",
        opacity: 0.6 + Math.random() * 0.4,
        shadow: `0 0 10px ${color.glow}, 0 0 20px ${color.glowSoft}`
      };
    });
    setParticles(newParticles);
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
      {/* Drifting Orbs */}
      <motion.div
        animate={{ x: [0, 50, 0], y: [0, -50, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-1/4 left-1/4 w-64 h-64 rounded-full bg-primary/20 blur-[80px]"
      />
      <motion.div
        animate={{ x: [0, -60, 0], y: [0, 40, 0] }}
        transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-2/3 right-1/4 w-80 h-80 rounded-full bg-accent/20 blur-[100px]"
      />
      <motion.div
        animate={{ x: [0, 30, 0], y: [0, 60, 0] }}
        transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-1/2 left-1/2 w-96 h-96 rounded-full bg-secondary/20 blur-[120px]"
      />

      {particles.map((p) => (
        <div
          key={p.id}
          className="ember"
          style={{
            left: p.left,
            animationDelay: p.delay,
            animationDuration: p.duration,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
            filter: p.blur,
            boxShadow: p.shadow,
            ['--max-opacity' as any]: p.opacity,
          }}
        />
      ))}
    </div>
  );
}
