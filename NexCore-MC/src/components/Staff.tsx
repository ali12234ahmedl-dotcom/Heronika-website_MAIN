import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const roleConfig: Record<string, { label: string; color: string }> = {
  owner:    { label: "Owner",    color: "bg-red-500/20 text-red-400 border-red-500/50" },
  "co-owner": { label: "Co-Owner", color: "bg-orange-500/20 text-orange-400 border-orange-500/50" },
  admin:    { label: "Admin",    color: "bg-blue-500/20 text-blue-400 border-blue-500/50" },
  staff:    { label: "Staff",    color: "bg-green-400/20 text-green-400 border-green-400/50" },
};

interface StaffMember {
  id: number;
  username: string;
  role: string;
  avatarUrl?: string | null;
}

export function Staff() {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/admin/public-staff`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setStaffList(data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <section id="staff" className="py-24 bg-card/30 border-y border-border/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-4xl md:text-5xl font-display font-bold text-white mb-4 uppercase"
          >
            Meet The <span className="text-primary text-glow">Team</span>
          </motion.h2>
          <div className="h-1 w-24 bg-primary mx-auto rounded-full" />
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : staffList.length === 0 ? (
          <p className="text-center text-muted-foreground font-sans">No staff members found.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {staffList.map((member, i) => {
              const cfg = roleConfig[member.role] ?? roleConfig.staff;
              const avatarUrl = member.avatarUrl || `https://mc-heads.net/avatar/${encodeURIComponent(member.username)}/128`;
              return (
                <motion.div
                  key={member.id}
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.1 }}
                  className="group bg-background border border-border/50 rounded-2xl p-6 text-center hover:border-primary/40 transition-colors"
                >
                  <div className="mb-6 flex items-center justify-center">
                    <div className="w-32 h-32 rounded-full overflow-hidden border-2 border-primary/40 shadow-[0_0_20px_hsl(var(--primary)_/_0.2)] group-hover:scale-105 transition-transform duration-500 bg-card">
                      <img
                        src={avatarUrl}
                        alt={member.username}
                        className="w-full h-full object-cover"
                        onError={e => {
                          (e.target as HTMLImageElement).src = `${BASE}images/nexcore-logo.webp`;
                        }}
                      />
                    </div>
                  </div>
                  <h3 className="text-2xl font-display font-bold text-white mb-3">{member.username}</h3>
                  <span className={`inline-block px-4 py-1 rounded-full text-xs font-heading font-bold uppercase tracking-widest border ${cfg.color}`}>
                    {cfg.label}
                  </span>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
