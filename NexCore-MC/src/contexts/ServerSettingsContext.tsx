import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export const DEFAULT_ROLE_GRADIENTS: Record<string, { start: string; end: string }> = {
  apex: { start: "#f59e0b", end: "#ef4444" },
  administrator: { start: "#a855f7", end: "#6366f1" },
  admin: { start: "#a855f7", end: "#6366f1" },
  supervisor: { start: "#3b82f6", end: "#06b6d4" },
  associate: { start: "#06b6d4", end: "#22d3ee" },
  apprentice: { start: "#38bdf8", end: "#14b8a6" },
  "tier test coordinator": { start: "#f97316", end: "#f43f5e" },
  "tier test manager": { start: "#22c55e", end: "#0ea5e9" },
  "developer+": { start: "#ec4899", end: "#8b5cf6" },
  developer: { start: "#d946ef", end: "#f472b6" },
  builder: { start: "#10b981", end: "#84cc16" },
  staff: { start: "#38bdf8", end: "#14b8a6" },
  owner: { start: "#f59e0b", end: "#ef4444" },
  "co-owner": { start: "#fb923c", end: "#f59e0b" },
  sovereign: { start: "#f43f5e", end: "#8b5cf6" },
  divine: { start: "#fde047", end: "#f59e0b" },
  reaper: { start: "#7c3aed", end: "#991b1b" },
  titan: { start: "#ea580c", end: "#b91c1c" },
  knight: { start: "#94a3b8", end: "#2563eb" },
  rogue: { start: "#10b981", end: "#065f46" },
  player: { start: "#64748b", end: "#334155" },
};

export interface ServerSettings {
  serverName: string;
  serverIp: string;
  discordUrl: string;
  primaryColor: string;
  secondaryColor: string;
  bannerEnabled: boolean;
  bannerText: string;
  bannerColor: string;
  bannerLink: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  maintenanceSubtitle: string;
  faviconUrl: string;
  logoUrl: string;
  tickerText: string;
  partnerAppsOpen: boolean;
  appsOpen: { staff: boolean; builder: boolean; developer: boolean };
  storeCategories: { id: string; label: string; icon: string; color: string }[];
  whyChooseUs: { icon: string; title: string; description: string }[];
  rules: { category: string; icon: string; items: string[] }[];
  roleColors: Record<string, { start: string; end: string; name?: string }>;
  getRoleGradient: (role: string) => { start: string; end: string };
  getRoleName: (role: string) => string;
  refreshRoleColors: () => Promise<void>;
  saveExtraSettings: (newSettings: Partial<ServerSettings>) => void;
}

const defaults: ServerSettings = {
  serverName: "HERONIKA NETWORK",
  serverIp: "Play.heronika.com",
  discordUrl: "https://discord.gg/heronika",
  primaryColor: "265 84% 58%",
  secondaryColor: "45 97% 54%",
  bannerEnabled: false,
  bannerText: "",
  bannerColor: "primary",
  bannerLink: "",
  maintenanceMode: false,
  maintenanceMessage: "We are performing scheduled maintenance.",
  maintenanceSubtitle: "We'll be back shortly. Follow our Discord for live updates.",
  faviconUrl: "/images/heronika-favicon.png",
  logoUrl: "/images/heronika-logo.png",
  tickerText: "🎉 Welcome to HERONIKA! Season 1 is now live! | Store sale active! | Join our Discord 🎉",
  partnerAppsOpen: true,
  appsOpen: { staff: true, builder: true, developer: true },
  storeCategories: [
    { id: "lifesteal", label: "LifeSteal Ranks", icon: "Swords", color: "from-red-500 to-orange-500" },
    { id: "bedwars", label: "BedWars Ranks", icon: "Bed", color: "from-sky-500 to-blue-500" },
    { id: "ls-money", label: "LifeSteal Money", icon: "Sparkles", color: "from-green-500 to-emerald-500" },
    { id: "bw-coins", label: "BedWars Coins", icon: "Zap", color: "from-amber-400 to-yellow-500" }
  ],
  whyChooseUs: [
    { icon: "Swords", title: "Custom Gamemodes", description: "Experience completely unique mechanics and features you won't find anywhere else." },
    { icon: "Zap", title: "Zero Lag", description: "Our servers are hosted on premium hardware to ensure a buttery smooth experience." },
    { icon: "Shield", title: "Active Staff", description: "Our dedicated moderation team is available 24/7 to keep the community safe." }
  ],
  rules: [
    { category: "General Rules", icon: "Book", items: ["Be respectful to all players and staff members.", "No spamming, advertising, or inappropriate content.", "Do not bypass punishments or exploit bugs."] },
    { category: "Gameplay Rules", icon: "Gamepad", items: ["No hacking, cheating, or use of unauthorized modifications.", "Do not use macros or automated scripts.", "No cross-teaming in solo game modes."] }
  ],
  roleColors: {},
  getRoleGradient: (role: string) => {
    const clean = String(role || "").toLowerCase().trim();
    return DEFAULT_ROLE_GRADIENTS[clean] ?? DEFAULT_ROLE_GRADIENTS[role] ?? { start: "#64748b", end: "#334155" };
  },
  getRoleName: (role: string) => {
    return role;
  },
  refreshRoleColors: async () => {},
};

function applyColors(primary: string, secondary: string) {
  let style = document.getElementById("theme-color-vars");
  if (!style) {
    style = document.createElement("style");
    style.id = "theme-color-vars";
    document.head.appendChild(style);
  }
  style.textContent = `:root { --primary: ${primary}; --secondary: ${secondary}; --accent: ${secondary}; --ring: ${primary}; }`;
}

function applyFavicon(url: string) {
  if (!url) return;
  const links = document.querySelectorAll("link[rel*='icon']");
  links.forEach(el => el.remove());
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = url;
  document.head.appendChild(link);
  const apple = document.createElement("link");
  apple.rel = "apple-touch-icon";
  apple.href = url;
  document.head.appendChild(apple);
}

function normalizeRoleColorMap(raw: unknown): Record<string, { start: string; end: string; name?: string }> {
  const next: Record<string, { start: string; end: string; name?: string }> = {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return normalizeRoleColorMap(parsed);
    } catch {}
    return next;
  }
  if (!raw || typeof raw !== "object") return next;

  Object.entries(raw as Record<string, any>).forEach(([rawKey, value]) => {
    if (!rawKey || typeof value !== "object" || value === null) return;
    const key = String(rawKey).trim();
    if (!key) return;
    const entry = {
      start: String((value as any).start || "#64748b"),
      end: String((value as any).end || "#334155"),
      name: typeof (value as any).name === "string" && (value as any).name.trim() ? (value as any).name.trim() : key,
    };
    next[key] = entry;
    next[key.toLowerCase()] = entry;
  });

  return next;
}

function parseRoleColorsJson(raw: unknown): Record<string, { start: string; end: string; name?: string }> {
  return normalizeRoleColorMap(raw);
}

const ServerSettingsContext = createContext<ServerSettings>(defaults);

export function ServerSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Omit<ServerSettings, "getRoleGradient" | "refreshRoleColors">>(defaults);

  const fetchRoleColors = useCallback(async () => {
    try {
      const rc = await fetch(`${BASE}/api/role-colors`).then(r => r.ok ? r.json() : null);
      // Build baseline from DEFAULT_ROLE_GRADIENTS so all roles always have a color
      const baseline: Record<string, { start: string; end: string; name?: string }> = {};
      Object.entries(DEFAULT_ROLE_GRADIENTS).forEach(([k, v]) => {
        baseline[k] = { ...v, name: k };
      });
      const saved = rc && typeof rc === "object" ? normalizeRoleColorMap(rc) : {};
      setSettings(prev => ({ ...prev, roleColors: { ...baseline, ...saved } }));
    } catch {}
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const d = await fetch(`${BASE}/api/settings`).then(r => r.ok ? r.json() : null);
      if (d?.serverName) {
        const customRoleColors = parseRoleColorsJson(d.roleColors);
        setSettings(prev => ({
          ...prev,
          serverName: d.serverName,
          serverIp: d.serverIp,
          discordUrl: d.discordUrl,
          primaryColor: d.primaryColor || defaults.primaryColor,
          secondaryColor: d.secondaryColor || defaults.secondaryColor,
          bannerEnabled: d.bannerEnabled ?? false,
          bannerText: d.bannerText ?? "",
          bannerColor: d.bannerColor ?? "primary",
          bannerLink: d.bannerLink ?? "",
          maintenanceMode: d.maintenanceMode ?? false,
          maintenanceMessage: d.maintenanceMessage || defaults.maintenanceMessage,
          maintenanceSubtitle: d.maintenanceSubtitle || defaults.maintenanceSubtitle,
          faviconUrl: d.faviconUrl ?? "",
          logoUrl: d.logoUrl ?? "",
          tickerText: d.tickerText || defaults.tickerText,
          partnerAppsOpen: d.partnerAppsOpen ?? true,
          roleColors: { ...Object.fromEntries(Object.entries(DEFAULT_ROLE_GRADIENTS).map(([k,v]) => [k, {...v, name: k}])), ...normalizeRoleColorMap(prev.roleColors), ...customRoleColors },
        }));
        
        // Load extra customizable settings from localStorage for now (mocking backend)
        const localExtra = localStorage.getItem("heronika_extra_settings");
        if (localExtra) {
          try {
            const parsed = JSON.parse(localExtra);
            setSettings(prev => ({ ...prev, ...parsed }));
          } catch {}
        }
        
        applyColors(d.primaryColor || defaults.primaryColor, d.secondaryColor || defaults.secondaryColor);
        if (d.faviconUrl) applyFavicon(d.faviconUrl);
        document.title = d.serverName;
        const icon = document.querySelector("link[rel='icon']");
        if (icon) icon.setAttribute("data-name", d.serverName);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadSettings();
    fetchRoleColors();

    const handleRoleColorsUpdated = () => {
      fetchRoleColors();
      loadSettings();
    };
    window.addEventListener("role-colors-updated", handleRoleColorsUpdated);
    return () => window.removeEventListener("role-colors-updated", handleRoleColorsUpdated);
  }, [loadSettings, fetchRoleColors]);

  const getRoleGradient = useCallback((role: string) => {
    const clean = String(role || "").toLowerCase().trim();
    const key = String(role || "").trim();
    return (
      settings.roleColors[key] ??
      settings.roleColors[clean] ??
      DEFAULT_ROLE_GRADIENTS[clean] ??
      DEFAULT_ROLE_GRADIENTS[key] ?? { start: "#64748b", end: "#334155" }
    );
  }, [settings.roleColors]);

  const getRoleName = useCallback((role: string) => {
    const clean = String(role || "").toLowerCase().trim();
    const key = String(role || "").trim();
    const c = settings.roleColors[key] ?? settings.roleColors[clean];
    return c?.name || role;
  }, [settings.roleColors]);

  const saveExtraSettings = useCallback((newSettings: Partial<ServerSettings>) => {
    setSettings(prev => {
      const merged = { ...prev, ...newSettings };
      
      // Save extra fields to localStorage to mock backend persistence
      const extraFields = {
        appsOpen: merged.appsOpen,
        storeCategories: merged.storeCategories,
        whyChooseUs: merged.whyChooseUs,
        rules: merged.rules
      };
      localStorage.setItem("heronika_extra_settings", JSON.stringify(extraFields));
      
      return merged;
    });
  }, []);

  return (
    <ServerSettingsContext.Provider value={{ ...settings, getRoleGradient, getRoleName, refreshRoleColors: fetchRoleColors, saveExtraSettings }}>
      {children}
    </ServerSettingsContext.Provider>
  );
}

export const useServerSettings = () => useContext(ServerSettingsContext);
