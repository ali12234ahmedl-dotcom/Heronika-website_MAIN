import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, Shield, Code2, Hammer } from "lucide-react";
import type { ReactNode } from "react";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

const STAFF_LADDER = ["Apex", "Administrator", "Supervisor", "Associate", "Tier Test Coordinator", "Tier Test Manager", "Apprentice", "owner", "co-owner", "admin", "staff"];
const DEV_ROLES = ["Developer+", "Developer"];
const BUILDER_ROLES = ["Builder"];

function teamGroup(
  label: string,
  icon: ReactNode,
  members: Array<{ id: number; username: string; role: string; avatarUrl?: string | null; roleStartColor?: string | null; roleEndColor?: string | null }>,
  getGradient: (role: string) => { start: string; end: string },
  getRoleName: (role: string) => string
) {
  if (members.length === 0) return null;
  return (
    <div className="mb-16">
      <div className="flex items-center justify-center gap-2 mb-8">
        <span className="text-primary">{icon}</span>
        <h3 className="text-2xl md:text-3xl font-display font-bold text-white uppercase">{label}</h3>
        <div className="h-1 w-16 bg-primary rounded-full ml-2" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
        {members.map((member, i) => {
          const fallback = getGradient(member.role);
          const g = {
            start: member.roleStartColor || fallback.start,
            end: member.roleEndColor || fallback.end,
          };
          const avatarUrl = member.avatarUrl || `https://mc-heads.net/avatar/${encodeURIComponent(member.username)}/128`;
          return (
            <motion.div
              key={member.id}
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.08 }}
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
              <span className="mt-2.5 px-3 py-1 rounded-full text-[10px] font-heading font-black uppercase tracking-widest text-white shadow-lg"
              style={{ background: `linear-gradient(135deg, ${getGradient(member.role).start}, ${getGradient(member.role).end})` }}>
              {getRoleName(member.role)}
            </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

interface TeamMember {
  id: number;
  username: string;
  role: string;
  avatarUrl?: string | null;
  roleStartColor?: string | null;
  roleEndColor?: string | null;
}

export function Staff() {
  const { getRoleGradient, getRoleName } = useServerSettings();
  const [staffList, setStaffList] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE}/api/admin/public-staff`)
      .then(r => r.json())
      .then(data => { if (Array.isArray(data)) setStaffList(data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const rank = (role: string) => {
    const lower = role.toLowerCase();
    const idx = STAFF_LADDER.findIndex(r => r.toLowerCase() === lower);
    if (idx >= 0) return idx;
    if (DEV_ROLES.includes(role)) return 100;
    if (BUILDER_ROLES.includes(role)) return 200;
    return 300;
  };

  const sorted = [...staffList].sort((a, b) => rank(a.role) - rank(b.role));
  const staffMembers = sorted.filter(m => rank(m.role) < 100);
  const devMembers = sorted.filter(m => rank(m.role) >= 100 && rank(m.role) < 200);
  const builderMembers = sorted.filter(m => rank(m.role) >= 200);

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
            Meet Our <span className="text-primary text-glow">Team</span>
          </motion.h2>
          <div className="h-1 w-24 bg-primary mx-auto rounded-full" />
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
          </div>
        ) : staffList.length === 0 ? (
          <p className="text-center text-muted-foreground font-sans">No team members found.</p>
        ) : (
          <>
            {teamGroup("Staff Team", <Shield className="w-6 h-6" />, staffMembers, getRoleGradient, getRoleName)}
            {teamGroup("Development Team", <Code2 className="w-6 h-6" />, devMembers, getRoleGradient, getRoleName)}
            {teamGroup("Build Team", <Hammer className="w-6 h-6" />, builderMembers, getRoleGradient, getRoleName)}
          </>
        )}
      </div>
    </section>
  );
}
