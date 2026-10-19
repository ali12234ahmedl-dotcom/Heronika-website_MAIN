export interface TargetSection {
  id: string;
  title: string;
  subtitle?: string;
  icon: string;
  isDefault?: boolean;
  displayOrder?: number;
}

export const DEFAULT_TARGET_SECTIONS: TargetSection[] = [
  {
    id: "rules",
    title: "Server Rules",
    subtitle: "Official rules and notices",
    icon: "Shield",
    isDefault: true,
    displayOrder: 1,
  },
  {
    id: "staff-info",
    title: "Staff Info",
    subtitle: "Staff hierarchy, conduct & requirements",
    icon: "UserCheck",
    isDefault: true,
    displayOrder: 2,
  },
  {
    id: "general",
    title: "General Info",
    subtitle: "Server essentials, connection & links",
    icon: "Info",
    isDefault: true,
    displayOrder: 3,
  },
];

export const AVAILABLE_SECTION_ICONS = [
  { value: "Shield", label: "Shield (Rules & Security)" },
  { value: "UserCheck", label: "UserCheck (Staff & Roles)" },
  { value: "Info", label: "Info (Information & Guides)" },
  { value: "Swords", label: "Swords (Combat, PvP & Tiers)" },
  { value: "Flame", label: "Flame (Hot / Events / Tournaments)" },
  { value: "Trophy", label: "Trophy (Ranks & Competitions)" },
  { value: "Star", label: "Star (Highlights & Perks)" },
  { value: "Sparkles", label: "Sparkles (Special & VIP)" },
  { value: "BookOpen", label: "Book (Guidelines & Handbook)" },
  { value: "AlertTriangle", label: "Alert / Warning (Policies)" },
  { value: "CheckCircle2", label: "Checkmark (Requirements)" },
  { value: "Heart", label: "Heart (Community & Whitelist)" },
  { value: "Award", label: "Award (Achievements & Badges)" },
  { value: "Clock", label: "Clock (Schedules & Restarts)" },
  { value: "HelpCircle", label: "Help (FAQ & Support)" },
  { value: "Mail", label: "Mail (Tickets & Appeals)" },
  { value: "Users", label: "Users (Teams & Clans)" },
  { value: "FileText", label: "File (Documents & Terms)" },
  { value: "Zap", label: "Zap (Boosters & Economy)" },
  { value: "Hammer", label: "Hammer (Building & Bans)" },
];

export const STORAGE_KEY = "heronika_target_sections";
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export function slugifySectionId(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatSectionTitle(id: string): string {
  if (!id) return "";
  if (id === "rules") return "Server Rules";
  if (id === "staff-info") return "Staff Info";
  if (id === "general") return "General Info";
  return id
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function getLocalTargetSections(): TargetSection[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TARGET_SECTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_TARGET_SECTIONS;

    // Ensure built-in sections always exist
    const map = new Map<string, TargetSection>();
    DEFAULT_TARGET_SECTIONS.forEach((sec) => map.set(sec.id, sec));
    parsed.forEach((sec: any) => {
      if (sec && typeof sec.id === "string" && sec.id.trim()) {
        const id = sec.id.trim();
        map.set(id, {
          id,
          title: sec.title || formatSectionTitle(id),
          subtitle: sec.subtitle || "",
          icon: sec.icon || (id === "rules" ? "Shield" : id === "staff-info" ? "UserCheck" : "Info"),
          isDefault: DEFAULT_TARGET_SECTIONS.some((d) => d.id === id),
          displayOrder: typeof sec.displayOrder === "number" ? sec.displayOrder : 99,
        });
      }
    });

    return Array.from(map.values()).sort(
      (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
    );
  } catch {
    return DEFAULT_TARGET_SECTIONS;
  }
}

export function setLocalTargetSections(sections: TargetSection[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sections));
    window.dispatchEvent(new CustomEvent("target-sections-updated", { detail: sections }));
  } catch {}
}

export async function fetchTargetSections(token?: string): Promise<TargetSection[]> {
  const local = getLocalTargetSections();
  try {
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(`${BASE}/api/info-cards/sections`, { headers });
    if (res.ok) {
      const serverSections = await res.json();
      if (Array.isArray(serverSections) && serverSections.length > 0) {
        const map = new Map<string, TargetSection>();
        DEFAULT_TARGET_SECTIONS.forEach((s) => map.set(s.id, s));
        local.forEach((s) => map.set(s.id, s));
        serverSections.forEach((s: any) => {
          if (s && typeof s.id === "string" && s.id.trim()) {
            const id = s.id.trim();
            map.set(id, {
              id,
              title: s.title || formatSectionTitle(id),
              subtitle: s.subtitle || "",
              icon: s.icon || "Info",
              isDefault: DEFAULT_TARGET_SECTIONS.some((d) => d.id === id),
              displayOrder: s.displayOrder ?? 99,
            });
          }
        });
        const merged = Array.from(map.values()).sort(
          (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
        );
        setLocalTargetSections(merged);
        return merged;
      }
    }
  } catch {}
  return local;
}

export async function saveTargetSections(
  sections: TargetSection[],
  token?: string
): Promise<TargetSection[]> {
  setLocalTargetSections(sections);
  if (token) {
    try {
      await fetch(`${BASE}/api/info-cards/sections`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(sections),
      });
    } catch {}
  }
  return sections;
}

export function mergeWithCards(
  sections: TargetSection[],
  cards?: Array<{ section?: string; icon?: string | null; subtitle?: string | null }>
): TargetSection[] {
  const map = new Map<string, TargetSection>();
  sections.forEach((s) => map.set(s.id, s));

  if (Array.isArray(cards)) {
    cards.forEach((card) => {
      const secId = String(card.section || "").trim();
      if (secId && !map.has(secId)) {
        map.set(secId, {
          id: secId,
          title: formatSectionTitle(secId),
          subtitle: card.subtitle || "",
          icon: card.icon || "Info",
          isDefault: DEFAULT_TARGET_SECTIONS.some((d) => d.id === secId),
          displayOrder: 99,
        });
      }
    });
  }

  return Array.from(map.values()).sort(
    (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
  );
}
