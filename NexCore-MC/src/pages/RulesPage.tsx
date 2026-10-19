import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { motion } from "framer-motion";
import {
  BookOpen, Shield, Loader2, AlertTriangle, Info, FileText, UserCheck, CheckCircle2, ChevronRight,
  Star, Sparkles, Heart, Award, Flame, Clock, Swords, HelpCircle, Mail, Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  TargetSection,
  DEFAULT_TARGET_SECTIONS,
  fetchTargetSections,
  mergeWithCards,
} from "@/lib/targetSections";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface Rule {
  id: number;
  category: string;
  rule: string;
  displayOrder: number;
}

export interface InfoCard {
  id: number;
  section: string;
  category?: string | null;
  title: string;
  subtitle?: string | null;
  content: string;
  icon?: string | null;
  displayOrder?: number;
  active?: boolean;
}

function getCardIcon(iconName?: string | null, className = "w-5 h-5") {
  switch (iconName?.toLowerCase()) {
    case "usercheck": return <UserCheck className={className} />;
    case "shield": return <Shield className={className} />;
    case "alerttriangle": case "alert": case "warning": return <AlertTriangle className={className} />;
    case "checkcircle2": case "check": return <CheckCircle2 className={className} />;
    case "bookopen": case "book": return <BookOpen className={className} />;
    case "filetext": case "file": return <FileText className={className} />;
    case "star": return <Star className={className} />;
    case "sparkles": return <Sparkles className={className} />;
    case "heart": return <Heart className={className} />;
    case "award": return <Award className={className} />;
    case "flame": return <Flame className={className} />;
    case "clock": return <Clock className={className} />;
    case "swords": return <Swords className={className} />;
    case "helpcircle": case "help": return <HelpCircle className={className} />;
    case "mail": return <Mail className={className} />;
    case "users": return <Users className={className} />;
    default: return <Info className={className} />;
  }
}

function renderFormattedLine(line: string) {
  const parts: (string | React.ReactNode)[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|__[^_]+__|~~[^~]+~~)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.substring(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(<strong key={match.index} className="font-bold text-white">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(<em key={match.index} className="italic text-gray-200">{token.slice(1, -1)}</em>);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(<code key={match.index} className="px-1.5 py-0.5 rounded bg-white/10 text-primary font-mono text-xs border border-white/10">{token.slice(1, -1)}</code>);
    } else if (token.startsWith("__") && token.endsWith("__")) {
      parts.push(<u key={match.index} className="underline underline-offset-2 text-white">{token.slice(2, -2)}</u>);
    } else if (token.startsWith("~~") && token.endsWith("~~")) {
      parts.push(<s key={match.index} className="line-through text-muted-foreground">{token.slice(2, -2)}</s>);
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    parts.push(line.substring(lastIndex));
  }
  return parts.length > 0 ? parts : line;
}

export function FormattedRuleText({ text }: { text: string }) {
  const lines = (text || "").split("\n");
  return (
    <div className="space-y-1 whitespace-pre-wrap font-sans text-sm leading-relaxed text-gray-300">
      {lines.map((line, idx) => {
        const isBullet = /^(\s*)[-*•]\s+(.*)$/.test(line);
        if (isBullet) {
          const content = line.replace(/^(\s*)[-*•]\s+/, "");
          return (
            <div key={idx} className="flex items-start gap-2 pl-2">
              <span className="text-primary mt-1 text-xs select-none">•</span>
              <span className="flex-1">{renderFormattedLine(content)}</span>
            </div>
          );
        }
        return (
          <div key={idx} className={line.trim() === "" ? "h-2" : ""}>
            {renderFormattedLine(line)}
          </div>
        );
      })}
    </div>
  );
}

const DEFAULT_STAFF_INFOS = [
  {
    title: "Staff Hierarchy & Responsibilities",
    items: [
      "**Apex / Executive Management**: Oversees all operations, development, staffing decisions, and community leadership.",
      "**Administrator**: Manages daily moderation staff, handles ban appeals, evaluates staff applications, and resolves complex player reports.",
      "**Supervisor & Manager**: Supervises support tickets, tier testing procedures, in-game events, and staff performance.",
      "**Tier Test Coordinator / Manager**: Conducts tier evaluations, updates official tier test leaderboards, and enforces tier rules.",
      "**Apprentice / Support Staff**: Assists players on Discord and in-game, handles basic reports, and monitors public chat.",
    ]
  },
  {
    title: "Staff Code of Conduct & Expectations",
    items: [
      "Maintain extreme professionalism and neutrality in all player interactions and dispute resolutions.",
      "Never abuse staff permissions, commands, or private information for personal gain or favoritism.",
      "Keep all internal staff channels, private evidence, and staff discussions completely confidential.",
      "Log all punishments (mutes, bans, kicks) with valid evidence and documentation.",
    ]
  },
  {
    title: "How to Apply for Staff & Requirements",
    items: [
      "Must be at least 15 years old with an active Discord account and clean player punishment history.",
      "Must have a minimum of 20 hours played on Heronika Network across gamemodes.",
      "Submit your official application under the **Apply** section on the website.",
      "Applications are reviewed within 48–72 hours by Administration. Do not ping staff regarding application status.",
    ]
  }
];

export default function RulesPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [infoCards, setInfoCards] = useState<InfoCard[]>([]);
  const [sections, setSections] = useState<TargetSection[]>(DEFAULT_TARGET_SECTIONS);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("rules");

  useEffect(() => {
    Promise.all([
      fetch(`${BASE}/api/rules`).then(r => r.ok ? r.json() : []).catch(() => []),
      fetch(`${BASE}/api/info-cards`).then(r => r.ok ? r.json() : []).catch(() => []),
      fetchTargetSections(),
    ]).then(([rulesData, cardsData, loadedSections]) => {
      const cards = Array.isArray(cardsData) ? cardsData : [];
      setRules(Array.isArray(rulesData) ? rulesData : []);
      setInfoCards(cards);
      const merged = mergeWithCards(loadedSections, cards);
      setSections(merged);
      setLoading(false);
    }).catch(() => setLoading(false));

    const handleSectionsUpdate = () => {
      fetchTargetSections().then(loaded => {
        setSections(prev => mergeWithCards(loaded, infoCards));
      });
    };
    window.addEventListener("target-sections-updated", handleSectionsUpdate);
    return () => window.removeEventListener("target-sections-updated", handleSectionsUpdate);
  }, []);

  const serverRuleCategories = Array.from(new Set(rules.filter(r => !r.category.toLowerCase().includes("staff")).map(r => r.category)));
  const staffRuleCategories = Array.from(new Set(rules.filter(r => r.category.toLowerCase().includes("staff")).map(r => r.category)));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      <section className="relative pt-32 pb-8 text-center">
        <div className="absolute inset-0 bg-gradient-to-b from-accent/5 to-transparent pointer-events-none" />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-accent/30 bg-accent/10 mb-6"
          >
            <BookOpen className="w-4 h-4 text-accent" />
            <span className="text-accent font-heading font-semibold uppercase tracking-wider text-sm">Official Guidelines</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-6xl font-display font-black text-white uppercase mb-4 tracking-tight"
          >
            Rules & <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">Informations</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-muted-foreground font-heading text-lg max-w-2xl mx-auto"
          >
            Read and follow these rules and guidelines to keep the community fun, safe, and structured.
          </motion.p>

          {/* Navigation Sub-Tabs (Dynamic Target Sections) */}
          <div className="flex items-center justify-center gap-2.5 mt-8 flex-wrap">
            {sections.map(sec => {
              const isActive = activeTab === sec.id;
              const count = sec.id === "rules"
                ? rules.length + infoCards.filter(c => c.section === "rules").length
                : infoCards.filter(c => c.section === sec.id).length;
              return (
                <button
                  key={sec.id}
                  onClick={() => setActiveTab(sec.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-heading font-bold text-xs uppercase tracking-wider transition-all ${
                    isActive
                      ? "bg-primary text-white shadow-lg shadow-primary/25 border border-primary scale-[1.02]"
                      : "bg-card border border-border/40 text-muted-foreground hover:text-white hover:bg-white/5"
                  }`}
                >
                  {getCardIcon(sec.icon, "w-4 h-4")}
                  {sec.title}
                  {count > 0 && (
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                      isActive ? "bg-white/20 text-white" : "bg-white/5 text-muted-foreground"
                    }`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="py-10">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* TAB 1: SERVER RULES */}
          {activeTab === "rules" && (
            <div className="space-y-8">
              {/* Dynamic Notice & Guidance Boxes */}
              {infoCards.filter(c => c.section === "rules").length > 0 ? (
                infoCards.filter(c => c.section === "rules").sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((card, idx) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 flex items-start gap-3.5 shadow-lg shadow-black/20"
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                      {getCardIcon(card.icon, "w-4 h-4")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        {card.category && (
                          <span className="text-xs font-heading font-bold text-amber-400 uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">
                            {card.category}
                          </span>
                        )}
                        <h3 className="text-white font-display font-bold text-base">{card.title}</h3>
                      </div>
                      {card.subtitle && <p className="text-xs text-muted-foreground font-sans mb-2">{card.subtitle}</p>}
                      <FormattedRuleText text={card.content} />
                    </div>
                  </motion.div>
                ))
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 flex items-start gap-3"
                >
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-amber-400 font-heading font-bold uppercase tracking-wider text-sm mb-1">Notice</p>
                    <p className="text-muted-foreground font-sans text-sm">Breaking server rules may result in a warning, mute, kick, or permanent ban. Ignorance of rules is not an excuse.</p>
                  </div>
                </motion.div>
              )}

              {loading ? (
                <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
              ) : serverRuleCategories.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Shield className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider">No server rules published yet</p>
                </div>
              ) : (
                serverRuleCategories.map((cat, catIdx) => {
                  const catRules = rules.filter(r => r.category === cat);
                  return (
                    <motion.div
                      key={cat}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: catIdx * 0.08 }}
                      className="bg-card border border-border/40 rounded-2xl overflow-hidden shadow-lg shadow-black/20"
                    >
                      <div className="flex items-center gap-3 px-6 py-4 border-b border-border/30 bg-white/2">
                        <Shield className="w-4 h-4 text-primary shrink-0" />
                        <h2 className="font-display font-black text-white uppercase tracking-wider">{cat}</h2>
                        <span className="ml-auto text-xs font-heading text-muted-foreground">{catRules.length} rule{catRules.length !== 1 ? "s" : ""}</span>
                      </div>
                      <div className="divide-y divide-border/20">
                        {catRules.map((rule, i) => (
                          <div key={rule.id} className="flex items-start gap-4 px-6 py-4 hover:bg-white/2 transition-colors">
                            <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                              <span className="text-primary font-display font-black text-xs">{i + 1}</span>
                            </div>
                            <div className="flex-1 pt-0.5">
                              <FormattedRuleText text={rule.rule} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: STAFF INFORMATIONS */}
          {activeTab === "staff-info" && (
            <div className="space-y-8">
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-primary/10 border border-primary/30 rounded-2xl p-5 flex items-start gap-3"
              >
                <UserCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="text-primary font-heading font-bold uppercase tracking-wider text-sm mb-1">Staff Informations Hub</p>
                  <p className="text-muted-foreground font-sans text-sm">Guidelines, role expectations, and code of conduct for staff members and applicants on Heronika Network.</p>
                </div>
              </motion.div>

              {staffRuleCategories.map((cat, catIdx) => {
                const catRules = rules.filter(r => r.category === cat);
                return (
                  <motion.div
                    key={cat}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: catIdx * 0.08 }}
                    className="bg-card border border-border/40 rounded-2xl overflow-hidden shadow-lg shadow-black/20"
                  >
                    <div className="flex items-center gap-3 px-6 py-4 border-b border-border/30 bg-white/2">
                      <UserCheck className="w-4 h-4 text-accent shrink-0" />
                      <h2 className="font-display font-black text-white uppercase tracking-wider">{cat}</h2>
                      <span className="ml-auto text-xs font-heading text-muted-foreground">{catRules.length} item{catRules.length !== 1 ? "s" : ""}</span>
                    </div>
                    <div className="divide-y divide-border/20">
                      {catRules.map((rule, i) => (
                        <div key={rule.id} className="flex items-start gap-4 px-6 py-4 hover:bg-white/2 transition-colors">
                          <div className="w-7 h-7 rounded-lg bg-accent/10 border border-accent/20 flex items-center justify-center shrink-0 mt-0.5">
                            <span className="text-accent font-display font-black text-xs">{i + 1}</span>
                          </div>
                          <div className="flex-1 pt-0.5">
                            <FormattedRuleText text={rule.rule} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                );
              })}

              {/* Dynamic Staff Information Cards with Fallback to DEFAULT_STAFF_INFOS */}
              {infoCards.filter(c => c.section === "staff-info").length > 0 ? (
                infoCards.filter(c => c.section === "staff-info").sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((card, idx) => (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.08 }}
                    className="bg-card border border-border/40 rounded-2xl overflow-hidden shadow-lg shadow-black/20 p-6 space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 mt-0.5">
                        {getCardIcon(card.icon, "w-5 h-5")}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          {card.category && (
                            <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-primary px-2.5 py-0.5 rounded-full bg-primary/10 border border-primary/20">
                              {card.category}
                            </span>
                          )}
                          <h3 className="font-display font-black text-white text-lg uppercase tracking-wider">
                            {card.title}
                          </h3>
                        </div>
                        {card.subtitle && (
                          <p className="text-xs text-muted-foreground font-sans mt-0.5">{card.subtitle}</p>
                        )}
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-background/50 border border-border/30">
                      <FormattedRuleText text={card.content} />
                    </div>
                  </motion.div>
                ))
              ) : (
                DEFAULT_STAFF_INFOS.map((section, idx) => (
                  <motion.div
                    key={section.title}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.08 }}
                    className="bg-card border border-border/40 rounded-2xl overflow-hidden shadow-lg shadow-black/20 p-6 space-y-4"
                  >
                    <h3 className="font-display font-black text-white text-lg uppercase tracking-wider flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-primary" />
                      {section.title}
                    </h3>
                    <div className="space-y-2.5">
                      {section.items.map((item, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-background/50 border border-border/30">
                          <ChevronRight className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <FormattedRuleText text={item} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: GENERAL SERVER INFO */}
          {activeTab === "general" && (
            <div className="space-y-6">
              {/* Dynamic General Cards or Default Essentials */}
              {infoCards.filter(c => c.section === "general").length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {infoCards.filter(c => c.section === "general").sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((card, idx) => (
                    <motion.div
                      key={card.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.06 }}
                      className="bg-card border border-border/40 rounded-2xl p-6 flex flex-col justify-between shadow-lg shadow-black/20 hover:border-primary/30 transition-all"
                    >
                      <div>
                        <div className="flex items-center gap-3 border-b border-border/30 pb-3 mb-3">
                          <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                            {getCardIcon(card.icon, "w-5 h-5")}
                          </div>
                          <div className="flex-1 min-w-0">
                            {card.category && (
                              <span className="text-[10px] font-heading font-bold uppercase tracking-wider text-primary">
                                {card.category}
                              </span>
                            )}
                            <h3 className="font-display font-bold text-white text-lg leading-tight">{card.title}</h3>
                          </div>
                        </div>
                        {card.subtitle && <p className="text-xs text-muted-foreground font-sans mb-3">{card.subtitle}</p>}
                        <div className="p-3.5 rounded-xl bg-background/60 border border-border/30">
                          <FormattedRuleText text={card.content} />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-card border border-border/40 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center gap-3 border-b border-border/30 pb-4">
                    <Info className="w-6 h-6 text-primary" />
                    <div>
                      <h2 className="font-display font-black text-white text-xl uppercase">Heronika Network Essentials</h2>
                      <p className="text-muted-foreground text-xs font-sans">Official server information and key resources</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="bg-background/60 border border-border/40 rounded-xl p-4 space-y-1">
                      <span className="text-xs font-heading uppercase text-muted-foreground font-semibold">Server IP Address</span>
                      <p className="text-white font-mono font-bold text-base">Play.heronika.com</p>
                      <p className="text-xs text-muted-foreground font-sans">Supports Java Edition 1.16 - 1.20+</p>
                    </div>
                    <div className="bg-background/60 border border-border/40 rounded-xl p-4 space-y-1">
                      <span className="text-xs font-heading uppercase text-muted-foreground font-semibold">Official Discord</span>
                      <p className="text-accent font-sans font-bold text-base">discord.gg/heronika</p>
                      <p className="text-xs text-muted-foreground font-sans">Support tickets, community events & announcements</p>
                    </div>
                    <div className="bg-background/60 border border-border/40 rounded-xl p-4 space-y-1">
                      <span className="text-xs font-heading uppercase text-muted-foreground font-semibold">Official Store</span>
                      <p className="text-primary font-sans font-bold text-base">store.heronika.com</p>
                      <p className="text-xs text-muted-foreground font-sans">Ranks, cosmetics, keys & server support items</p>
                    </div>
                    <div className="bg-background/60 border border-border/40 rounded-xl p-4 space-y-1">
                      <span className="text-xs font-heading uppercase text-muted-foreground font-semibold">Support & Appeals</span>
                      <p className="text-white font-sans font-bold text-base">heronika.com/support</p>
                      <p className="text-xs text-muted-foreground font-sans">Ban appeals, mute appeals & player reports</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </div>
          )}

          {/* TAB: CUSTOM TARGET SECTIONS */}
          {activeTab !== "rules" && activeTab !== "staff-info" && activeTab !== "general" && (() => {
            const currentSec = sections.find(s => s.id === activeTab);
            const secCards = infoCards
              .filter(c => c.section === activeTab && (c.active !== false))
              .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
            return (
              <div className="space-y-6">
                {currentSec && (
                  <div className="flex items-center gap-3 border-b border-border/30 pb-4 mb-2">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                      {getCardIcon(currentSec.icon, "w-5 h-5")}
                    </div>
                    <div>
                      <h2 className="font-display font-black text-white text-xl uppercase">{currentSec.title}</h2>
                      {currentSec.subtitle && <p className="text-muted-foreground text-xs font-sans">{currentSec.subtitle}</p>}
                    </div>
                  </div>
                )}

                {secCards.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {secCards.map((card, idx) => (
                      <motion.div
                        key={card.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className="bg-card border border-border/40 rounded-2xl p-6 flex flex-col justify-between shadow-lg shadow-black/20 hover:border-primary/40 transition-all"
                      >
                        <div>
                          <div className="flex items-center gap-3 border-b border-border/30 pb-3 mb-3">
                            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                              {getCardIcon(card.icon, "w-5 h-5")}
                            </div>
                            <div className="flex-1 min-w-0">
                              {card.category && (
                                <span className="text-[10px] font-heading font-bold uppercase tracking-wider text-primary">
                                  {card.category}
                                </span>
                              )}
                              <h3 className="font-display font-bold text-white text-lg leading-tight">{card.title}</h3>
                            </div>
                          </div>
                          {card.subtitle && <p className="text-xs text-muted-foreground font-sans mb-3">{card.subtitle}</p>}
                          <div className="p-3.5 rounded-xl bg-background/60 border border-border/30">
                            <FormattedRuleText text={card.content} />
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-card border border-border/40 rounded-2xl p-12 text-center space-y-3"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground mx-auto">
                      {getCardIcon(currentSec?.icon, "w-6 h-6")}
                    </div>
                    <h3 className="text-white font-display font-bold text-lg uppercase">{currentSec?.title || "Custom Section"}</h3>
                    <p className="text-muted-foreground font-heading text-sm max-w-md mx-auto">
                      No published cards or notices in this section yet.
                    </p>
                  </motion.div>
                )}
              </div>
            );
          })()}
        </div>
      </section>

      <Footer />
    </div>
  );
}
