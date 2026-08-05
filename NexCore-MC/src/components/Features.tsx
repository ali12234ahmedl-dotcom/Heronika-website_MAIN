import { motion } from "framer-motion";
import { Zap, HeartHandshake, ShieldAlert, Rocket, Globe2, Sparkles } from "lucide-react";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

export function Features() {
  const { serverName } = useServerSettings();
  const features = [
    { icon: <Zap className="w-8 h-8" />, title: "Lag-Free Experience", desc: "Premium dedicated hardware ensures zero tick lag during peak hours.", color: "text-primary", border: "border-primary", from: "from-primary" },
    { icon: <ShieldAlert className="w-8 h-8" />, title: "Advanced Anti-Cheat", desc: "Custom anticheat algorithms detect and ban hackers instantly.", color: "text-secondary", border: "border-secondary", from: "from-secondary" },
    { icon: <HeartHandshake className="w-8 h-8" />, title: "Active Community", desc: "Join our friendly, non-toxic community of passionate players.", color: "text-blue-500", border: "border-blue-500", from: "from-blue-500" },
    { icon: <Rocket className="w-8 h-8" />, title: "Regular Updates", desc: "Weekly content drops, seasonal events, and constant bug fixes.", color: "text-purple-500", border: "border-purple-500", from: "from-purple-500" },
    { icon: <Sparkles className="w-8 h-8" />, title: "Custom Plugins", desc: "Unique gameplay mechanics coded exclusively for this server.", color: "text-cyan-500", border: "border-cyan-500", from: "from-cyan-500" },
    { icon: <Globe2 className="w-8 h-8" />, title: "Global Network", desc: "Optimized routing for players worldwide. EU & NA players welcome — connecting to our Asia & AU hosted server.", color: "text-green-500", border: "border-green-500", from: "from-green-500" },
  ];

  return (
    <section id="features" className="py-32 relative overflow-hidden bg-background">
      {/* Animated gradient top border */}
      <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />
      
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.03]" />
      <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[120px] pointer-events-none" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-8 items-center">
          
          <motion.div 
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            className="lg:col-span-5 space-y-8"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 mb-4">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              <span className="text-white font-heading font-semibold uppercase tracking-wider text-xs">BUILT FOR PLAYERS</span>
            </div>

            <h2 className="text-5xl md:text-6xl font-display font-black text-white uppercase leading-tight tracking-tight">
              Why Choose <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent drop-shadow-[0_0_30px_hsl(var(--primary)_/_0.5)]">{serverName}?</span>
            </h2>

            <p className="text-lg text-muted-foreground font-sans leading-relaxed">
              We're not just another generic server. We poured our hearts into creating a perfectly balanced, high-performance network that prioritizes player experience above everything else.
            </p>
            <p className="text-lg text-muted-foreground font-sans leading-relaxed">
              We've been players ourselves, so we know exactly what makes a server worth playing.
            </p>

            <div className="space-y-4 pt-2">
              {["No Pay-to-Win", "EULA Compliant", "24/7 Active Staff", "Weekly Events"].map((stat, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center">
                    <Zap className="w-3 h-3 text-primary" />
                  </div>
                  <span className="font-heading text-lg text-gray-200">{stat}</span>
                </div>
              ))}
            </div>

            <div className="pt-6">
              <button className="px-8 py-4 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-white/5 border border-primary/50 text-white hover:bg-primary hover:text-white transition-all duration-300 shadow-[0_0_20px_hsl(var(--primary)_/_0.1)] hover:shadow-[0_0_30px_hsl(var(--primary)_/_0.4)] group">
                Read Server Rules
                <span className="ml-2 group-hover:translate-x-1 inline-block transition-transform">→</span>
              </button>
            </div>
          </motion.div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {features.map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: i * 0.1 }}
                className="group relative bg-white/5 backdrop-blur-sm p-8 rounded-2xl hover:-translate-y-2 transition-all duration-500 overflow-hidden border border-white/5"
              >
                {/* Gradient sweep background on hover */}
                <div className={`absolute inset-0 bg-gradient-to-br ${feature.from}/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
                
                {/* Unique Bottom Border */}
                <div className={`absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r ${feature.from} to-transparent opacity-50 group-hover:opacity-100 transition-opacity`} />
                
                {/* Large Background Number */}
                <div className={`absolute top-4 right-6 text-7xl font-display font-black ${feature.color} opacity-[0.08] group-hover:opacity-[0.15] transition-opacity select-none`}>
                  0{i + 1}
                </div>
                
                <div className={`w-20 h-12 rounded-xl bg-gradient-to-r ${feature.from}/20 to-transparent flex items-center justify-center ${feature.color} mb-6 shadow-lg relative z-10 border border-${feature.from}/30`}>
                  {feature.icon}
                </div>
                
                <h4 className="text-xl font-heading font-bold text-white mb-3 tracking-wide relative z-10 group-hover:text-white transition-colors">{feature.title}</h4>
                <p className="text-sm text-muted-foreground leading-relaxed font-sans relative z-10 group-hover:text-gray-300 transition-colors">{feature.desc}</p>
              </motion.div>
            ))}
          </div>

        </div>
      </div>
      
      {/* Animated gradient bottom border */}
      <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-accent to-transparent opacity-50" />
    </section>
  );
}