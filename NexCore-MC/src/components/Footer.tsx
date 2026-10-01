import { Twitter, Youtube, Instagram } from "lucide-react";
import { useServerStatus } from "@/hooks/useServerStatus";
import { useServerSettings } from "@/contexts/ServerSettingsContext";

export function Footer() {
  const server = useServerStatus();
  const { serverName, discordUrl, logoUrl } = useServerSettings();
  const quickLinks = [
    { label: "Home", href: "/" },
    { label: "Store", href: "/store" },
    { label: "Rules & Informations", href: "/rules" },
    { label: "Vote", href: "/vote" },
    { label: "Our Team", href: "/staff" },
  ];

  const supportLinks = [
    { label: "Help Center", href: "/support" },
    { label: "Discord Ticket", href: discordUrl || "/support", external: true },
    { label: "Ban Appeal", href: "/ban-appeal" },
    { label: "Report Player", href: "/report-player" },
    { label: "FAQ", href: "/faq" },
  ];
  return (
    <footer className="bg-card border-t border-border pt-16 pb-8 relative">
      {}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-primary to-transparent opacity-60 shadow-[0_0_20px_hsl(var(--primary)_/_0.8)]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
          
          <div className="md:col-span-2">
            <div className="flex items-center gap-4 mb-6">
              <img
                src={logoUrl || `${import.meta.env.BASE_URL}images/heronika-logo.png`}
                alt="Server Logo"
                className="h-16 w-16 object-contain drop-shadow-[0_0_12px_hsl(var(--primary)_/_0.6)] hover:scale-105 transition-transform"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}images/heronika-logo.png`;
                }}
              />
              <div className="flex flex-col">
                <span className="font-pixel text-xl text-white tracking-wider">
                  {serverName}<span className="text-primary">.</span>
                </span>
                <div className="inline-flex items-center gap-1.5 mt-1">
                  {server.loading ? (
                    <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                  ) : server.online ? (
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_5px_rgba(34,197,94,0.8)]" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-secondary" />
                  )}
                  <span className="text-xs font-heading tracking-widest text-muted-foreground uppercase">
                    {server.loading ? "CHECKING..." : server.online
                      ? `ONLINE · ${server.players?.online ?? 0} players`
                      : "OFFLINE"
                    }
                  </span>
                </div>
              </div>
            </div>
            <p className="text-muted-foreground font-sans max-w-md leading-relaxed mb-6">
              {serverName} is a premium Minecraft server aiming to provide the best possible experience with custom gamemodes, active staff, and a welcoming community.
            </p>
            <div className="flex gap-4">
              <a href="#" className="w-10 h-10 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-[#1DA1F2] hover:border-[#1DA1F2] hover:shadow-[0_0_10px_rgba(29,161,242,0.4)] transition-all">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-[#FF0000] hover:border-[#FF0000] hover:shadow-[0_0_10px_rgba(255,0,0,0.4)] transition-all">
                <Youtube className="w-4 h-4" />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-[#E1306C] hover:border-[#E1306C] hover:shadow-[0_0_10px_rgba(225,48,108,0.4)] transition-all">
                <Instagram className="w-4 h-4" />
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground hover:text-[#5865F2] hover:border-[#5865F2] hover:shadow-[0_0_10px_rgba(88,101,242,0.4)] transition-all">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 127.14 96.36" className="w-4 h-4 fill-current">
                  <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.31,60,73.31,53s5-12.74,11.43-12.74S96.3,46,96.19,53,91.08,65.69,84.69,65.69Z"/>
                </svg>
              </a>
            </div>
          </div>

          <div>
            <h4 className="font-heading font-bold text-white text-lg uppercase tracking-wider mb-6">Quick Links</h4>
            <ul className="space-y-3">
              {quickLinks.map((l) => (
                <li key={l.label}>
                  <a href={l.href} className="text-muted-foreground hover:text-white font-sans text-sm transition-colors flex items-center gap-2 group">
                    <span className="w-1 h-1 rounded-full bg-primary group-hover:scale-150 transition-transform" />
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-heading font-bold text-white text-lg uppercase tracking-wider mb-6">Support</h4>
            <ul className="space-y-3">
              {supportLinks.map((l) => (
                <li key={l.label}>
                  <a
                    href={l.href}
                    className="text-muted-foreground hover:text-white font-sans text-sm transition-colors flex items-center gap-2 group"
                    {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    <span className="w-1 h-1 rounded-full bg-accent group-hover:scale-150 transition-transform" />
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

        </div>

        <div className="pt-8 border-t border-border/50 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-muted-foreground text-sm font-sans flex items-center gap-1">
            Made with <span className="text-red-500 animate-pulse">❤️</span> for the Community
          </p>
          <p className="text-muted-foreground text-xs font-sans">
            &copy; {new Date().getFullYear()} {serverName}. Not affiliated with Mojang AB.
          </p>
        </div>
      </div>
    </footer>
  );
}
