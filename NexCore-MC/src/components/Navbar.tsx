import { useState, useEffect, useRef } from "react";
const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
import { Link, useLocation } from "wouter";
import { Menu, X, LogIn, LogOut, Package, ShieldCheck, ChevronDown, ShoppingCart, UserRound } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { usePlayerAuth } from "@/contexts/PlayerAuthContext";
import { useServerSettings } from "@/contexts/ServerSettingsContext";
import { useCart } from "@/contexts/CartContext";
import { AuthModal } from "@/components/AuthModal";
import { OrderHistoryModal } from "@/components/OrderHistoryModal";

const AVATAR_COLORS = [
  "from-red-500 to-orange-500",
  "from-sky-500 to-blue-600",
  "from-emerald-500 to-green-600",
  "from-purple-500 to-violet-600",
  "from-amber-500 to-yellow-500",
  "from-pink-500 to-rose-600",
  "from-cyan-500 to-teal-600",
];

function getColor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function MinecraftAvatar({ username, size = 28, className = "" }: { username: string; size?: number; className?: string }) {
  const [status, setStatus] = useState<"loading" | "ok" | "fallback">("loading");

  const sources = [
    `https://mc-heads.net/avatar/${encodeURIComponent(username)}/${size * 2}`,
    `https://minotar.net/avatar/${encodeURIComponent(username)}/${size * 2}`,
  ];
  const [srcIndex, setSrcIndex] = useState(0);

  const tryNext = () => {
    if (srcIndex + 1 < sources.length) setSrcIndex(i => i + 1);
    else setStatus("fallback");
  };

  if (status === "fallback") {
    const color = getColor(username);
    return (
      <div
        className={`flex items-center justify-center rounded-lg bg-gradient-to-br ${color} font-display font-black text-white shrink-0 ${className}`}
        style={{ width: size, height: size, fontSize: size * 0.45 }}
      >
        {username[0]?.toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={sources[srcIndex]}
      alt={`${username}'s skin`}
      width={size}
      height={size}
      onLoad={() => setStatus("ok")}
      onError={tryNext}
      className={`rounded-lg object-cover border border-white/15 shrink-0 ${className}`}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  );
}

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showOrders, setShowOrders] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [location] = useLocation();
  const { player, logout } = usePlayerAuth();
  const { serverName } = useServerSettings();
  const { totalCount, openCart } = useCart();
  const userMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const validate = async () => {
      const t = localStorage.getItem("admin_token");
      if (!t) { setIsAdmin(false); return; }
      try {
        const r = await fetch(`${BASE}/api/admin/me`, {
          headers: { Authorization: `Bearer ${t}` },
        });
        if (r.ok) { setIsAdmin(true); }
        else { localStorage.removeItem("admin_token"); setIsAdmin(false); }
      } catch { setIsAdmin(false); }
    };
    validate();
    const onStorage = () => validate();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const primaryLinks = [
    { name: "Home", href: "/" },
    { name: "Gamemodes", href: "/gamemodes" },
    { name: "Store", href: "/store" },
    { name: "Our Team", href: "/staff" },
    { name: "Rules", href: "/rules" },
    { name: "News", href: "/announcements" },
    { name: "Vote", href: "/vote" },
    { name: "Apply", href: "/apply" },
    { name: "Support", href: "/support" },
  ];

  const moreLinks = [
    { name: "Partners", href: "/partners" },
    { name: "Tier Tests", href: "/tier-test" },
  ];

  const navLinks = [...primaryLinks, ...moreLinks];

  const isSupportRoute = (path: string) => {
    const supportPaths = [
      "/support",
      "/report-player",
      "/mute-appeal",
      "/suggestion",
      "/feedback",
      "/ban-appeal",
    ];
    return supportPaths.some((supportPath) => path.startsWith(supportPath));
  };

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    if (href === "/support") return isSupportRoute(location);
    return location.startsWith(href);
  };

  return (
    <>
      <motion.nav
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5 }}
        className="fixed top-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-xl border-b border-border/50 py-3 shadow-[0_4px_30px_rgba(0,0,0,0.8)]"
      >

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-4">
            {}
            <Link href="/" className="flex items-center gap-2 cursor-pointer group shrink-0">
              <img
                src={`${import.meta.env.BASE_URL}images/nexcore-logo.webp`}
                alt="Server Logo"
                className="h-12 w-12 object-contain drop-shadow-[0_0_8px_hsl(var(--primary)_/_0.6)] group-hover:drop-shadow-[0_0_15px_hsl(var(--primary)_/_0.9)] transition-all duration-300 group-hover:scale-105"
              />
              <span className="font-pixel text-sm text-white tracking-wider hidden lg:block mt-1 group-hover:text-primary transition-colors">
                {serverName}<span className="text-primary">.</span>
              </span>
            </Link>

            {}
            <div className="hidden md:flex items-center justify-center gap-3 lg:gap-5">
              {primaryLinks.map((link) => {
                const active = isActive(link.href);
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    className={`relative z-10 font-heading font-semibold text-[11px] lg:text-xs transition-colors uppercase tracking-wider group py-2 px-1 whitespace-nowrap ${
                      active ? "text-primary" : "text-muted-foreground hover:text-white"
                    }`}
                  >
                    {link.name}
                    {active && (
                      <motion.div
                        layoutId="nav-active"
                        className="absolute -bottom-1 left-0 w-full h-0.5 bg-gradient-to-r from-primary to-accent z-0"
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      />
                    )}
                    {active && (
                      <motion.div
                        layoutId="nav-active-dot"
                        className="absolute -bottom-[5px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--primary)_/_0.8)] z-10"
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      />
                    )}
                  </Link>
                );
              })}

              {/* More dropdown */}
              <div className="relative" ref={moreMenuRef}>
                <button
                  onClick={() => setMoreMenuOpen(o => !o)}
                  className={`flex items-center gap-1 font-heading font-semibold text-[11px] lg:text-xs uppercase tracking-wider py-2 px-1 whitespace-nowrap transition-colors ${
                    moreLinks.some(l => isActive(l.href)) ? "text-primary" : "text-muted-foreground hover:text-white"
                  }`}
                >
                  More <ChevronDown className={`w-3 h-3 transition-transform ${moreMenuOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence>
                  {moreMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.95 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-40 bg-[#111] border border-white/10 rounded-xl overflow-hidden shadow-2xl z-50"
                    >
                      {moreLinks.map((link) => (
                        <Link
                          key={link.name}
                          href={link.href}
                          onClick={() => setMoreMenuOpen(false)}
                          className={`flex items-center px-4 py-3 text-sm font-heading font-semibold uppercase tracking-wider transition-colors ${
                            isActive(link.href) ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-white hover:bg-white/5"
                          }`}
                        >
                          {link.name}
                        </Link>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {}
            <div className="hidden md:flex items-center gap-3 shrink-0">
              {player ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setUserMenuOpen(o => !o)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition-all text-sm"
                  >
                    <MinecraftAvatar username={player.minecraftUsername} size={28} />
                    <div className="text-left">
                      <div className="text-white font-heading font-bold text-xs leading-none">{player.username}</div>
                      <div className="text-muted-foreground text-[10px] font-sans leading-none mt-0.5">⛏ {player.minecraftUsername}</div>
                    </div>
                    <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${userMenuOpen ? "rotate-180" : ""}`} />
                  </button>

                  <AnimatePresence>
                    {userMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 top-full mt-2 w-52 bg-[#111] border border-white/10 rounded-xl overflow-hidden shadow-2xl"
                      >
                        {}
                        <div className="px-4 py-3 border-b border-white/8 flex items-center gap-3">
                          <MinecraftAvatar username={player.minecraftUsername} size={38} className="shadow-lg" />
                          <div className="min-w-0">
                            <div className="text-white font-heading font-bold text-sm truncate">{player.username}</div>
                            <div className="text-muted-foreground text-xs font-sans truncate">⛏ {player.minecraftUsername}</div>
                          </div>
                        </div>
                        <Link
                          href="/profile"
                          onClick={() => setUserMenuOpen(false)}
                          className="w-full flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground hover:text-white hover:bg-white/5 transition-colors font-sans"
                        >
                          <UserRound className="w-4 h-4" /> Profile
                        </Link>
                        <button
                          onClick={() => { setShowOrders(true); setUserMenuOpen(false); }}
                          className="w-full flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground hover:text-white hover:bg-white/5 transition-colors font-sans"
                        >
                          <Package className="w-4 h-4" /> My Orders
                        </button>
                        <div className="border-t border-white/8" />
                        <button
                          onClick={() => { logout(); setUserMenuOpen(false); }}
                          className="w-full flex items-center gap-2 px-4 py-3 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/5 transition-colors font-sans"
                        >
                          <LogOut className="w-4 h-4" /> Sign Out
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button
                  onClick={() => setShowAuth(true)}
                  className="flex items-center gap-2 px-5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-white font-heading font-bold text-sm uppercase tracking-wider transition-all cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span className="whitespace-nowrap">Sign In</span>
                </button>
              )}

              {}
              <button
                onClick={openCart}
                className="relative flex items-center justify-center w-9 h-9 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-white transition-all"
              >
                <ShoppingCart className="w-4 h-4" />
                {totalCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-primary text-white text-[10px] font-heading font-black rounded-full flex items-center justify-center">
                    {totalCount > 9 ? "9+" : totalCount}
                  </span>
                )}
              </button>

              {isAdmin && (
                <Link
                  href="/admin"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary font-heading font-bold text-xs uppercase tracking-wider transition-all"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Admin
                </Link>
              )}

              {}
              <Link
                href="/store"
                className="flex w-12 h-12 rounded-full flex-col items-center justify-center relative overflow-hidden group
                  bg-gradient-to-br from-primary to-accent text-white
                  shadow-[0_0_14px_hsl(var(--primary)_/_0.6)]
                  hover:shadow-[0_0_24px_hsl(var(--secondary)_/_0.8)]
                  hover:scale-110 transition-all duration-300"
              >
                <div className="absolute inset-0 bg-white/20 scale-0 group-hover:scale-100 rounded-full transition-transform duration-300" />
                <span className="relative z-10 font-display font-black uppercase leading-none text-[8px] tracking-widest">PLAY</span>
                <span className="relative z-10 font-display font-black uppercase leading-none text-[8px] tracking-widest">NOW</span>
              </Link>
            </div>

            {}
            <button
              className="md:hidden text-white relative z-50 p-2 col-start-3"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
            </button>
          </div>
        </div>

        {}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
              className="md:hidden absolute top-full left-0 w-full bg-background/95 sm:backdrop-blur-xl border-b border-border/50 shadow-2xl max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain"
            >
              <div className="flex flex-col px-6 py-8 gap-6">
                {navLinks.map((link, i) => {
                  const active = isActive(link.href);
                  return (
                    <motion.div
                      key={link.name}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                    >
                      <Link
                        href={link.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`block text-left text-xl font-heading font-semibold uppercase tracking-wide border-l-2 pl-4 py-1 transition-all ${
                          active
                            ? "border-primary text-primary bg-primary/5"
                            : "border-transparent text-muted-foreground hover:text-white hover:border-white/20"
                        }`}
                      >
                        {link.name}
                      </Link>
                    </motion.div>
                  );
                })}

                {isAdmin && (
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: navLinks.length * 0.1 }}
                  >
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-2 text-left text-xl font-heading font-semibold uppercase tracking-wide border-l-2 pl-4 py-1 border-primary text-primary bg-primary/5 transition-all"
                    >
                      <ShieldCheck className="w-5 h-5" /> Admin Panel
                    </Link>
                  </motion.div>
                )}

                {player ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: navLinks.length * 0.1 }}
                    className="space-y-2 border-t border-white/10 pt-4"
                  >
                    {}
                    <div className="flex items-center gap-3 px-1 mb-3">
                      <MinecraftAvatar username={player.minecraftUsername} size={44} className="shadow-lg" />
                      <div>
                        <div className="text-white font-heading font-bold">{player.username}</div>
                        <div className="text-muted-foreground text-sm font-sans">⛏ {player.minecraftUsername}</div>
                      </div>
                    </div>
                    <Link
                      href="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full flex items-center gap-2 px-4 py-3 rounded-xl border border-white/10 text-sm text-muted-foreground hover:text-white font-sans transition-colors"
                    >
                      <UserRound className="w-4 h-4" /> Profile
                    </Link>
                    <button
                      onClick={() => { setShowOrders(true); setMobileMenuOpen(false); }}
                      className="w-full flex items-center gap-2 px-4 py-3 rounded-xl border border-white/10 text-sm text-muted-foreground hover:text-white font-sans transition-colors"
                    >
                      <Package className="w-4 h-4" /> My Orders
                    </button>
                    <button
                      onClick={() => { logout(); setMobileMenuOpen(false); }}
                      className="w-full flex items-center gap-2 px-4 py-3 rounded-xl border border-red-500/20 text-sm text-red-400 font-sans transition-colors"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: navLinks.length * 0.1 }}
                  >
                    <button
                      onClick={() => { setShowAuth(true); setMobileMenuOpen(false); }}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-white/15 bg-white/5 text-white font-heading font-bold text-sm uppercase tracking-wider"
                    >
                      <LogIn className="w-4 h-4" /> Sign In / Register
                    </button>
                  </motion.div>
                )}

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: (navLinks.length + 1) * 0.1 }}
                >
                  <Link
                    href="/store"
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-6 py-4 rounded-xl font-display font-bold uppercase tracking-wider text-sm
                      bg-gradient-to-r from-primary to-accent text-white w-full text-center block shadow-[0_0_20px_hsl(var(--primary)_/_0.3)]"
                  >
                    Play Now
                  </Link>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.nav>

      <AnimatePresence>
        {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
        {showOrders && <OrderHistoryModal onClose={() => setShowOrders(false)} />}
      </AnimatePresence>
    </>
  );
}
