import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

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
  tickerText: "",
  partnerAppsOpen: false,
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

const ServerSettingsContext = createContext<ServerSettings>(defaults);

export function ServerSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ServerSettings>(defaults);

  useEffect(() => {
    fetch(`${BASE}/api/settings`)
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.serverName) {
          const next: ServerSettings = {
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
            tickerText: d.tickerText ?? "",
            partnerAppsOpen: d.partnerAppsOpen ?? false,
          };
          setSettings(next);
          applyColors(next.primaryColor, next.secondaryColor);
          if (next.faviconUrl) applyFavicon(next.faviconUrl);
          document.title = next.serverName;
          const icon = document.querySelector("link[rel='icon']");
          if (icon) icon.setAttribute("data-name", next.serverName);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <ServerSettingsContext.Provider value={settings}>
      {children}
    </ServerSettingsContext.Provider>
  );
}

export const useServerSettings = () => useContext(ServerSettingsContext);
