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
  "coordinator tier tests": { start: "#f97316", end: "#f43f5e" },
  coordinator: { start: "#f97316", end: "#06b6d4" },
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

export function hslStringToHex(hslValue: string | null | undefined): string {
  const clean = (hslValue || "265 84% 58%").trim();
  const match = clean.match(/(?:^|\s)(\d{1,3})\s+(\d{1,3})%\s+(\d{1,3})%/);
  if (!match) return "#8b5cf6";
  const h = Number(match[1]) % 360;
  const s = Number(match[2]) / 100;
  const l = Number(match[3]) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0; let g = 0; let b = 0;
  if (h >= 0 && h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToHsl(hexValue: string): string {
  const clean = hexValue.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "265 84% 58%";
  const value = Number.parseInt(clean, 16);
  const r = ((value >> 16) & 255) / 255;
  const g = ((value >> 8) & 255) / 255;
  const b = (value & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
  }
  h = Math.round(h * 60);
  if (h < 0) h += 360;
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  const hue = Math.round(h);
  const sat = Math.round(s * 100);
  const light = Math.round(l * 100);
  return `${hue} ${sat}% ${light}%`;
}

export function normalizeThemeColor(value: string | null | undefined): string {
  const clean = (value || "265 84% 58%").trim();
  if (!clean) return "265 84% 58%";
  if (clean.startsWith("#")) return hexToHsl(clean);
  if (clean.startsWith("hsl(")) {
    const match = clean.match(/hsl\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*\)/i);
    if (match) return `${match[1]} ${match[2]}% ${match[3]}%`;
  }
  if (clean.includes(",")) return clean.replace(/,/g, " ");
  return clean;
}

export function applyColors(primary: string, secondary: string) {
  const normP = normalizeThemeColor(primary);
  const normS = normalizeThemeColor(secondary);
  // Set directly on documentElement for maximum cross-browser compatibility.
  // Injecting a <style> tag can be stripped by aggressive browser caching,
  // CSP policies, or Safari-specific quirks. Inline style on :root always wins.
  const root = document.documentElement;
  root.style.setProperty("--primary", normP);
  root.style.setProperty("--secondary", normS);
  root.style.setProperty("--accent", normS);
  root.style.setProperty("--ring", normP);
  // Also keep the style tag as a fallback for environments where inline style
  // on :root is not immediately reflected (e.g. some SSR hydration scenarios).
  let style = document.getElementById("theme-color-vars");
  if (!style) {
    style = document.createElement("style");
    style.id = "theme-color-vars";
    document.head.appendChild(style);
  }
  style.textContent = `:root { --primary: ${normP}; --secondary: ${normS}; --accent: ${normS}; --ring: ${normP}; }`;
}

export function applyFavicon(url: string) {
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

export function applySocialMeta(serverName: string, logoUrl?: string) {
  if (serverName) {
    document.title = `${serverName} — Premium Minecraft Server`;
    const setMeta = (attrName: "property" | "name", key: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${key}"]`);
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attrName, key);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    setMeta("property", "og:site_name", serverName);
    setMeta("property", "og:title", serverName);
    setMeta("name", "twitter:title", serverName);

    if (logoUrl) {
      setMeta("property", "og:image", logoUrl);
      setMeta("name", "twitter:image", logoUrl);
    }
  }
}

export function normalizeRoleColorMap(raw: unknown): Record<string, { start: string; end: string; name?: string; permissions?: string[] }> {
  const next: Record<string, { start: string; end: string; name?: string; permissions?: string[] }> = {};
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
    const permissions = Array.isArray((value as any).permissions)
      ? (value as any).permissions.map((p: any) => String(p).trim()).filter(Boolean)
      : undefined;
    const entry = {
      start: String((value as any).start || "#64748b"),
      end: String((value as any).end || "#334155"),
      name: typeof (value as any).name === "string" && (value as any).name.trim() ? (value as any).name.trim() : key,
      ...(permissions && permissions.length > 0 ? { permissions } : {}),
    };
    next[key] = entry;
    next[key.toLowerCase()] = entry;
  });

  return next;
}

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
  roleColors: Record<string, { start: string; end: string; name?: string; permissions?: string[] }>;
  getRoleGradient: (role: string) => { start: string; end: string };
  getRoleName: (role: string) => string;
  refreshRoleColors: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  updateThemeColors: (primary: string, secondary: string) => void;
  updateRoleColors: (newColors: Record<string, { start: string; end: string; name?: string; permissions?: string[] }>) => void;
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
  refreshSettings: async () => {},
  updateThemeColors: () => {},
  updateRoleColors: () => {},
  saveExtraSettings: () => {},
};

function getInitialRoleColors(): Record<string, { start: string; end: string; name?: string }> {
  const baseline: Record<string, { start: string; end: string; name?: string }> = {};
  Object.entries(DEFAULT_ROLE_GRADIENTS).forEach(([k, v]) => {
    baseline[k] = { ...v, name: k };
    baseline[k.toLowerCase()] = { ...v, name: k };
  });
  try {
    const cached = localStorage.getItem("heronika_role_colors");
    if (cached) {
      const parsed = normalizeRoleColorMap(cached);
      return { ...baseline, ...parsed };
    }
  } catch {}
  return baseline;
}

function getInitialThemeColors(): { primary: string; secondary: string } {
  try {
    const cached = localStorage.getItem("heronika_theme_colors");
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed.primary && parsed.secondary) {
        return { primary: normalizeThemeColor(parsed.primary), secondary: normalizeThemeColor(parsed.secondary) };
      }
    }
  } catch {}
  return { primary: defaults.primaryColor, secondary: defaults.secondaryColor };
}

function getInitialExtraSettings(): Partial<ServerSettings> {
  try {
    const cached = localStorage.getItem("heronika_extra_settings");
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {}
  return {};
}

function getInitialBranding(): { serverName: string; logoUrl: string; faviconUrl: string } {
  try {
    const cachedLogo = localStorage.getItem("heronika_server_logo");
    const cachedName = localStorage.getItem("heronika_server_name");
    const cachedFavicon = localStorage.getItem("heronika_server_favicon");
    return {
      serverName: cachedName || defaults.serverName,
      logoUrl: cachedLogo || defaults.logoUrl,
      faviconUrl: cachedFavicon || defaults.faviconUrl,
    };
  } catch {}
  return { serverName: defaults.serverName, logoUrl: defaults.logoUrl, faviconUrl: defaults.faviconUrl };
}

const ServerSettingsContext = createContext<ServerSettings>(defaults);

export function ServerSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Omit<ServerSettings, "getRoleGradient" | "getRoleName" | "refreshRoleColors" | "refreshSettings" | "updateThemeColors" | "updateRoleColors" | "saveExtraSettings">>(() => {
    const initialTheme = getInitialThemeColors();
    const initialRoles = getInitialRoleColors();
    const initialBranding = getInitialBranding();
    const initialExtra = getInitialExtraSettings();
    applyColors(initialTheme.primary, initialTheme.secondary);
    if (initialBranding.faviconUrl) applyFavicon(initialBranding.faviconUrl);
    applySocialMeta(initialBranding.serverName, initialBranding.logoUrl);
    return {
      ...defaults,
      ...initialExtra,
      serverName: initialBranding.serverName || initialExtra.serverName || defaults.serverName,
      logoUrl: initialBranding.logoUrl || initialExtra.logoUrl || defaults.logoUrl,
      faviconUrl: initialBranding.faviconUrl || initialExtra.faviconUrl || defaults.faviconUrl,
      primaryColor: initialTheme.primary,
      secondaryColor: initialTheme.secondary,
      roleColors: initialRoles,
      storeCategories: initialExtra.storeCategories && Array.isArray(initialExtra.storeCategories) && initialExtra.storeCategories.length > 0
        ? initialExtra.storeCategories
        : defaults.storeCategories,
    };
  });

  const fetchRoleColors = useCallback(async () => {
    try {
      const rc = await fetch(`${BASE}/api/role-colors`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null);
      const baseline: Record<string, { start: string; end: string; name?: string }> = {};
      Object.entries(DEFAULT_ROLE_GRADIENTS).forEach(([k, v]) => {
        baseline[k] = { ...v, name: k };
        baseline[k.toLowerCase()] = { ...v, name: k };
      });
      const saved = rc && typeof rc === "object" ? normalizeRoleColorMap(rc) : {};
      const merged = { ...baseline, ...saved };
      try {
        localStorage.setItem("heronika_role_colors", JSON.stringify(merged));
      } catch {}
      setSettings(prev => ({ ...prev, roleColors: merged }));
    } catch {}
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const d = await fetch(`${BASE}/api/settings`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null);
      if (d?.serverName) {
        const normPrimary = normalizeThemeColor(d.primaryColor || defaults.primaryColor);
        const normSecondary = normalizeThemeColor(d.secondaryColor || defaults.secondaryColor);
        try {
          localStorage.setItem("heronika_theme_colors", JSON.stringify({ primary: normPrimary, secondary: normSecondary }));
        } catch {}

        let parsedRoleColors: Record<string, { start: string; end: string; name?: string; permissions?: string[] }> | null = null;
        if (d.roleColors && typeof d.roleColors === "object" && Object.keys(d.roleColors).length > 0) {
          const parsed = normalizeRoleColorMap(d.roleColors);
          const baseline: Record<string, { start: string; end: string; name?: string; permissions?: string[] }> = {};
          Object.entries(DEFAULT_ROLE_GRADIENTS).forEach(([k, v]) => {
            baseline[k] = { ...v, name: k };
            baseline[k.toLowerCase()] = { ...v, name: k };
          });
          parsedRoleColors = { ...baseline, ...parsed };
          try {
            localStorage.setItem("heronika_role_colors", JSON.stringify(parsedRoleColors));
          } catch {}
        }

        setSettings(prev => {
          const updatedRoleColors = parsedRoleColors ?? prev.roleColors;
          return {
            ...prev,
            serverName: d.serverName,
            serverIp: d.serverIp,
            discordUrl: d.discordUrl,
            primaryColor: normPrimary,
            secondaryColor: normSecondary,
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
            roleColors: updatedRoleColors,
          };
        });

        // Load extra customizable settings from localStorage
        const localExtra = localStorage.getItem("heronika_extra_settings");
        if (localExtra) {
          try {
            const parsed = JSON.parse(localExtra);
            setSettings(prev => ({ ...prev, ...parsed }));
          } catch {}
        }

        try {
          if (d.logoUrl) localStorage.setItem("heronika_server_logo", d.logoUrl);
          if (d.serverName) localStorage.setItem("heronika_server_name", d.serverName);
          if (d.faviconUrl) localStorage.setItem("heronika_server_favicon", d.faviconUrl);
        } catch {}

        applyColors(normPrimary, normSecondary);
        if (d.faviconUrl) applyFavicon(d.faviconUrl);
        applySocialMeta(d.serverName, d.logoUrl);
        const icon = document.querySelector("link[rel='icon']");
        if (icon) icon.setAttribute("data-name", d.serverName);
      }
    } catch {}

    // Always load extra customizable settings from localStorage
    try {
      const localExtra = localStorage.getItem("heronika_extra_settings");
      if (localExtra) {
        const parsed = JSON.parse(localExtra);
        if (parsed && typeof parsed === "object") {
          setSettings(prev => ({
            ...prev,
            ...parsed,
            storeCategories: parsed.storeCategories && Array.isArray(parsed.storeCategories) && parsed.storeCategories.length > 0
              ? parsed.storeCategories
              : prev.storeCategories,
          }));
        }
      }
    } catch {}
  }, []);

  const updateThemeColors = useCallback((primary: string, secondary: string) => {
    const normPrimary = normalizeThemeColor(primary);
    const normSecondary = normalizeThemeColor(secondary);
    applyColors(normPrimary, normSecondary);
    try {
      localStorage.setItem("heronika_theme_colors", JSON.stringify({ primary: normPrimary, secondary: normSecondary }));
    } catch {}
    setSettings(prev => ({ ...prev, primaryColor: normPrimary, secondaryColor: normSecondary }));
  }, []);

  const updateRoleColors = useCallback((newColors: Record<string, { start: string; end: string; name?: string }>) => {
    const normalized = normalizeRoleColorMap(newColors);
    const baseline: Record<string, { start: string; end: string; name?: string }> = {};
    Object.entries(DEFAULT_ROLE_GRADIENTS).forEach(([k, v]) => {
      baseline[k] = { ...v, name: k };
      baseline[k.toLowerCase()] = { ...v, name: k };
    });
    const merged = { ...baseline, ...normalized };
    try {
      localStorage.setItem("heronika_role_colors", JSON.stringify(merged));
    } catch {}
    setSettings(prev => ({ ...prev, roleColors: merged }));
  }, []);

  useEffect(() => {
    loadSettings();
    fetchRoleColors();

    const handleRoleColorsUpdated = () => {
      fetchRoleColors();
      loadSettings();
    };

    const handleExtraSettingsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<Partial<ServerSettings>>;
      if (customEvent.detail && typeof customEvent.detail === "object") {
        setSettings(prev => ({ ...prev, ...customEvent.detail }));
      } else {
        loadSettings();
      }
    };

    const handleThemeColorsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<{ primary?: string; secondary?: string }>;
      if (customEvent.detail?.primary && customEvent.detail?.secondary) {
        updateThemeColors(customEvent.detail.primary, customEvent.detail.secondary);
      } else {
        loadSettings();
      }
    };

    const handleServerSettingsUpdated = () => {
      const branding = getInitialBranding();
      if (branding.logoUrl || branding.serverName) {
        setSettings(prev => ({
          ...prev,
          serverName: branding.serverName || prev.serverName,
          logoUrl: branding.logoUrl || prev.logoUrl,
          faviconUrl: branding.faviconUrl || prev.faviconUrl,
        }));
        if (branding.faviconUrl) applyFavicon(branding.faviconUrl);
        applySocialMeta(branding.serverName, branding.logoUrl);
      }
      loadSettings();
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "heronika_theme_colors" || e.key === "heronika_role_colors" || e.key === "heronika_extra_settings" || e.key === "heronika_server_logo" || e.key === "heronika_server_name" || e.key === "heronika_server_favicon") {
        const branding = getInitialBranding();
        setSettings(prev => ({
          ...prev,
          serverName: branding.serverName || prev.serverName,
          logoUrl: branding.logoUrl || prev.logoUrl,
          faviconUrl: branding.faviconUrl || prev.faviconUrl,
        }));
        loadSettings();
        fetchRoleColors();
      }
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        // Re-apply colors when the tab becomes visible again.
        // Some browsers strip dynamically injected styles when a tab is backgrounded/suspended.
        setSettings(prev => {
          applyColors(prev.primaryColor, prev.secondaryColor);
          return prev;
        });
      }
    };

    window.addEventListener("role-colors-updated", handleRoleColorsUpdated);
    window.addEventListener("theme-colors-updated", handleThemeColorsUpdated);
    window.addEventListener("server-settings-updated", handleServerSettingsUpdated);
    window.addEventListener("extra-settings-updated", handleExtraSettingsUpdated);
    window.addEventListener("storage", handleStorage);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("role-colors-updated", handleRoleColorsUpdated);
      window.removeEventListener("theme-colors-updated", handleThemeColorsUpdated);
      window.removeEventListener("server-settings-updated", handleServerSettingsUpdated);
      window.removeEventListener("extra-settings-updated", handleExtraSettingsUpdated);
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [loadSettings, fetchRoleColors, updateThemeColors]);

  const getRoleGradient = useCallback((role: string) => {
    const clean = String(role || "").toLowerCase().trim();
    const key = String(role || "").trim();
    const found = settings.roleColors[clean] || settings.roleColors[key];
    if (found?.start && found?.end) {
      return { start: found.start, end: found.end };
    }
    return DEFAULT_ROLE_GRADIENTS[clean] ?? DEFAULT_ROLE_GRADIENTS[key] ?? { start: "#64748b", end: "#334155" };
  }, [settings.roleColors]);

  const getRoleName = useCallback((role: string) => {
    const clean = String(role || "").toLowerCase().trim();
    const key = String(role || "").trim();
    const c = settings.roleColors[clean] ?? settings.roleColors[key];
    return c?.name || role;
  }, [settings.roleColors]);

  const saveExtraSettings = useCallback((newSettings: Partial<ServerSettings>) => {
    setSettings(prev => {
      const merged = { ...prev, ...newSettings };
      const extraFields = {
        appsOpen: merged.appsOpen,
        storeCategories: merged.storeCategories,
        whyChooseUs: merged.whyChooseUs,
        rules: merged.rules
      };
      try {
        localStorage.setItem("heronika_extra_settings", JSON.stringify(extraFields));
      } catch {}
      window.dispatchEvent(new CustomEvent("extra-settings-updated", { detail: extraFields }));
      window.dispatchEvent(new Event("server-settings-updated"));
      return merged;
    });
  }, []);

  return (
    <ServerSettingsContext.Provider
      value={{
        ...settings,
        getRoleGradient,
        getRoleName,
        refreshRoleColors: fetchRoleColors,
        refreshSettings: loadSettings,
        updateThemeColors,
        updateRoleColors,
        saveExtraSettings,
      }}
    >
      {children}
    </ServerSettingsContext.Provider>
  );
}

export const useServerSettings = () => useContext(ServerSettingsContext);

