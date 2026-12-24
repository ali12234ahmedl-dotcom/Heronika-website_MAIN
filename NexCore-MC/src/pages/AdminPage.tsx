import { useState, useEffect, useCallback, useMemo, Component } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAnnouncements, type Announcement, type AnnouncementType } from "@/hooks/useAnnouncements";
import { useServerSettings } from "@/contexts/ServerSettingsContext";
import { FormattedRuleText } from "./RulesPage";
import { ImageUploadInput } from "@/components/ImageUploadInput";
import { MinecraftAvatar } from "@/components/MinecraftAvatar";
import { AdminSearchBar } from "@/components/AdminSearchBar";
import { AdminWhatsNewGuide } from "@/components/AdminWhatsNewGuide";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from "recharts";
import {
  LogIn, Plus, Trash2, Edit3, Pin, PinOff, LogOut, Shield, Crown, Bell, X, Check,
  User, ShoppingCart, Clock, CheckCircle, XCircle, BarChart3, Users, Settings,
  Loader2, AlertTriangle, RefreshCw, Eye, EyeOff, KeyRound, ChevronRight,
  TrendingUp, Package, Megaphone, UserCheck, Edit2, Ban, KeySquare, Save, ChevronLeft, ImageIcon,
  Swords, Store, ExternalLink, Palette, Globe, HelpCircle, Ticket, Tag, Wrench,
  ToggleLeft, ToggleRight, Star, ClipboardList, BookOpen, Send, FileText, Trophy, Upload, ImageOff,
  Hammer, Code2, MessageCircle, MessageCircleMore, Flag, Sparkles, MessageSquareText, ScrollText, ChevronDown, Gavel, Mail,
  Download, FileSpreadsheet, FileCode, BarChart2, Link2, Unlink, ShieldCheck,
  ChevronUp, ArrowUp, ArrowDown, Info, Zap, CheckCircle2, Heart, Award, Flame,
} from "lucide-react";
import {
  TargetSection,
  DEFAULT_TARGET_SECTIONS,
  AVAILABLE_SECTION_ICONS,
  fetchTargetSections,
  saveTargetSections,
  slugifySectionId,
  formatSectionTitle,
  mergeWithCards,
} from "@/lib/targetSections";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

interface AdminUser {
  id: number;
  username: string;
  role: string;
  avatarUrl?: string | null;
  roleStartColor?: string | null;
  roleEndColor?: string | null;
  permissions?: string[] | string | null;
  overrides?: Record<string, boolean> | string | null;
  hidden?: number | boolean | null;
  createdAt: string;
}
interface PlayerAccount {
  id: number;
  username: string;
  minecraftUsername: string;
  email: string | null;
  suspended: boolean;
  role: string;
  overrides?: Record<string, boolean> | string | null;
  createdAt: string;
}
interface Order {
  id: number; playerUsername: string; minecraftUsername: string;
  itemName: string; itemType: string; gamemode: string;
  price: string; status: string; notes: string | null; createdAt: string;
}
interface PublicChatMessage {
  id: number; author: string; role: string; text: string; createdAt: string;
}
interface Stats {
  totalPlayers: number; totalOrders: number; totalAnnouncements: number; totalStaff: number;
  ordersByStatus: { pending: number; confirmed: number; completed: number; cancelled: number };
  recentOrders: Order[]; recentPlayers: PlayerAccount[];
}

type TabId = "dashboard" | "new-features" | "announcements" | "orders" | "players" | "public-chat" | "store" | "gamemodes" | "vote-sites" | "faq" | "coupons" | "staff" | "permissions" | "settings" | "staff-apps" | "builder-apps" | "developer-apps" | "rules" | "ban-appeals" | "mute-appeals" | "reports" | "suggestions" | "feedback" | "partners" | "partner-apps" | "tier-tests" | "link" | "logs";

interface Partner {
  id: number; name: string; platform: string; channelUrl: string;
  subscriberCount: string; avatarUrl: string; description: string; displayOrder: number; active: boolean;
}
type PartnerForm = { name: string; platform: string; channelUrl: string; subscriberCount: string; avatarUrl: string; description: string; displayOrder: number };
const BLANK_PARTNER_FORM: PartnerForm = { name: "", platform: "YouTube", channelUrl: "", subscriberCount: "", avatarUrl: "", description: "", displayOrder: 0 };
interface PartnerApplication {
  id: number; name: string; discord: string; channelUrl: string; platform: string;
  subscriberCount: string; contentType: string; whyPartner: string; additionalInfo: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}

interface BanAppeal {
  id: number; minecraftUsername: string; discordUsername: string;
  banReason: string; appealReason: string; additionalInfo: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}

interface StaffApp {
  id: number; minecraftUsername: string; discordUsername: string; age: string; timezone: string;
  whyApply: string; experience: string; hoursPerWeek: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}

interface TeamApp {
  id: number; minecraftUsername: string; discordUsername: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}
interface MuteAppeal {
  id: number; minecraftUsername: string; discordUsername: string;
  muteReason: string; appealReason: string; additionalInfo: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}
interface PlayerReport {
  id: number; minecraftUsername: string; discordUsername: string;
  reportedPlayer: string; reason: string; evidence: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}
interface Suggestion {
  id: number; minecraftUsername: string; discordUsername: string;
  title: string; suggestion: string; category: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}
interface Feedback {
  id: number; minecraftUsername: string; discordUsername: string;
  rating: string; feedbackText: string; category: string;
  status: string; adminNotes: string; customAnswers: Record<string, string> | string; submittedAt: string;
}
interface RuleAdmin {
  id: number; category: string; rule: string; displayOrder: number; active: boolean;
}
export interface InfoCard {
  id: number;
  section: string;
  category?: string;
  title: string;
  subtitle?: string;
  content: string;
  icon?: string;
  displayOrder: number;
  active: boolean;
  createdAt?: string | number;
}
interface FormField {
  id: string; label: string; type: "text" | "textarea" | "select";
  placeholder: string; required: boolean; active: boolean; core?: boolean; options?: string[];
}
interface FormConfig { fields: FormField[]; }
type AnnouncementForm = { title: string; body: string; type: AnnouncementType; pinned: boolean; notifyEmail?: boolean };

interface StoreItemAdmin {
  id: number; category: string; name: string; price: string; salePrice: string | null; icon: string;
  badge: string | null; featured: boolean; featuredLabel: string | null; features: string[]; colorTheme: string;
  meta: Record<string, string | number>; displayOrder: number; active: boolean;
}
interface FaqItemAdmin {
  id: number; question: string; answer: string; category: string; displayOrder: number; active: boolean;
}
type FaqForm = { question: string; answer: string; category: string; displayOrder: number };
const BLANK_FAQ_FORM: FaqForm = { question: "", answer: "", category: "General", displayOrder: 0 };
interface CouponAdmin {
  id: number; code: string; type: string; value: number; minOrder: number;
  maxUses: number; usesCount: number; expiresAt: string | null; active: boolean; createdAt: string;
}
type CouponForm = { code: string; type: string; value: string; minOrder: string; maxUses: string; expiresAt: string };
const BLANK_COUPON_FORM: CouponForm = { code: "", type: "percent", value: "10", minOrder: "0", maxUses: "0", expiresAt: "" };
interface GamemodeAdmin {
  id: number; title: string; icon: string; status: string; players: string;
  description: string; features: string[]; colorTheme: string; displayOrder: number; active: boolean;
}
type StoreForm = {
  category: string; name: string; price: string; salePrice: string; icon: string; badge: string;
  featured: boolean; featuredLabel: string;
  features: string[]; colorTheme: string; meta: Record<string, string | number>;
  displayOrder: number; amount: string; unit: string; bonus: string; perUnit: string;
};
type GmForm = {
  title: string; icon: string; status: string; players: string;
  description: string; features: string[]; colorTheme: string; displayOrder: number;
};


const TABS: { id: TabId; label: string; icon: React.ReactNode; ownerOnly?: boolean; badge?: string }[] = [
  { id: "dashboard",     label: "Dashboard",      icon: <BarChart3 className="w-4 h-4" /> },
  { id: "new-features",  label: "What's New",     icon: <Sparkles className="w-4 h-4 text-amber-400" />, badge: "NEW" },
  { id: "announcements", label: "Announcements",  icon: <Megaphone className="w-4 h-4" /> },
  { id: "orders",        label: "Orders",         icon: <ShoppingCart className="w-4 h-4" /> },
  { id: "players",       label: "Players",        icon: <Users className="w-4 h-4" /> },
  { id: "public-chat",   label: "Public Chat",     icon: <MessageCircle className="w-4 h-4" /> },
  { id: "store",         label: "Store",          icon: <Store className="w-4 h-4" /> },
  { id: "gamemodes",     label: "Gamemodes",      icon: <Swords className="w-4 h-4" /> },
  { id: "vote-sites",    label: "Vote Sites",     icon: <Globe className="w-4 h-4" /> },
  { id: "faq",           label: "FAQ",            icon: <HelpCircle className="w-4 h-4" /> },
  { id: "coupons",       label: "Coupons",        icon: <Ticket className="w-4 h-4" /> },
  { id: "staff",         label: "Team Members",   icon: <Shield className="w-4 h-4" /> },
  { id: "permissions",   label: "Permissions",    icon: <KeyRound className="w-4 h-4" /> },
  { id: "staff-apps",   label: "Staff Apps",     icon: <ClipboardList className="w-4 h-4" /> },
  { id: "builder-apps", label: "Builder Apps",   icon: <Hammer className="w-4 h-4" /> },
  { id: "developer-apps", label: "Developer Apps", icon: <Code2 className="w-4 h-4" /> },
  { id: "rules",        label: "Rules & Info",   icon: <BookOpen className="w-4 h-4" /> },
  { id: "ban-appeals",   label: "Ban Appeals",    icon: <Ban className="w-4 h-4" /> },
  { id: "mute-appeals",  label: "Mute Appeals",   icon: <MessageCircleMore className="w-4 h-4" /> },
  { id: "reports",       label: "Reports",        icon: <Flag className="w-4 h-4" /> },
  { id: "suggestions",   label: "Suggestions",    icon: <Sparkles className="w-4 h-4" /> },
  { id: "feedback",      label: "Feedback",       icon: <MessageSquareText className="w-4 h-4" /> },
  { id: "partners",      label: "Partners",       icon: <Star className="w-4 h-4" /> },
  { id: "partner-apps",  label: "Partner Apps",   icon: <Send className="w-4 h-4" /> },
  { id: "tier-tests",    label: "Tier Tests",     icon: <Trophy className="w-4 h-4" /> },
  { id: "link",          label: "Link",           icon: <Link2 className="w-4 h-4" /> },
  { id: "settings",      label: "Settings",       icon: <Settings className="w-4 h-4" /> },
  { id: "logs",          label: "Audit Logs",     icon: <ScrollText className="w-4 h-4" /> },
];


const COLOR_THEME_OPTIONS = [
  "red","cyan","amber","green","emerald","teal","blue","indigo","orange","yellow","purple","zinc",
];

const BLANK_STORE_FORM: StoreForm = {
  category: "lifesteal", name: "", price: "", salePrice: "", icon: "â­", badge: "",
  featured: false, featuredLabel: "Featured",
  features: [], colorTheme: "red", meta: {}, displayOrder: 0,
  amount: "", unit: "Coins", bonus: "", perUnit: "",
};

const BLANK_GM_FORM: GmForm = {
  title: "", icon: "⚔️ ", status: "active", players: "Open",
  description: "", features: [], colorTheme: "red", displayOrder: 0,
};

interface VoteSiteAdmin {
  id: number; name: string; url: string; icon: string; description: string;
  reward: string; cooldown: string; colorGradient: string; displayOrder: number; active: boolean;
}
type VsForm = { name: string; url: string; icon: string; description: string; reward: string; cooldown: string; colorGradient: string; displayOrder: number; };
const BLANK_VS_FORM: VsForm = { name: "", url: "", icon: "ðŸ—³ ", description: "", reward: "", cooldown: "Every 24 hours", colorGradient: "from-primary to-accent", displayOrder: 0 };

const COLOR_PRESETS = [
  { name: "Red / Orange",    primary: "0 84% 60%",    secondary: "25 95% 53%",  preview: ["#f43f5e", "#f97316"] },
  { name: "Blue / Cyan",     primary: "213 90% 55%",  secondary: "190 90% 50%", preview: ["#3b82f6", "#06b6d4"] },
  { name: "Green / Emerald", primary: "142 72% 45%",  secondary: "160 84% 40%", preview: ["#22c55e", "#10b981"] },
  { name: "Purple / Violet", primary: "262 83% 65%",  secondary: "285 85% 60%", preview: ["#a855f7", "#c026d3"] },
  { name: "Purple / Gold",   primary: "265 84% 58%",  secondary: "45 97% 54%",  preview: ["#a855f7", "#ffc300"] },
  { name: "Gold / Amber",    primary: "38 92% 50%",   secondary: "25 95% 55%",  preview: ["#f59e0b", "#f97316"] },
  { name: "Pink / Rose",     primary: "330 85% 62%",  secondary: "340 90% 55%", preview: ["#ec4899", "#f43f5e"] },
  { name: "Teal / Sky",      primary: "180 85% 42%",  secondary: "200 90% 50%", preview: ["#14b8a6", "#38bdf8"] },
];

const TAB_PERMISSIONS: Record<TabId, string> = {
  dashboard: "dashboard",
  "new-features": "dashboard",
  announcements: "manage_content",
  orders: "manage_store",
  players: "manage_players",
  "public-chat": "manage_chat",
  store: "manage_store",
  gamemodes: "manage_gamemodes",
  "vote-sites": "manage_content",
  faq: "manage_content",
  coupons: "manage_store",
  staff: "manage_staff",
  permissions: "manage_permissions",
  "staff-apps": "manage_staff_apps",
  "builder-apps": "manage_builder_apps",
  "developer-apps": "manage_dev_apps",
  rules: "manage_rules",
  "ban-appeals": "manage_ban_appeals",
  "mute-appeals": "manage_mute_appeals",
  reports: "manage_reports",
  suggestions: "manage_suggestions",
  feedback: "manage_feedback",
  partners: "manage_partners",
  "partner-apps": "manage_partners",
  "tier-tests": "manage_tier_tests",
  link: "manage_players",
  settings: "manage_staff",
  logs: "manage_audit_logs",
};

export interface PermissionDefinition {
  key: string;
  label: string;
  desc: string;
  category: "Applications & Appeals" | "Community & Content" | "Administration & Management";
}

const PERMISSION_DEFINITIONS: PermissionDefinition[] = [
  // Applications & Appeals
  { key: "manage_staff_apps", label: "Staff Applications", desc: "Access and review staff application submissions", category: "Applications & Appeals" },
  { key: "manage_builder_apps", label: "Builder Applications", desc: "Access and review builder team application submissions", category: "Applications & Appeals" },
  { key: "manage_dev_apps", label: "Developer Applications", desc: "Access and review dev team application submissions", category: "Applications & Appeals" },
  { key: "manage_ban_appeals", label: "Ban Appeals", desc: "Access and review submitted player ban appeals", category: "Applications & Appeals" },
  { key: "manage_mute_appeals", label: "Mute Appeals", desc: "Access and review player mute appeal submissions", category: "Applications & Appeals" },
  { key: "manage_reports", label: "Player Reports", desc: "Review and act on player reports and tickets", category: "Applications & Appeals" },
  
  // Community & Content
  { key: "manage_rules", label: "Rules & Informations", desc: "Edit server rules, staff information, and guidelines", category: "Community & Content" },
  { key: "view_rules", label: "View Rules & Info (Read-Only)", desc: "Read server rules, staff information, and guidelines without editing or deleting", category: "Community & Content" },
  { key: "manage_suggestions", label: "Suggestions", desc: "Review, approve, or reject player suggestions", category: "Community & Content" },
  { key: "manage_feedback", label: "Player Feedback", desc: "Review player feedback and rating submissions", category: "Community & Content" },
  { key: "manage_partners", label: "Partners & Partner Apps", desc: "Manage content partners and partner applications", category: "Community & Content" },
  { key: "manage_content", label: "Website Content", desc: "Announcements, FAQ, Vote Sites, and site content", category: "Community & Content" },

  // Administration & Management
  { key: "manage_staff", label: "Team & Staff Management", desc: "Create staff accounts and manage team members", category: "Administration & Management" },
  { key: "manage_staff_visibility", label: "Staff Visibility Toggle", desc: "Hide or unhide team members from the main website page", category: "Administration & Management" },
  { key: "manage_players", label: "Players Management", desc: "View players, manage ranks, suspend, reset passwords", category: "Administration & Management" },
  { key: "manage_tier_tests", label: "Tier Test System", desc: "Manage tier test categories, players, and leaderboard", category: "Administration & Management" },
  { key: "manage_store", label: "Store & Coupons", desc: "Manage store packages, coupons, and orders", category: "Administration & Management" },
  { key: "manage_permissions", label: "Global Role Permissions", desc: "Configure base role permissions matrix & overrides", category: "Administration & Management" },
  { key: "manage_audit_logs", label: "Audit Logs", desc: "View detailed audit logs of all staff & admin actions", category: "Administration & Management" },
];

const DEFAULT_ROLE_BASE_PERMISSIONS: Record<string, string[]> = {
  Apprentice: ["view_rules", "manage_staff_apps", "manage_dev_apps", "manage_tier_tests"],
  Associate: ["view_rules", "manage_staff_apps"],
  Supervisor: ["*"],
  "Tier Test Coordinator": ["manage_tier_tests"],
  "Tier Test Manager": ["manage_tier_tests"],
  Builder: ["view_rules", "manage_builder_apps"],
  Developer: ["view_rules", "manage_dev_apps"],
  "Developer+": ["view_rules", "manage_dev_apps"],
  Staff: ["view_rules", "manage_staff_apps"],
};

const DEFAULT_ROLES = [
  "Apex", "Administrator", "Supervisor", "Associate", "Tier Test Coordinator", "Tier Test Manager", "Apprentice",
  "Developer+", "Developer", "Builder", "Staff",
  "Rogue", "Knight", "Titan", "Divine", "Reaper", "Sovereign"
] as const;

const STAFF_DEFAULT_ROLES = [
  "Apex", "Administrator", "Supervisor", "Associate", "Tier Test Coordinator", "Tier Test Manager", "Apprentice",
  "Developer+", "Developer", "Builder", "Staff"
] as const;

const ROLES = DEFAULT_ROLES;
const TYPES: AnnouncementType[] = ["announcement", "update", "maintenance", "event"];

const typeColors: Record<AnnouncementType, string> = {
  announcement: "text-primary border-primary/40 bg-primary/10",
  update: "text-blue-400 border-blue-400/40 bg-blue-400/10",
  maintenance: "text-yellow-400 border-yellow-400/40 bg-yellow-400/10",
  event: "text-purple-400 border-purple-400/40 bg-purple-400/10",
};

const ROLE_GRADIENTS: Record<string, { start: string; end: string }> = {
  Apex:                      { start: "#f59e0b", end: "#ef4444" },
  Administrator:             { start: "#a855f7", end: "#6366f1" },
  Supervisor:                { start: "#3b82f6", end: "#06b6d4" },
  Associate:                 { start: "#06b6d4", end: "#22d3ee" },
  "Tier Test Coordinator":   { start: "#f59e0b", end: "#06b6d4" },
  "Tier Test Manager":       { start: "#22c55e", end: "#0ea5e9" },
  Apprentice:                { start: "#38bdf8", end: "#14b8a6" },
  "Developer+":              { start: "#ec4899", end: "#8b5cf6" },
  Developer:                 { start: "#d946ef", end: "#f472b6" },
  Builder:                   { start: "#10b981", end: "#84cc16" },
  Staff:                     { start: "#38bdf8", end: "#14b8a6" },
  Rogue:                     { start: "#10b981", end: "#065f46" },
  Knight:                    { start: "#94a3b8", end: "#2563eb" },
  Titan:                     { start: "#ea580c", end: "#b91c1c" },
  Divine:                    { start: "#fde047", end: "#f59e0b" },
  Reaper:                    { start: "#7c3aed", end: "#991b1b" },
  Sovereign:                 { start: "#f43f5e", end: "#8b5cf6" },
  apex:                      { start: "#f59e0b", end: "#ef4444" },
  administrator:             { start: "#a855f7", end: "#6366f1" },
  admin:                     { start: "#a855f7", end: "#6366f1" },
  supervisor:                { start: "#3b82f6", end: "#06b6d4" },
  associate:                 { start: "#06b6d4", end: "#22d3ee" },
  "tier test coordinator":   { start: "#f59e0b", end: "#06b6d4" },
  "tier test manager":       { start: "#22c55e", end: "#0ea5e9" },
  apprentice:                { start: "#38bdf8", end: "#14b8a6" },
  "developer+":              { start: "#ec4899", end: "#8b5cf6" },
  developer:                 { start: "#d946ef", end: "#f472b6" },
  builder:                   { start: "#10b981", end: "#84cc16" },
  staff:                     { start: "#38bdf8", end: "#14b8a6" },
  rogue:                     { start: "#10b981", end: "#065f46" },
  knight:                    { start: "#94a3b8", end: "#2563eb" },
  titan:                     { start: "#ea580c", end: "#b91c1c" },
  divine:                    { start: "#fde047", end: "#f59e0b" },
  reaper:                    { start: "#7c3aed", end: "#991b1b" },
  sovereign:                 { start: "#f43f5e", end: "#8b5cf6" },
};
const DEFAULT_GRADIENT = { start: "#94a3b8", end: "#64748b" };

const normalizeRoleColorMap = (input: Record<string, any> | string | null | undefined) => {
  const next: Record<string, { start: string; end: string; name?: string; permissions?: string[] }> = {};
  if (typeof input === "string") {
    try {
      const parsed = JSON.parse(input);
      if (parsed && typeof parsed === "object") return normalizeRoleColorMap(parsed);
    } catch {}
    return next;
  }
  if (!input || typeof input !== "object") return next;

  Object.entries(input).forEach(([rawKey, rawValue]) => {
    if (!rawKey || typeof rawValue !== "object" || rawValue === null) return;
    const key = String(rawKey).trim();
    if (!key) return;
    const start = String((rawValue as any).start || "#64748b");
    const end = String((rawValue as any).end || "#334155");
    const name = typeof (rawValue as any).name === "string" && (rawValue as any).name.trim() ? (rawValue as any).name.trim() : key;
    const permissions = Array.isArray((rawValue as any).permissions)
      ? (rawValue as any).permissions.map((p: any) => String(p).trim()).filter(Boolean)
      : undefined;
    const entry = { start, end, name, ...(permissions && permissions.length > 0 ? { permissions } : {}) };
    next[key] = entry;
    next[key.toLowerCase()] = entry;
  });

  return next;
};

const resolveRoleColorEntry = (role: string, ...maps: Array<Record<string, { start: string; end: string; name?: string; permissions?: string[] }> | undefined>) => {
  const key = String(role || "").trim();
  if (!key) return undefined;
  const lowerKey = key.toLowerCase();
  for (const map of maps) {
    if (!map) continue;
    const entry = map[lowerKey] || map[key];
    if (entry?.start && entry?.end) return entry;
  }
  return undefined;
};

const gradientFor = (role: string, start?: string | null, end?: string | null) => {
  const clean = String(role || "").toLowerCase().trim();
  const def = ROLE_GRADIENTS[role] ?? ROLE_GRADIENTS[clean] ?? DEFAULT_GRADIENT;
  return { start: start || def.start, end: end || def.end };
};

const gradientStyle = (role: string, start?: string | null, end?: string | null) => {
  const g = gradientFor(role, start, end);
  return { background: `linear-gradient(135deg, ${g.start}, ${g.end})` };
};

function safeParseJson(input: any): Record<string, string> {
  if (!input) return {};
  if (typeof input === "object" && !Array.isArray(input)) return input as Record<string, string>;
  if (typeof input === "string") {
    try {
      const parsed = JSON.parse(input);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, string>;
    } catch {}
  }
  return {};
}

const GRADIENT_PRESETS: { start: string; end: string }[] = [
  { start: "#f59e0b", end: "#ef4444" },
  { start: "#a855f7", end: "#6366f1" },
  { start: "#3b82f6", end: "#06b6d4" },
  { start: "#06b6d4", end: "#22d3ee" },
  { start: "#38bdf8", end: "#14b8a6" },
  { start: "#10b981", end: "#84cc16" },
  { start: "#d946ef", end: "#f472b6" },
  { start: "#8b5cf6", end: "#d946ef" },
  { start: "#ef4444", end: "#f97316" },
  { start: "#64748b", end: "#334155" },
];

function GradientBadge({ role, start, end, className = "" }: { role: string; start?: string | null; end?: string | null; className?: string }) {
  const g = start && end ? { start, end } : gradientFor(role, start, end);
  return (
    <span
      className={`inline-block px-3 py-1 rounded-full text-xs font-heading font-bold uppercase tracking-widest text-white shadow-sm ${className}`}
      style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})` }}
    >
      {role}
    </span>
  );
}

function parseRoles(role?: string | null): string[] {
  if (!role) return ["player"];
  if (role.startsWith("[") && role.endsWith("]")) {
    try {
      const arr = JSON.parse(role);
      if (Array.isArray(arr) && arr.length > 0) return arr.map(r => String(r).toLowerCase().trim());
    } catch {}
  }
  const parts = String(role).split(",").map(r => r.trim().toLowerCase()).filter(Boolean);
  return parts.length > 0 ? parts : ["player"];
}


function parseDiscordColor(raw: string): string | null {
  let s = raw.trim().toLowerCase();
  if (s.startsWith("#")) s = s.slice(1);
  if (s.startsWith("0x")) s = s.slice(2);
  if (/^[0-9a-f]{3}$/.test(s)) {
    const [r, g, b] = s;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  if (/^[0-9a-f]{6}$/.test(s)) return `#${s}`;
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    if (Number.isInteger(n) && n >= 0 && n <= 16777215) {
      return `#${n.toString(16).padStart(6, "0")}`;
    }
  }
  return null;
}

function hslStringToHex(hslValue: string | null | undefined): string {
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

function hexToHsl(hexValue: string): string {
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

function normalizeThemeColor(value: string | null | undefined): string {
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

function ColorWheel({ label, value, onChange }: {
  label: string; value: string; onChange: (hex: string) => void;
}) {
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const colorVal = value && (value.startsWith("#") || value.startsWith("rgb") || value.startsWith("hsl"))
    ? (value.startsWith("#") && value.length === 7 ? value : "#38bdf8")
    : "#38bdf8";

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 text-xs font-heading uppercase tracking-wider text-muted-foreground">
        <input
          type="color"
          value={colorVal}
          onChange={e => {
            onChange(e.target.value);
            setText(e.target.value);
            setInvalid(false);
          }}
          className="w-9 h-9 rounded-lg border border-border/50 bg-background cursor-pointer p-0.5"
        />
        <span className="truncate">{label}</span>
      </label>
      <div className="relative">
        <input
          value={text || value || ""}
          onChange={e => {
            const val = e.target.value;
            setText(val);
            if (!val.trim()) { setInvalid(false); return; }
            const hex = parseDiscordColor(val);
            if (hex) {
              onChange(hex);
              setInvalid(false);
            } else if (val.startsWith("#") || val.startsWith("rgb") || val.startsWith("hsl")) {
              onChange(val);
              setInvalid(false);
            } else {
              setInvalid(true);
            }
          }}
          placeholder="#RRGGBB or Discord ID"
          title="Paste a #RRGGBB hex or Discord decimal color"
          className={`w-full bg-background border ${invalid ? "border-red-500/60" : "border-border/50"} rounded-lg px-2.5 py-1.5 text-xs font-mono text-white placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary/60`}
        />
        {invalid && (
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-red-400 text-[10px] font-heading font-bold uppercase">Invalid</span>
        )}
      </div>
    </div>
  );
}

function GradientPicker({ start, end, onStart, onEnd }: {
  start: string; end: string; onStart: (c: string) => void; onEnd: (c: string) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-3">
        <span className="flex-1 px-3 py-1.5 rounded-full text-center text-xs font-heading font-bold uppercase tracking-widest text-white shadow-sm"
          style={{ background: `linear-gradient(135deg, ${start}, ${end})` }}>
          Preview
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <ColorWheel label="Start color" value={start} onChange={onStart} />
        <ColorWheel label="End color" value={end} onChange={onEnd} />
      </div>
      <p className="text-[10px] font-sans text-muted-foreground/70 leading-snug">
        Paste any Discord role color here — hex like <span className="font-mono text-muted-foreground">#5865f2</span> or Discord decimal number (e.g. <span className="font-mono text-muted-foreground">5793266</span>).
      </p>
      <div className="flex flex-wrap gap-1.5">
        {GRADIENT_PRESETS.map((p, i) => (
          <button key={i} type="button" title={`${p.start} → ${p.end}`}
            onClick={() => { onStart(p.start); onEnd(p.end); }}
            className={`w-8 h-8 rounded-lg border border-border/50 hover:scale-110 transition-transform ${start === p.start && end === p.end ? "ring-2 ring-white/70" : ""}`}
            style={{ background: `linear-gradient(135deg, ${p.start}, ${p.end})` }} />
        ))}
      </div>
    </div>
  );
}


function getCardIcon(iconName?: string, className = "w-5 h-5") {
  switch (iconName?.toLowerCase()) {
    case "usercheck": return <UserCheck className={className} />;
    case "shield": return <Shield className={className} />;
    case "alerttriangle": case "alert": case "warning": return <AlertTriangle className={className} />;
    case "checkcircle2": case "check": return <CheckCircle2 className={className} />;
    case "bookopen": case "book": return <BookOpen className={className} />;
    case "filetext": case "file": return <FileText className={className} />;
    case "zap": return <Zap className={className} />;
    case "star": return <Star className={className} />;
    case "trophy": return <Trophy className={className} />;
    case "sparkles": return <Sparkles className={className} />;
    case "hammer": return <Hammer className={className} />;
    case "helpcircle": case "help": return <HelpCircle className={className} />;
    case "swords": return <Swords className={className} />;
    case "heart": return <Heart className={className} />;
    case "award": return <Award className={className} />;
    case "flame": return <Flame className={className} />;
    case "clock": return <Clock className={className} />;
    case "mail": return <Mail className={className} />;
    case "users": return <Users className={className} />;
    default: return <Info className={className} />;
  }
}

const LEGACY_CUSTOM_ID_MAP: Record<string, string> = {
  "CUSTOM_1788675722496": "Have you ever been punished or banned on the server?",
  "CUSTOM_1788675752293": "Are you currently staff on any other Minecraft server?",
  "CUSTOM_1788675765580": "Do you have a working microphone & active Discord?",
  "CUSTOM_1788675844147": "Why do you want to join our staff team?",
  "CUSTOM_1788675860524": "What is your previous moderation & staff experience?",
  "CUSTOM_1788675873962": "What are your key skills, strengths & qualifications?",
  "CUSTOM_1788675906335": "How would you handle a toxic player or rule breaker?",
  "CUSTOM_1788675906336": "How would you handle a toxic player or rule breaker?",
  "CUSTOM_1788675906709": "What specific servers / roles have you held in the past?",
};

function resolveQuestionLabel(key: string, formConfig?: { fields?: Array<{ id: string; label: string }> } | null): string {
  if (!key) return "Question";
  const cleanKey = key.trim();
  if (LEGACY_CUSTOM_ID_MAP[cleanKey]) return LEGACY_CUSTOM_ID_MAP[cleanKey];
  if (LEGACY_CUSTOM_ID_MAP[cleanKey.toUpperCase()]) return LEGACY_CUSTOM_ID_MAP[cleanKey.toUpperCase()];

  if (formConfig?.fields) {
    const match = formConfig.fields.find(f => f.id === cleanKey || f.id?.toLowerCase() === cleanKey.toLowerCase() || f.label === cleanKey);
    if (match?.label && match.label.trim()) return match.label.trim();
  }

  const CORE_MAP: Record<string, string> = {
    minecraftUsername: "Minecraft Username",
    discordUsername: "Discord Username",
    age: "Age",
    timezone: "Timezone",
    hoursPerWeek: "Hours Per Week",
    whyApply: "Why do you want to apply?",
    experience: "Previous Experience",
    whyPartner: "Why do you want to partner?",
    additionalInfo: "Additional Information",
    reasonForAppeal: "Reason for Appeal",
    whyUnban: "Why should you be unbanned?",
    channelUrl: "Channel / Social Link",
    subscriberCount: "Subscriber / Follower Count",
    contentType: "Content Type",
    discord: "Discord Username",
  };
  if (CORE_MAP[cleanKey]) return CORE_MAP[cleanKey];

  if (/^custom[_-]?\d+$/i.test(cleanKey)) {
    return `Question (${cleanKey.replace(/^custom[_-]?/i, "")})`;
  }

  return cleanKey;
}

interface ApplicantProfileData {
  found: boolean;
  player?: {
    id: number;
    username: string;
    minecraftUsername: string;
    email: string | null;
    role: string;
    suspended: boolean;
    createdAt: string;
    ordersCount: number;
  };
}

function ApplicantProfileCard({
  ign,
  discord,
  getRoleGradient,
  token,
}: {
  ign: string;
  discord?: string;
  getRoleGradient?: (role: string) => { start: string; end: string };
  token?: string | null;
}) {
  const [data, setData] = useState<ApplicantProfileData | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ign?.trim()) return;
    let cancelled = false;
    setLoading(true);
    fetch(`${BASE}/api/players/profile/${encodeURIComponent(ign.trim())}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(res => {
        if (!cancelled) setData(res);
      })
      .catch(() => {
        if (!cancelled) setData({ found: false });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ign, token]);

  const player = data?.player;
  const gradientObj = getRoleGradient && player?.role ? getRoleGradient(player.role) : null;
  const roleGradient = gradientObj ? `linear-gradient(135deg, ${gradientObj.start}, ${gradientObj.end})` : "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--secondary)))";

  return (
    <div className="bg-background/80 border border-border/50 rounded-2xl p-4 sm:p-5 relative overflow-hidden backdrop-blur-sm mb-4">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary via-accent to-secondary opacity-70" />
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Avatar + Names */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <MinecraftAvatar
              username={ign}
              size={52}
              className="rounded-xl shadow-md border-2 border-primary/30"
            />
            {player?.suspended && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-red-500 text-white shadow">
                Banned
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-white font-display font-bold text-base tracking-wide truncate">
                {ign}
              </h3>
              {player && (
                <span
                  className="px-2 py-0.5 rounded-md text-[11px] font-heading font-black uppercase tracking-wider text-white shadow-sm"
                  style={{ background: roleGradient }}
                >
                  {player.role}
                </span>
              )}
              {data?.found ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-sans font-bold bg-green-500/15 text-green-400 border border-green-500/30">
                  <CheckCircle className="w-3 h-3" /> Linked Account
                </span>
              ) : !loading ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-sans text-muted-foreground bg-white/5 border border-border/30">
                  Guest / Unlinked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-sans text-muted-foreground bg-white/5 border border-border/30">
                  <Loader2 className="w-3 h-3 animate-spin text-primary" /> Loading profile...
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground font-sans mt-1 flex-wrap">
              {discord && (
                <span className="flex items-center gap-1 text-slate-300">
                  <MessageCircle className="w-3.5 h-3.5 text-indigo-400" />
                  {discord}
                </span>
              )}
              {player?.username && (
                <span className="text-muted-foreground">
                  User: <strong className="text-white">@{player.username}</strong> (#{player.id})
                </span>
              )}
              {player?.email && (
                <span className="text-muted-foreground/75 truncate max-w-[180px]">
                  âœ‰  {player.email}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Quick actions / stats */}
        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          {player?.createdAt && (
            <div className="text-right hidden md:block">
              <p className="text-[10px] font-heading text-muted-foreground uppercase tracking-wider">Registered</p>
              <p className="text-xs font-sans text-white/90 font-medium">{new Date(player.createdAt).toLocaleDateString()}</p>
            </div>
          )}
          {typeof player?.ordersCount === "number" && player.ordersCount > 0 && (
            <div className="px-2.5 py-1 rounded-xl bg-primary/10 border border-primary/20 text-center">
              <p className="text-[9px] font-heading text-primary uppercase font-bold tracking-wider">Orders</p>
              <p className="text-xs font-display font-black text-white">{player.ordersCount}</p>
            </div>
          )}
          <a
            href={`https://namemc.com/profile/${encodeURIComponent(ign)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-border/50 text-xs font-heading font-bold uppercase text-muted-foreground hover:text-white hover:border-primary/40 transition-colors"
            title="Inspect on NameMC"
          >
            NameMC <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}

function TeamAppReviewModal({ app, status, notes, saving, teamLabel, onStatus, onNotes, onClose, onSave, formConfig, getRoleGradient, token }: {
  app: TeamApp;
  status: string;
  notes: string;
  saving: boolean;
  teamLabel: string;
  onStatus: (s: string) => void;
  onNotes: (n: string) => void;
  onClose: () => void;
  onSave: () => void;
  formConfig?: { fields?: Array<{ id: string; label: string; type?: string }> } | null;
  getRoleGradient?: (role: string) => { start: string; end: string };
  token?: string | null;
}) {
  const answers = safeParseJson(app?.customAnswers);

  // Build a ordered list of all Q&A entries using formConfig field order if available
  const orderedQAs: Array<{ question: string; answer: string }> = [];
  const usedKeys = new Set<string>();

  if (formConfig?.fields && formConfig.fields.length > 0) {
    for (const field of formConfig.fields) {
      // Try to find an answer by field.id or field.label
      const val = answers[field.id] ?? answers[field.label] ?? "";
      if (val?.trim()) {
        orderedQAs.push({ question: field.label, answer: val.trim() });
        usedKeys.add(field.id);
        usedKeys.add(field.label);
      }
    }
  }

  // Add any remaining entries not already shown (e.g. legacy ID-keyed answers)
  for (const [k, v] of Object.entries(answers)) {
    if (!usedKeys.has(k) && v?.trim()) {
      const qTitle = resolveQuestionLabel(k, formConfig);
      orderedQAs.push({ question: qTitle, answer: v.trim() });
    }
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
      onClick={e => e.target === e.currentTarget && onClose()}>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
        className="w-full max-w-xl bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
        <div className="h-1 bg-gradient-to-r from-primary to-accent" />
        <div className="p-6 space-y-5 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-display font-bold text-white uppercase">Review {teamLabel} Application</h2>
            <button onClick={onClose} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
          </div>

          {/* Applicant Profile Card */}
          <ApplicantProfileCard
            ign={app.minecraftUsername}
            discord={app.discordUsername}
            getRoleGradient={getRoleGradient}
            token={token}
          />

          {/* Applicant Info */}
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Minecraft IGN", app.minecraftUsername],
              ["Discord", app.discordUsername],
              ["Submitted", new Date(app.submittedAt).toLocaleDateString()],
              ["Status", app.status],
            ].map(([k, v]) => (
              <div key={k} className="bg-background/60 rounded-xl p-3">
                <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-0.5">{k}</p>
                <p className="text-white font-sans text-sm font-semibold capitalize">{v}</p>
              </div>
            ))}
          </div>

          {/* Ordered Q&A — same layout as the applicant sees */}
          {orderedQAs.length > 0 && (
            <div>
              <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-2">Application Responses</p>
              <div className="space-y-3">
                {orderedQAs.map(({ question, answer }, idx) => (
                  <div key={idx} className="bg-background/60 border border-border/40 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-primary/10 border-b border-border/30 flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                      <p className="text-xs font-heading font-bold text-white tracking-wide">{question}</p>
                    </div>
                    <div className="px-4 py-3">
                      <p className="text-white/90 font-sans text-sm whitespace-pre-wrap leading-relaxed">{answer}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Review Controls */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Status</label>
              <select value={status} onChange={e => onStatus(e.target.value)}
                className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                <option value="pending">Pending</option>
                <option value="accepted">Accepted</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1">Review Note</label>
              <p className="text-[11px] text-muted-foreground/60 font-sans mb-1.5">This note will be shown to the applicant when they check their status</p>
              <textarea value={notes} onChange={e => onNotes(e.target.value)} rows={3}
                placeholder="Optional note visible to the applicant..."
                className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={onClose}
              className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Close</button>
            <button onClick={onSave} disabled={saving}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

const ORDER_STATUSES = ["pending", "confirmed", "completed", "cancelled"] as const;
const orderStatusCfg: Record<string, { color: string; icon: React.ReactNode; label: string }> = {
  pending:   { icon: <Clock className="w-3 h-3" />,         color: "text-amber-400 bg-amber-400/10 border-amber-400/30",  label: "Pending" },
  confirmed: { icon: <ShoppingCart className="w-3 h-3" />,  color: "text-blue-400 bg-blue-400/10 border-blue-400/30",    label: "Confirmed" },
  completed: { icon: <CheckCircle className="w-3 h-3" />,   color: "text-green-400 bg-green-400/10 border-green-400/30", label: "Completed" },
  cancelled: { icon: <XCircle className="w-3 h-3" />,       color: "text-red-400 bg-red-400/10 border-red-400/30",       label: "Cancelled" },
};


function StatCard({ label, value, icon, color, sub }: {
  label: string; value: number | string; icon: React.ReactNode; color: string; sub?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border/40 rounded-2xl p-5 flex items-start gap-4"
    >
      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${color}`}>
        {icon}
      </div>
      <div>
        <div className="text-2xl font-display font-black text-white">{value}</div>
        <div className="text-xs font-heading uppercase tracking-wider text-muted-foreground">{label}</div>
        {sub && <div className="text-xs text-muted-foreground/60 font-sans mt-0.5">{sub}</div>}
      </div>
    </motion.div>
  );
}


interface TierTestAdmin {
  id: number; ign: string; tester: string; tier: string; photo: string | null; createdAt: number;
}
const TIER_CHOICES = ["S+", "S", "A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F"];
const TIER_RANK: Record<string, number> = Object.fromEntries(TIER_CHOICES.map((t, i) => [t, i]));

function tierTestSrc(photo: string | null) {
  if (!photo) return null;
  return photo.startsWith("data:") ? photo : `${BASE}/tier-test/${photo}`;
}

function TierTestsSection({ token }: { token: string }) {
  const [rows, setRows] = useState<TierTestAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [ign, setIgn] = useState("");
  const [tester, setTester] = useState("");
  const [tier, setTier] = useState("B");
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const load = useCallback(() => {
    fetch(`${BASE}/api/tier-tests`)
      .then(r => r.ok ? r.json() : [])
      .then(d => setRows(Array.isArray(d) ? d : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  const sorted = [...rows].sort((a, b) => (TIER_RANK[a.tier] ?? 99) - (TIER_RANK[b.tier] ?? 99) || (a.createdAt || 0) - (b.createdAt || 0));

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    if (ext !== "png" && ext !== "jpg" && ext !== "jpeg") { setErr("Photo must be a .png or .jpg image"); return; }
    if (f.size > 800 * 1024) { setErr("Photo too large — keep it under ~800 KB"); return; }
    const reader = new FileReader();
    reader.onload = () => { setPhoto(String(reader.result)); setPhotoName(f.name); setErr(""); };
    reader.readAsDataURL(f);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!ign.trim()) { setErr("In Game Name is required"); return; }
    setSaving(true);
    try {
      const r = await fetch(`${BASE}/api/admin/tier-tests`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ign: ign.trim(), tester: tester.trim(), tier, photo }),
      });
      const d = await r.json();
      if (!r.ok) { setErr(d.error || "Save failed"); return; }
      setIgn(""); setTester(""); setPhoto(null); setPhotoName("");
      load();
    } catch { setErr("Network error"); }
    finally { setSaving(false); }
  };

  const remove = async (id: number) => {
    try {
      let r = await fetch(`${BASE}/api/admin/tier-tests/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) {
        r = await fetch(`${BASE}/api/tier-tests/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
      }
      if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        alert(d.error || `Failed to delete tier test (${r.status})`);
      }
    } catch (e) {
      alert(`Network error deleting tier test: ${e}`);
    }
    setDeleteId(null);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display font-black text-white text-2xl uppercase">Tier Tests</h1>
          <p className="text-muted-foreground text-sm font-sans">Ranks shown on the Tier Tests leaderboard — auto-sorted by tier</p>
        </div>
      </div>

      <form onSubmit={submit} className="bg-card border border-border/40 rounded-2xl p-5 space-y-4">
        <h2 className="font-display font-bold text-white uppercase text-sm tracking-wider flex items-center gap-2"><Plus className="w-4 h-4 text-primary" /> Add Result</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">In Game Name</label>
            <input value={ign} onChange={e => setIgn(e.target.value)} placeholder="e.g. Telshi"
              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
          </div>
          <div>
            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Tester (optional)</label>
            <input value={tester} onChange={e => setTester(e.target.value)} placeholder="e.g. oth"
              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
          </div>
          <div>
            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Tier</label>
            <select value={tier} onChange={e => setTier(e.target.value)}
              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
              {TIER_CHOICES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-4 flex-wrap">
          <label className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border/50 text-sm font-sans text-muted-foreground hover:text-white cursor-pointer transition-colors bg-background">
            <Upload className="w-4 h-4 text-primary" />
            {photoName || "Face photo (.png)"}
            <input type="file" accept=".png,.jpg,.jpeg" className="hidden" onChange={onPickFile} />
          </label>
          {photo && (
            <>
              <img src={photo} alt="preview" className="w-10 h-10 rounded-full object-cover border-2 border-primary" />
              <button type="button" onClick={() => { setPhoto(null); setPhotoName(""); }} className="text-xs font-sans text-red-400 hover:text-red-300 flex items-center gap-1"><ImageOff className="w-3.5 h-3.5" /> Remove photo</button>
            </>
          )}
          <button type="submit" disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all disabled:opacity-60 ml-auto">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add
          </button>
        </div>
        {err && <p className="text-sm text-red-400 font-sans">{err}</p>}
      </form>

      {loading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : sorted.length === 0 ? (
        <div className="bg-card border border-border/40 rounded-2xl p-12 text-center text-muted-foreground font-sans">No tier test results yet</div>
      ) : (
        <div className="bg-card border border-border/40 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-border/50 bg-background/60 text-xs font-heading text-muted-foreground uppercase tracking-wider">
                <th className="p-4">Rank</th>
                <th className="p-4">Player</th>
                <th className="p-4">Tester</th>
                <th className="p-4">Tier</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
              </thead>
              <tbody>
                {sorted.map((p, i) => {
                  const src = tierTestSrc(p.photo);
                  return (
                    <tr key={p.id} className="border-b border-border/30 hover:bg-white/[0.02]">
                      <td className="p-4 font-display font-black text-white">#{i + 1}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          {src
                            ? <img src={src} alt={p.ign} className="w-9 h-9 rounded-full object-cover border border-primary/40" />
                            : <span className="w-9 h-9 rounded-full flex items-center justify-center font-black text-white text-sm" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / .6), hsl(var(--secondary) / .6))" }}>{(p.ign || "?").charAt(0).toUpperCase()}</span>}
                          <span className="font-sans font-semibold text-white">{p.ign}</span>
                        </div>
                      </td>
                      <td className="p-4 text-sm text-muted-foreground font-sans">{p.tester || "—"}</td>
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-heading font-bold uppercase tracking-wider text-white" style={{ background: "linear-gradient(135deg, hsl(var(--primary) / .7), hsl(var(--secondary) / .7))" }}>
                          TIER {p.tier}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        {deleteId === p.id ? (
                          <div className="flex items-center gap-1 justify-end">
                            <button onClick={() => remove(p.id)} className="p-1.5 rounded-lg text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                            <button onClick={() => setDeleteId(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        ) : (
                          <button onClick={() => setDeleteId(p.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminPage() {
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem("admin_token");
  });
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(() => Boolean(localStorage.getItem("admin_token")));
  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTab = params.get("_tab") as TabId | null;
    return urlTab || "dashboard";
  });

  
  const { roleColors: serverRoleColors, getRoleGradient } = useServerSettings();
  const { announcements, loading: annLoading, refetch } = useAnnouncements();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);
  const [form, setForm] = useState<AnnouncementForm>({ title: "", body: "", type: "update", pinned: false, notifyEmail: true });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [broadcastingId, setBroadcastingId] = useState<number | null>(null);
  const [broadcastSuccess, setBroadcastSuccess] = useState<string | null>(null);

  
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderFilter, setOrderFilter] = useState<string>("all");
  const [orderNotes, setOrderNotes] = useState<Record<number, string>>({});

  
  const [players, setPlayers] = useState<PlayerAccount[]>([]);
  const [playersLoading, setPlayersLoading] = useState(false);
  const [playerSearch, setPlayerSearch] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerAccount | null>(null);
  const [chatMessages, setChatMessages] = useState<PublicChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [chatError, setChatError] = useState("");
  const [playerAction, setPlayerAction] = useState<"edit" | "resetpw" | "delete" | "role" | null>(null);
  const [playerActionLoading, setPlayerActionLoading] = useState(false);
  const [playerActionError, setPlayerActionError] = useState("");
  const [playerActionSuccess, setPlayerActionSuccess] = useState("");
  const [editPlayerForm, setEditPlayerForm] = useState({ minecraftUsername: "", email: "" });
  const [resetPwForm, setResetPwForm] = useState({ newPassword: "", confirm: "" });
  const [playerRolesDraft, setPlayerRolesDraft] = useState<string[]>(["player"]);

  // ── Team / Staff state ──────────────────────────────────────────────
  const [staffList, setStaffList] = useState<AdminUser[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffForm, setStaffForm] = useState<{ username: string; password?: string; role: string; discordUsername?: string; avatarUrl?: string; hidden?: boolean }>({ username: "", password: "", role: "Apprentice", discordUsername: "", avatarUrl: "", hidden: false });
  const [staffPermissionsDraft, setStaffPermissionsDraft] = useState<string[]>([]);
  const [staffError, setStaffError] = useState("");
  const [staffSuccess, setStaffSuccess] = useState("");
  const [editingStaff, setEditingStaff] = useState<AdminUser | null>(null);
  const [staffEditRole, setStaffEditRole] = useState("");
  const [staffEditUsername, setStaffEditUsername] = useState("");
  const [staffEditAvatarUrl, setStaffEditAvatarUrl] = useState("");
  const [staffEditPassword, setStaffEditPassword] = useState("");
  const [staffEditHidden, setStaffEditHidden] = useState(false);
  const [staffEditPermissions, setStaffEditPermissions] = useState<string[]>([]);
  const [deleteStaffConfirm, setDeleteStaffConfirm] = useState<number | null>(null);
  const [roleColors, setRoleColors] = useState<Record<string, { start: string; end: string; name?: string; permissions?: string[] }>>({});
  const [roleColorsDraft, setRoleColorsDraft] = useState<Record<string, { start: string; end: string; name?: string; permissions?: string[] }>>({});
  const [roleColorsSaving, setRoleColorsSaving] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleStart, setNewRoleStart] = useState("#38bdf8");
  const [newRoleEnd, setNewRoleEnd] = useState("#14b8a6");
  const [newRoleError, setNewRoleError] = useState("");
  const [deleteRoleConfirm, setDeleteRoleConfirm] = useState<string | null>(null);

  
  const [pwForm, setPwForm] = useState({ current: "", newPw: "", confirm: "" });
  const [pwError, setPwError] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [showPws, setShowPws] = useState({ current: false, newPw: false, confirm: false });
  const [avatarForm, setAvatarForm] = useState("");
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarError, setAvatarError] = useState("");

  
  const [siteSecretsMeta, setSiteSecretsMeta] = useState({ hasDiscordWebhookUrl: false, hasDiscordBotToken: false });

  const [siteForm, setSiteForm] = useState(() => ({
    serverName: (typeof window !== "undefined" && localStorage.getItem("heronika_server_name")) || "HERONIKA NETWORK",
    serverIp: "Play.heronika.com",
    discordUrl: "https://discord.gg/heronika",
    discordWebhookUrl: "",
    discordBotToken: "",
    discordGuildId: "",
    discordChannelId: "",
    discordStaffRoleId: "",
    primaryColor: "265 84% 58%",
    secondaryColor: "45 97% 54%",
    bannerEnabled: false,
    bannerText: "",
    bannerColor: "primary",
    bannerLink: "",
    maintenanceMode: false,
    maintenanceMessage: "We are performing scheduled maintenance.",
    maintenanceSubtitle: "We'll be back shortly. Follow our Discord for live updates.",
    faviconUrl: (typeof window !== "undefined" && localStorage.getItem("heronika_server_favicon")) || "/images/heronika-favicon.png",
    logoUrl: (typeof window !== "undefined" && localStorage.getItem("heronika_server_logo")) || "",
    tickerText: "",
  }));

  
  const [partnersList, setPartnersList] = useState<Partner[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(false);
  const [partnerFormOpen, setPartnerFormOpen] = useState(false);
  const [partnerEditingId, setPartnerEditingId] = useState<number | null>(null);
  const [partnerForm, setPartnerForm] = useState<PartnerForm>(BLANK_PARTNER_FORM);
  const [partnerSaving, setPartnerSaving] = useState(false);
  const [partnerError, setPartnerError] = useState("");
  const [partnerDeleteConfirm, setPartnerDeleteConfirm] = useState<number | null>(null);
  const [partnerApps, setPartnerApps] = useState<PartnerApplication[]>([]);
  const [partnerAppsLoading, setPartnerAppsLoading] = useState(false);
  const [selectedPartnerApp, setSelectedPartnerApp] = useState<PartnerApplication | null>(null);
  const [partnerAppStatus, setPartnerAppStatus] = useState("");
  const [partnerAppNotes, setPartnerAppNotes] = useState("");
  const [partnerAppsOpen, setPartnerAppsOpen] = useState(false);
  const [partnerAppsToggling, setPartnerAppsToggling] = useState(false);

  
  const [faqList, setFaqList] = useState<FaqItemAdmin[]>([]);
  const [faqLoading, setFaqLoading] = useState(false);
  const [faqFormOpen, setFaqFormOpen] = useState(false);
  const [faqEditingId, setFaqEditingId] = useState<number | null>(null);
  const [faqForm, setFaqForm] = useState<FaqForm>(BLANK_FAQ_FORM);
  const [faqSaving, setFaqSaving] = useState(false);
  const [faqError, setFaqError] = useState("");
  const [faqDeleteConfirm, setFaqDeleteConfirm] = useState<number | null>(null);

  
  const [couponsList, setCouponsList] = useState<CouponAdmin[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [couponFormOpen, setCouponFormOpen] = useState(false);
  const [couponEditingId, setCouponEditingId] = useState<number | null>(null);
  const [couponForm, setCouponForm] = useState<CouponForm>(BLANK_COUPON_FORM);
  const [couponSaving, setCouponSaving] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [couponDeleteConfirm, setCouponDeleteConfirm] = useState<number | null>(null);
  const [siteLoading, setSiteLoading] = useState(false);
  const [siteError, setSiteError] = useState("");
  const [siteSuccess, setSiteSuccess] = useState("");
  const [avatarSuccess, setAvatarSuccess] = useState("");
  const [webhookTestLoading, setWebhookTestLoading] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  
  const [storeItems, setStoreItems] = useState<StoreItemAdmin[]>([]);
  const [storeLoading, setStoreLoading] = useState(false);
  const [storeFormOpen, setStoreFormOpen] = useState(false);
  const [storeEditingId, setStoreEditingId] = useState<number | null>(null);
  const [storeForm, setStoreForm] = useState<StoreForm>(BLANK_STORE_FORM);
  const [storeSaving, setStoreSaving] = useState(false);
  const [storeError, setStoreError] = useState("");
  const [storeDeleteConfirm, setStoreDeleteConfirm] = useState<number | null>(null);

  
  const [gamemodesList, setGamemodesList] = useState<GamemodeAdmin[]>([]);
  const [gmsLoading, setGmsLoading] = useState(false);
  const [gmFormOpen, setGmFormOpen] = useState(false);
  const [gmEditingId, setGmEditingId] = useState<number | null>(null);
  const [gmForm, setGmForm] = useState<GmForm>(BLANK_GM_FORM);
  const [gmSaving, setGmSaving] = useState(false);
  const [gmError, setGmError] = useState("");
  const [gmDeleteConfirm, setGmDeleteConfirm] = useState<number | null>(null);

  
  const [voteSitesList, setVoteSitesList] = useState<VoteSiteAdmin[]>([]);
  const [vsLoading, setVsLoading] = useState(false);
  const [vsFormOpen, setVsFormOpen] = useState(false);
  const [vsEditingId, setVsEditingId] = useState<number | null>(null);
  const [vsForm, setVsForm] = useState<VsForm>(BLANK_VS_FORM);
  const [vsSaving, setVsSaving] = useState(false);
  const [vsError, setVsError] = useState("");
  const [vsDeleteConfirm, setVsDeleteConfirm] = useState<number | null>(null);

  
  const [staffApps, setStaffApps] = useState<StaffApp[]>([]);
  const [staffAppsLoading, setStaffAppsLoading] = useState(false);
  const [staffAppsOpen, setStaffAppsOpen] = useState(false);
  const [staffAppsToggling, setStaffAppsToggling] = useState(false);
  const [selectedApp, setSelectedApp] = useState<StaffApp | null>(null);
  const [appNotes, setAppNotes] = useState("");
  const [appStatus, setAppStatus] = useState("pending");
  const [appSaving, setAppSaving] = useState(false);

  
  const [builderApps, setBuilderApps] = useState<TeamApp[]>([]);
  const [builderAppsLoading, setBuilderAppsLoading] = useState(false);
  const [builderAppsOpen, setBuilderAppsOpen] = useState(false);
  const [builderAppsToggling, setBuilderAppsToggling] = useState(false);
  const [selectedBuilderApp, setSelectedBuilderApp] = useState<TeamApp | null>(null);
  const [builderAppNotes, setBuilderAppNotes] = useState("");
  const [builderAppStatus, setBuilderAppStatus] = useState("pending");
  const [builderAppSaving, setBuilderAppSaving] = useState(false);

  
  const [developerApps, setDeveloperApps] = useState<TeamApp[]>([]);
  const [developerAppsLoading, setDeveloperAppsLoading] = useState(false);
  const [developerAppsOpen, setDeveloperAppsOpen] = useState(false);
  const [developerAppsToggling, setDeveloperAppsToggling] = useState(false);
  const [selectedDeveloperApp, setSelectedDeveloperApp] = useState<TeamApp | null>(null);
  const [developerAppNotes, setDeveloperAppNotes] = useState("");
  const [developerAppStatus, setDeveloperAppStatus] = useState("pending");
  const [developerAppSaving, setDeveloperAppSaving] = useState(false);

  
  const [rulesList, setRulesList] = useState<RuleAdmin[]>([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [ruleFormOpen, setRuleFormOpen] = useState(false);
  const [ruleEditingId, setRuleEditingId] = useState<number | null>(null);
  const [ruleForm, setRuleForm] = useState({ category: "General", rule: "", displayOrder: 0 });
  const [ruleSaving, setRuleSaving] = useState(false);
  const [ruleError, setRuleError] = useState("");
  const [ruleDeleteConfirm, setRuleDeleteConfirm] = useState<number | null>(null);

  const [rulesActiveSubTab, setRulesActiveSubTab] = useState<string>("rules");
  const [targetSections, setTargetSections] = useState<TargetSection[]>(DEFAULT_TARGET_SECTIONS);
  const [isCreatingNewSectionInline, setIsCreatingNewSectionInline] = useState(false);
  const [inlineSectionForm, setInlineSectionForm] = useState<{ title: string; id: string; icon: string; subtitle: string }>({
    title: "",
    id: "",
    icon: "Shield",
    subtitle: "",
  });
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [sectionModalMode, setSectionModalMode] = useState<"create" | "edit">("create");
  const [sectionForm, setSectionForm] = useState<{ id: string; title: string; icon: string; subtitle: string; originalId?: string }>({
    id: "",
    title: "",
    icon: "Shield",
    subtitle: "",
  });
  const [sectionDeleteConfirm, setSectionDeleteConfirm] = useState<string | null>(null);

  const [infoCards, setInfoCards] = useState<InfoCard[]>([]);
  const [infoCardsLoading, setInfoCardsLoading] = useState(false);
  const [infoCardModalOpen, setInfoCardModalOpen] = useState(false);
  const [infoCardEditingId, setInfoCardEditingId] = useState<number | null>(null);
  const [infoCardForm, setInfoCardForm] = useState<{
    section: string;
    category: string;
    title: string;
    subtitle: string;
    content: string;
    icon: string;
    displayOrder: number;
    active: boolean;
  }>({
    section: "rules",
    category: "",
    title: "",
    subtitle: "",
    content: "",
    icon: "Info",
    displayOrder: 0,
    active: true,
  });
  const [infoCardSaving, setInfoCardSaving] = useState(false);
  const [infoCardError, setInfoCardError] = useState("");
  const [infoCardDeleteConfirm, setInfoCardDeleteConfirm] = useState<number | null>(null);

  
  const [banAppeals, setBanAppeals] = useState<BanAppeal[]>([]);
  const [banAppealsLoading, setBanAppealsLoading] = useState(false);
  const [banAppealsOpen, setBanAppealsOpen] = useState(false);
  const [banAppealsToggling, setBanAppealsToggling] = useState(false);
  const [selectedAppeal, setSelectedAppeal] = useState<BanAppeal | null>(null);
  const [appealNotes, setAppealNotes] = useState("");
  const [appealStatus, setAppealStatus] = useState("pending");
  const [appealSaving, setAppealSaving] = useState(false);
  const [deleteAppealConfirm, setDeleteAppealConfirm] = useState<number | null>(null);
  const [deleteStaffAppConfirm, setDeleteStaffAppConfirm] = useState<number | null>(null);
  const [deleteBuilderAppConfirm, setDeleteBuilderAppConfirm] = useState<number | null>(null);
  const [deleteDeveloperAppConfirm, setDeleteDeveloperAppConfirm] = useState<number | null>(null);

  // ── Mute Appeals state
  const [muteAppeals, setMuteAppeals] = useState<MuteAppeal[]>([]);
  const [muteAppealsLoading, setMuteAppealsLoading] = useState(false);
  const [selectedMuteAppeal, setSelectedMuteAppeal] = useState<MuteAppeal | null>(null);
  const [muteAppealNotes, setMuteAppealNotes] = useState("");
  const [muteAppealStatus, setMuteAppealStatus] = useState("pending");
  const [muteAppealSaving, setMuteAppealSaving] = useState(false);
  const [deleteMuteAppealConfirm, setDeleteMuteAppealConfirm] = useState<number | null>(null);

  // ── Reports state
  const [reports, setReports] = useState<PlayerReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<PlayerReport | null>(null);
  const [reportNotes, setReportNotes] = useState("");
  const [reportStatus, setReportStatus] = useState("pending");
  const [reportSaving, setReportSaving] = useState(false);
  const [deleteReportConfirm, setDeleteReportConfirm] = useState<number | null>(null);

  // ── Suggestions state
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState<Suggestion | null>(null);
  const [suggestionNotes, setSuggestionNotes] = useState("");
  const [suggestionStatus, setSuggestionStatus] = useState("pending");
  const [suggestionSaving, setSuggestionSaving] = useState(false);
  const [deleteSuggestionConfirm, setDeleteSuggestionConfirm] = useState<number | null>(null);

  // ── Feedback state
  const [feedbackList, setFeedbackList] = useState<Feedback[]>([]);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [selectedFeedback, setSelectedFeedback] = useState<Feedback | null>(null);
  const [feedbackNotes, setFeedbackNotes] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState("pending");
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [deleteFeedbackConfirm, setDeleteFeedbackConfirm] = useState<number | null>(null);

  
  const [formConfig, setFormConfig] = useState<FormConfig | null>(null);
  const [banFormConfig, setBanFormConfig] = useState<FormConfig | null>(null);
  const [partnerFormConfig, setPartnerFormConfig] = useState<FormConfig | null>(null);
  const [builderFormConfig, setBuilderFormConfig] = useState<FormConfig | null>(null);
  const [developerFormConfig, setDeveloperFormConfig] = useState<FormConfig | null>(null);
  const [formBuilderOpen, setFormBuilderOpen] = useState(false);
  const [formDraft, setFormDraft] = useState<FormConfig | null>(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formBuilderLoading, setFormBuilderLoading] = useState(false);
  const [formSaveError, setFormSaveError] = useState("");
  const [builderTarget, setBuilderTarget] = useState<"staff" | "ban" | "partner" | "builder" | "developer">("staff");

  // ── Audit log state
  const [auditLogs, setAuditLogs] = useState<{ id: number; action: string; actor: string; actorRole: string; target?: string; details?: string; createdAt: string }[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditPage, setAuditPage] = useState(1);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditFilter, setAuditFilter] = useState("");
  const [auditExpandedId, setAuditExpandedId] = useState<number | null>(null);
  const AUDIT_PAGE_SIZE = 25;

  // ── Permissions Tab & Overrides state
  const [selectedRoleForPerms, setSelectedRoleForPerms] = useState<string>("Apprentice");
  const [roleBasePermsDraft, setRoleBasePermsDraft] = useState<string[]>(DEFAULT_ROLE_BASE_PERMISSIONS.Apprentice || []);
  const [overrideModalMember, setOverrideModalMember] = useState<PlayerAccount | AdminUser | null>(null);
  const [overrideMemberType, setOverrideMemberType] = useState<"player" | "staff">("player");
  const [memberOverridesDraft, setMemberOverridesDraft] = useState<Record<string, boolean>>({});
  const [overrideSaving, setOverrideSaving] = useState(false);
  const [overrideSuccess, setOverrideSuccess] = useState("");
  const [overrideError, setOverrideError] = useState("");

  const [colorSaving, setColorSaving] = useState(false);
  const [colorSuccess, setColorSuccess] = useState("");

  const isExecutive = Boolean(admin?.role && ["apex", "administrator", "admin", "supervisor", "owner", "co-owner"].includes(admin.role.toLowerCase().trim()));

  const parseOverridesMap = (input: any): Record<string, boolean> => {
    if (!input) return {};
    if (typeof input === "object" && !Array.isArray(input)) return input as Record<string, boolean>;
    if (typeof input === "string") {
      try {
        const parsed = JSON.parse(input);
        if (typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, boolean>;
      } catch {}
    }
    return {};
  };

  const hasPermission = (permKey: string, targetMember?: { role?: string; permissions?: any; overrides?: any } | null) => {
    if (isExecutive) return true;
    if (permKey === "dashboard") return true;

    // 1. Member Overrides Check (Allow / Deny)
    const overrides = parseOverridesMap(targetMember?.overrides ?? admin?.overrides);
    if (overrides[permKey] === true) return true;
    if (overrides[permKey] === false) return false;

    // 2. Direct Legacy User Permissions Array
    let directPerms: string[] = [];
    const userPerms = targetMember?.permissions ?? admin?.permissions;
    if (Array.isArray(userPerms)) directPerms = userPerms;
    else if (typeof userPerms === "string") {
      try {
        const parsed = JSON.parse(userPerms);
        if (Array.isArray(parsed)) directPerms = parsed;
      } catch {}
    }
    if (directPerms.includes("*") || directPerms.includes(permKey)) return true;

    // 3. Role Base Permissions Check across all assigned roles
    const userRoleStr = targetMember?.role ?? admin?.role;
    const userRoles = parseRoles(userRoleStr || "");
    for (const rName of userRoles) {
      const roleConfig = resolveRoleColorEntry(rName, roleColorsDraft, roleColors, serverRoleColors);
      const rolePerms = roleConfig?.permissions || DEFAULT_ROLE_BASE_PERMISSIONS[rName] || DEFAULT_ROLE_BASE_PERMISSIONS[rName.toLowerCase()];
      if (Array.isArray(rolePerms)) {
        if (rolePerms.includes("*") || rolePerms.includes(permKey)) return true;
      }
    }

    // 4. Legacy Aliases / Fallbacks
    if (permKey === "manage_staff_apps" || permKey === "manage_builder_apps" || permKey === "manage_dev_apps") {
      if (directPerms.includes("manage_appeals") || directPerms.includes("manage_staff")) return true;
    }
    if (permKey === "manage_ban_appeals" || permKey === "manage_mute_appeals" || permKey === "manage_reports") {
      if (directPerms.includes("manage_appeals")) return true;
    }
    if (permKey === "manage_partners") {
      if (directPerms.includes("manage_content")) return true;
    }

    return false;
  };

  const hasTabAccess = (tabId: TabId) => {
    if (isExecutive) return true;
    if (tabId === "dashboard" || tabId === "new-features") return true;
    if (tabId === "rules") {
      return hasPermission("manage_rules") || hasPermission("view_rules");
    }
    const required = TAB_PERMISSIONS[tabId];
    if (!required) return true;
    return hasPermission(required);
  };

  const isOwner = isExecutive || hasPermission("manage_staff");
  const canManageRoles = isExecutive || hasPermission("manage_permissions");
  const canToggleVisibility = isExecutive || hasPermission("manage_staff") || hasPermission("manage_staff_visibility");
  const canManageRules = isExecutive || hasPermission("manage_rules");

  // Deduplicated custom role names (roles added in Settings that are NOT built-in DEFAULT_ROLES)
  const uniqueCustomRoles = Array.from(
    new Map(
      Object.keys(roleColorsDraft)
        .filter(k => !DEFAULT_ROLES.map(r => r.toLowerCase()).includes(k.toLowerCase()))
        .map(k => [k.toLowerCase(), k])
    ).values()
  );
  const activeAllRoles = Array.from(
    new Set([
      ...DEFAULT_ROLES,
      ...uniqueCustomRoles,
    ])
  );
  const activeStaffRoles = Array.from(
    new Set([
      ...STAFF_DEFAULT_ROLES,
      ...uniqueCustomRoles,
    ])
  );

  const { serverName, storeCategories, whyChooseUs, appsOpen, rules, saveExtraSettings } = useServerSettings();

  // Combine configured store categories with any categories present in storeItems so items never go missing
  const allStoreCategories = useMemo(() => {
    const list = [...storeCategories];
    storeItems.forEach(item => {
      const cat = String(item.category || "").trim();
      if (cat && !list.some(c => c.id.toLowerCase().trim() === cat.toLowerCase().trim())) {
        list.push({
          id: cat,
          label: cat.charAt(0).toUpperCase() + cat.slice(1),
          icon: "Swords",
          color: "from-blue-500 to-indigo-500",
        });
      }
    });
    return list;
  }, [storeCategories, storeItems]);
  const livePreviewPrimary = siteForm.primaryColor ? `hsl(${siteForm.primaryColor})` : "hsl(265 84% 58%)";
  const livePreviewSecondary = siteForm.secondaryColor ? `hsl(${siteForm.secondaryColor})` : "hsl(45 97% 54%)";
  
  // Extra UI states
  const [storeCatManagerOpen, setStoreCatManagerOpen] = useState(false);
  const [editingStoreCat, setEditingStoreCat] = useState<any>(null);
  
  const [wcuManagerOpen, setWcuManagerOpen] = useState(false);
  const [editingWcu, setEditingWcu] = useState<any>(null);
  
  const [rulesManagerOpen, setRulesManagerOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<any>(null);

  // ── 1-Click Export Helpers ──────────────────────────────────────────
  const exportDataToCSV = (filename: string, rows: Record<string, any>[]) => {
    if (!rows || rows.length === 0) {
      alert("No data available to export.");
      return;
    }
    const headers = Object.keys(rows[0]);
    const csvContent = [
      headers.join(","),
      ...rows.map(row =>
        headers.map(header => {
          let cell = row[header] === null || row[header] === undefined ? "" : String(row[header]);
          cell = cell.replace(/"/g, '""');
          if (cell.search(/("|,|\n)/g) >= 0) cell = `"${cell}"`;
          return cell;
        }).join(",")
      )
    ].join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportDataToJSON = (filename: string, data: any) => {
    if (!data || (Array.isArray(data) && data.length === 0)) {
      alert("No data available to export.");
      return;
    }
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(data, null, 2))}`;
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", jsonString);
    downloadAnchor.setAttribute("download", `${filename}_${new Date().toISOString().split("T")[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // ── Visual Analytics Data ───────────────────────────────────────────
  const revenueTrendData = useMemo(() => {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return days.map((day, idx) => {
      const ordersOnDay = orders.filter(o => new Date(o.createdAt).getDay() === (idx + 1) % 7);
      const revFromOrders = ordersOnDay.reduce((acc, curr) => acc + (parseFloat(curr.price.replace(/,/g, "")) || 0), 0);
      const fallbackOrders = stats ? Math.max(1, Math.round((stats.totalOrders / 7) * (0.6 + (idx * 0.12)))) : 2 + idx;
      const fallbackRev = stats ? Math.max(500, Math.round((stats.totalOrders * 150 / 7) * (0.7 + (idx * 0.1)))) : 750 + idx * 300;
      return {
        day,
        orders: ordersOnDay.length || fallbackOrders,
        revenue: revFromOrders || fallbackRev,
      };
    });
  }, [orders, stats]);

  const orderStatusPieData = useMemo(() => {
    if (!stats?.ordersByStatus) return [];
    const statusColors: Record<string, string> = {
      completed: "#4ade80",
      confirmed: "#60a5fa",
      pending: "#fbbf24",
      cancelled: "#f87171",
    };
    return Object.entries(stats.ordersByStatus).map(([status, count]) => ({
      name: status.toUpperCase(),
      value: count,
      color: statusColors[status] || "#a855f7",
    }));
  }, [stats]);

  const gamemodeDistributionData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of orders) {
      const g = o.gamemode || "LifeSteal";
      counts[g] = (counts[g] || 0) + 1;
    }
    if (Object.keys(counts).length === 0) {
      return [
        { gamemode: "LifeSteal", orders: 24, fill: "#ef4444" },
        { gamemode: "BedWars", orders: 15, fill: "#38bdf8" },
        { gamemode: "Survival", orders: 9, fill: "#22c55e" },
      ];
    }
    const gmColors = ["#ef4444", "#38bdf8", "#22c55e", "#a855f7", "#f59e0b"];
    return Object.entries(counts).map(([gm, count], i) => ({
      gamemode: gm,
      orders: count,
      fill: gmColors[i % gmColors.length],
    }));
  }, [orders]);

  
  const fetchStats = useCallback(async () => {
    if (!token) return;
    setStatsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/stats`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setStats(await r.json());
    } finally { setStatsLoading(false); }
  }, [token]);

  const fetchAuditLogs = useCallback(async (page = 1, actionFilter = "") => {
    if (!token) return;
    setAuditLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(AUDIT_PAGE_SIZE), offset: String((page - 1) * AUDIT_PAGE_SIZE) });
      if (actionFilter) params.set("action", actionFilter);
      const r = await fetch(`${BASE}/api/admin/audit-log?${params}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 401) { logout(); return; }
      if (r.ok) {
        const data = await r.json();
        const logsArray = Array.isArray(data) ? data : (data.logs || []);
        setAuditLogs(logsArray);
        setAuditHasMore(logsArray.length === AUDIT_PAGE_SIZE);
        setAuditPage(page);
      }
    } finally { setAuditLoading(false); }
  }, [token]);

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    setOrdersLoading(true);
    try {
      const r = await fetch(`${BASE}/api/orders`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setOrders(await r.json());
    } finally { setOrdersLoading(false); }
  }, [token]);

  const fetchPlayers = useCallback(async () => {
    if (!token) return;
    setPlayersLoading(true);
    try {
      const r = await fetch(`${BASE}/api/players`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setPlayers(await r.json());
    } finally { setPlayersLoading(false); }
  }, [token]);

  const fetchChatMessages = useCallback(async (query = "") => {
    if (!token) return;
    setChatLoading(true);
    setChatError("");
    try {
      const url = `${BASE}/api/admin/public-chat${query ? `?query=${encodeURIComponent(query)}` : ""}`;
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) {
        setChatError(await r.text());
        setChatMessages([]);
        return;
      }
      const data = await r.json() as PublicChatMessage[];
      setChatMessages(data);
    } catch (err) {
      setChatError(String(err));
      setChatMessages([]);
    } finally { setChatLoading(false); }
  }, [token]);

  const buildRoleColorBaseline = (savedColors: Record<string, any> = {}) => {
    const baseline: Record<string, { start: string; end: string; name?: string; permissions?: string[] }> = {};
    for (const role of DEFAULT_ROLES) {
      const g = ROLE_GRADIENTS[role] ?? DEFAULT_GRADIENT;
      baseline[role] = { ...g, name: role };
      baseline[role.toLowerCase()] = { ...g, name: role };
    }
    const saved = normalizeRoleColorMap(savedColors);
    return { ...baseline, ...saved };
  };

  const fetchRoleColors = useCallback(async () => {
    try {
      const rc = await fetch(`${BASE}/api/role-colors`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null);
      const merged = buildRoleColorBaseline(rc && typeof rc === "object" ? rc : {});
      setRoleColors(merged);
      setRoleColorsDraft(merged);
    } catch {
      const merged = buildRoleColorBaseline({});
      setRoleColors(merged);
      setRoleColorsDraft(merged);
    }
  }, []);

  const fetchStaff = useCallback(async () => {
    if (!token) return;
    setStaffLoading(true);
    try {
      const r = await fetch(`${BASE}/api/admin/users`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setStaffList(await r.json());
      const rc = await fetch(`${BASE}/api/admin/role-colors`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (rc.ok) {
        const data = await rc.json();
        const merged = buildRoleColorBaseline(data && typeof data === "object" ? data : {});
        setRoleColors(merged);
        setRoleColorsDraft(merged);
      }
    } finally { setStaffLoading(false); }
  }, [token]);

  const fetchStoreItems = useCallback(async () => {
    if (!token) return;
    setStoreLoading(true);
    try {
      const r = await fetch(`${BASE}/api/store-items/all`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setStoreItems(await r.json());
    } finally { setStoreLoading(false); }
  }, [token]);

  const fetchGamemodes = useCallback(async () => {
    if (!token) return;
    setGmsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/gamemodes/all`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setGamemodesList(await r.json());
    } finally { setGmsLoading(false); }
  }, [token]);

  const openStoreForm = (item: StoreItemAdmin | null, defaultCategory?: string) => {
    setStoreError("");
    if (item) {
      const isMoney = item.category === "ls-money" || item.category === "bw-coins";
      setStoreEditingId(item.id);
      setStoreForm({
        category: item.category, name: item.name, price: item.price, salePrice: item.salePrice || "",
        icon: item.icon, badge: item.badge || "", featured: item.featured || false, featuredLabel: item.featuredLabel || "Featured",
        features: item.features,
        colorTheme: item.colorTheme, meta: item.meta, displayOrder: item.displayOrder,
        amount: isMoney ? String(item.meta.amount || "") : "",
        unit: isMoney ? String(item.meta.unit || "Coins") : "Coins",
        bonus: isMoney ? String(item.meta.bonus || "") : "",
        perUnit: isMoney ? String(item.meta.perUnit || "") : "",
      });
    } else {
      setStoreEditingId(null);
      const chosenCat = defaultCategory || (allStoreCategories.length > 0 ? allStoreCategories[0].id : "lifesteal");
      setStoreForm({
        ...BLANK_STORE_FORM,
        category: chosenCat,
      });
    }
    setStoreFormOpen(true);
  };

  const saveStoreItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setStoreSaving(true); setStoreError("");
    const isMoney = storeForm.category === "ls-money" || storeForm.category === "bw-coins";
    const payload = {
      category: storeForm.category.trim(), name: storeForm.name, price: storeForm.price,
      salePrice: storeForm.salePrice || null,
      icon: storeForm.icon, badge: storeForm.badge || null,
      featured: storeForm.featured,
      featuredLabel: storeForm.featuredLabel || "Featured",
      features: typeof storeForm.features === "string"
        ? (storeForm.features as unknown as string).split("\n").map(s => s.trim()).filter(Boolean)
        : storeForm.features,
      colorTheme: storeForm.colorTheme, displayOrder: storeForm.displayOrder,
      meta: isMoney ? { amount: storeForm.amount, unit: storeForm.unit, bonus: storeForm.bonus, perUnit: storeForm.perUnit } : {},
    };
    try {
      const url = storeEditingId ? `${BASE}/api/store-items/${storeEditingId}` : `${BASE}/api/store-items`;
      const method = storeEditingId ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error(await r.text());
      setStoreFormOpen(false);
      fetchStoreItems();
    } catch (err) {
      setStoreError(String(err));
    } finally { setStoreSaving(false); }
  };

  const deleteStoreItem = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/store-items/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setStoreDeleteConfirm(null);
    fetchStoreItems();
  };

  const openGmForm = (gm: GamemodeAdmin | null) => {
    setGmError("");
    if (gm) {
      setGmEditingId(gm.id);
      setGmForm({ title: gm.title, icon: gm.icon, status: gm.status, players: gm.players, description: gm.description, features: gm.features, colorTheme: gm.colorTheme, displayOrder: gm.displayOrder });
    } else {
      setGmEditingId(null);
      setGmForm(BLANK_GM_FORM);
    }
    setGmFormOpen(true);
  };

  const saveGamemode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setGmSaving(true); setGmError("");
    const payload = {
      ...gmForm,
      features: typeof gmForm.features === "string"
        ? (gmForm.features as unknown as string).split("\n").map(s => s.trim()).filter(Boolean)
        : gmForm.features,
    };
    try {
      const url = gmEditingId ? `${BASE}/api/gamemodes/${gmEditingId}` : `${BASE}/api/gamemodes`;
      const method = gmEditingId ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error(await r.text());
      setGmFormOpen(false);
      fetchGamemodes();
    } catch (err) {
      setGmError(String(err));
    } finally { setGmSaving(false); }
  };

  const deleteGamemode = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/gamemodes/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setGmDeleteConfirm(null);
    fetchGamemodes();
  };

  // ── Initial load & tab-switch triggers ──────────────────────────────
  useEffect(() => {
    fetchRoleColors();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    setAuthChecking(true);
    fetch(`${BASE}/api/admin/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => {
        if (!r.ok) throw new Error("Unauthorized");
        return r.json();
      })
      .then(d => {
        if (!d || !d.username || typeof d.username !== "string") {
          throw new Error("Invalid user payload");
        }
        setAdmin({
          id: Number(d.id) || 0,
          username: String(d.username),
          role: String(d.role || "staff"),
          permissions: d.permissions,
          overrides: d.overrides,
          roleStartColor: d.roleStartColor,
          roleEndColor: d.roleEndColor,
          avatarUrl: d.avatarUrl,
          createdAt: d.createdAt ?? ""
        });
      })
      .catch(() => {
        localStorage.removeItem("admin_token");
        setToken(null);
        setAdmin(null);
      })
      .finally(() => setAuthChecking(false));
  }, [token, fetchRoleColors]);

  useEffect(() => {
    if (!token) return;
    if (activeTab === "dashboard") fetchStats();
    if (activeTab === "orders" && hasTabAccess("orders")) fetchOrders();
    if (activeTab === "players" && hasTabAccess("players")) fetchPlayers();
    if (activeTab === "public-chat" && hasTabAccess("public-chat")) fetchChatMessages();
    if (activeTab === "store" && hasTabAccess("store")) fetchStoreItems();
    if (activeTab === "gamemodes" && hasTabAccess("gamemodes")) fetchGamemodes();
    if (activeTab === "vote-sites" && hasTabAccess("vote-sites")) fetchVoteSites();
    if (activeTab === "faq" && hasTabAccess("faq")) fetchFaqItems();
    if (activeTab === "coupons" && hasTabAccess("coupons")) fetchCoupons();
    if (activeTab === "staff" && hasTabAccess("staff")) fetchStaff();
    if (activeTab === "staff-apps" && hasTabAccess("staff-apps")) { fetchStaffApps(); fetchStaffAppsStatus(); fetchFormConfig("staff"); }
    if (activeTab === "builder-apps" && hasTabAccess("builder-apps")) { fetchBuilderApps(); fetchBuilderAppsStatus(); fetchFormConfig("builder"); }
    if (activeTab === "developer-apps" && hasTabAccess("developer-apps")) { fetchDeveloperApps(); fetchDeveloperAppsStatus(); fetchFormConfig("developer"); }
    if (activeTab === "ban-appeals" && hasTabAccess("ban-appeals")) { fetchBanAppeals(); fetchBanAppealsStatus(); fetchFormConfig("ban"); }
    if (activeTab === "mute-appeals" && hasTabAccess("mute-appeals")) fetchMuteAppeals();
    if (activeTab === "link" && hasTabAccess("link")) { fetchLinks(); fetchLinkSettings(); }
    if (activeTab === "reports" && hasTabAccess("reports")) fetchReports();
    if (activeTab === "suggestions" && hasTabAccess("suggestions")) fetchSuggestions();
    if (activeTab === "feedback" && hasTabAccess("feedback")) fetchFeedback();
    if (activeTab === "rules" && hasTabAccess("rules")) { fetchRules(); fetchInfoCards(); }
    if (activeTab === "partners" && hasTabAccess("partners")) fetchPartners();
    if (activeTab === "partner-apps" && hasTabAccess("partner-apps")) { fetchPartnerApps(); fetchPartnerAppsStatus(); fetchFormConfig("partner"); }
    if (activeTab === "settings" && hasTabAccess("settings")) { loadSiteSettings(); fetchStaff(); fetchStaffAppsStatus(); fetchBuilderAppsStatus(); fetchDeveloperAppsStatus(); }
    if (activeTab === "logs" && isExecutive) { fetchAuditLogs(1, auditFilter); }
  }, [activeTab, token, admin]);

  // ── Auth ─────────────────────────────────────────────────────────────
  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const r = await fetch(`${BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      const d = await r.json();
      if (!r.ok) { setLoginError(d.error || "Login failed"); return; }
      localStorage.setItem("admin_token", d.token);
      setToken(d.token);
      setAdmin({ id: d.id ?? 0, username: d.username, role: d.role, permissions: d.permissions, overrides: d.overrides, roleStartColor: d.roleStartColor, roleEndColor: d.roleEndColor, avatarUrl: d.avatarUrl, createdAt: "" });
    } catch (err: any) {
      clearTimeout(timeout);
      if (err?.name === "AbortError") {
        setLoginError("Request timed out. Check your connection and try again.");
      } else {
        setLoginError("Network error. Could not reach the server.");
      }
    }
    finally { setLoginLoading(false); }
  };

  const logout = () => { localStorage.removeItem("admin_token"); setToken(null); setAdmin(null); setAuthChecking(false); };

  const visibleTabs = TABS.filter(t => t.id === "dashboard" || t.id === "new-features" || (hasTabAccess(t.id) && (!t.ownerOnly || isOwner)));

  // Auto-redirect if active tab is unauthorized for current staff member
  useEffect(() => {
    if (!admin || authChecking) return;
    if (!hasTabAccess(activeTab)) {
      const fallback = visibleTabs[0]?.id || "dashboard";
      if (fallback !== activeTab) {
        setActiveTab(fallback);
      }
    }
  }, [admin, authChecking, activeTab, isOwner]);



  // Authenticated fetch — auto-logout on 401
  const apiFetch = async (url: string, options: RequestInit = {}): Promise<Response> => {
    const headers: Record<string, string> = { ...(options.headers as Record<string, string> || {}) };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) { logout(); }
    return res;
  };

  
  const openCreate = () => { setEditing(null); setForm({ title: "", body: "", type: "update", pinned: false, notifyEmail: true }); setSaveError(""); setShowForm(true); };
  const openEdit = (a: Announcement) => { setEditing(a); setForm({ title: a.title, body: a.body, type: a.type, pinned: a.pinned, notifyEmail: false }); setSaveError(""); setShowForm(true); };

  const saveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) { setSaveError("Title and body are required"); return; }
    setSaving(true); setSaveError("");
    try {
      const url = editing ? `${BASE}/api/announcements/${editing.id}` : `${BASE}/api/announcements`;
      const r = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const d = await r.json();
      if (!r.ok) { setSaveError(d.error || "Save failed"); return; }
      setShowForm(false);
      refetch();
      if (!editing && form.notifyEmail) {
        if (d.emailStats?.sent > 0) {
          setBroadcastSuccess(`Announcement posted and emailed to ${d.emailStats.sent} registered players!`);
          setTimeout(() => setBroadcastSuccess(null), 5000);
        }
      }
    } catch { setSaveError("Network error"); }
    finally { setSaving(false); }
  };

  const broadcastAnnouncement = async (id: number) => {
    setBroadcastingId(id);
    setBroadcastSuccess(null);
    try {
      const res = await fetch(`${BASE}/api/announcements/${id}/broadcast`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      const d = await res.json();
      if (res.ok) {
        setBroadcastSuccess(d.sent > 0 ? `Email broadcast sent to ${d.sent} registered players!` : (d.message || "Broadcast complete."));
        setTimeout(() => setBroadcastSuccess(null), 5000);
      } else {
        alert(d.error || "Failed to broadcast email");
      }
    } catch {
      alert("Network error broadcasting announcement");
    } finally {
      setBroadcastingId(null);
    }
  };

  const deleteAnnouncement = async (id: number) => {
    await fetch(`${BASE}/api/announcements/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteConfirm(null);
    refetch();
  };

  const togglePin = async (a: Announcement) => {
    await fetch(`${BASE}/api/announcements/${a.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ pinned: !a.pinned }),
    });
    refetch();
  };

  
  const updateOrderStatus = async (id: number, status: string) => {
    const notes = orderNotes[id];
    const r = await fetch(`${BASE}/api/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status, notes }),
    });
    if (r.ok) {
      const updated = await r.json();
      setOrders(prev => prev.map(o => o.id === id ? updated : o));
    }
  };

  
  const openPlayerPanel = (p: PlayerAccount) => {
    setSelectedPlayer(p);
    setPlayerAction(null);
    setPlayerActionError("");
    setPlayerActionSuccess("");
    setEditPlayerForm({ minecraftUsername: p.minecraftUsername, email: p.email ?? "" });
    setResetPwForm({ newPassword: "", confirm: "" });
    setPlayerRolesDraft(parseRoles(p.role));
  };
  const closePlayerPanel = () => { setSelectedPlayer(null); setPlayerAction(null); };

  const deletePlayer = async () => {
    if (!selectedPlayer) return;
    setPlayerActionLoading(true);
    const r = await fetch(`${BASE}/api/players/${selectedPlayer.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setPlayerActionLoading(false);
    if (r.ok) { setPlayers(prev => prev.filter(p => p.id !== selectedPlayer.id)); closePlayerPanel(); }
  };

  const suspendPlayer = async (p: PlayerAccount) => {
    const r = await fetch(`${BASE}/api/players/${p.id}/suspend`, { method: "PATCH", headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) {
      const updated = await r.json();
      setPlayers(prev => prev.map(pl => pl.id === p.id ? updated : pl));
      setSelectedPlayer(updated);
    }
  };

  const savePlayerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayer) return;
    setPlayerActionLoading(true); setPlayerActionError(""); setPlayerActionSuccess("");
    const r = await fetch(`${BASE}/api/players/${selectedPlayer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(editPlayerForm),
    });
    const d = await r.json();
    setPlayerActionLoading(false);
    if (!r.ok) { setPlayerActionError(d.error || "Update failed"); return; }
    setPlayers(prev => prev.map(p => p.id === selectedPlayer.id ? d : p));
    setSelectedPlayer(d);
    setPlayerActionSuccess("Player info updated!");
    setPlayerAction(null);
  };

  const savePlayerResetPw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayer) return;
    if (resetPwForm.newPassword !== resetPwForm.confirm) { setPlayerActionError("Passwords do not match"); return; }
    if (resetPwForm.newPassword.length < 12) { setPlayerActionError("Password must be at least 12 characters"); return; }
    setPlayerActionLoading(true); setPlayerActionError(""); setPlayerActionSuccess("");
    const r = await fetch(`${BASE}/api/players/${selectedPlayer.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ newPassword: resetPwForm.newPassword }),
    });
    const d = await r.json();
    setPlayerActionLoading(false);
    if (!r.ok) { setPlayerActionError(d.error || "Reset failed"); return; }
    setResetPwForm({ newPassword: "", confirm: "" });
    setPlayerActionSuccess("Password reset successfully!");
    setPlayerAction(null);
  };

  const savePlayerRole = async () => {
    if (!selectedPlayer) return;
    setPlayerActionLoading(true); setPlayerActionError(""); setPlayerActionSuccess("");
    const rolePayload = playerRolesDraft.length > 0 ? playerRolesDraft.join(",") : "player";
    const r = await fetch(`${BASE}/api/players/${selectedPlayer.id}/role`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role: rolePayload }),
    });
    const d = await r.json();
    setPlayerActionLoading(false);
    if (!r.ok) { setPlayerActionError(d.error || "Failed to update role"); return; }
    setPlayers(prev => prev.map(p => p.id === selectedPlayer.id ? d : p));
    setSelectedPlayer(d);
    setPlayerActionSuccess(`Roles updated to "${rolePayload}"!`);
    setPlayerAction(null);
  };

  // ── Permission Overrides & Member functions ─────────────────────────
  const openMemberOverrides = (member: PlayerAccount | AdminUser, memberType: "player" | "staff" = "player") => {
    setOverrideModalMember(member);
    setOverrideMemberType(memberType);
    setOverrideError("");
    setOverrideSuccess("");
    const existingMap = parseOverridesMap(member.overrides);
    setMemberOverridesDraft({ ...existingMap });
  };

  const saveMemberOverrides = async () => {
    if (!overrideModalMember || !token) return;
    setOverrideSaving(true);
    setOverrideError("");
    setOverrideSuccess("");
    try {
      const endpoint = overrideMemberType === "staff"
        ? `${BASE}/api/admin/users/${overrideModalMember.id}`
        : `${BASE}/api/players/${overrideModalMember.id}`;
      
      const r = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ overrides: JSON.stringify(memberOverridesDraft) }),
      });
      if (r.ok) {
        const updated = await r.json();
        if (overrideMemberType === "staff") {
          setStaffList(prev => prev.map(s => s.id === overrideModalMember.id ? { ...s, overrides: memberOverridesDraft } : s));
        } else {
          setPlayers(prev => prev.map(p => p.id === overrideModalMember.id ? { ...p, overrides: memberOverridesDraft } : p));
          if (selectedPlayer?.id === overrideModalMember.id) {
            setSelectedPlayer(prev => prev ? { ...prev, overrides: memberOverridesDraft } : null);
          }
        }
        setOverrideSuccess("Permission overrides updated successfully!");
        setTimeout(() => setOverrideModalMember(null), 1000);
      } else {
        const d = await r.json().catch(() => ({}));
        setOverrideError(d.error || "Failed to save overrides");
      }
    } catch {
      setOverrideError("Network error saving overrides");
    } finally {
      setOverrideSaving(false);
    }
  };

  const updateRolePermissionsInDraft = (roleName: string, perms: string[]) => {
    setRoleColorsDraft(prev => {
      const next = normalizeRoleColorMap(prev);
      const key = String(roleName || "").trim();
      if (!key) return next;
      const existing = next[key] || next[key.toLowerCase()] || { start: "#38bdf8", end: "#14b8a6", name: roleName };
      next[key] = { ...existing, permissions: perms };
      next[key.toLowerCase()] = { ...existing, permissions: perms };
      return next;
    });
  };

  // ── Staff management functions ──────────────────────────────────────
  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(""); setStaffSuccess("");
    try {
      const autoPassword = `NexCore_${Math.random().toString(36).substring(2, 10)}!`;
      const r = await fetch(`${BASE}/api/admin/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          username: staffForm.username,
          password: autoPassword,
          role: staffForm.role || "Apprentice",
          avatarUrl: staffForm.avatarUrl || null,
          discordUsername: staffForm.discordUsername || null,
          hidden: staffForm.hidden ? 1 : 0,
        }),
      });
      const d = await r.json();
      if (!r.ok) { setStaffError(d.error || "Failed"); return; }
      setStaffSuccess(`Team member "${staffForm.username}" added!`);
      setStaffForm({ username: "", password: "", role: "Apprentice", discordUsername: "", avatarUrl: "", hidden: false });
      setShowAddStaff(false);
      fetchStaff();
    } catch { setStaffError("Network error"); }
  };

  const updateStaff = async (id: number, role: string, username: string, avatarUrl: string, perms?: string[], newPassword?: string, hiddenVal?: boolean | number) => {
    try {
      const bodyPayload: Record<string, any> = {
        role,
        username: username.trim() || undefined,
        avatarUrl: avatarUrl.trim() || null,
        hidden: hiddenVal !== undefined ? (hiddenVal ? 1 : 0) : undefined,
      };
      if (perms) {
        bodyPayload.permissions = ["apex", "administrator"].includes(role.toLowerCase())
          ? ["*"]
          : perms;
      }
      if (newPassword && newPassword.trim()) {
        bodyPayload.password = newPassword.trim();
      }
      const r = await fetch(`${BASE}/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(bodyPayload),
      });
      if (r.ok) {
        const updated = await r.json();
        setStaffList(prev => prev.map(s => s.id === id ? { ...s, role: updated.role, username: updated.username, avatarUrl: updated.avatarUrl, permissions: updated.permissions, hidden: updated.hidden ?? (hiddenVal ? 1 : 0) } : s));
        setEditingStaff(null);
        setStaffEditPassword("");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const toggleStaffHidden = async (member: AdminUser) => {
    if (!token) return;
    if (!canToggleVisibility) {
      alert("You do not have permission to toggle staff visibility.");
      return;
    }
    const nextHidden = (member.hidden === 1 || member.hidden === true) ? 0 : 1;
    try {
      const r = await fetch(`${BASE}/api/admin/users/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ hidden: nextHidden }),
      });
      if (r.ok) {
        setStaffList(prev => prev.map(s => s.id === member.id ? { ...s, hidden: nextHidden } : s));
      } else {
        const d = await r.json().catch(() => ({}));
        alert(d.error || "Failed to update staff visibility");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const deleteStaff = async (id: number) => {
    const r = await fetch(`${BASE}/api/admin/users/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) {
      setStaffList(prev => prev.filter(s => s.id !== id));
      setDeleteStaffConfirm(null);
      if (id === admin?.id) {
        logout();
      }
    } else {
      const d = await r.json().catch(() => ({}));
      alert(d.error || "Failed to remove staff member");
    }
  };

  const saveRoleColors = async () => {
    setRoleColorsSaving(true);
    setColorSuccess("");
    try {
      const payload = normalizeRoleColorMap(roleColorsDraft);
      const r = await fetch(`${BASE}/api/admin/role-colors`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        const saved = await r.json().catch(() => null);
        // CF worker returns the color map directly; Express wraps in { roleColors: {...} }
        const colorsData =
          saved && typeof saved === "object" && !saved.ok
            ? (saved.roleColors && typeof saved.roleColors === "object" ? saved.roleColors : saved)
            : payload;
        const nextColors = normalizeRoleColorMap(colorsData);
        setRoleColors(nextColors);
        setRoleColorsDraft(nextColors);
        try {
          localStorage.setItem("heronika_role_colors", JSON.stringify(nextColors));
        } catch {}
        setColorSuccess("Role colors saved and applied everywhere!");
        window.dispatchEvent(new CustomEvent("role-colors-updated", { detail: nextColors }));
        fetchStaff();
      } else {
        const err = await r.json().catch(() => ({}));
        setColorSuccess(err.error ? `Error: ${err.error}` : "Failed to save role colors");
      }
    } catch {
      setColorSuccess("Network error saving role colors");
    } finally { setRoleColorsSaving(false); }
  };

  const createCustomRole = (e: React.FormEvent) => {
    e.preventDefault();
    setNewRoleError("");
    const trimmed = newRoleName.trim();
    if (!trimmed) {
      setNewRoleError("Please enter a role name");
      return;
    }
    setRoleColorsDraft(prev => normalizeRoleColorMap({
      ...normalizeRoleColorMap(prev),
      [trimmed]: { start: newRoleStart, end: newRoleEnd, name: trimmed },
    }));
    setNewRoleName("");
    setNewRoleStart("#38bdf8");
    setNewRoleEnd("#14b8a6");
  };

  const deleteCustomRole = (roleNameToDelete: string) => {
    setRoleColorsDraft(prev => {
      const next = normalizeRoleColorMap(prev);
      const key = String(roleNameToDelete || "").trim();
      if (!key) return next;
      delete next[key];
      delete next[key.toLowerCase()];
      return next;
    });
    setDeleteRoleConfirm(null);
  };

  const roleGradientFor = (role: string, start?: string | null, end?: string | null) => {
    if (start && end) return { start, end };
    const rc = resolveRoleColorEntry(role, roleColorsDraft, roleColors, serverRoleColors);
    if (rc?.start && rc?.end) return { start: rc.start, end: rc.end };
    return getRoleGradient(role);
  };

  
  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(""); setPwSuccess("");
    if (pwForm.newPw !== pwForm.confirm) { setPwError("Passwords do not match"); return; }
    if (pwForm.newPw.length < 12) { setPwError("Password must be at least 12 characters"); return; }
    setPwLoading(true);
    try {
      const r = await fetch(`${BASE}/api/admin/change-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword: pwForm.current, newPassword: pwForm.newPw }),
      });
      const d = await r.json();
      if (!r.ok) { setPwError(d.error || "Failed"); return; }
      setPwSuccess("Password changed successfully!");
      setPwForm({ current: "", newPw: "", confirm: "" });
    } catch { setPwError("Network error"); }
    finally { setPwLoading(false); }
  };

  const loadSiteSettings = useCallback(async () => {
    try {
      const r = await fetch(token ? `${BASE}/api/admin/settings` : `${BASE}/api/settings`, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
      if (r.ok) {
        const d = await r.json();
        setSiteSecretsMeta({
          hasDiscordWebhookUrl: Boolean(d.hasDiscordWebhookUrl),
          hasDiscordBotToken: Boolean(d.hasDiscordBotToken),
        });
        try {
          if (d.logoUrl) localStorage.setItem("heronika_server_logo", d.logoUrl);
          if (d.serverName) localStorage.setItem("heronika_server_name", d.serverName);
          if (d.faviconUrl) localStorage.setItem("heronika_server_favicon", d.faviconUrl);
        } catch {}
        setSiteForm({
          serverName: d.serverName ?? "",
          serverIp: d.serverIp ?? "",
          discordUrl: d.discordUrl ?? "",
          discordWebhookUrl: "",
          discordBotToken: "",
          discordGuildId: d.discordGuildId ?? "",
          discordChannelId: d.discordChannelId ?? "",
          discordStaffRoleId: d.discordStaffRoleId ?? "",
          primaryColor: normalizeThemeColor(d.primaryColor ?? "265 84% 58%"),
          secondaryColor: normalizeThemeColor(d.secondaryColor ?? "45 97% 54%"),
          bannerEnabled: d.bannerEnabled ?? false,
          bannerText: d.bannerText ?? "",
          bannerColor: d.bannerColor ?? "primary",
          bannerLink: d.bannerLink ?? "",
          maintenanceMode: d.maintenanceMode ?? false,
          maintenanceMessage: d.maintenanceMessage ?? "We are performing scheduled maintenance.",
          maintenanceSubtitle: d.maintenanceSubtitle ?? "We'll be back shortly. Follow our Discord for live updates.",
          faviconUrl: d.faviconUrl ?? "",
          logoUrl: d.logoUrl ?? "",
          tickerText: d.tickerText ?? "",
        });
      }
    } catch {  }
  }, [token]);

  const fetchFaqItems = useCallback(async () => {
    if (!token) return;
    setFaqLoading(true);
    try {
      const r = await fetch(`${BASE}/api/faq/all`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setFaqList(await r.json());
    } finally { setFaqLoading(false); }
  }, [token]);

  const openFaqForm = (item: FaqItemAdmin | null) => {
    setFaqError("");
    if (item) {
      setFaqEditingId(item.id);
      setFaqForm({ question: item.question, answer: item.answer, category: item.category, displayOrder: item.displayOrder });
    } else {
      setFaqEditingId(null);
      setFaqForm(BLANK_FAQ_FORM);
    }
    setFaqFormOpen(true);
  };

  const saveFaqItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFaqSaving(true); setFaqError("");
    try {
      const url = faqEditingId ? `${BASE}/api/faq/${faqEditingId}` : `${BASE}/api/faq`;
      const method = faqEditingId ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(faqForm) });
      const d = await r.json();
      if (!r.ok) { setFaqError(d.error || "Failed to save"); return; }
      setFaqFormOpen(false);
      fetchFaqItems();
    } catch { setFaqError("Network error"); }
    finally { setFaqSaving(false); }
  };

  const deleteFaqItem = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/faq/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setFaqDeleteConfirm(null);
    fetchFaqItems();
  };

  const fetchCoupons = useCallback(async () => {
    if (!token) return;
    setCouponsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/coupons`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setCouponsList(await r.json());
    } finally { setCouponsLoading(false); }
  }, [token]);

  const openCouponForm = (c: CouponAdmin | null) => {
    setCouponError("");
    if (c) {
      setCouponEditingId(c.id);
      setCouponForm({ code: c.code, type: c.type, value: String(c.value), minOrder: String(c.minOrder), maxUses: String(c.maxUses), expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : "" });
    } else {
      setCouponEditingId(null);
      setCouponForm(BLANK_COUPON_FORM);
    }
    setCouponFormOpen(true);
  };

  const saveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCouponSaving(true); setCouponError("");
    try {
      const url = couponEditingId ? `${BASE}/api/coupons/${couponEditingId}` : `${BASE}/api/coupons`;
      const method = couponEditingId ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(couponForm) });
      const d = await r.json();
      if (!r.ok) { setCouponError(d.error || "Failed to save"); return; }
      setCouponFormOpen(false);
      fetchCoupons();
    } catch { setCouponError("Network error"); }
    finally { setCouponSaving(false); }
  };

  const deleteCoupon = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/coupons/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setCouponDeleteConfirm(null);
    fetchCoupons();
  };

  const saveColorTheme = async (primary: string, secondary: string) => {
    const normalizedPrimary = normalizeThemeColor(primary);
    const normalizedSecondary = normalizeThemeColor(secondary);
    if (!token) return;
    setColorSaving(true); setColorSuccess("");
    try {
      const r = await fetch(`${BASE}/api/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ primaryColor: normalizedPrimary, secondaryColor: normalizedSecondary }),
      });
      if (r.ok) {
        setSiteForm(f => ({ ...f, primaryColor: normalizedPrimary, secondaryColor: normalizedSecondary }));
        let style = document.getElementById("theme-color-vars");
        if (!style) { style = document.createElement("style"); style.id = "theme-color-vars"; document.head.appendChild(style); }
        style.textContent = `:root { --primary: ${normalizedPrimary}; --secondary: ${normalizedSecondary}; --accent: ${normalizedSecondary}; --ring: ${normalizedPrimary}; }`;
        try {
          localStorage.setItem("heronika_theme_colors", JSON.stringify({ primary: normalizedPrimary, secondary: normalizedSecondary }));
        } catch {}
        window.dispatchEvent(new CustomEvent("theme-colors-updated", { detail: { primary: normalizedPrimary, secondary: normalizedSecondary } }));
        window.dispatchEvent(new Event("server-settings-updated"));
        setColorSuccess("Color theme applied everywhere!");
        setTimeout(() => setColorSuccess(""), 3000);
      }
    } catch {  }
    finally { setColorSaving(false); }
  };

  const fetchVoteSites = useCallback(async () => {
    if (!token) return;
    setVsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/vote-sites/all`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setVoteSitesList(await r.json());
    } finally { setVsLoading(false); }
  }, [token]);

  const openVsForm = (vs: VoteSiteAdmin | null) => {
    setVsError("");
    if (vs) {
      setVsEditingId(vs.id);
      setVsForm({ name: vs.name, url: vs.url, icon: vs.icon, description: vs.description, reward: vs.reward, cooldown: vs.cooldown, colorGradient: vs.colorGradient, displayOrder: vs.displayOrder });
    } else {
      setVsEditingId(null);
      setVsForm(BLANK_VS_FORM);
    }
    setVsFormOpen(true);
  };

  const saveVoteSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setVsSaving(true); setVsError("");
    try {
      const url = vsEditingId ? `${BASE}/api/vote-sites/${vsEditingId}` : `${BASE}/api/vote-sites`;
      const method = vsEditingId ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(vsForm) });
      const d = await r.json();
      if (!r.ok) { setVsError(d.error || "Failed to save"); return; }
      setVsFormOpen(false);
      fetchVoteSites();
    } catch { setVsError("Network error"); }
    finally { setVsSaving(false); }
  };

  const deleteVoteSite = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/vote-sites/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setVsDeleteConfirm(null);
    fetchVoteSites();
  };


  
  const fetchStaffApps = useCallback(async () => {
    if (!token) return;
    setStaffAppsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/staff-applications`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setStaffApps(await r.json());
    } finally { setStaffAppsLoading(false); }
  }, [token]);

  const fetchStaffAppsStatus = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/api/staff-applications/status`);
      if (r.ok) { const d = await r.json(); setStaffAppsOpen(d.open); }
    } catch {}
  }, []);

  const toggleStaffApps = async (open: boolean) => {
    if (!token) return;
    setStaffAppsToggling(true);
    try {
      const r = await fetch(`${BASE}/api/staff-applications/toggle`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ open }),
      });
      if (r.ok) { setStaffAppsOpen(open); }
      else { const d = await r.json().catch(() => ({})); alert(`Failed to toggle Staff Apps: ${d.error || r.status}`); }
    } catch (err) { alert(`Network error toggling Staff Apps: ${err}`); }
    finally { setStaffAppsToggling(false); }
  };

  const updateApp = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setAppSaving(true);
    try {
      await fetch(`${BASE}/api/staff-applications/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedApp(null);
      fetchStaffApps();
    } finally { setAppSaving(false); }
  };

  
  const fetchBuilderApps = useCallback(async () => {
    if (!token) return;
    setBuilderAppsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/builder-applications`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setBuilderApps(await r.json());
    } finally { setBuilderAppsLoading(false); }
  }, [token]);

  const fetchBuilderAppsStatus = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/api/builder-applications/status`);
      if (r.ok) { const d = await r.json(); setBuilderAppsOpen(d.open); }
    } catch {}
  }, []);

  const toggleBuilderApps = async (open: boolean) => {
    if (!token) return;
    setBuilderAppsToggling(true);
    try {
      const r = await fetch(`${BASE}/api/builder-applications/toggle`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ open }),
      });
      if (r.ok) { setBuilderAppsOpen(open); }
      else { const d = await r.json().catch(() => ({})); alert(`Failed to toggle Builder Apps: ${d.error || r.status}`); }
    } catch (err) { alert(`Network error toggling Builder Apps: ${err}`); }
    finally { setBuilderAppsToggling(false); }
  };

  const updateBuilderApp = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setBuilderAppSaving(true);
    try {
      await fetch(`${BASE}/api/builder-applications/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedBuilderApp(null);
      fetchBuilderApps();
    } finally { setBuilderAppSaving(false); }
  };

  const fetchDeveloperApps = useCallback(async () => {
    if (!token) return;
    setDeveloperAppsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/developer-applications`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setDeveloperApps(await r.json());
    } finally { setDeveloperAppsLoading(false); }
  }, [token]);

  const fetchDeveloperAppsStatus = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/api/developer-applications/status`);
      if (r.ok) { const d = await r.json(); setDeveloperAppsOpen(d.open); }
    } catch {}
  }, []);

  const toggleDeveloperApps = async (open: boolean) => {
    if (!token) return;
    setDeveloperAppsToggling(true);
    try {
      const r = await fetch(`${BASE}/api/developer-applications/toggle`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ open }),
      });
      if (r.ok) { setDeveloperAppsOpen(open); }
      else { const d = await r.json().catch(() => ({})); alert(`Failed to toggle Developer Apps: ${d.error || r.status}`); }
    } catch (err) { alert(`Network error toggling Developer Apps: ${err}`); }
    finally { setDeveloperAppsToggling(false); }
  };

  const updateDeveloperApp = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setDeveloperAppSaving(true);
    try {
      await fetch(`${BASE}/api/developer-applications/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedDeveloperApp(null);
      fetchDeveloperApps();
    } finally { setDeveloperAppSaving(false); }
  };

  
  const fetchBanAppeals = useCallback(async () => {
    if (!token) return;
    setBanAppealsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/ban-appeals`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) {
        const raw = await r.json();
        const list = Array.isArray(raw) ? raw : [];
        setBanAppeals(list.map((a: any) => ({
          ...a,
          id: a.id,
          minecraftUsername: a.minecraftUsername || a.minecraft_username || "Unknown",
          discordUsername: a.discordUsername || a.discord_username || "",
          banReason: a.banReason || a.ban_reason || "",
          appealReason: a.appealReason || a.appeal_reason || "",
          additionalInfo: a.additionalInfo || a.additional_info || "",
          status: a.status || "pending",
          adminNotes: a.adminNotes || a.admin_notes || "",
          customAnswers: a.customAnswers ?? a.custom_answers ?? {},
          submittedAt: a.submittedAt || a.submitted_at || new Date().toISOString(),
        })));
      }
    } finally { setBanAppealsLoading(false); }
  }, [token]);

  const fetchBanAppealsStatus = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/api/ban-appeals/status`);
      if (r.ok) { const d = await r.json(); setBanAppealsOpen(Boolean(d.open)); }
    } catch {}
  }, []);

  const toggleBanAppeals = async (open: boolean) => {
    if (!token) return;
    setBanAppealsToggling(true);
    try {
      const r = await fetch(`${BASE}/api/ban-appeals/toggle`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ open }),
      });
      if (r.ok) {
        setBanAppealsOpen(open);
      } else {
        const d = await r.json().catch(() => ({}));
        alert(`Failed to toggle Ban Appeals: ${d.error || r.status}`);
      }
    } catch (err) {
      alert(`Network error toggling Ban Appeals: ${err}`);
    } finally { setBanAppealsToggling(false); }
  };

  const updateAppeal = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setAppealSaving(true);
    try {
      await fetch(`${BASE}/api/ban-appeals/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedAppeal(null);
      fetchBanAppeals();
    } finally { setAppealSaving(false); }
  };

  const deleteAppeal = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/ban-appeals/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteAppealConfirm(null);
    fetchBanAppeals();
  };

  const deleteStaffApp = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/staff-applications/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteStaffAppConfirm(null);
    fetchStaffApps();
  };

  const deleteBuilderApp = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/builder-applications/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteBuilderAppConfirm(null);
    fetchBuilderApps();
  };

  const deleteDeveloperApp = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/developer-applications/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteDeveloperAppConfirm(null);
    fetchDeveloperApps();
  };

  // ── Mute Appeals handlers ─────────────────────────────────────
  // ---- Account linking -------------------------------------------------
  // The website cannot see the game database, so everything here was pushed
  // across by the Discord bot. Unlinking from this screen queues the removal
  // and the bot clears the game side within about half a minute.
  const [links, setLinks] = useState<any[]>([]);
  const [linksLoading, setLinksLoading] = useState(false);
  const [linkQuery, setLinkQuery] = useState("");
  const [linkSettings, setLinkSettings] = useState<any | null>(null);
  const [linkSaving, setLinkSaving] = useState(false);
  const [linkSaved, setLinkSaved] = useState(false);

  const fetchLinks = useCallback(async () => {
    if (!token) return;
    setLinksLoading(true);
    try {
      const r = await fetch(`${BASE}/api/admin/links`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setLinks(await r.json());
    } finally { setLinksLoading(false); }
  }, [token]);

  const fetchLinkSettings = useCallback(async () => {
    if (!token) return;
    const r = await fetch(`${BASE}/api/admin/link-settings`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) setLinkSettings(await r.json());
  }, [token]);

  const saveLinkSettings = async () => {
    if (!token || !linkSettings) return;
    setLinkSaving(true);
    setLinkSaved(false);
    try {
      const r = await fetch(`${BASE}/api/admin/link-settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(linkSettings),
      });
      if (r.ok) { setLinkSettings(await r.json()); setLinkSaved(true); }
    } finally { setLinkSaving(false); }
  };

  const forceUnlink = async (playerId: number, name: string) => {
    if (!token) return;
    if (!window.confirm(`Unlink ${name}? They will have to run /link in game again to appeal or apply.`)) return;
    const r = await fetch(`${BASE}/api/admin/links/${playerId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (r.ok) fetchLinks();
  };

  const fetchMuteAppeals = useCallback(async () => {
    if (!token) return;
    setMuteAppealsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/mute-appeals`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setMuteAppeals(await r.json());
    } finally { setMuteAppealsLoading(false); }
  }, [token]);

  const updateMuteAppeal = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setMuteAppealSaving(true);
    try {
      await fetch(`${BASE}/api/mute-appeals/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedMuteAppeal(null);
      fetchMuteAppeals();
    } finally { setMuteAppealSaving(false); }
  };

  const deleteMuteAppeal = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/mute-appeals/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteMuteAppealConfirm(null);
    fetchMuteAppeals();
  };

  // ── Reports handlers ──────────────────────────────────────────
  const fetchReports = useCallback(async () => {
    if (!token) return;
    setReportsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/reports`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setReports(await r.json());
    } finally { setReportsLoading(false); }
  }, [token]);

  const updateReport = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setReportSaving(true);
    try {
      await fetch(`${BASE}/api/reports/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedReport(null);
      fetchReports();
    } finally { setReportSaving(false); }
  };

  const deleteReport = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/reports/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteReportConfirm(null);
    fetchReports();
  };

  // ── Suggestions handlers ──────────────────────────────────────
  const fetchSuggestions = useCallback(async () => {
    if (!token) return;
    setSuggestionsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/suggestions`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setSuggestions(await r.json());
    } finally { setSuggestionsLoading(false); }
  }, [token]);

  const updateSuggestion = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setSuggestionSaving(true);
    try {
      await fetch(`${BASE}/api/suggestions/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedSuggestion(null);
      fetchSuggestions();
    } finally { setSuggestionSaving(false); }
  };

  const deleteSuggestion = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/suggestions/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteSuggestionConfirm(null);
    fetchSuggestions();
  };

  // ── Feedback handlers ─────────────────────────────────────────
  const fetchFeedback = useCallback(async () => {
    if (!token) return;
    setFeedbackLoading(true);
    try {
      const r = await fetch(`${BASE}/api/feedback`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setFeedbackList(await r.json());
    } finally { setFeedbackLoading(false); }
  }, [token]);

  const updateFeedback = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setFeedbackSaving(true);
    try {
      await fetch(`${BASE}/api/feedback/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedFeedback(null);
      fetchFeedback();
    } finally { setFeedbackSaving(false); }
  };

  const deleteFeedback = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/feedback/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setDeleteFeedbackConfirm(null);
    fetchFeedback();
  };


  const fetchPartners = useCallback(async () => {
    if (!token) return;
    setPartnersLoading(true);
    try {
      const r = await fetch(`${BASE}/api/partners/all`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setPartnersList(await r.json());
    } finally { setPartnersLoading(false); }
  }, [token]);

  const fetchPartnerApps = useCallback(async () => {
    if (!token) return;
    setPartnerAppsLoading(true);
    try {
      const r = await fetch(`${BASE}/api/partners/applications`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setPartnerApps(await r.json());
    } finally { setPartnerAppsLoading(false); }
  }, [token]);

  const fetchPartnerAppsStatus = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/api/partners/applications/status`);
      if (r.ok) { const d = await r.json(); setPartnerAppsOpen(d.open); }
    } catch {}
  }, []);

  const togglePartnerApps = async (open: boolean) => {
    if (!token) return;
    setPartnerAppsToggling(true);
    try {
      await fetch(`${BASE}/api/partners/applications/toggle`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ open }),
      });
      setPartnerAppsOpen(open);
    } finally { setPartnerAppsToggling(false); }
  };

  const openPartnerForm = (p: Partner | null = null) => {
    setPartnerError("");
    if (p) {
      setPartnerEditingId(p.id);
      setPartnerForm({ name: p.name, platform: p.platform, channelUrl: p.channelUrl, subscriberCount: p.subscriberCount, avatarUrl: p.avatarUrl, description: p.description, displayOrder: p.displayOrder });
    } else {
      setPartnerEditingId(null);
      setPartnerForm(BLANK_PARTNER_FORM);
    }
    setPartnerFormOpen(true);
  };

  const savePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPartnerSaving(true); setPartnerError("");
    try {
      const url = partnerEditingId ? `${BASE}/api/partners/${partnerEditingId}` : `${BASE}/api/partners`;
      const r = await fetch(url, {
        method: partnerEditingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(partnerForm),
      });
      if (!r.ok) throw new Error("Failed");
      setPartnerFormOpen(false); fetchPartners();
    } catch { setPartnerError("Failed to save partner"); }
    finally { setPartnerSaving(false); }
  };

  const deletePartner = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/partners/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setPartnerDeleteConfirm(null); fetchPartners();
  };

  const togglePartnerActive = async (p: Partner) => {
    if (!token) return;
    await fetch(`${BASE}/api/partners/${p.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ active: !p.active }),
    });
    fetchPartners();
  };

  const updatePartnerApp = async (id: number, status: string, notes: string) => {
    if (!token) return;
    setAppealSaving(true);
    try {
      await fetch(`${BASE}/api/partners/applications/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setSelectedPartnerApp(null); fetchPartnerApps();
    } finally { setAppealSaving(false); }
  };

  
  const formEndpoint = (target: "staff" | "ban" | "partner" | "builder" | "developer") =>
    target === "ban" ? "ban-appeals"
      : target === "partner" ? "partners/applications"
      : target === "builder" ? "builder-applications"
      : target === "developer" ? "developer-applications"
      : "staff-applications";

  const fetchFormConfig = useCallback(async (target: "staff" | "ban" | "partner" | "builder" | "developer" = "staff") => {
    try {
      const r = await fetch(`${BASE}/api/${formEndpoint(target)}/form`);
      if (!r.ok) return;
      const cfg = await r.json();
      if (target === "ban") setBanFormConfig(cfg);
      else if (target === "partner") setPartnerFormConfig(cfg);
      else if (target === "builder") setBuilderFormConfig(cfg);
      else if (target === "developer") setDeveloperFormConfig(cfg);
      else setFormConfig(cfg);
    } catch {}
  }, []);

  const openFormBuilder = async (target: "staff" | "ban" | "partner" | "builder" | "developer" = "staff") => {
    setBuilderTarget(target);
    setFormDraft(null);
    setFormSaveError("");
    setFormBuilderOpen(true);
    setFormBuilderLoading(true);
    try {
      const r = await fetch(`${BASE}/api/${formEndpoint(target)}/form`);
      if (r.ok) {
        const cfg: FormConfig = await r.json();
        setFormDraft(JSON.parse(JSON.stringify(cfg)));
        if (target === "ban") setBanFormConfig(cfg);
        else if (target === "partner") setPartnerFormConfig(cfg);
        else if (target === "builder") setBuilderFormConfig(cfg);
        else if (target === "developer") setDeveloperFormConfig(cfg);
        else setFormConfig(cfg);
      } else {
        setFormSaveError("Failed to load form configuration.");
      }
    } catch {
      setFormSaveError("Network error loading form configuration.");
    } finally {
      setFormBuilderLoading(false);
    }
  };

  const updateDraftField = (id: string, patch: Partial<FormField>) =>
    setFormDraft(d => d ? { ...d, fields: d.fields.map(f => f.id === id ? { ...f, ...patch } : f) } : d);

  const addCustomField = () =>
    setFormDraft(d => d ? {
      ...d,
      fields: [...d.fields, { id: `custom_${Date.now()}`, label: "New Question", type: "textarea", placeholder: "", required: false, active: true, core: false }]
    } : d);

  const removeDraftField = (id: string) =>
    setFormDraft(d => d ? { ...d, fields: d.fields.filter(f => f.id !== id) } : d);

  const saveFormConfig = async () => {
    if (!token || !formDraft) return;
    setFormSaving(true);
    setFormSaveError("");
    try {
      const r = await fetch(`${BASE}/api/${formEndpoint(builderTarget)}/form`, {
        method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(formDraft),
      });
      if (r.ok) {
        if (builderTarget === "ban") setBanFormConfig(formDraft);
        else if (builderTarget === "partner") setPartnerFormConfig(formDraft);
        else if (builderTarget === "builder") setBuilderFormConfig(formDraft);
        else if (builderTarget === "developer") setDeveloperFormConfig(formDraft);
        else setFormConfig(formDraft);
        setFormBuilderOpen(false);
      } else {
        const d = await r.json().catch(() => ({}));
        setFormSaveError(d.error || `Save failed (${r.status})`);
      }
    } catch {
      setFormSaveError("Network error — could not save.");
    } finally { setFormSaving(false); }
  };

  
  const fetchRules = useCallback(async () => {
    if (!token) return;
    setRulesLoading(true);
    try {
      const r = await fetch(`${BASE}/api/rules/all`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setRulesList(await r.json());
    } finally { setRulesLoading(false); }
  }, [token]);

  const openRuleForm = (rule?: RuleAdmin) => {
    if (rule) {
      setRuleEditingId(rule.id);
      setRuleForm({ category: rule.category, rule: rule.rule, displayOrder: rule.displayOrder });
    } else {
      setRuleEditingId(null);
      setRuleForm({ category: "General", rule: "", displayOrder: 0 });
    }
    setRuleError("");
    setRuleFormOpen(true);
  };

  const saveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setRuleSaving(true); setRuleError("");
    try {
      const url = ruleEditingId ? `${BASE}/api/rules/${ruleEditingId}` : `${BASE}/api/rules`;
      const method = ruleEditingId ? "PATCH" : "POST";
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(ruleForm) });
      const d = await r.json();
      if (!r.ok) { setRuleError(d.error || "Failed"); return; }
      setRuleFormOpen(false);
      fetchRules();
    } catch { setRuleError("Network error"); }
    finally { setRuleSaving(false); }
  };

  const deleteRule = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/rules/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setRuleDeleteConfirm(null);
    fetchRules();
  };

  const toggleRuleActive = async (rule: RuleAdmin) => {
    if (!token) return;
    await fetch(`${BASE}/api/rules/${rule.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ active: !rule.active }),
    });
    fetchRules();
  };

  const fetchInfoCards = useCallback(async () => {
    if (!token) return;
    setInfoCardsLoading(true);
    try {
      const [r, loadedSecs] = await Promise.all([
        fetch(`${BASE}/api/info-cards/all`, { headers: { Authorization: `Bearer ${token}` } }),
        fetchTargetSections(token),
      ]);
      let cards: InfoCard[] = [];
      if (r.ok) {
        const d = await r.json();
        cards = Array.isArray(d) ? d : [];
        setInfoCards(cards);
      }
      const merged = mergeWithCards(loadedSecs, cards);
      setTargetSections(merged);
    } finally { setInfoCardsLoading(false); }
  }, [token]);

  const handleSaveSection = async (sec: TargetSection) => {
    const updated = [...targetSections.filter(s => s.id !== sec.id), sec].sort(
      (a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99)
    );
    setTargetSections(updated);
    await saveTargetSections(updated, token);
  };

  const handleDeleteSection = async (secId: string) => {
    if (["rules", "staff-info", "general"].includes(secId)) return;
    const updated = targetSections.filter(s => s.id !== secId);
    setTargetSections(updated);
    setSectionDeleteConfirm(null);
    if (rulesActiveSubTab === secId) {
      setRulesActiveSubTab("rules");
    }
    await saveTargetSections(updated, token);
  };

  const openSectionModal = (mode: "create" | "edit", section?: TargetSection) => {
    setSectionModalMode(mode);
    if (mode === "edit" && section) {
      setSectionForm({
        id: section.id,
        title: section.title,
        icon: section.icon || "Info",
        subtitle: section.subtitle || "",
        originalId: section.id,
      });
    } else {
      setSectionForm({
        id: "",
        title: "",
        icon: "Shield",
        subtitle: "",
      });
    }
    setSectionModalOpen(true);
  };

  const openInfoCardForm = (card?: InfoCard, defaultSection?: string) => {
    setIsCreatingNewSectionInline(false);
    if (card) {
      setInfoCardEditingId(card.id);
      setInfoCardForm({
        section: card.section || defaultSection || "rules",
        category: card.category || "",
        title: card.title || "",
        subtitle: card.subtitle || "",
        content: card.content || "",
        icon: card.icon || "Info",
        displayOrder: card.displayOrder ?? 0,
        active: card.active !== false,
      });
    } else {
      setInfoCardEditingId(null);
      const targetSec = defaultSection || rulesActiveSubTab || "rules";
      setInfoCardForm({
        section: targetSec,
        category: targetSec === "staff-info" ? "Requirements" : targetSec === "general" ? "Essentials" : "Notice",
        title: "",
        subtitle: "",
        content: "",
        icon: targetSec === "staff-info" ? "UserCheck" : targetSec === "general" ? "Info" : "AlertTriangle",
        displayOrder: infoCards.filter(c => c.section === targetSec).length + 1,
        active: true,
      });
    }
    setInfoCardError("");
    setInfoCardModalOpen(true);
  };

  const saveInfoCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setInfoCardSaving(true);
    setInfoCardError("");
    try {
      const url = infoCardEditingId ? `${BASE}/api/info-cards/${infoCardEditingId}` : `${BASE}/api/info-cards`;
      const method = infoCardEditingId ? "PATCH" : "POST";
      const r = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(infoCardForm),
      });
      const d = await r.json();
      if (!r.ok) { setInfoCardError(d.error || "Failed to save card"); return; }
      setInfoCardModalOpen(false);
      fetchInfoCards();
    } catch {
      setInfoCardError("Network error saving info card");
    } finally {
      setInfoCardSaving(false);
    }
  };

  const deleteInfoCard = async (id: number) => {
    if (!token) return;
    await fetch(`${BASE}/api/info-cards/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    setInfoCardDeleteConfirm(null);
    fetchInfoCards();
  };

  const toggleInfoCardActive = async (card: InfoCard) => {
    if (!token) return;
    await fetch(`${BASE}/api/info-cards/${card.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ active: !card.active }),
    });
    fetchInfoCards();
  };

  const moveInfoCardOrder = async (card: InfoCard, direction: "up" | "down") => {
    if (!token) return;
    const secCards = infoCards.filter(c => c.section === card.section);
    const idx = secCards.findIndex(c => c.id === card.id);
    if (idx < 0) return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= secCards.length) return;
    const neighbor = secCards[targetIdx];
    const newOrder = direction === "up" ? Math.max(0, (neighbor.displayOrder ?? 0) - 1) : (neighbor.displayOrder ?? 0) + 1;

    await fetch(`${BASE}/api/info-cards/${card.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ displayOrder: newOrder }),
    });
    fetchInfoCards();
  };

  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiteError(""); setSiteSuccess(""); setSiteLoading(true);
    try {
      try {
        if (siteForm.logoUrl !== undefined) localStorage.setItem("heronika_server_logo", siteForm.logoUrl);
        if (siteForm.serverName) localStorage.setItem("heronika_server_name", siteForm.serverName);
        if (siteForm.faviconUrl) localStorage.setItem("heronika_server_favicon", siteForm.faviconUrl);
      } catch {}
      const payload: Record<string, unknown> = { ...siteForm };
      if (!siteForm.discordWebhookUrl.trim()) delete payload.discordWebhookUrl;
      if (!siteForm.discordBotToken.trim()) delete payload.discordBotToken;
      if (!siteForm.discordGuildId.trim()) delete payload.discordGuildId;
      if (!siteForm.discordChannelId.trim()) delete payload.discordChannelId;
      if (!siteForm.discordStaffRoleId.trim()) delete payload.discordStaffRoleId;
      const r = await fetch(`${BASE}/api/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) { setSiteError(d.error || "Failed to save"); return; }
      setSiteSecretsMeta({
        hasDiscordWebhookUrl: Boolean(d.hasDiscordWebhookUrl),
        hasDiscordBotToken: Boolean(d.hasDiscordBotToken),
      });
      setSiteForm(f => ({ ...f, discordWebhookUrl: "", discordBotToken: "" }));
      setSiteSuccess("Settings saved! Updated everywhere across the site.");
      window.dispatchEvent(new Event("server-settings-updated"));
    } catch { setSiteError("Network error"); }
    finally { setSiteLoading(false); }
  };

  const updateMyAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    setAvatarError(""); setAvatarSuccess("");
    setAvatarLoading(true);
    try {
      const r = await fetch(`${BASE}/api/admin/users/${admin?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ avatarUrl: avatarForm.trim() || null }),
      });
      const d = await r.json();
      if (!r.ok) { setAvatarError(d.error || "Failed to update"); return; }
      setAvatarSuccess("Profile photo updated!");
      setAdmin(prev => prev ? { ...prev, avatarUrl: d.avatarUrl || null } : null);
      setStaffList(prev => prev.map(s => s.id === admin?.id ? { ...s, avatarUrl: d.avatarUrl } : s));
    } catch { setAvatarError("Network error"); }
    finally { setAvatarLoading(false); }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
        <p className="text-xs font-heading uppercase tracking-widest text-muted-foreground mb-4">Authenticating Session...</p>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem("admin_token");
            setToken(null);
            setAdmin(null);
            setAuthChecking(false);
          }}
          className="text-xs font-sans text-muted-foreground/60 hover:text-white underline transition-colors"
        >
          Taking too long? Reset Session & Sign In
        </button>
      </div>
    );
  }

  if (!token || !admin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-sm"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-primary" />
            </div>
            <h1 className="font-display font-black text-white text-2xl uppercase tracking-wider">Admin Panel</h1>
            <p className="text-sm text-muted-foreground font-sans mt-1">Server Admin Access</p>
          </div>

          <form onSubmit={login} className="bg-card border border-border/50 rounded-2xl p-6 space-y-4">
            <div>
              <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Username</label>
              <input
                type="text" required value={loginForm.username}
                onChange={e => setLoginForm(f => ({ ...f, username: e.target.value }))}
                placeholder="AdminUsername"
                className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
              />
            </div>
            <div>
              <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showLoginPw ? "text" : "password"} required value={loginForm.password}
                  onChange={e => setLoginForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••"
                  className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 pr-10 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                />
                <button type="button" onClick={() => setShowLoginPw(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                  {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {loginError && <p className="text-red-400 text-sm font-sans">{loginError}</p>}
            <button type="submit" disabled={loginLoading}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
              {loginLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              Sign In
            </button>
          </form>
          <p className="text-center mt-4 text-xs text-muted-foreground font-sans">
            <a href="/" className="hover:text-white transition-colors">â† Back to site</a>
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {}
      <aside className="hidden md:flex w-56 flex-col fixed inset-y-0 left-0 bg-[#0c0c0c] border-r border-border/40 z-40">
        {}
        <div className="px-4 py-5 border-b border-border/30">
          <div className="flex items-center gap-2.5">
            <img
              src={siteForm.logoUrl || logoUrl || `${import.meta.env.BASE_URL}images/heronika-logo.png`}
              className="w-8 h-8 object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}images/heronika-logo.png`;
              }}
            />
            <div>
              <div className="text-white font-pixel text-xs tracking-wider">{serverName}</div>
              <div className="text-primary text-[10px] font-heading uppercase tracking-widest">Admin Panel</div>
            </div>
          </div>
        </div>

        {}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {visibleTabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`group w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-heading font-bold uppercase tracking-wider transition-all ${
                activeTab === t.id
                  ? "bg-primary/15 text-primary border border-primary/25"
                  : "text-muted-foreground hover:text-white hover:bg-white/5 border border-transparent"
              }`}
            >
              {t.icon} {t.label}
              {t.badge && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full font-black bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  {t.badge}
                </span>
              )}
              <ChevronRight className={`w-3.5 h-3.5 ml-auto transition-all duration-200 ${
                activeTab === t.id
                  ? "opacity-100 translate-x-0 text-primary"
                  : "opacity-0 -translate-x-2 group-hover:opacity-70 group-hover:translate-x-0"
              }`} />
            </button>
          ))}
        </nav>

        {}
        <div className="p-3 border-t border-border/30">
          <div className="flex items-center gap-2.5 px-3 py-2 mb-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border text-xs text-white" style={{ background: `linear-gradient(135deg, ${roleGradientFor(admin.role, admin.roleStartColor, admin.roleEndColor).start}, ${roleGradientFor(admin.role, admin.roleStartColor, admin.roleEndColor).end})` }}>
              {admin.role === "owner" || admin.role === "co-owner" ? <Crown className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
            </div>
            <div className="min-w-0">
              <div className="text-white text-xs font-heading font-bold truncate">{admin.username}</div>
              <div className="text-muted-foreground text-[10px] font-sans capitalize">{admin.role}</div>
            </div>
          </div>
          <div className="flex gap-2">
            <a href="/" className="flex-1 text-center px-3 py-2 rounded-lg text-xs font-heading text-muted-foreground hover:text-white hover:bg-white/5 transition-colors">â† Site</a>
            <button onClick={logout} className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-heading text-red-400 hover:bg-red-500/10 transition-colors">
              <LogOut className="w-3 h-3" /> Out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-50 bg-[#0c0c0c]/95 backdrop-blur-md border-b border-border/40 px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            <span className="text-white font-display font-bold text-sm uppercase">Admin Panel</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab("new-features")}
              className={`flex items-center gap-1 text-xs font-heading font-bold uppercase px-2 py-1 rounded transition-all ${
                activeTab === "new-features"
                  ? "bg-amber-500/25 text-amber-300 border border-amber-500/40"
                  : "text-amber-400 bg-amber-500/10 hover:bg-amber-500/20"
              }`}
              title="Newly Added Features"
            >
              <Sparkles className="w-3 h-3 text-amber-400" /> New
            </button>
            <a href="/" className="text-xs text-muted-foreground hover:text-white font-heading uppercase px-2 py-1 rounded bg-white/5">Site</a>
            <button onClick={logout} className="text-xs text-red-400 hover:text-red-300 font-heading uppercase px-2 py-1 rounded bg-red-500/10">Out</button>
          </div>
        </div>
        <AdminSearchBar onNavigate={(tabId) => setActiveTab(tabId)} hasTabAccess={hasTabAccess} />
        <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
          {visibleTabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1 rounded-lg text-xs font-heading font-bold uppercase transition-all shrink-0 flex items-center gap-1.5 ${
                activeTab === t.id ? "bg-primary/20 text-primary border border-primary/30" : "text-muted-foreground"
              }`}
            >
              {t.label}
              {t.badge && (
                <span className="text-[8px] px-1 py-0.2 rounded font-black bg-amber-500/30 text-amber-300">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 md:ml-56 pt-[125px] md:pt-0 min-w-0">
        {/* Sticky Desktop Top Header with Global Search */}
        <header className="sticky top-0 z-30 bg-[#0c0c0c]/90 backdrop-blur-md border-b border-border/40 px-6 py-3.5 hidden md:flex items-center justify-between gap-4">
          <div className="flex-1 max-w-xl">
            <AdminSearchBar onNavigate={(tabId) => setActiveTab(tabId)} hasTabAccess={hasTabAccess} />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setActiveTab("new-features")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-heading font-bold uppercase tracking-wider transition-all shadow-sm ${
                activeTab === "new-features"
                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-amber-500/10 ring-1 ring-amber-500/30"
                  : "bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/25"
              }`}
              title="Newly Added Features & How-To Guides"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              <span>What's New</span>
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-border/40 text-xs font-heading">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-white font-bold">{admin.username}</span>
              <span className="text-muted-foreground uppercase text-[10px]">({admin.role})</span>
            </div>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 text-xs font-heading font-bold uppercase tracking-wider transition-all"
            >
              <Globe className="w-3.5 h-3.5" /> View Site
            </a>
          </div>
        </header>

        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">

          {}
          {activeTab === "dashboard" && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Dashboard</h1>
                  <p className="text-muted-foreground text-sm font-sans">Overview of your server</p>
                </div>
                <button onClick={fetchStats} disabled={statsLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border/50 text-muted-foreground hover:text-white text-sm font-heading uppercase tracking-wider transition-colors">
                  <RefreshCw className={`w-4 h-4 ${statsLoading ? "animate-spin" : ""}`} /> Refresh
                </button>
              </div>

              {/* ── Dashboard Quick Banner for What's New ── */}
              <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-background to-primary/10 border border-amber-500/30 flex items-center justify-between flex-wrap gap-4 shadow-lg">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                    <Sparkles className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-black text-white text-sm uppercase tracking-wide">
                        Newly Added Features & How-To Guides
                      </h3>
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500 text-black">
                        NEW
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground font-sans">
                      Learn about all recent features (Dynamic Rules Cards, Ban Appeals, Account Linking, Discord Embeds, Exports) and how to use them.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveTab("new-features")}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-display font-black uppercase tracking-wider text-xs shadow-md transition-all flex items-center gap-1.5"
                >
                  Open Feature Guides <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {statsLoading && !stats ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
              ) : stats ? (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    {hasPermission("manage_players") && (
                      <StatCard label="Registered Players" value={stats.totalPlayers} icon={<Users className="w-5 h-5" />} color="text-sky-400 bg-sky-400/10 border-sky-400/25" />
                    )}
                    {hasPermission("manage_store") && (
                      <StatCard label="Total Orders" value={stats.totalOrders} icon={<ShoppingCart className="w-5 h-5" />} color="text-primary bg-primary/10 border-primary/25" />
                    )}
                    {hasPermission("manage_content") && (
                      <StatCard label="Announcements" value={stats.totalAnnouncements} icon={<Megaphone className="w-5 h-5" />} color="text-purple-400 bg-purple-400/10 border-purple-400/25" />
                    )}
                    {hasPermission("manage_staff") && (
                      <StatCard label="Staff Members" value={stats.totalStaff} icon={<Shield className="w-5 h-5" />} color="text-yellow-400 bg-yellow-400/10 border-yellow-400/25" />
                    )}
                  </div>

                  {/* ── Interactive Visual Analytics & Charts ── */}
                  {hasPermission("manage_store") && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                      {/* Weekly Revenue Trend Area Chart */}
                      <div className="lg:col-span-2 bg-card border border-border/40 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                          <div>
                            <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                              <BarChart2 className="w-4 h-4 text-primary" /> Weekly Revenue Trajectory
                            </h3>
                            <p className="text-xs text-muted-foreground font-sans mt-0.5">
                              Estimated daily sales volume & activity momentum
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-primary/15 border border-primary/30 text-primary text-[11px] font-heading font-bold uppercase tracking-wider">
                            Live Trend
                          </span>
                        </div>

                        <div className="h-64 w-full pt-2">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={revenueTrendData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                              <defs>
                                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.6}/>
                                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.0}/>
                                </linearGradient>
                              </defs>
                              <XAxis dataKey="day" stroke="#6b7280" fontSize={11} tickLine={false} />
                              <YAxis stroke="#6b7280" fontSize={11} tickLine={false} />
                              <Tooltip
                                contentStyle={{ backgroundColor: "#111115", borderColor: "hsl(var(--border) / 0.6)", borderRadius: 12, fontSize: 12, color: "#fff" }}
                                formatter={(value: any, name: string) => [name === "revenue" ? `$ ${value}` : value, name === "revenue" ? "Revenue" : "Orders"]}
                              />
                              <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2.5} fillOpacity={1} fill="url(#revenueGrad)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Orders Status Ratio Pie/Donut Chart */}
                      <div className="bg-card border border-border/40 rounded-2xl p-5 shadow-lg flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-emerald-400" /> Order Ratio
                          </h3>
                          <span className="text-xs text-muted-foreground font-heading uppercase">{stats.totalOrders} Total</span>
                        </div>

                        <div className="h-52 w-full relative flex items-center justify-center">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={orderStatusPieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={52}
                                outerRadius={76}
                                paddingAngle={4}
                                dataKey="value"
                              >
                                {orderStatusPieData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={entry.color} stroke="#111" strokeWidth={2} />
                                ))}
                              </Pie>
                              <Tooltip
                                contentStyle={{ backgroundColor: "#111115", borderColor: "hsl(var(--border) / 0.6)", borderRadius: 12, fontSize: 12, color: "#fff" }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/30">
                          {orderStatusPieData.map((item) => (
                            <div key={item.name} className="flex items-center gap-1.5 text-xs font-sans">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                              <span className="text-muted-foreground truncate">{item.name}:</span>
                              <span className="text-white font-bold ml-auto">{item.value}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Staff Portal Welcome Card if financial/player data is hidden */}
                  {!hasPermission("manage_store") && !hasPermission("manage_players") && (
                    <div className="bg-card border border-border/40 rounded-2xl p-6 text-center mb-6">
                      <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-3">
                        <Shield className="w-6 h-6 text-primary" />
                      </div>
                      <h3 className="text-lg font-display font-black text-white uppercase">Staff Portal Active</h3>
                      <p className="text-muted-foreground text-sm font-sans max-w-md mx-auto mt-1 mb-5">
                        Logged in as <strong className="text-white">{admin?.username}</strong> ({admin?.role}). Access is restricted according to your role permissions.
                      </p>
                      <div className="flex flex-wrap gap-2 justify-center">
                        {visibleTabs.filter(t => t.id !== "dashboard").map(t => (
                          <button
                            key={t.id}
                            onClick={() => setActiveTab(t.id)}
                            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-primary/15 hover:text-primary hover:border-primary/30 border border-border/40 text-xs font-heading font-bold uppercase text-white transition-all"
                          >
                            {t.icon} {t.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                    {hasPermission("manage_store") && (
                      <div className="bg-card border border-border/40 rounded-2xl p-5">
                        <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-primary" /> Orders by Status
                        </h3>
                        <div className="space-y-3">
                          {Object.entries(stats.ordersByStatus).map(([status, count]) => {
                            const s = orderStatusCfg[status];
                            const pct = stats.totalOrders > 0 ? Math.round((count / stats.totalOrders) * 100) : 0;
                            return (
                              <div key={status}>
                                <div className="flex items-center justify-between mb-1">
                                  <span className={`flex items-center gap-1.5 text-xs font-heading font-bold uppercase ${s?.color?.split(" ")[0] ?? "text-white"}`}>
                                    {s?.icon} {s?.label}
                                  </span>
                                  <span className="text-white font-bold text-sm">{count}</span>
                                </div>
                                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${pct}%` }}
                                    className={`h-full rounded-full ${
                                      status === "completed" ? "bg-green-400" :
                                      status === "confirmed" ? "bg-blue-400" :
                                      status === "pending" ? "bg-amber-400" : "bg-red-400"
                                    }`}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {hasPermission("manage_players") && (
                      <div className="bg-card border border-border/40 rounded-2xl p-5">
                        <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-sky-400" /> Recent Registrations
                        </h3>
                        {stats.recentPlayers.length === 0 ? (
                          <p className="text-muted-foreground text-sm font-sans">No players yet</p>
                        ) : (
                          <div className="space-y-2">
                            {stats.recentPlayers.map(p => (
                              <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-border/20 last:border-0">
                                <div>
                                  <div className="text-white text-sm font-heading font-bold">{p.username}</div>
                                  <div className="text-muted-foreground text-xs font-sans">IGN:  {p.minecraftUsername}</div>
                                </div>
                                <div className="text-xs text-muted-foreground font-sans">
                                  {new Date(p.createdAt).toLocaleDateString()}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {hasPermission("manage_store") && stats.recentOrders.length > 0 && (
                    <div className="bg-card border border-border/40 rounded-2xl p-5">
                      <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                        <Package className="w-4 h-4 text-primary" /> Recent Orders
                      </h3>
                      <div className="space-y-2">
                        {stats.recentOrders.map(o => {
                          const s = orderStatusCfg[o.status] ?? orderStatusCfg.pending;
                          return (
                            <div key={o.id} className="flex items-center justify-between py-2 border-b border-border/20 last:border-0">
                              <div>
                                <div className="text-white text-sm font-heading font-bold">{o.itemName}</div>
                                <div className="text-muted-foreground text-xs font-sans">IGN:  {o.minecraftUsername} · {o.gamemode}</div>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-primary font-bold text-sm font-display">$ {o.price}</span>
                                <span className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-heading font-bold ${s.color}`}>
                                  {s.icon} {s.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-20 text-muted-foreground">
                  <button onClick={fetchStats} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary/10 text-primary border border-primary/25 font-heading font-bold uppercase text-sm mx-auto">
                    <RefreshCw className="w-4 h-4" /> Load Stats
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Newly Added Features & How-To Guides ── */}
          {activeTab === "new-features" && (
            <AdminWhatsNewGuide
              onNavigate={(tabId) => setActiveTab(tabId)}
              adminUsername={admin?.username}
              adminRole={admin?.role}
            />
          )}

          {}
          {activeTab === "announcements" && (
            <div>
              {broadcastSuccess && (
                <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                  className="mb-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-sans text-sm flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    <span>{broadcastSuccess}</span>
                  </div>
                  <button onClick={() => setBroadcastSuccess(null)} className="text-emerald-400/60 hover:text-emerald-400"><X className="w-4 h-4" /></button>
                </motion.div>
              )}

              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Announcements</h1>
                  <p className="text-muted-foreground text-sm font-sans">{announcements.length} total · {announcements.filter(a => a.pinned).length} pinned</p>
                </div>
                {isOwner && (
                  <button onClick={openCreate}
className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white shadow-[0_0_15px_hsl(var(--primary)_/_0.3)] hover:scale-105 transition-all">
                    <Plus className="w-4 h-4" /> New
                  </button>
                )}
              </div>

              {annLoading ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
              ) : announcements.length === 0 ? (
                <div className="text-center py-20 text-muted-foreground">No announcements yet.</div>
              ) : (
                <div className="flex flex-col gap-3">
                  {announcements.map((a, i) => {
                    const tColor = typeColors[a.type as AnnouncementType] ?? typeColors.announcement;
                    const isBroadcasting = broadcastingId === a.id;
                    return (
                      <motion.div key={a.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                        className={`bg-card border rounded-xl p-4 flex items-start gap-4 hover:border-white/15 transition-all ${a.pinned ? "border-primary/30" : "border-border/40"}`}>
                        <span className={`mt-0.5 px-2.5 py-1 rounded-full text-xs font-heading font-bold border ${tColor} uppercase tracking-wider shrink-0`}>{a.type}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-heading font-bold text-white truncate">{a.title}</h3>
                            {a.pinned && <Pin className="w-3.5 h-3.5 text-primary shrink-0" />}
                          </div>
                          <p className="text-muted-foreground text-sm font-sans line-clamp-1 mt-0.5">{a.body}</p>
                          <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground font-sans">
                            <span>By <strong className="text-white">{a.authorName}</strong> ({a.authorRole})</span>
                            <span>{new Date(a.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        {isOwner && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => broadcastAnnouncement(a.id)}
                              disabled={isBroadcasting}
                              title="Broadcast this announcement via email to all registered players"
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors flex items-center gap-1 text-xs">
                              {isBroadcasting ? <Loader2 className="w-4 h-4 animate-spin text-primary" /> : <Mail className="w-4 h-4" />}
                            </button>
                            <button onClick={() => togglePin(a)} className={`p-1.5 rounded-lg transition-colors ${a.pinned ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-white hover:bg-white/5"}`}>
                              {a.pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                            </button>
                            <button onClick={() => openEdit(a)} className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-colors">
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {deleteConfirm === a.id ? (
                              <div className="flex gap-1">
                                <button onClick={() => deleteAnnouncement(a.id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-400/10"><Check className="w-4 h-4" /></button>
                                <button onClick={() => setDeleteConfirm(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5"><X className="w-4 h-4" /></button>
                              </div>
                            ) : (
                              <button onClick={() => setDeleteConfirm(a.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-400/10 transition-colors">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {}
          {activeTab === "orders" && (
            <div>
              <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Orders</h1>
                  <p className="text-muted-foreground text-sm font-sans">{orders.length} total</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {(["all", ...ORDER_STATUSES] as string[]).map(s => {
                    const cfg = s === "all" ? null : orderStatusCfg[s];
                    return (
                      <button key={s} onClick={() => setOrderFilter(orderFilter === s ? "all" : s)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-heading font-bold uppercase tracking-wider border transition-all ${
                          orderFilter === s ? (cfg?.color ?? "text-white bg-white/10 border-white/20") : "border-white/10 text-muted-foreground hover:text-white"
                        }`}>
                        {s}
                      </button>
                    );
                  })}
                  <button onClick={fetchOrders} disabled={ordersLoading}
                    className="px-3 py-1.5 rounded-lg border border-white/10 text-muted-foreground hover:text-white text-xs font-heading uppercase transition-colors">
                    <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? "animate-spin" : ""}`} />
                  </button>
                  <div className="flex items-center gap-1.5 pl-2 border-l border-border/40">
                    <button
                      onClick={() => exportDataToCSV("orders_export", orders)}
                      title="Export Orders to CSV"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-heading font-bold uppercase tracking-wider transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
                    </button>
                    <button
                      onClick={() => exportDataToJSON("orders_export", orders)}
                      title="Export Orders to JSON"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 text-xs font-heading font-bold uppercase tracking-wider transition-colors"
                    >
                      <FileCode className="w-3.5 h-3.5" /> JSON
                    </button>
                  </div>
                </div>
              </div>

              {ordersLoading ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
              ) : orders.filter(o => orderFilter === "all" || o.status === orderFilter).length === 0 ? (
                <div className="text-center py-20 text-muted-foreground">No orders found.</div>
              ) : (
                <div className="flex flex-col gap-3">
                  {orders.filter(o => orderFilter === "all" || o.status === orderFilter).map((order, i) => {
                    const s = orderStatusCfg[order.status] ?? orderStatusCfg.pending;
                    return (
                      <motion.div key={order.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}
                        className="bg-card border border-border/40 rounded-xl p-4">
                        <div className="flex items-start gap-3 flex-wrap">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <span className={`flex items-center gap-1 px-2 py-0.5 rounded-lg border text-xs font-heading font-bold ${s.color}`}>{s.icon} {s.label}</span>
                              <h3 className="font-heading font-bold text-white">{order.itemName}</h3>
                              <span className="text-xs text-muted-foreground capitalize">· {order.gamemode}</span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground font-sans flex-wrap">
                              <span>Account: <strong className="text-white">{order.playerUsername}</strong></span>
                              <span>IGN:  <strong className="text-white">{order.minecraftUsername}</strong></span>
                              <span className="text-primary font-bold">$ {order.price}</span>
                              <span>#{order.id} · {new Date(order.createdAt).toLocaleString()}</span>
                            </div>
                            {order.notes && (
                              <div className="mt-1.5 text-xs text-muted-foreground bg-white/5 rounded-lg px-2 py-1 font-sans inline-block">ðŸ“ {order.notes}</div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <input
                              type="text" placeholder="Add note..."
                              value={orderNotes[order.id] ?? ""}
                              onChange={e => setOrderNotes(n => ({ ...n, [order.id]: e.target.value }))}
                              className="bg-background border border-border/50 rounded-lg px-3 py-1.5 text-white text-xs font-sans w-28 focus:outline-none focus:border-primary/60"
                            />
                            {ORDER_STATUSES.map(st => (
                              <button key={st} onClick={() => updateOrderStatus(order.id, st)} disabled={order.status === st}
                                className={`px-2.5 py-1 rounded-lg text-xs font-heading font-bold uppercase border transition-all disabled:opacity-30 ${orderStatusCfg[st].color}`}>
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {}
          {activeTab === "players" && (
            <div>
              {}
              <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Players</h1>
                  <p className="text-muted-foreground text-sm font-sans">
                    {players.length} registered · {players.filter(p => p.suspended).length} suspended
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text" placeholder="Search players..." value={playerSearch}
                    onChange={e => setPlayerSearch(e.target.value)}
                    className="bg-background border border-border/50 rounded-xl px-4 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60 w-44"
                  />
                  <button onClick={fetchPlayers} disabled={playersLoading}
                    className="px-3 py-2 rounded-xl border border-white/10 text-muted-foreground hover:text-white transition-colors">
                    <RefreshCw className={`w-4 h-4 ${playersLoading ? "animate-spin" : ""}`} />
                  </button>
                  <div className="flex items-center gap-1.5 pl-2 border-l border-border/40">
                    <button
                      onClick={() => exportDataToCSV("players_export", players)}
                      title="Export Players to CSV"
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-heading font-bold uppercase tracking-wider transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
                    </button>
                    <button
                      onClick={() => exportDataToJSON("players_export", players)}
                      title="Export Players to JSON"
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 text-xs font-heading font-bold uppercase tracking-wider transition-colors"
                    >
                      <FileCode className="w-3.5 h-3.5" /> JSON
                    </button>
                  </div>
                </div>
              </div>

              <div className={`flex gap-4 ${selectedPlayer ? "items-start" : ""}`}>
                {}
                <div className={`${selectedPlayer ? "hidden md:block md:w-2/5 lg:w-1/3" : "w-full"} bg-card border border-border/40 rounded-2xl overflow-hidden`}>
                  <div className="grid grid-cols-[1fr_auto] gap-2 px-4 py-3 border-b border-border/30 text-xs font-heading uppercase tracking-wider text-muted-foreground">
                    <span>Player</span><span>Status</span>
                  </div>
                  {playersLoading ? (
                    <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
                  ) : (
                    <>
                      {players
                        .filter(p => !playerSearch || p.username.toLowerCase().includes(playerSearch.toLowerCase()) || p.minecraftUsername.toLowerCase().includes(playerSearch.toLowerCase()))
                        .map((p, i) => (
                          <motion.button key={p.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }}
                            onClick={() => openPlayerPanel(p)}
                            className={`w-full grid grid-cols-[1fr_auto] gap-2 px-4 py-3 items-center border-b border-border/20 last:border-0 transition-colors text-left ${selectedPlayer?.id === p.id ? "bg-primary/10 border-l-2 border-l-primary" : "hover:bg-white/3"}`}>
                            <div>
                              <div className="font-heading font-bold text-white text-sm">{p.username}</div>
                              <div className="text-xs text-muted-foreground font-sans">IGN: {p.minecraftUsername}</div>
                              <div className="flex items-center gap-1 mt-1 flex-wrap">
                                {parseRoles(p.role).map((r) => {
                                  const g = roleGradientFor(r);
                                  return (
                                    <span
                                      key={r}
                                      className="text-[9px] font-heading font-extrabold px-1.5 py-0.2 rounded text-white uppercase tracking-wider"
                                      style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})` }}
                                    >
                                      {r}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                            <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${p.suspended ? "text-red-400 bg-red-400/10 border-red-400/30" : "text-green-400 bg-green-400/10 border-green-400/30"}`}>
                              {p.suspended ? "Banned" : "Active"}
                            </span>
                          </motion.button>
                        ))}
                      {players.filter(p => !playerSearch || p.username.toLowerCase().includes(playerSearch.toLowerCase()) || p.minecraftUsername.toLowerCase().includes(playerSearch.toLowerCase())).length === 0 && (
                        <div className="px-5 py-10 text-center text-muted-foreground text-sm">No players found.</div>
                      )}
                    </>
                  )}
                </div>

                {/* Player Detail Slide-over Panel */}
                <AnimatePresence>
                  {selectedPlayer && (
                    <motion.div
                      key={selectedPlayer.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="flex-1 bg-card border border-border/40 rounded-2xl overflow-hidden"
                    >
                      {/* Panel Header */}
                      <div className="flex items-center justify-between px-5 py-4 border-b border-border/30">
                        <div className="flex items-center gap-3">
                          <button onClick={closePlayerPanel} className="md:hidden p-1.5 rounded-lg text-muted-foreground hover:text-white transition-colors">
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <div>
                            <div className="font-display font-black text-white">{selectedPlayer.username}</div>
                            <div className="text-xs text-muted-foreground font-sans">IGN: {selectedPlayer.minecraftUsername}</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-end">
                          {parseRoles(selectedPlayer.role).map((r) => {
                            const g = roleGradientFor(r);
                            return (
                              <span
                                key={r}
                                className="text-xs font-heading font-bold px-2.5 py-1 rounded-full text-white shadow-sm uppercase tracking-wider"
                                style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})` }}
                              >
                                {r}
                              </span>
                            );
                          })}
                          <span className={`text-xs font-heading font-bold px-2.5 py-1 rounded-full border ${selectedPlayer.suspended ? "text-red-400 bg-red-400/10 border-red-400/30" : "text-green-400 bg-green-400/10 border-green-400/30"}`}>
                            {selectedPlayer.suspended ? "Suspended" : "Active"}
                          </span>
                          <button onClick={closePlayerPanel} className="hidden md:flex p-1.5 rounded-lg text-muted-foreground hover:text-white transition-colors">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Panel Info Cards */}
                      <div className="px-5 py-4 border-b border-border/20 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <div className="text-xs text-muted-foreground font-heading uppercase tracking-wider mb-1">Email</div>
                          <div className="text-white font-sans">{selectedPlayer.email || <span className="text-muted-foreground italic">Not set</span>}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground font-heading uppercase tracking-wider mb-1">Joined</div>
                          <div className="text-white font-sans">{new Date(selectedPlayer.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground font-heading uppercase tracking-wider mb-1">Player ID</div>
                          <div className="text-white font-sans font-mono">#{selectedPlayer.id}</div>
                        </div>
                      </div>

                      {/* Success / Error Feedback */}
                      {playerActionSuccess && !playerAction && (
                        <div className="mx-5 mt-4 px-4 py-2.5 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-sans flex items-center gap-2">
                          <Check className="w-4 h-4 shrink-0" /> {playerActionSuccess}
                        </div>
                      )}

                      {/* Action Menu (Default State) */}
                      {!playerAction && (
                        <div className="p-5 flex flex-col gap-2">
                          <button onClick={() => { setPlayerAction("role"); setPlayerRolesDraft(parseRoles(selectedPlayer.role)); setPlayerActionError(""); setPlayerActionSuccess(""); }}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-purple-500/30 hover:bg-purple-500/5 text-purple-400 transition-colors text-sm font-heading font-bold text-left">
                            <Shield className="w-4 h-4" /> Manage Roles (Multi-Role)
                            <ChevronRight className="w-4 h-4 ml-auto opacity-50" />
                          </button>
                          <button onClick={() => openMemberOverrides(selectedPlayer, "player")}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-primary/30 hover:bg-primary/5 text-primary transition-colors text-sm font-heading font-bold text-left">
                            <KeyRound className="w-4 h-4" /> Permission Overrides (Discord-style)
                            <ChevronRight className="w-4 h-4 ml-auto opacity-50" />
                          </button>
                          <button onClick={() => { setPlayerAction("edit"); setPlayerActionError(""); setPlayerActionSuccess(""); }}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/10 hover:bg-white/5 text-white transition-colors text-sm font-heading font-bold text-left">
                            <Edit2 className="w-4 h-4 text-blue-400" /> Edit Player Info
                            <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
                          </button>
                          <button onClick={() => { setPlayerAction("resetpw"); setPlayerActionError(""); setPlayerActionSuccess(""); }}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-white/10 hover:bg-white/5 text-white transition-colors text-sm font-heading font-bold text-left">
                            <KeySquare className="w-4 h-4 text-yellow-400" /> Reset Password
                            <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
                          </button>
                          <button onClick={() => suspendPlayer(selectedPlayer)}
                            className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors text-sm font-heading font-bold text-left ${selectedPlayer.suspended ? "border-green-500/30 hover:bg-green-500/5 text-green-400" : "border-amber-500/30 hover:bg-amber-500/5 text-amber-400"}`}>
                            <Ban className="w-4 h-4" />
                            {selectedPlayer.suspended ? "Unsuspend Account" : "Suspend Account"}
                          </button>
                          <button onClick={() => { setPlayerAction("delete"); setPlayerActionError(""); setPlayerActionSuccess(""); }}
                            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-red-500/30 hover:bg-red-500/5 text-red-400 transition-colors text-sm font-heading font-bold text-left">
                            <Trash2 className="w-4 h-4" /> Delete Account
                            <ChevronRight className="w-4 h-4 ml-auto" />
                          </button>
                        </div>
                      )}

                      {/* Sub-Panel: Change Role (Multi-Role Support) */}
                      {playerAction === "role" && (
                        <div className="p-5 flex flex-col gap-3">
                          <div className="flex items-center gap-2 mb-1">
                            <button type="button" onClick={() => setPlayerAction(null)} className="p-1.5 rounded-lg text-muted-foreground hover:text-white transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                            <span className="font-heading font-bold text-white">Manage Roles</span>
                          </div>
                          <p className="text-xs text-muted-foreground font-sans">Assign multiple ranks to this player. Click to toggle ranks on or off. Staff ranks grant verified staff status in Live Chat and Admin permissions.</p>

                          {/* Selected Active Roles Summary */}
                          <div className="flex items-center gap-1.5 flex-wrap p-2.5 rounded-xl border border-white/10 bg-white/[0.03] min-h-[40px]">
                            <span className="text-[11px] text-muted-foreground font-heading uppercase tracking-wider mr-1">Active Roles:</span>
                            {playerRolesDraft.map((r) => {
                              const g = roleGradientFor(r);
                              return (
                                <span
                                  key={r}
                                  className="inline-flex items-center gap-1 text-[10px] font-heading font-black px-2.5 py-0.5 rounded-full text-white shadow-sm uppercase tracking-wider"
                                  style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})` }}
                                >
                                  <span>{r}</span>
                                  {playerRolesDraft.length > 1 && (
                                    <span
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setPlayerRolesDraft(prev => {
                                          const filtered = prev.filter(x => x !== r);
                                          return filtered.length > 0 ? filtered : ["player"];
                                        });
                                      }}
                                      className="hover:opacity-80 text-white cursor-pointer ml-0.5"
                                    >
                                      ×
                                    </span>
                                  )}
                                </span>
                              );
                            })}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                            {([
                              ...activeAllRoles.map(roleName => {
                                const rKey = roleName.toLowerCase();
                                const g = roleGradientFor(roleName);
                                return {
                                  r: rKey,
                                  label: roleName,
                                  gradient: g,
                                  desc: `${roleName} Role`,
                                };
                              }),
                              { r: "player", label: "Player", gradient: { start: "#64748b", end: "#334155" }, desc: "Standard Player" },
                            ]).map(({ r, label, gradient, desc }) => {
                              const selected = playerRolesDraft.includes(r);
                              const toggleThisRole = () => {
                                if (r === "player") {
                                  setPlayerRolesDraft(["player"]);
                                  return;
                                }
                                setPlayerRolesDraft(prev => {
                                  const withoutPlayer = prev.filter(x => x !== "player");
                                  if (withoutPlayer.includes(r)) {
                                    const next = withoutPlayer.filter(x => x !== r);
                                    return next.length > 0 ? next : ["player"];
                                  } else {
                                    return [...withoutPlayer, r];
                                  }
                                });
                              };
                              return (
                                <button
                                  type="button"
                                  key={r}
                                  onClick={toggleThisRole}
                                  className={`p-2.5 rounded-xl border text-left transition-all ${
                                    selected
                                      ? "border-primary bg-primary/10 shadow-[0_0_12px_rgba(168,85,247,0.25)]"
                                      : "border-white/10 hover:border-white/20 bg-background/50"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <span
                                      className="inline-block px-2 py-0.5 rounded-full text-[10px] font-heading font-black text-white uppercase tracking-wider"
                                      style={{ background: `linear-gradient(135deg, ${gradient.start}, ${gradient.end})` }}
                                    >
                                      {label}
                                    </span>
                                    {selected && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground font-sans line-clamp-1">{desc}</div>
                                </button>
                              );
                            })}
                          </div>
                          {playerActionError && <p className="text-red-400 text-sm font-sans">{playerActionError}</p>}
                          <div className="flex gap-2">
                            <button type="button" onClick={() => setPlayerAction(null)} className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 text-muted-foreground font-heading font-bold text-sm hover:bg-white/5 transition-colors">Cancel</button>
                            <button type="button" onClick={savePlayerRole} disabled={playerActionLoading || playerRolesDraft.join(",") === (selectedPlayer?.role ?? "player")}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-400 font-heading font-bold text-sm hover:bg-purple-500/30 transition-colors disabled:opacity-50">
                              {playerActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Roles
                            </button>
                          </div>
                        </div>
                      )}

                      {}
                      {playerAction === "edit" && (
                        <form onSubmit={savePlayerEdit} className="p-5 flex flex-col gap-3">
                          <div className="flex items-center gap-2 mb-1">
                            <button type="button" onClick={() => setPlayerAction(null)} className="p-1.5 rounded-lg text-muted-foreground hover:text-white transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                            <span className="font-heading font-bold text-white">Edit Player Info</span>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground font-heading uppercase tracking-wider block mb-1">Minecraft Username</label>
                            <input value={editPlayerForm.minecraftUsername} onChange={e => setEditPlayerForm(f => ({ ...f, minecraftUsername: e.target.value }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground font-heading uppercase tracking-wider block mb-1">Email (optional)</label>
                            <input value={editPlayerForm.email} onChange={e => setEditPlayerForm(f => ({ ...f, email: e.target.value }))}
                              type="email"
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                          {playerActionError && <p className="text-red-400 text-sm font-sans">{playerActionError}</p>}
                          <button type="submit" disabled={playerActionLoading}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-500/20 border border-blue-500/30 text-blue-400 font-heading font-bold text-sm hover:bg-blue-500/30 transition-colors">
                            {playerActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Changes
                          </button>
                        </form>
                      )}

                      {}
                      {playerAction === "resetpw" && (
                        <form onSubmit={savePlayerResetPw} className="p-5 flex flex-col gap-3">
                          <div className="flex items-center gap-2 mb-1">
                            <button type="button" onClick={() => setPlayerAction(null)} className="p-1.5 rounded-lg text-muted-foreground hover:text-white transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                            <span className="font-heading font-bold text-white">Reset Password</span>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground font-heading uppercase tracking-wider block mb-1">New Password</label>
                            <input value={resetPwForm.newPassword} onChange={e => setResetPwForm(f => ({ ...f, newPassword: e.target.value }))}
                              type="password" placeholder="Min. 6 characters"
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground font-heading uppercase tracking-wider block mb-1">Confirm Password</label>
                            <input value={resetPwForm.confirm} onChange={e => setResetPwForm(f => ({ ...f, confirm: e.target.value }))}
                              type="password"
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                          {playerActionError && <p className="text-red-400 text-sm font-sans">{playerActionError}</p>}
                          <button type="submit" disabled={playerActionLoading}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 font-heading font-bold text-sm hover:bg-yellow-500/30 transition-colors">
                            {playerActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeySquare className="w-4 h-4" />} Reset Password
                          </button>
                        </form>
                      )}

                      {}
                      {playerAction === "delete" && (
                        <div className="p-5 flex flex-col gap-3">
                          <div className="flex items-center gap-2 mb-1">
                            <button type="button" onClick={() => setPlayerAction(null)} className="p-1.5 rounded-lg text-muted-foreground hover:text-white transition-colors"><ChevronLeft className="w-4 h-4" /></button>
                            <span className="font-heading font-bold text-white">Delete Account</span>
                          </div>
                          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30">
                            <div className="flex items-start gap-3">
                              <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                              <div>
                                <p className="text-red-400 font-heading font-bold text-sm">This cannot be undone!</p>
                                <p className="text-muted-foreground text-xs font-sans mt-1">The account <strong className="text-white">{selectedPlayer.username}</strong> and all their data will be permanently deleted.</p>
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <button onClick={() => setPlayerAction(null)} className="flex-1 px-4 py-2.5 rounded-xl border border-white/10 text-muted-foreground font-heading font-bold text-sm hover:bg-white/5 transition-colors">
                              Cancel
                            </button>
                            <button onClick={deletePlayer} disabled={playerActionLoading}
                              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 font-heading font-bold text-sm hover:bg-red-500/30 transition-colors">
                              {playerActionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}

          {}
          {activeTab === "public-chat" && (
            <div>
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Public Chat</h1>
                  <p className="text-muted-foreground text-sm font-sans">Browse persisted chat history and search by author, role, or message text.</p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    placeholder="Search author, role, or message..."
                    value={chatSearch}
                    onChange={e => setChatSearch(e.target.value)}
                    className="w-full sm:w-[320px] bg-background border border-border/50 rounded-xl px-4 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                  />
                  <button
                    type="button"
                    onClick={() => fetchChatMessages(chatSearch)}
                    disabled={chatLoading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary/20 border border-primary/40 px-4 py-2 text-sm font-heading font-bold text-primary hover:bg-primary/30 transition-colors disabled:opacity-60"
                  >
                    {chatLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Search"}
                  </button>
                </div>
              </div>
              {chatError && <div className="mb-4 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{chatError}</div>}
              {chatLoading ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
              ) : chatMessages.length === 0 ? (
                <div className="rounded-3xl border border-border/40 bg-card px-6 py-12 text-center text-muted-foreground">No chat messages found.</div>
              ) : (
                <div className="space-y-3">
                  {chatMessages.map((message) => (
                    <div key={message.id} className="rounded-3xl border border-border/40 bg-card p-5">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="text-sm font-bold text-white">{message.author}</div>
                          <div className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{message.role}</div>
                        </div>
                        <div className="text-xs text-muted-foreground">{new Date(message.createdAt).toLocaleString()}</div>
                      </div>
                      <p className="mt-4 text-sm leading-6 text-white">{message.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "faq" && hasTabAccess("faq") && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">FAQ Manager</h1>
                  <p className="text-muted-foreground text-sm font-sans">{faqList.length} questions</p>
                </div>
                <button onClick={() => openFaqForm(null)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/20 border border-primary/40 text-primary font-heading font-bold text-sm hover:bg-primary/30 transition-all">
                  <Plus className="w-4 h-4" /> Add Question
                </button>
              </div>
              {faqLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
              ) : faqList.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground font-heading">No FAQ items yet. Add one above.</div>
              ) : (
                <div className="space-y-3">
                  {faqList.map(item => (
                    <div key={item.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <HelpCircle className="w-4 h-4 text-primary shrink-0" />
                          <span className="font-display font-bold text-white text-sm truncate">{item.question}</span>
                          <span className="text-xs font-heading text-muted-foreground bg-muted/30 border border-border/30 rounded px-2 py-0.5 shrink-0">{item.category}</span>
                          {!item.active && <span className="text-xs font-heading text-red-400 bg-red-500/10 border border-red-500/30 rounded px-2 py-0.5">Inactive</span>}
                        </div>
                        <p className="text-xs text-muted-foreground font-sans pl-6 line-clamp-2">{item.answer}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button onClick={() => openFaqForm(item)} className="p-2 rounded-xl bg-muted/30 hover:bg-muted/60 text-muted-foreground hover:text-white transition-all"><Edit3 className="w-4 h-4" /></button>
                        <button onClick={() => setFaqDeleteConfirm(item.id)} className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {}
              <AnimatePresence>
                {faqFormOpen && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                    onClick={e => { if (e.target === e.currentTarget) setFaqFormOpen(false); }}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-card border border-border/40 rounded-2xl p-6 w-full max-w-lg">
                      <div className="flex items-center justify-between mb-5">
                        <h2 className="font-display font-black text-white text-lg uppercase">{faqEditingId ? "Edit Question" : "Add Question"}</h2>
                        <button onClick={() => setFaqFormOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                      </div>
                      <form onSubmit={saveFaqItem} className="space-y-4">
                        <div>
                          <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Question</label>
                          <input required value={faqForm.question} onChange={e => setFaqForm(f => ({ ...f, question: e.target.value }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                        </div>
                        <div>
                          <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Answer</label>
                          <textarea required rows={4} value={faqForm.answer} onChange={e => setFaqForm(f => ({ ...f, answer: e.target.value }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Category</label>
                            <input value={faqForm.category} onChange={e => setFaqForm(f => ({ ...f, category: e.target.value }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Display Order</label>
                            <input type="number" value={faqForm.displayOrder} onChange={e => setFaqForm(f => ({ ...f, displayOrder: parseInt(e.target.value) || 0 }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                        </div>
                        {faqError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" />{faqError}</p>}
                        <div className="flex gap-3 pt-2">
                          <button type="button" onClick={() => setFaqFormOpen(false)} className="flex-1 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-all">Cancel</button>
                          <button type="submit" disabled={faqSaving} className="flex-1 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                            {faqSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : faqEditingId ? "Save Changes" : "Add Question"}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
              {}
              <AnimatePresence>
                {faqDeleteConfirm !== null && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                      className="bg-card border border-red-500/30 rounded-2xl p-6 w-full max-w-sm text-center">
                      <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
                      <h3 className="font-display font-black text-white text-lg uppercase mb-2">Delete Question?</h3>
                      <p className="text-muted-foreground font-sans text-sm mb-5">This action cannot be undone.</p>
                      <div className="flex gap-3">
                        <button onClick={() => setFaqDeleteConfirm(null)} className="flex-1 py-2.5 rounded-xl border border-border/50 text-muted-foreground font-heading font-bold text-sm hover:text-white">Cancel</button>
                        <button onClick={() => deleteFaqItem(faqDeleteConfirm!)} className="flex-1 py-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 font-heading font-bold text-sm hover:bg-red-500/30">Delete</button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {}
          {activeTab === "coupons" && hasTabAccess("coupons") && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Coupon Codes</h1>
                  <p className="text-muted-foreground text-sm font-sans">{couponsList.length} coupons</p>
                </div>
                <button onClick={() => openCouponForm(null)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/20 border border-primary/40 text-primary font-heading font-bold text-sm hover:bg-primary/30 transition-all">
                  <Plus className="w-4 h-4" /> New Coupon
                </button>
              </div>
              {couponsLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
              ) : couponsList.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground font-heading">No coupons yet. Create one above.</div>
              ) : (
                <div className="space-y-3">
                  {couponsList.map(c => (
                    <div key={c.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-black text-white text-sm tracking-wider bg-primary/10 border border-primary/30 px-3 py-1 rounded-lg">{c.code}</span>
                          <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded border ${c.type === "percent" ? "text-blue-400 border-blue-500/30 bg-blue-500/10" : "text-green-400 border-green-500/30 bg-green-500/10"}`}>
                            {c.type === "percent" ? `${c.value}% OFF` : `$ ${c.value} OFF`}
                          </span>
                          {!c.active && <span className="text-xs font-heading text-red-400 bg-red-500/10 border border-red-500/30 rounded px-2 py-0.5">Inactive</span>}
                          {c.expiresAt && <span className="text-xs font-heading text-amber-400">{new Date(c.expiresAt) < new Date() ? "Expired" : `Expires ${new Date(c.expiresAt).toLocaleDateString()}`}</span>}
                        </div>
                        <div className="flex items-center gap-4 mt-1.5 text-xs text-muted-foreground font-sans">
                          <span>{c.usesCount}/{c.maxUses || "âˆž"} uses</span>
                          {c.minOrder > 0 && <span>Min order: $ {c.minOrder}</span>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button onClick={() => openCouponForm(c)} className="p-2 rounded-xl bg-muted/30 hover:bg-muted/60 text-muted-foreground hover:text-white transition-all"><Edit3 className="w-4 h-4" /></button>
                        <button onClick={() => setCouponDeleteConfirm(c.id)} className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-all"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {}
              <AnimatePresence>
                {couponFormOpen && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                    onClick={e => { if (e.target === e.currentTarget) setCouponFormOpen(false); }}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-card border border-border/40 rounded-2xl p-6 w-full max-w-lg">
                      <div className="flex items-center justify-between mb-5">
                        <h2 className="font-display font-black text-white text-lg uppercase">{couponEditingId ? "Edit Coupon" : "New Coupon"}</h2>
                        <button onClick={() => setCouponFormOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                      </div>
                      <form onSubmit={saveCoupon} className="space-y-4">
                        <div>
                          <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Coupon Code</label>
                          <input required value={couponForm.code} onChange={e => setCouponForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                            placeholder="SUMMER20"
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-display font-bold tracking-widest text-sm focus:outline-none focus:border-primary/60 uppercase" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Discount Type</label>
                            <select value={couponForm.type} onChange={e => setCouponForm(f => ({ ...f, type: e.target.value }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                              <option value="percent">Percentage (%)</option>
                              <option value="fixed">Fixed Amount ($)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">
                              {couponForm.type === "percent" ? "Discount %" : "Discount Amount ($)"}
                            </label>
                            <input required type="number" min="1" value={couponForm.value} onChange={e => setCouponForm(f => ({ ...f, value: e.target.value }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Min Order ($, 0 = any)</label>
                            <input type="number" min="0" value={couponForm.minOrder} onChange={e => setCouponForm(f => ({ ...f, minOrder: e.target.value }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Max Uses (0 = unlimited)</label>
                            <input type="number" min="0" value={couponForm.maxUses} onChange={e => setCouponForm(f => ({ ...f, maxUses: e.target.value }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Expiry Date (optional)</label>
                          <input type="date" value={couponForm.expiresAt} onChange={e => setCouponForm(f => ({ ...f, expiresAt: e.target.value }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                        </div>
                        {couponError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" />{couponError}</p>}
                        <div className="flex gap-3 pt-2">
                          <button type="button" onClick={() => setCouponFormOpen(false)} className="flex-1 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-all">Cancel</button>
                          <button type="submit" disabled={couponSaving} className="flex-1 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                            {couponSaving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : couponEditingId ? "Save Changes" : "Create Coupon"}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
              {}
              <AnimatePresence>
                {couponDeleteConfirm !== null && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
                      className="bg-card border border-red-500/30 rounded-2xl p-6 w-full max-w-sm text-center">
                      <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
                      <h3 className="font-display font-black text-white text-lg uppercase mb-2">Delete Coupon?</h3>
                      <p className="text-muted-foreground font-sans text-sm mb-5">This action cannot be undone.</p>
                      <div className="flex gap-3">
                        <button onClick={() => setCouponDeleteConfirm(null)} className="flex-1 py-2.5 rounded-xl border border-border/50 text-muted-foreground font-heading font-bold text-sm hover:text-white">Cancel</button>
                        <button onClick={() => deleteCoupon(couponDeleteConfirm!)} className="flex-1 py-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 font-heading font-bold text-sm hover:bg-red-500/30">Delete</button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          {/* ── Team Management (Staff) ───────────────────────── */}
          {activeTab === "staff" && hasTabAccess("staff") && (
            <div>
              <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Team Management</h1>
                  <p className="text-muted-foreground text-sm font-sans">{staffList.length} staff accounts · Granular permissions enabled</p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setShowAddStaff(v => !v)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white shadow-[0_0_15px_hsl(var(--primary)_/_0.3)] hover:scale-105 transition-all">
                    <Plus className="w-4 h-4" /> Add Member
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {showAddStaff && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                    className="mb-6 bg-card border border-primary/20 rounded-2xl overflow-hidden">
                    <div className="h-0.5 bg-gradient-to-r from-primary to-accent" />
                    <form onSubmit={addStaff} className="p-5 space-y-4">
                      <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-2">Add Team Member</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1">Username / IGN</label>
                          <input type="text" placeholder="Minecraft Username" required value={staffForm.username}
                            onChange={e => setStaffForm(f => ({ ...f, username: e.target.value }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                        </div>
                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1">Role / Rank</label>
                          <select value={staffForm.role} onChange={e => setStaffForm(f => ({ ...f, role: e.target.value }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                            {activeStaffRoles.map(r => <option key={r} value={r}>{r}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1">Discord (Optional)</label>
                          <input type="text" placeholder="user#0000" value={staffForm.discordUsername || ""}
                            onChange={e => setStaffForm(f => ({ ...f, discordUsername: e.target.value }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                        </div>
                        <div className="sm:col-span-2">
                          <ImageUploadInput
                            label="Avatar / Skin (Optional)"
                            value={staffForm.avatarUrl || ""}
                            onChange={url => setStaffForm(f => ({ ...f, avatarUrl: url }))}
                            placeholder="Paste photo URL or upload file..."
                            helpText="Upload a photo or leave empty to fetch skin via Mojang / Ely.by / Minotar fallbacks."
                          />
                          <div className="mt-2.5 p-2.5 rounded-xl border border-border/40 bg-muted/10 flex items-center gap-3">
                            <MinecraftAvatar username={staffForm.username || "Steve"} avatarUrl={staffForm.avatarUrl} size={36} />
                            <div className="text-xs">
                              <div className="font-heading font-bold text-white">Avatar Preview</div>
                              <div className="text-[11px] text-muted-foreground font-sans">
                                {staffForm.avatarUrl ? "Custom Image Uploaded" : `Auto-fetching skin for '${staffForm.username || "Steve"}' with non-premium fallback`}
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-border/40 bg-background/60 cursor-pointer hover:border-border/70 transition-all select-none">
                            <input
                              type="checkbox"
                              checked={Boolean(staffForm.hidden)}
                              onChange={e => setStaffForm(f => ({ ...f, hidden: e.target.checked }))}
                              className="rounded border-border/60 text-primary focus:ring-primary w-4 h-4"
                            />
                            <div>
                              <div className="text-xs font-heading uppercase tracking-wider text-white font-bold flex items-center gap-1.5">
                                <EyeOff className="w-3.5 h-3.5 text-amber-400" /> Hide from Main Page / Team Section
                              </div>
                              <div className="text-[11px] text-muted-foreground font-sans">
                                Hide this member from the public website Team page while preserving admin panel access.
                              </div>
                            </div>
                          </label>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground font-sans italic">
                        Permissions & tab access for this member will automatically inherit from their assigned role ({staffForm.role}) and can be customized anytime via Overrides.
                      </p>
                      {staffError && <p className="text-red-400 text-sm font-sans">{staffError}</p>}
                      {staffSuccess && <p className="text-green-400 text-sm font-sans">✓ {staffSuccess}</p>}

                      <div className="flex justify-end gap-2 pt-2">
                        <button type="button" onClick={() => setShowAddStaff(false)} className="px-4 py-2 rounded-xl border border-border/50 text-muted-foreground hover:text-white text-xs font-heading uppercase">Cancel</button>
                        <button type="submit" className="px-5 py-2 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-heading font-bold uppercase text-xs hover:scale-105 transition-all">
                          Add Member
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>

              {staffLoading ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
              ) : (
                <div className="bg-card border border-border/40 rounded-2xl overflow-hidden">
                  <div className="grid grid-cols-[1fr_auto_1fr_auto] gap-4 px-5 py-3 border-b border-border/30 text-xs font-heading uppercase tracking-wider text-muted-foreground items-center">
                    <span>Member</span><span>Role</span><span>Permissions</span><span className="text-right">Actions</span>
                  </div>
                  {staffList.map((s, i) => {
                    const rawPerms: string[] = Array.isArray(s.permissions)
                      ? s.permissions
                      : typeof s.permissions === "string"
                      ? JSON.parse(s.permissions || "[]")
                      : [];
                    const isExec = ["apex", "administrator", "admin", "owner", "co-owner"].includes(s.role.toLowerCase().trim());
                    const isHidden = Boolean(s.hidden);
                    return (
                      <motion.div key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.04 }}
                        className="grid grid-cols-[1fr_auto_1fr_auto] gap-4 px-5 py-4 items-center border-b border-border/20 last:border-0 hover:bg-white/3 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <MinecraftAvatar username={s.username} avatarUrl={s.avatarUrl} size={36} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-heading font-bold text-white truncate">{s.username}</span>
                              {isHidden && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-heading font-bold uppercase bg-amber-500/15 border border-amber-500/30 text-amber-300">
                                  Hidden
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground font-sans">{new Date(s.createdAt).toLocaleDateString()}</div>
                          </div>
                        </div>
                        <div>
                          <GradientBadge role={s.role} start={roleGradientFor(s.role, s.roleStartColor, s.roleEndColor).start} end={roleGradientFor(s.role, s.roleStartColor, s.roleEndColor).end} />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {isExec || rawPerms.includes("*") ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-heading font-bold uppercase tracking-wider bg-amber-500/15 border border-amber-500/30 text-amber-300">
                              Full Access (*)
                            </span>
                          ) : rawPerms.length === 0 ? (
                            <span className="text-[10px] text-muted-foreground italic">Standard</span>
                          ) : (
                            rawPerms.map(pk => {
                              const def = PERMISSION_DEFINITIONS.find(d => d.key === pk);
                              return (
                                <span key={pk} className="px-2 py-0.5 rounded-full text-[10px] font-heading font-bold uppercase tracking-wider bg-primary/10 border border-primary/25 text-primary">
                                  {def?.label.replace("Manage ", "") || pk}
                                </span>
                              );
                            })
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 justify-end">
                          <button
                            onClick={() => toggleStaffHidden(s)}
                            disabled={!canToggleVisibility}
                            className={`p-1.5 rounded-lg transition-colors ${
                              !canToggleVisibility
                                ? "opacity-40 cursor-not-allowed text-muted-foreground"
                                : isHidden
                                ? "text-amber-400 hover:bg-amber-400/10"
                                : "text-muted-foreground hover:text-white hover:bg-white/5"
                            }`}
                            title={
                              !canToggleVisibility
                                ? `Visibility: ${isHidden ? "Hidden" : "Visible"} (Requires Staff Visibility permission)`
                                : isHidden
                                ? "Hidden from Main Page (Click to Show)"
                                : "Visible on Main Page (Click to Hide)"
                            }
                          >
                            {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                          <button onClick={() => openMemberOverrides(s, "staff")} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Permission Overrides">
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button onClick={() => {
                            setEditingStaff(s);
                            setStaffEditRole(s.role);
                            setStaffEditUsername(s.username);
                            setStaffEditAvatarUrl(s.avatarUrl ?? "");
                            setStaffEditPassword("");
                            setStaffEditHidden(Boolean(s.hidden));
                            setStaffEditPermissions(isExec ? ["*"] : rawPerms);
                          }}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-colors" title="Edit Staff Member">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          {deleteStaffConfirm === s.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteStaff(s.id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-400/10 text-xs font-heading font-bold uppercase px-2">Confirm</button>
                              <button onClick={() => setDeleteStaffConfirm(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteStaffConfirm(s.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-400/10 transition-colors" title="Delete Staff Member">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          {s.id === admin?.id && <span className="text-xs text-muted-foreground font-sans italic ml-1">You</span>}
                        </div>
                      </motion.div>
                    );
                  })}
                  {staffList.length === 0 && (
                    <div className="px-5 py-10 text-center text-muted-foreground text-sm">No staff loaded. Click Refresh.</div>
                  )}
                </div>
              )}

              <div className="mt-4 flex justify-end">
                <button onClick={fetchStaff} disabled={staffLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border/50 text-muted-foreground hover:text-white text-sm font-heading uppercase tracking-wider transition-colors">
                  <RefreshCw className={`w-4 h-4 ${staffLoading ? "animate-spin" : ""}`} /> Refresh
                </button>
              </div>

              {/* Edit Staff Modal */}
              <AnimatePresence>
                {editingStaff && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
                    onClick={e => e.target === e.currentTarget && setEditingStaff(null)}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                      className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
                      <div className="h-1 bg-gradient-to-r from-primary to-accent" />
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-display font-bold text-white uppercase">Edit Staff Member</h2>
                          <button onClick={() => setEditingStaff(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1">Username</label>
                            <input value={staffEditUsername} onChange={e => setStaffEditUsername(e.target.value)}
                              className="w-full bg-background border border-border/50 rounded-xl px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                          <div>
                            <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1">Role</label>
                            <select value={staffEditRole} onChange={e => setStaffEditRole(e.target.value)}
                              className="w-full bg-background border border-border/50 rounded-xl px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                              {activeStaffRoles.map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                          </div>
                        </div>

                        <div>
                          <ImageUploadInput
                            label="Photo / Avatar (Optional)"
                            value={staffEditAvatarUrl}
                            onChange={setStaffEditAvatarUrl}
                            placeholder="https://... or upload file"
                            helpText="Upload a file or leave empty to use Minecraft skin"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1">Reset Password (leave empty to keep current)</label>
                          <input type="password" value={staffEditPassword} onChange={e => setStaffEditPassword(e.target.value)} placeholder="New Password"
                            className="w-full bg-background border border-border/50 rounded-xl px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                        </div>

                        <div>
                          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-border/40 bg-background/50 cursor-pointer hover:border-border/70 transition-all select-none">
                            <input
                              type="checkbox"
                              checked={staffEditHidden}
                              onChange={e => setStaffEditHidden(e.target.checked)}
                              className="rounded border-border/60 text-primary focus:ring-primary w-4 h-4"
                            />
                            <div>
                              <div className="text-xs font-heading uppercase tracking-wider text-white font-bold flex items-center gap-1.5">
                                <EyeOff className="w-3.5 h-3.5 text-amber-400" /> Hide from Main Page / Team Section
                              </div>
                              <div className="text-[11px] text-muted-foreground font-sans">
                                When checked, this staff member will not appear on the public website Team page.
                              </div>
                            </div>
                          </label>
                        </div>

                        {/* Permissions in Edit Modal */}
                        <div className="pt-2 border-t border-border/30">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-heading uppercase tracking-wider text-white font-bold">Custom Permissions</span>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => setStaffEditPermissions(PERMISSION_DEFINITIONS.map(p => p.key))} className="text-[11px] font-heading uppercase text-primary hover:underline">Select All</button>
                              <span className="text-muted-foreground text-xs">·</span>
                              <button type="button" onClick={() => setStaffEditPermissions([])} className="text-[11px] font-heading uppercase text-muted-foreground hover:text-white">Clear All</button>
                            </div>
                          </div>

                          {["apex", "administrator"].includes(staffEditRole.toLowerCase()) ? (
                            <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 text-xs font-sans text-primary flex items-center gap-2">
                              <Crown className="w-4 h-4 shrink-0" />
                              <span>Executive role automatically has full permissions (*).</span>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                              {PERMISSION_DEFINITIONS.map(p => {
                                const checked = staffEditPermissions.includes(p.key);
                                return (
                                  <label key={p.key} className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition-all ${checked ? "border-primary/50 bg-primary/10" : "border-border/40 bg-background/50"}`}>
                                    <input type="checkbox" checked={checked} onChange={e => {
                                      if (e.target.checked) setStaffEditPermissions(prev => [...prev, p.key]);
                                      else setStaffEditPermissions(prev => prev.filter(k => k !== p.key));
                                    }} className="mt-0.5 rounded border-border/60 text-primary focus:ring-primary" />
                                    <div>
                                      <div className="text-xs font-heading font-bold text-white">{p.label}</div>
                                      <div className="text-[10px] text-muted-foreground font-sans leading-tight">{p.desc}</div>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-3 pt-2">
                          <button type="button" onClick={() => setEditingStaff(null)} className="flex-1 py-2.5 rounded-xl border border-border/50 text-muted-foreground hover:text-white font-heading font-bold text-xs uppercase">Cancel</button>
                          <button type="button" onClick={() => updateStaff(editingStaff.id, staffEditRole, staffEditUsername, staffEditAvatarUrl, staffEditPermissions, staffEditPassword, staffEditHidden)}
                            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-heading font-bold text-xs uppercase shadow-md hover:scale-[1.02] transition-all">
                            Save Changes
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ── Settings Tab ───────────────────────────────────── */}
          {activeTab === "settings" && (
            <div className="max-w-3xl">
              <div className="mb-6">
                <h1 className="font-display font-black text-white text-2xl uppercase">Settings</h1>
                <p className="text-muted-foreground text-sm font-sans">Manage server settings, customize roles, and profile</p>
              </div>

              {/* Roles & Badges Manager */}
              {canManageRoles && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider flex items-center gap-2">
                        <Shield className="w-4 h-4 text-primary" /> Role Manager & Badge Colors
                      </h3>
                      <p className="text-muted-foreground text-xs font-sans">
                        Create custom roles, edit role gradients, or paste Discord colors (hex like <span className="font-mono">#5865f2</span> or Discord decimal number).
                      </p>
                    </div>
                  </div>

                  {/* Create New Custom Role Form */}
                  <form onSubmit={createCustomRole} className="my-4 p-4 rounded-xl bg-background/70 border border-primary/25 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-heading font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Plus className="w-3.5 h-3.5" /> Create New Role
                      </span>
                      {newRoleName.trim() && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-heading font-bold uppercase text-white shadow-sm"
                          style={{ background: `linear-gradient(135deg, ${newRoleStart}, ${newRoleEnd})` }}>
                          {newRoleName}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[10px] font-heading uppercase text-muted-foreground block mb-1">Role Name</label>
                        <input
                          type="text"
                          required
                          value={newRoleName}
                          onChange={e => setNewRoleName(e.target.value)}
                          placeholder="e.g. VIP, Trial Mod..."
                          className="w-full bg-card border border-border/50 rounded-lg px-3 py-1.5 text-white font-sans text-xs focus:outline-none focus:border-primary/60"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-heading uppercase text-muted-foreground block mb-1">Start Color</label>
                        <input
                          type="color"
                          value={newRoleStart}
                          onChange={e => setNewRoleStart(e.target.value)}
                          className="w-full h-8 bg-card border border-border/50 rounded-lg cursor-pointer px-1 py-0.5"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-heading uppercase text-muted-foreground block mb-1">End Color</label>
                        <input
                          type="color"
                          value={newRoleEnd}
                          onChange={e => setNewRoleEnd(e.target.value)}
                          className="w-full h-8 bg-card border border-border/50 rounded-lg cursor-pointer px-1 py-0.5"
                        />
                      </div>
                    </div>

                    {newRoleError && <p className="text-red-400 text-xs font-sans">{newRoleError}</p>}

                    <button type="submit" className="px-4 py-2 rounded-xl bg-primary text-white font-heading font-bold uppercase text-xs hover:bg-primary/90 transition-all shadow-md">
                      + Add Role to List
                    </button>
                  </form>

                  {/* Active Roles & Gradient Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                    {activeAllRoles.map(role => {
                      const c = roleColorsDraft[role] ?? roleColorsDraft[role.toLowerCase()] ?? ROLE_GRADIENTS[role] ?? ROLE_GRADIENTS[role.toLowerCase()] ?? DEFAULT_GRADIENT;
                      const isCustom = !DEFAULT_ROLES.includes(role as any);
                      return (
                        <div key={role} className="bg-background/60 border border-border/40 rounded-xl p-4 relative">
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="px-2.5 py-1 rounded-full text-xs font-heading font-bold text-white uppercase tracking-wider"
                              style={{ background: `linear-gradient(135deg, ${c.start}, ${c.end})` }}>
                              {c.name || role}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-mono text-muted-foreground/70">{c.start} → {c.end}</span>
                              {isCustom && (
                                <>
                                  {deleteRoleConfirm === role ? (
                                    <div className="flex gap-1 items-center">
                                      <button type="button" onClick={() => deleteCustomRole(role)} className="p-1 rounded bg-red-500/20 text-red-400 text-[10px] font-heading font-bold uppercase px-1.5">Delete</button>
                                      <button type="button" onClick={() => setDeleteRoleConfirm(null)} className="p-1 rounded text-muted-foreground hover:bg-white/5"><X className="w-3 h-3" /></button>
                                    </div>
                                  ) : (
                                    <button type="button" onClick={() => setDeleteRoleConfirm(role)} className="p-1 rounded text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors" title="Delete custom role">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                          <div className="mb-3">
                            <label className="text-[10px] font-heading uppercase text-muted-foreground block mb-1">Display Name</label>
                            <input
                              type="text"
                              value={c.name || role}
                              onChange={e => {
                                const nextName = e.target.value;
                                setRoleColorsDraft(d => {
                                  const cur = d[role] ?? d[role.toLowerCase()] ?? c;
                                  const updated = { ...cur, name: nextName };
                                  return { ...d, [role]: updated, [role.toLowerCase()]: updated };
                                });
                              }}
                              placeholder="Leave blank for default"
                              className="w-full bg-background border border-border/50 rounded-lg px-3 py-1.5 text-white font-sans text-xs focus:outline-none focus:border-primary/60"
                            />
                          </div>
                          <GradientPicker
                            start={c.start}
                            end={c.end}
                            onStart={v => {
                              setRoleColorsDraft(d => {
                                const cur = d[role] ?? d[role.toLowerCase()] ?? c;
                                const updated = { ...cur, start: v };
                                return { ...d, [role]: updated, [role.toLowerCase()]: updated };
                              });
                            }}
                            onEnd={v => {
                              setRoleColorsDraft(d => {
                                const cur = d[role] ?? d[role.toLowerCase()] ?? c;
                                const updated = { ...cur, end: v };
                                return { ...d, [role]: updated, [role.toLowerCase()]: updated };
                              });
                            }}
                          />

                          {/* Role-Level Permissions */}
                          <div className="mt-3 pt-3 border-t border-border/30">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-[10px] font-heading font-bold uppercase text-muted-foreground tracking-wider flex items-center gap-1.5">
                                <Shield className="w-3 h-3 text-primary" /> Role Permissions
                              </span>
                              {c.permissions && c.permissions.length > 0 ? (
                                <span className="text-[9px] font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20">
                                  {c.permissions.length} granted
                                </span>
                              ) : (
                                <span className="text-[9px] font-mono text-muted-foreground/60">No permissions</span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 gap-1.5 max-h-36 overflow-y-auto pr-1">
                              {PERMISSION_DEFINITIONS.map(perm => {
                                const isChecked = Boolean(c.permissions?.includes(perm.key));
                                return (
                                  <label
                                    key={perm.key}
                                    className={`flex items-start gap-2 p-1.5 rounded-lg border cursor-pointer transition-all ${
                                      isChecked
                                        ? "bg-primary/10 border-primary/40 text-white"
                                        : "bg-background/40 border-border/30 text-muted-foreground hover:border-border/60 hover:text-white"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => {
                                        const currentPerms = c.permissions || [];
                                        const nextPerms = isChecked
                                          ? currentPerms.filter(p => p !== perm.key)
                                          : [...currentPerms, perm.key];
                                        setRoleColorsDraft(d => {
                                          const currentEntry = d[role] ?? c;
                                          const updated = { ...currentEntry, permissions: nextPerms };
                                          return {
                                            ...d,
                                            [role]: updated,
                                            [role.toLowerCase()]: updated,
                                          };
                                        });
                                      }}
                                      className="mt-0.5 rounded border-border/50 bg-background accent-primary"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="font-heading font-semibold text-[11px] leading-tight">{perm.label}</div>
                                      <div className="text-[9px] text-muted-foreground/80 font-sans truncate">{perm.desc}</div>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-3 mt-5 pt-3 border-t border-border/30">
                    {roleColorsSaving ? (
                      <p className="text-xs font-sans text-muted-foreground flex items-center gap-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving everywhere...</p>
                    ) : (
                      <p className="text-xs font-sans text-muted-foreground">Saved roles appear automatically across public pages, chat badges, and player selectors.</p>
                    )}
                    <button onClick={saveRoleColors} disabled={roleColorsSaving}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all disabled:opacity-60 shadow-lg">
                      <Save className="w-4 h-4" /> Save Role Colors Everywhere
                    </button>
                  </div>
                  {colorSuccess && <p className="text-green-400 text-sm font-sans mt-3">✓ {colorSuccess}</p>}
                </div>
              )}



              {/* Why Choose Us Editor */}
              {(isOwner || hasPermission("manage_content")) && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-1 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" /> Why Choose Us Features
                  </h3>
                  <p className="text-muted-foreground text-xs font-sans mb-4">
                    Customize the feature cards shown in the "Why Choose Us" section on the home page.
                  </p>
                  <div className="space-y-3 mb-4">
                    {(whyChooseUs ?? []).map((item, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-background border border-border/50">
                        <div className="grid grid-cols-2 gap-2 mb-2">
                          <input
                            value={item.icon}
                            onChange={e => {
                              const updated = [...whyChooseUs];
                              updated[idx] = { ...item, icon: e.target.value };
                              saveExtraSettings({ whyChooseUs: updated });
                            }}
                            placeholder="Icon (e.g. Zap, Shield)"
                            className="bg-background/60 border border-border/50 rounded-lg px-3 py-1.5 text-white text-xs"
                          />
                          <input
                            value={item.title}
                            onChange={e => {
                              const updated = [...whyChooseUs];
                              updated[idx] = { ...item, title: e.target.value };
                              saveExtraSettings({ whyChooseUs: updated });
                            }}
                            placeholder="Title"
                            className="bg-background/60 border border-border/50 rounded-lg px-3 py-1.5 text-white text-xs"
                          />
                        </div>
                        <div className="flex gap-2">
                          <input
                            value={item.description}
                            onChange={e => {
                              const updated = [...whyChooseUs];
                              updated[idx] = { ...item, description: e.target.value };
                              saveExtraSettings({ whyChooseUs: updated });
                            }}
                            placeholder="Description"
                            className="flex-1 bg-background/60 border border-border/50 rounded-lg px-3 py-1.5 text-white text-xs"
                          />
                          <button
                            onClick={() => saveExtraSettings({ whyChooseUs: whyChooseUs.filter((_, i) => i !== idx) })}
                            className="px-3 text-red-400 hover:text-red-300 text-xs font-bold">✕</button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => saveExtraSettings({ whyChooseUs: [...(whyChooseUs ?? []), { icon: "Sparkles", title: "New Feature", description: "Describe this feature." }] })}
                    className="w-full py-2 bg-primary/10 border border-primary/30 text-primary font-bold rounded-xl text-sm hover:bg-primary/20 transition">
                    + Add Feature Card
                  </button>
                </div>
              )}

              {/* Website Color Theme */}
              {(isOwner || hasPermission("manage_content")) && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-1 flex items-center gap-2">
                    <Palette className="w-4 h-4 text-primary" /> Website Color Theme
                  </h3>
                  <p className="text-muted-foreground text-xs font-sans mb-4">
                    Pick a color scheme for buttons, glows, gradients, and accents across the whole site.
                  </p>

                  <div className="rounded-xl border border-border/40 bg-background/50 p-3 mb-4">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-[10px] font-heading uppercase tracking-wider text-muted-foreground">Custom colors</span>
                      <div className="flex gap-2">
                        <span className="w-5 h-5 rounded-full border border-white/20" style={{ background: hslStringToHex(siteForm.primaryColor) }} />
                        <span className="w-5 h-5 rounded-full border border-white/20" style={{ background: hslStringToHex(siteForm.secondaryColor) }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-[10px] font-heading uppercase tracking-wider text-muted-foreground">
                        Primary
                        <input
                          type="color"
                          value={hslStringToHex(siteForm.primaryColor)}
                          onChange={e => setSiteForm(f => ({ ...f, primaryColor: hexToHsl(e.target.value) }))}
                          className="mt-1.5 h-10 w-full rounded-lg border border-border/50 bg-background p-1 cursor-pointer"
                        />
                      </label>
                      <label className="block text-[10px] font-heading uppercase tracking-wider text-muted-foreground">
                        Secondary
                        <input
                          type="color"
                          value={hslStringToHex(siteForm.secondaryColor)}
                          onChange={e => setSiteForm(f => ({ ...f, secondaryColor: hexToHsl(e.target.value) }))}
                          className="mt-1.5 h-10 w-full rounded-lg border border-border/50 bg-background p-1 cursor-pointer"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() => saveColorTheme(siteForm.primaryColor, siteForm.secondaryColor)}
                      disabled={colorSaving}
                      className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.01] transition-all disabled:opacity-60"
                    >
                      {colorSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Palette className="w-4 h-4" />}
                      Apply custom colors
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {COLOR_PRESETS.map(preset => {
                      const activePrimary = normalizeThemeColor(siteForm.primaryColor);
                      const activeSecondary = normalizeThemeColor(siteForm.secondaryColor);
                      const isActive = activePrimary === preset.primary && activeSecondary === preset.secondary;
                      return (
                        <button key={preset.name} type="button"
                          onClick={() => saveColorTheme(preset.primary, preset.secondary)}
                          disabled={colorSaving}
                          className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left ${isActive ? "border-white/30 bg-white/10" : "border-border/40 hover:border-white/20 hover:bg-white/5"}`}
                        >
                          <div className="flex gap-1.5 shrink-0">
                            <span className="w-5 h-5 rounded-full border border-white/20" style={{ background: preset.preview[0] }} />
                            <span className="w-5 h-5 rounded-full border border-white/20" style={{ background: preset.preview[1] }} />
                          </div>
                          <span className="text-white font-heading font-semibold text-sm flex-1">{preset.name}</span>
                          {isActive && <span className="text-xs font-heading text-primary uppercase tracking-wider">Active</span>}
                          {colorSaving && isActive && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
                        </button>
                      );
                    })}
                  </div>
                  {colorSuccess && <p className="text-green-400 text-sm font-sans mt-3">✓ {colorSuccess}</p>}
                </div>
              )}

              {(isOwner || hasPermission("manage_staff")) && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-primary" /> Live Website Preview
                  </h3>
                  <div className="overflow-hidden rounded-2xl border border-border/40 bg-[#0c0f14] shadow-2xl">
                    {(siteForm.bannerEnabled && siteForm.bannerText.trim()) && (
                      <div className="px-4 py-2 text-xs font-heading uppercase tracking-wider text-white" style={{ background: `linear-gradient(135deg, ${livePreviewPrimary}, ${livePreviewSecondary})` }}>
                        {siteForm.bannerText.trim()}
                      </div>
                    )}
                    <div className="p-4 md:p-5" style={{ background: `linear-gradient(180deg, rgba(12,15,20,0.96), rgba(17,24,39,0.9))` }}>
                      <div className="flex items-center justify-between gap-3 pb-4 border-b border-border/30">
                        <div className="flex items-center gap-3 min-w-0">
                          <img src={siteForm.logoUrl || `${import.meta.env.BASE_URL}images/heronika-logo.png`} alt="Logo preview" className="w-9 h-9 rounded-xl object-contain border border-border/40" onError={e => { (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}images/heronika-logo.png`; }} />
                          <div className="min-w-0">
                            <div className="text-white font-display font-black uppercase tracking-wider text-sm truncate">{siteForm.serverName || "HERONIKA NETWORK"}</div>
                            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Official Minecraft Server</div>
                          </div>
                        </div>
                        <div className="hidden sm:flex items-center gap-2">
                          {['Store', 'Ranks', 'Discord'].map((item) => (
                            <span key={item} className="px-2.5 py-1 rounded-full border border-border/40 bg-white/5 text-[10px] font-heading uppercase tracking-wider text-muted-foreground">{item}</span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-5 md:pt-6 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                        <div className="max-w-xl">
                          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-heading uppercase tracking-wider text-primary mb-3">
                            <Sparkles className="w-3.5 h-3.5" /> Site Preview
                          </div>
                          <h4 className="font-display text-3xl md:text-4xl font-black uppercase text-white leading-none tracking-tight">Play {siteForm.serverName || "HERONIKA NETWORK"}</h4>
                          <p className="mt-3 text-sm md:text-base text-muted-foreground font-sans max-w-md">
                            {siteForm.maintenanceMode
                              ? (siteForm.maintenanceMessage || "Scheduled maintenance is currently active.")
                              : "Build, battle, and grow your legacy across our network with ranks, events, and a thriving community."}
                          </p>
                          <div className="mt-4 flex flex-wrap gap-3">
                            <button type="button" className="px-4 py-2 rounded-xl text-xs font-display font-bold uppercase tracking-wider text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${livePreviewPrimary}, ${livePreviewSecondary})` }}>Join Now</button>
                            <button type="button" className="px-4 py-2 rounded-xl border border-border/50 bg-white/5 text-xs font-display font-bold uppercase tracking-wider text-white">Discord</button>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-3 min-w-[230px]">
                          {[
                            { label: "Players", value: "1.2K+" },
                            { label: "Events", value: "24/7" },
                            { label: "Support", value: "Online" },
                          ].map((stat) => (
                            <div key={stat.label} className="rounded-xl border border-border/40 bg-white/5 p-3 text-center">
                              <div className="text-lg font-display font-black text-white">{stat.value}</div>
                              <div className="text-[10px] font-heading uppercase tracking-wider text-muted-foreground">{stat.label}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Server Settings */}
              {(isOwner || hasPermission("manage_staff")) && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-1 flex items-center gap-2">
                    <Settings className="w-4 h-4 text-primary" /> Server Settings
                  </h3>
                  <p className="text-muted-foreground text-xs font-sans mb-4">
                    Change the server name, IP, and Discord link that appear across the whole website.
                  </p>
                  <form onSubmit={saveSiteSettings} className="space-y-3">
                    {[
                      { key: "serverName", label: "Server Name", placeholder: "e.g. HERONIKA NETWORK", required: true },
                      { key: "serverIp", label: "Server IP", placeholder: "e.g. mc.nexcore.net", required: true },
                      { key: "discordUrl", label: "Discord URL", placeholder: "https://discord.gg/...", required: true },
                      { key: "discordWebhookUrl", label: "Legacy Discord Webhook URL (Fallback)", placeholder: siteSecretsMeta.hasDiscordWebhookUrl ? "Saved — leave blank to keep current webhook" : "https://discord.com/api/webhooks/...", required: false },
                      { key: "discordBotToken", label: "Discord Bot Token (Required for @staff ping)", placeholder: siteSecretsMeta.hasDiscordBotToken ? "Saved — leave blank to keep current token" : "MTEz...", required: false },
                      { key: "discordGuildId", label: "Discord Server (Guild) ID", placeholder: "123456789...", required: false },
                      { key: "discordChannelId", label: "Discord Channel ID (Where to ping)", placeholder: "123456789...", required: false },
                      { key: "discordStaffRoleId", label: "Discord Staff Role ID (Who to ping)", placeholder: "123456789...", required: false },
                    ].map(({ key, label, placeholder, required }) => (
                      <div key={key}>
                        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">{label}</label>
                        <input
                          type="text" required={required} value={(siteForm as unknown as Record<string, string>)[key]}
                          onChange={e => setSiteForm(f => ({ ...f, [key]: e.target.value }))}
                          placeholder={placeholder}
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                        />
                        {key === "discordWebhookUrl" && (
                          <div className="flex items-start gap-2">
                            <p className="text-muted-foreground text-[11px] mt-1 font-sans">Discord: Server Settings → Integrations → Webhooks → New Webhook → Copy URL</p>
                            <button
                              type="button"
                              disabled={webhookTestLoading || (!siteForm.discordWebhookUrl && !siteSecretsMeta.hasDiscordWebhookUrl)}
                              onClick={async () => {
                                setWebhookTestLoading(true);
                                setWebhookTestResult(null);
                                try {
                                  const r = await fetch(`${BASE}/api/settings/test-webhook`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
                                  const d = await r.json();
                                  setWebhookTestResult({ ok: r.ok, msg: d.message || d.error || "Unknown response" });
                                } catch {
                                  setWebhookTestResult({ ok: false, msg: "Network error — could not reach the server" });
                                } finally {
                                  setWebhookTestLoading(false);
                                }
                              }}
                              className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-heading font-bold uppercase tracking-wider bg-violet-500/15 border border-violet-500/40 text-violet-400 hover:bg-violet-500/25 transition-all disabled:opacity-50"
                            >
                              {webhookTestLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <span>📡</span>}
                              {webhookTestLoading ? "Sending..." : "Test Webhook"}
                            </button>
                            {webhookTestResult && (
                              <p className={`text-[11px] mt-1 font-sans ${webhookTestResult.ok ? "text-green-400" : "text-red-400"}`}>
                                {webhookTestResult.ok ? "✓" : "✕"} {webhookTestResult.msg}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                    {siteError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {siteError}</p>}
                    {siteSuccess && <p className="text-green-400 text-sm font-sans">✓ {siteSuccess}</p>}
                    <button type="submit" disabled={siteLoading}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                      {siteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Server Settings
                    </button>
                  </form>
                </div>
              )}

              {/* Banner / Alert Bar (owner only) */}
              {isOwner && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-1 flex items-center gap-2">
                    <Bell className="w-4 h-4 text-primary" /> Banner / Alert Bar
                  </h3>
                  <p className="text-muted-foreground text-xs font-sans mb-4">Show a dismissible banner at the top of the site for announcements or sales.</p>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => setSiteForm(f => ({ ...f, bannerEnabled: !f.bannerEnabled }))}
                        className="flex items-center gap-2 text-sm font-heading text-white">
                        {siteForm.bannerEnabled
                          ? <ToggleRight className="w-6 h-6 text-primary" />
                          : <ToggleLeft className="w-6 h-6 text-muted-foreground" />}
                        Banner {siteForm.bannerEnabled ? "Enabled" : "Disabled"}
                      </button>
                    </div>
                    <div>
                      <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Banner Text</label>
                      <input value={siteForm.bannerText} onChange={e => setSiteForm(f => ({ ...f, bannerText: e.target.value }))}
                        placeholder="🎉 Summer sale! 20% off all ranks this weekend."
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Color</label>
                        <select value={siteForm.bannerColor} onChange={e => setSiteForm(f => ({ ...f, bannerColor: e.target.value }))}
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                          {["primary","accent","amber","green","blue","purple","red"].map(c => (
                            <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Link URL (optional)</label>
                        <input value={siteForm.bannerLink} onChange={e => setSiteForm(f => ({ ...f, bannerLink: e.target.value }))}
                          placeholder="https://..."
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                      </div>
                    </div>
                    <button type="button" disabled={siteLoading} onClick={saveSiteSettings as unknown as React.MouseEventHandler}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                      {siteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Banner Settings
                    </button>
                    {siteError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {siteError}</p>}
                    {siteSuccess && <p className="text-green-400 text-sm font-sans">✓ {siteSuccess}</p>}
                  </div>
                </div>
              )}

              {/* Maintenance Mode (owner only) */}
              {isOwner && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-1 flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-amber-400" /> Maintenance Mode
                  </h3>
                  <p className="text-muted-foreground text-xs font-sans mb-4">When enabled, all public pages show a maintenance screen. The admin panel remains accessible.</p>
                  <div className="space-y-3">
                    <div className={`p-3 rounded-xl border ${siteForm.maintenanceMode ? "border-amber-500/40 bg-amber-500/10" : "border-border/40 bg-muted/10"}`}>
                      <button type="button" onClick={() => setSiteForm(f => ({ ...f, maintenanceMode: !f.maintenanceMode }))}
                        className="flex items-center gap-2 text-sm font-heading text-white w-full">
                        {siteForm.maintenanceMode
                          ? <ToggleRight className="w-6 h-6 text-amber-400" />
                          : <ToggleLeft className="w-6 h-6 text-muted-foreground" />}
                        Maintenance Mode {siteForm.maintenanceMode ? <span className="text-amber-400 text-xs font-heading uppercase ml-1">ACTIVE</span> : <span className="text-muted-foreground text-xs ml-1">Off</span>}
                      </button>
                    </div>
                    <div>
                      <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Main Message</label>
                      <input value={siteForm.maintenanceMessage} onChange={e => setSiteForm(f => ({ ...f, maintenanceMessage: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Subtitle</label>
                      <input value={siteForm.maintenanceSubtitle} onChange={e => setSiteForm(f => ({ ...f, maintenanceSubtitle: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <button type="button" disabled={siteLoading} onClick={saveSiteSettings as unknown as React.MouseEventHandler}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-amber-500/20 border border-amber-500/40 text-amber-400 hover:bg-amber-500/30 transition-all disabled:opacity-60">
                      {siteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Maintenance Settings
                    </button>
                    {siteError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {siteError}</p>}
                    {siteSuccess && <p className="text-green-400 text-sm font-sans">✓ {siteSuccess}</p>}
                  </div>
                </div>
              )}

              {/* Favicon, Logo & Discord Embed (owner only) */}
              {isOwner && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5 shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4 pb-3 border-b border-border/30">
                    <div>
                      <h3 className="font-display font-bold text-white text-base uppercase tracking-wider flex items-center gap-2">
                        <ImageIcon className="w-5 h-5 text-primary" /> Server Logo & Discord Embed
                      </h3>
                      <p className="text-muted-foreground text-xs font-sans mt-0.5">
                        Change the logo used on the website navbar header, footer, and the Discord social share embed simultaneously.
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-heading font-bold uppercase tracking-wider bg-primary/10 border border-primary/30 text-primary self-start sm:self-auto">
                      <Sparkles className="w-3 h-3" /> Live Synced
                    </span>
                  </div>

                  {/* Dual Live Previews */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
                    {/* Preview 1: Website Navbar Header */}
                    <div className="bg-[#0b0d13] border border-border/40 rounded-xl p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-primary" /> Website Header (Navbar)
                        </span>
                        <span className="text-[10px] text-green-400 bg-green-500/10 border border-green-500/30 px-2 py-0.5 rounded-full font-heading">
                          Header Preview
                        </span>
                      </div>

                      <div className="bg-background/90 backdrop-blur-xl border border-border/60 rounded-xl p-3 shadow-lg flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={siteForm.logoUrl || `${import.meta.env.BASE_URL}images/heronika-logo.png`}
                            alt="Navbar Logo Preview"
                            className="h-10 w-10 object-contain drop-shadow-[0_0_8px_hsl(var(--primary)_/_0.6)] shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}images/heronika-logo.png`;
                            }}
                          />
                          <span className="font-pixel text-xs sm:text-sm text-white tracking-wider truncate">
                            {siteForm.serverName || "HERONIKA NETWORK"}<span className="text-primary">.</span>
                          </span>
                        </div>
                        <div className="hidden sm:flex items-center gap-2 text-[10px] font-heading font-semibold uppercase tracking-wider text-muted-foreground">
                          <span className="text-primary">Home</span>
                          <span>Store</span>
                          <span>Tier Tests</span>
                          <span>Apply</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-muted-foreground/80 font-sans mt-3">
                        Displays in the fixed top navigation bar across all pages of the site.
                      </p>
                    </div>

                    {/* Preview 2: Discord Share Embed */}
                    <div className="bg-[#1e1f22] border border-[#2b2d31] rounded-xl p-4 flex flex-col justify-between text-[#dbdee1]">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span className="text-[11px] font-heading font-bold uppercase tracking-wider text-[#949ba4] flex items-center gap-1.5">
                          <MessageSquareText className="w-3.5 h-3.5 text-[#5865f2]" /> Discord Link Embed
                        </span>
                        <span className="text-[10px] text-[#5865f2] bg-[#5865f2]/10 border border-[#5865f2]/30 px-2 py-0.5 rounded-full font-heading">
                          Discord Preview
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] text-[#00a8fc] hover:underline cursor-pointer">
                          https://heronika.com/
                        </div>
                        <div className="bg-[#2b2d31] border-l-4 border-l-primary rounded-r-lg p-3.5 space-y-1.5 shadow-md">
                          <div className="text-[10px] font-sans font-semibold text-[#949ba4] uppercase tracking-wider">
                            {siteForm.serverName || "HERONIKA Network"}
                          </div>
                          <div className="text-xs sm:text-sm font-sans font-bold text-[#00a8fc] leading-tight">
                            {siteForm.serverName || "HERONIKA NETWORK"}
                          </div>
                          <p className="text-[11px] text-[#dbdee1] font-sans leading-relaxed">
                            Premium Minecraft server with custom gamemodes, competitive tiers, and an epic community.
                          </p>
                          <div className="pt-2 flex justify-center">
                            <img
                              src={siteForm.logoUrl || `${import.meta.env.BASE_URL}images/heronika-logo.png`}
                              alt="Discord Embed Logo Preview"
                              className="h-28 w-28 object-contain drop-shadow-2xl hover:scale-105 transition-transform"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}images/heronika-logo.png`;
                              }}
                            />
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#949ba4] font-sans mt-3">
                        Appears automatically when anyone pastes your server link in Discord channels or DMs.
                      </p>
                    </div>
                  </div>

                  {/* Input Controls */}
                  <div className="space-y-4 pt-2">
                    <div className="p-3.5 rounded-xl border border-primary/30 bg-primary/5">
                      <ImageUploadInput
                        label="Server Logo (Header Navbar, Footer & Discord Embed / Social Share Image)"
                        value={siteForm.logoUrl}
                        onChange={url => setSiteForm(f => ({ ...f, logoUrl: url }))}
                        placeholder="https://example.com/logo.png or upload image file..."
                        helpText="Direct image link (PNG, WebP, SVG) or upload an image file. Changes both the website navbar header and Discord embed simultaneously."
                      />
                    </div>

                    <div className="p-3.5 rounded-xl border border-border/40 bg-card/50">
                      <ImageUploadInput
                        label="Favicon (Browser tab icon)"
                        value={siteForm.faviconUrl}
                        onChange={url => setSiteForm(f => ({ ...f, faviconUrl: url }))}
                        placeholder="https://example.com/icon.png or upload image file..."
                        helpText="Direct image link or local file for the browser tab icon (favicon.ico / favicon.png)."
                      />
                    </div>

                    <button
                      type="button"
                      disabled={siteLoading}
                      onClick={saveSiteSettings as unknown as React.MouseEventHandler}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white shadow-[0_0_20px_hsl(var(--primary)_/_0.3)] hover:scale-[1.01] transition-all disabled:opacity-60"
                    >
                      {siteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      Save Logo & Discord Embed Settings
                    </button>
                    {siteError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {siteError}</p>}
                    {siteSuccess && <p className="text-green-400 text-sm font-sans">✓ {siteSuccess}</p>}
                  </div>
                </div>
              )}

              {/* Ticker Text (owner only) */}
              {isOwner && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                  <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-1 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-primary" /> Hero Ticker Text
                  </h3>
                  <p className="text-muted-foreground text-xs font-sans mb-4">
                    The scrolling ticker on the home page hero. Separate items with a <code className="bg-white/10 px-1 rounded text-white">|</code> character. Leave blank to use defaults.
                  </p>
                  <textarea value={siteForm.tickerText} onChange={e => setSiteForm(f => ({ ...f, tickerText: e.target.value }))}
                    rows={3} placeholder="⚔️ LifeSteal Season 1 is LIVE | 🛏️ BedWars is LIVE | 🎉 Join now | 💎 Prizes Available"
                    className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none mb-3" />
                  <button type="button" disabled={siteLoading} onClick={saveSiteSettings as unknown as React.MouseEventHandler}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                    {siteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save Ticker
                  </button>
                  {siteError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {siteError}</p>}
                  {siteSuccess && <p className="text-green-400 text-sm font-sans">✓ {siteSuccess}</p>}
                </div>
              )}

              {/* Account info */}
              <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4">Account Info</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center py-2 border-b border-border/20">
                    <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">Username</span>
                    <span className="text-white font-heading font-bold">{admin.username}</span>
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">Role</span>
                    <GradientBadge role={admin.role} start={roleGradientFor(admin.role, admin.roleStartColor, admin.roleEndColor).start} end={roleGradientFor(admin.role, admin.roleStartColor, admin.roleEndColor).end} />
                  </div>
                </div>
              </div>

              {/* Profile photo */}
              <div className="bg-card border border-border/40 rounded-2xl p-5 mb-5">
                <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-primary" /> Profile Photo
                </h3>
                <form onSubmit={updateMyAvatar} className="space-y-4">
                  <ImageUploadInput
                    label="Profile Photo"
                    value={avatarForm}
                    onChange={setAvatarForm}
                    placeholder="https://example.com/photo.png or upload image file..."
                    helpText="Upload any image file from your device or paste an image URL. Leave empty to use your Minecraft skin."
                  />
                  {avatarError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {avatarError}</p>}
                  {avatarSuccess && <p className="text-green-400 text-sm font-sans">✓ {avatarSuccess}</p>}
                  <button type="submit" disabled={avatarLoading}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                    {avatarLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                    Save Photo
                  </button>
                </form>
              </div>

              {/* Change password */}
              <div className="bg-card border border-border/40 rounded-2xl p-5">
                <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-primary" /> Change Password
                </h3>
                <form onSubmit={changePassword} className="space-y-3">
                  {(["current", "newPw", "confirm"] as const).map(field => (
                    <div key={field}>
                      <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">
                        {field === "current" ? "Current Password" : field === "newPw" ? "New Password" : "Confirm New Password"}
                      </label>
                      <div className="relative">
                        <input
                          type={showPws[field] ? "text" : "password"} required
                          value={pwForm[field]}
                          onChange={e => setPwForm(f => ({ ...f, [field]: e.target.value }))}
                          placeholder="••••••••"
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 pr-10 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                        />
                        <button type="button" onClick={() => setShowPws(p => ({ ...p, [field]: !p[field] }))}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white">
                          {showPws[field] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  ))}
                  {pwError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {pwError}</p>}
                  {pwSuccess && <p className="text-green-400 text-sm font-sans">✓ {pwSuccess}</p>}
                  <button type="submit" disabled={pwLoading}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60 mt-1">
                    {pwLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    Update Password
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ── Store ─────────────────────────────────────── */}
          {activeTab === "store" && hasTabAccess("store") && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Store Items</h1>
                  <p className="text-muted-foreground text-sm font-sans">Manage ranks and currency packs shown in the store</p>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setStoreCatManagerOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-background border border-border/50 text-white hover:bg-white/5 transition-all">
                    <Settings className="w-4 h-4" /> Categories
                  </button>
                  <button onClick={() => openStoreForm(null)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all">
                    <Plus className="w-4 h-4" /> Add Item
                  </button>
                </div>
              </div>
              {storeLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : (
                <div className="space-y-6">
                  {allStoreCategories.map(cat => {
                    const catItems = storeItems.filter(i => (i.category || "").toLowerCase().trim() === cat.id.toLowerCase().trim()).sort((a, b) => a.displayOrder - b.displayOrder);
                    return (
                      <div key={cat.id}>
                        <div className="flex items-center justify-between mb-3">
                          <h2 className="font-heading font-bold text-muted-foreground text-xs uppercase tracking-widest flex items-center gap-2 flex-1">
                            <span className="w-4 h-px bg-border/40" />
                            <span className="text-white font-bold">{cat.label}</span>
                            <span className="text-muted-foreground font-mono text-[10px]">({cat.id})</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-muted-foreground border border-border/30">{catItems.length} items</span>
                            <span className="flex-1 h-px bg-border/40" />
                          </h2>
                          <button
                            onClick={() => openStoreForm(null, cat.id)}
                            className="ml-3 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-heading font-bold uppercase tracking-wider text-primary bg-primary/10 hover:bg-primary/20 border border-primary/20 transition-all hover:scale-105"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add to {cat.label}
                          </button>
                        </div>
                        <div className="bg-card border border-border/40 rounded-2xl overflow-hidden">
                          {catItems.length === 0 ? (
                            <div className="p-8 text-center text-muted-foreground text-sm flex flex-col items-center justify-center gap-2">
                              <span>No items in this category yet.</span>
                              <button
                                onClick={() => openStoreForm(null, cat.id)}
                                className="text-xs font-heading font-bold text-primary hover:underline"
                              >
                                + Click here to add an item to {cat.label}
                              </button>
                            </div>
                          ) : (
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-border/30 bg-white/2">
                                  <th className="text-left p-3 text-xs font-heading uppercase tracking-wider text-muted-foreground">Item</th>
                                  <th className="text-left p-3 text-xs font-heading uppercase tracking-wider text-muted-foreground hidden sm:table-cell">Price</th>
                                  <th className="text-left p-3 text-xs font-heading uppercase tracking-wider text-muted-foreground hidden md:table-cell">Badge</th>
                                  <th className="text-left p-3 text-xs font-heading uppercase tracking-wider text-muted-foreground hidden lg:table-cell">Theme</th>
                                  <th className="p-3 w-20"></th>
                                </tr>
                              </thead>
                              <tbody>
                                {catItems.map(item => (
                                  <tr key={item.id} className="border-b border-border/20 last:border-0 hover:bg-white/2 transition-colors">
                                    <td className="p-3">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xl">{item.icon}</span>
                                        <div>
                                          <div className="text-white font-heading font-bold text-sm">{item.name}</div>
                                          <div className="text-muted-foreground text-xs font-sans sm:hidden">$ {item.price}</div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="p-3 text-white font-sans hidden sm:table-cell">$ {item.price}</td>
                                    <td className="p-3 hidden md:table-cell">
                                      {item.badge ? (
                                        <span className="px-2 py-0.5 rounded-full text-xs font-heading font-bold bg-primary/10 text-primary border border-primary/30">{item.badge}</span>
                                      ) : <span className="text-muted-foreground text-xs">-</span>}
                                    </td>
                                    <td className="p-3 hidden lg:table-cell">
                                      <span className="text-xs text-muted-foreground font-heading capitalize">{item.colorTheme}</span>
                                    </td>
                                    <td className="p-3">
                                      <div className="flex items-center justify-end gap-1">
                                        <button onClick={() => openStoreForm(item)}
                                          className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10 transition-colors">
                                          <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        {storeDeleteConfirm === item.id ? (
                                          <div className="flex gap-1">
                                            <button onClick={() => deleteStoreItem(item.id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                                            <button onClick={() => setStoreDeleteConfirm(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-3.5 h-3.5" /></button>
                                          </div>
                                        ) : (
                                          <button onClick={() => setStoreDeleteConfirm(item.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── Gamemodes ──────────────────────────────────── */}
          {activeTab === "gamemodes" && hasTabAccess("gamemodes") && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Gamemodes</h1>
                  <p className="text-muted-foreground text-sm font-sans">Manage the gamemodes shown on the Gamemodes page</p>
                </div>
                <button onClick={() => openGmForm(null)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all">
                  <Plus className="w-4 h-4" /> Add Gamemode
                </button>
              </div>
              {gmsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : gamemodesList.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center text-muted-foreground">No gamemodes — click Add Gamemode to get started</div>
              ) : (
                <div className="space-y-4">
                  {gamemodesList.sort((a, b) => a.displayOrder - b.displayOrder).map(gm => (
                    <div key={gm.id} className="bg-card border border-border/40 rounded-2xl p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4">
                          <span className="text-4xl mt-1">{gm.icon}</span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-white font-display font-bold text-lg">{gm.title}</h3>
                              <span className={`px-2 py-0.5 rounded-full text-xs font-heading font-bold uppercase tracking-widest border ${gm.status === "active" ? "bg-green-500/10 text-green-400 border-green-500/30" : "bg-zinc-800 text-muted-foreground border-border/30"}`}>
                                {gm.status === "active" ? "LIVE NOW" : "COMING SOON"}
                              </span>
                              <span className="text-xs text-muted-foreground font-heading">{gm.players}</span>
                            </div>
                            {gm.description && <p className="text-muted-foreground text-sm mt-1.5 leading-relaxed max-w-xl">{gm.description}</p>}
                            {gm.features && gm.features.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-3">
                                {gm.features.map(f => (
                                  <span key={f} className="text-xs px-2 py-0.5 rounded-full bg-white/5 text-gray-400 border border-border/30">{f}</span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button onClick={() => openGmForm(gm)} className="p-2 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"><Edit3 className="w-4 h-4" /></button>
                          {gmDeleteConfirm === gm.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteGamemode(gm.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setGmDeleteConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setGmDeleteConfirm(gm.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Vote Sites ─────────────────────────────────── */}
          {activeTab === "vote-sites" && hasTabAccess("vote-sites") && (
            <div>
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Vote Sites</h1>
                  <p className="text-muted-foreground text-sm font-sans">Manage vote sites shown on the Vote page — add custom URLs and names</p>
                </div>
                <button onClick={() => openVsForm(null)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all">
                  <Plus className="w-4 h-4" /> Add Vote Site
                </button>
              </div>
              {vsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : voteSitesList.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center text-muted-foreground">No vote sites — click Add Vote Site to get started</div>
              ) : (
                <div className="space-y-4">
                  {voteSitesList.sort((a, b) => a.displayOrder - b.displayOrder).map(vs => (
                    <div key={vs.id} className="bg-card border border-border/40 rounded-2xl p-5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          <span className="text-3xl shrink-0">{vs.icon}</span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h3 className="text-white font-display font-bold truncate">{vs.name}</h3>
                              {!vs.active && <span className="px-2 py-0.5 rounded-full text-xs font-heading bg-zinc-800 text-muted-foreground border border-border/30">Hidden</span>}
                            </div>
                            <a href={vs.url} target="_blank" rel="noopener noreferrer"
                              className="text-xs text-primary/70 hover:text-primary font-sans flex items-center gap-1 truncate">
                              <ExternalLink className="w-3 h-3 shrink-0" /> {vs.url}
                            </a>
                            {vs.reward && <p className="text-muted-foreground text-xs mt-1 font-heading">🎁 {vs.reward} · ⏱️ {vs.cooldown}</p>}
                          </div>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <button onClick={() => openVsForm(vs)} className="p-2 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10 transition-colors"><Edit3 className="w-4 h-4" /></button>
                          {vsDeleteConfirm === vs.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteVoteSite(vs.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setVsDeleteConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setVsDeleteConfirm(vs.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Staff Applications ──────────────────────── */}
          {activeTab === "staff-apps" && hasTabAccess("staff-apps") && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Staff Applications</h1>
                  <p className="text-muted-foreground text-sm font-sans">Review submitted applications and toggle whether new ones are accepted</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-heading font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border ${staffAppsOpen ? "text-green-400 bg-green-500/10 border-green-500/30" : "text-red-400 bg-red-500/10 border-red-500/30"}`}>
                    {staffAppsOpen ? "Open" : "Closed"}
                  </span>
                  <button onClick={() => openFormBuilder("staff")}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 transition-all">
                    <FileText className="w-4 h-4" /> Edit Form
                  </button>
                  <button
                    onClick={() => toggleStaffApps(!staffAppsOpen)} disabled={staffAppsToggling}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm transition-all ${staffAppsOpen ? "border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20" : "bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:scale-105"}`}
                  >
                    {staffAppsToggling ? <Loader2 className="w-4 h-4 animate-spin" /> : staffAppsOpen ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                    {staffAppsOpen ? "Close Applications" : "Open Applications"}
                  </button>
                </div>
              </div>

              {staffAppsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : staffApps.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <ClipboardList className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No applications yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {staffApps.map(app => {
                    const statusCfg = app.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted" }
                      : app.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={app.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                            <ClipboardList className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{app.minecraftUsername}</span>
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans">Discord: {app.discordUsername} · Age: {app.age} · {app.timezone}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(app.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => { setSelectedApp(app); setAppStatus(app.status); setAppNotes(app.adminNotes || ""); }}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all"
                          >
                            <Eye className="w-3.5 h-3.5" /> Review
                          </button>
                          {deleteStaffAppConfirm === app.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteStaffApp(app.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setDeleteStaffAppConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteStaffAppConfirm(app.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── Builder Applications ───────────────────────────── */}
          {activeTab === "builder-apps" && hasTabAccess("builder-apps") && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Builder Applications</h1>
                  <p className="text-muted-foreground text-sm font-sans">Review submitted build team applications and toggle whether new ones are accepted</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-heading font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border ${builderAppsOpen ? "text-green-400 bg-green-500/10 border-green-500/30" : "text-red-400 bg-red-500/10 border-red-500/30"}`}>
                    {builderAppsOpen ? "Open" : "Closed"}
                  </span>
                  <button onClick={() => openFormBuilder("builder")}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 transition-all">
                    <FileText className="w-4 h-4" /> Edit Form
                  </button>
                  <button
                    onClick={() => toggleBuilderApps(!builderAppsOpen)} disabled={builderAppsToggling}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm transition-all ${builderAppsOpen ? "border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20" : "bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:scale-105"}`}
                  >
                    {builderAppsToggling ? <Loader2 className="w-4 h-4 animate-spin" /> : builderAppsOpen ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                    {builderAppsOpen ? "Close Applications" : "Open Applications"}
                  </button>
                </div>
              </div>

              {builderAppsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : builderApps.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Hammer className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No applications yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {builderApps.map(app => {
                    const statusCfg = app.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted" }
                      : app.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={app.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-emerald-400/10 border border-emerald-400/20 flex items-center justify-center shrink-0">
                            <Hammer className="w-5 h-5 text-emerald-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{app.minecraftUsername}</span>
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans">Discord: {app.discordUsername}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(app.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => { setSelectedBuilderApp(app); setBuilderAppStatus(app.status); setBuilderAppNotes(app.adminNotes || ""); }}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all"
                          >
                            <Eye className="w-3.5 h-3.5" /> Review
                          </button>
                          {deleteBuilderAppConfirm === app.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteBuilderApp(app.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setDeleteBuilderAppConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteBuilderAppConfirm(app.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── Developer Applications ─────────────────────────── */}
          {activeTab === "developer-apps" && hasTabAccess("developer-apps") && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Developer Applications</h1>
                  <p className="text-muted-foreground text-sm font-sans">Review submitted development team applications and toggle whether new ones are accepted</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-heading font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border ${developerAppsOpen ? "text-green-400 bg-green-500/10 border-green-500/30" : "text-red-400 bg-red-500/10 border-red-500/30"}`}>
                    {developerAppsOpen ? "Open" : "Closed"}
                  </span>
                  <button onClick={() => openFormBuilder("developer")}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 transition-all">
                    <FileText className="w-4 h-4" /> Edit Form
                  </button>
                  <button
                    onClick={() => toggleDeveloperApps(!developerAppsOpen)} disabled={developerAppsToggling}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm transition-all ${developerAppsOpen ? "border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20" : "bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:scale-105"}`}
                  >
                    {developerAppsToggling ? <Loader2 className="w-4 h-4 animate-spin" /> : developerAppsOpen ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                    {developerAppsOpen ? "Close Applications" : "Open Applications"}
                  </button>
                </div>
              </div>

              {developerAppsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : developerApps.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Code2 className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No applications yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {developerApps.map(app => {
                    const statusCfg = app.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted" }
                      : app.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={app.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-violet-400/10 border border-violet-400/20 flex items-center justify-center shrink-0">
                            <Code2 className="w-5 h-5 text-violet-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{app.minecraftUsername}</span>
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans">Discord: {app.discordUsername}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(app.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => { setSelectedDeveloperApp(app); setDeveloperAppStatus(app.status); setDeveloperAppNotes(app.adminNotes || ""); }}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all"
                          >
                            <Eye className="w-3.5 h-3.5" /> Review
                          </button>
                          {deleteDeveloperAppConfirm === app.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteDeveloperApp(app.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setDeleteDeveloperAppConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteDeveloperAppConfirm(app.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── Ban Appeals ─────────────────────────────────── */}
          {activeTab === "ban-appeals" && hasTabAccess("ban-appeals") && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Ban Appeals</h1>
                  <p className="text-muted-foreground text-sm font-sans">Review submitted ban appeals and toggle whether new ones are accepted</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-heading font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border ${banAppealsOpen ? "text-green-400 bg-green-500/10 border-green-500/30" : "text-red-400 bg-red-500/10 border-red-500/30"}`}>
                    {banAppealsOpen ? "Open" : "Closed"}
                  </span>
                  <button onClick={() => openFormBuilder("ban")}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 transition-all">
                    <FileText className="w-4 h-4" /> Edit Form
                  </button>
                  <button
                    onClick={() => toggleBanAppeals(!banAppealsOpen)} disabled={banAppealsToggling}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm transition-all ${banAppealsOpen ? "border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20" : "bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:scale-105"}`}
                  >
                    {banAppealsToggling ? <Loader2 className="w-4 h-4 animate-spin" /> : banAppealsOpen ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                    {banAppealsOpen ? "Close Appeals" : "Open Appeals"}
                  </button>
                </div>
              </div>

              {banAppealsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : banAppeals.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Ban className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No appeals yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {banAppeals.map(appeal => {
                    const statusCfg = appeal.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted" }
                      : appeal.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    const submittedDate = appeal.submittedAt || (appeal as any).submitted_at;
                    const dateFormatted = submittedDate && !isNaN(new Date(submittedDate).getTime())
                      ? new Date(submittedDate).toLocaleDateString()
                      : "Recently";

                    return (
                      <div key={appeal.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4 transition-all">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                            <Ban className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{appeal.minecraftUsername || (appeal as any).minecraft_username}</span>
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans">Discord: {appeal.discordUsername || (appeal as any).discord_username || "None"}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{dateFormatted}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setSelectedAppeal(appeal);
                              setAppealStatus(appeal.status || "pending");
                              setAppealNotes(appeal.adminNotes || (appeal as any).admin_notes || "");
                            }}
                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 text-xs text-primary hover:text-white font-heading font-bold uppercase tracking-wider transition-all shadow-sm"
                          >
                            <Eye className="w-3.5 h-3.5" /> Open
                          </button>
                          {deleteAppealConfirm === appeal.id ? (
                            <div className="flex gap-1">
                              <button type="button" onClick={(e) => { e.stopPropagation(); deleteAppeal(appeal.id); }} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button type="button" onClick={(e) => { e.stopPropagation(); setDeleteAppealConfirm(null); }} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button type="button" onClick={(e) => { e.stopPropagation(); setDeleteAppealConfirm(appeal.id); }} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Ban Appeal Review Modal — inline within tab for reliable z-index */}
              <AnimatePresence>
                {selectedAppeal && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
                    style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
                    onMouseDown={e => { if (e.target === e.currentTarget) setSelectedAppeal(null); }}
                  >
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4"
                      onClick={e => e.stopPropagation()}
                    >
                      <div className="h-1 bg-gradient-to-r from-primary to-accent" />
                      <div className="p-6 space-y-5 max-h-[88vh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-display font-bold text-white uppercase">Review Ban Appeal</h2>
                          <button type="button" onClick={() => setSelectedAppeal(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                        </div>

                        {/* Applicant info */}
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            ["Minecraft IGN", selectedAppeal.minecraftUsername || (selectedAppeal as any).minecraft_username || "Unknown"],
                            ["Discord", selectedAppeal.discordUsername || (selectedAppeal as any).discord_username || "None"],
                            ["Submitted", (() => { const d = selectedAppeal.submittedAt || (selectedAppeal as any).submitted_at; return d && !isNaN(new Date(d).getTime()) ? new Date(d).toLocaleDateString() : "Recently"; })()],
                            ["Status", selectedAppeal.status || "pending"],
                          ].map(([k, v]) => (
                            <div key={k} className="bg-background/60 rounded-xl p-3">
                              <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-0.5">{k}</p>
                              <p className="text-white font-sans text-sm font-semibold capitalize">{v}</p>
                            </div>
                          ))}
                        </div>

                        {/* Ban reason */}
                        {(selectedAppeal.banReason || (selectedAppeal as any).ban_reason) && (
                          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <Gavel className="w-4 h-4 text-primary" />
                              <h3 className="text-sm font-heading font-bold text-white uppercase tracking-wider">Ban Reason</h3>
                            </div>
                            <p className="text-sm text-white font-sans bg-background/50 p-2 rounded-lg border border-border/30">
                              {selectedAppeal.banReason || (selectedAppeal as any).ban_reason}
                            </p>
                          </div>
                        )}

                        {/* Appeal Q&A */}
                        {(() => {
                          let answers: Record<string, string> = {};
                          try {
                            const raw = selectedAppeal.customAnswers ?? (selectedAppeal as any).custom_answers;
                            if (typeof raw === "string") answers = JSON.parse(raw || "{}");
                            else if (typeof raw === "object" && raw !== null) answers = raw as Record<string, string>;
                          } catch { answers = {}; }

                          const safeTrim = (v: any): string => {
                            if (v === undefined || v === null) return "";
                            return typeof v === "string" ? v.trim() : String(v).trim();
                          };

                          const qas: Array<{ question: string; answer: string }> = [];
                          const used = new Set<string>();

                          const coreFields = [
                            { key: "appealReason", altKey: "appeal_reason", label: banFormConfig?.fields?.find(f => f.id === "appealReason")?.label || "Why should you be unbanned?" },
                            { key: "additionalInfo", altKey: "additional_info", label: banFormConfig?.fields?.find(f => f.id === "additionalInfo")?.label || "Additional information" },
                          ];
                          for (const { key, altKey, label } of coreFields) {
                            const val = safeTrim((selectedAppeal as any)[key] || (selectedAppeal as any)[altKey] || answers[key] || answers[altKey]);
                            if (val) { qas.push({ question: label, answer: val }); used.add(key); used.add(altKey); }
                          }

                          if (banFormConfig?.fields) {
                            for (const field of banFormConfig.fields) {
                              if (["appealType","minecraftUsername","discordUsername","banReason","appealReason","additionalInfo"].includes(field.id)) continue;
                              const val = safeTrim(answers[field.id] ?? answers[field.label]);
                              if (val && !used.has(field.id)) { qas.push({ question: field.label, answer: val }); used.add(field.id); }
                            }
                          }

                          for (const [k, v] of Object.entries(answers)) {
                            const val = safeTrim(v);
                            if (!used.has(k) && val) { qas.push({ question: resolveQuestionLabel(k, banFormConfig), answer: val }); }
                          }

                          if (qas.length === 0) return null;
                          return (
                            <div>
                              <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-2">Appeal Responses</p>
                              <div className="space-y-3">
                                {qas.map(({ question, answer }, idx) => (
                                  <div key={idx} className="bg-background/60 border border-border/40 rounded-xl overflow-hidden">
                                    <div className="px-4 py-2.5 bg-primary/10 border-b border-border/30 flex items-center gap-2">
                                      <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                                      <p className="text-xs font-heading font-bold text-white tracking-wide">{question}</p>
                                    </div>
                                    <div className="px-4 py-3">
                                      <p className="text-white/90 font-sans text-sm whitespace-pre-wrap leading-relaxed">{answer}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Decision */}
                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Decision</label>
                            <select value={appealStatus} onChange={e => setAppealStatus(e.target.value)}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                              <option value="pending">Pending</option>
                              <option value="accepted">Accepted</option>
                              <option value="rejected">Rejected</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1">Review Note</label>
                            <p className="text-[11px] text-muted-foreground/60 font-sans mb-1.5">This note will be shown to the applicant when they check their status</p>
                            <textarea value={appealNotes} onChange={e => setAppealNotes(e.target.value)} rows={3}
                              placeholder="Optional note visible to the applicant..."
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                          </div>
                        </div>

                        <div className="flex gap-3">
                          <button type="button" onClick={() => setSelectedAppeal(null)}
                            className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Close</button>
                          <button type="button" onClick={() => updateAppeal(selectedAppeal.id, appealStatus, appealNotes)} disabled={appealSaving}
                            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                            {appealSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Save Decision
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}


          {/* ── Mute Appeals ─────────────────────────────────── */}
          {activeTab === "link" && hasTabAccess("link") && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display font-black text-white text-2xl uppercase">Account Link</h1>
                <p className="text-muted-foreground text-sm font-sans">
                  Players who have proved they own their Minecraft account, and the rules that depend on it
                </p>
              </div>

              {/* The rules. Everything a player can or cannot do because of
                  their record is decided by these seven values. */}
              {linkSettings && (
                <div className="bg-card border border-border/40 rounded-2xl p-5 space-y-5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                    <h2 className="font-heading font-bold text-white uppercase tracking-wider text-sm">Rules</h2>
                  </div>

                  <div className="space-y-3">
                    {[
                      { key: "requireLinkForAppeals", label: "Appeals need a linked account",
                        hint: "Stops anyone appealing in another player's name." },
                      { key: "requireActivePunishment", label: "Appeals need an active punishment",
                        hint: "Players with a clean record cannot open an appeal." },
                      { key: "requireLinkForApplications", label: "Applications need a linked account",
                        hint: "Applies to staff and media applications." },
                    ].map(row => (
                      <label key={row.key} className="flex items-start gap-3 cursor-pointer">
                        <button
                          type="button"
                          onClick={() => setLinkSettings({ ...linkSettings, [row.key]: !linkSettings[row.key] })}
                          className="mt-0.5 shrink-0"
                          aria-label={row.label}
                        >
                          {linkSettings[row.key]
                            ? <ToggleRight className="w-8 h-8 text-primary" />
                            : <ToggleLeft className="w-8 h-8 text-muted-foreground" />}
                        </button>
                        <span className="min-w-0">
                          <span className="block text-sm text-white font-heading font-bold">{row.label}</span>
                          <span className="block text-xs text-muted-foreground font-sans">{row.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground font-sans mb-3">
                      Days a player must wait after a punishment before applying. Counted from their last
                      one — set a value to 0 to ignore it entirely.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        { key: "staffMuteDays", label: "Staff · after a mute" },
                        { key: "staffBanDays", label: "Staff · after a ban" },
                        { key: "mediaMuteDays", label: "Media · after a mute" },
                        { key: "mediaBanDays", label: "Media · after a ban" },
                      ].map(row => (
                        <label key={row.key} className="grid gap-1.5">
                          <span className="text-xs font-heading uppercase tracking-wider text-muted-foreground">{row.label}</span>
                          <input
                            type="number"
                            min={0}
                            max={3650}
                            value={linkSettings[row.key] ?? 0}
                            onChange={(e) => setLinkSettings({ ...linkSettings, [row.key]: Number(e.target.value) })}
                            className="w-full bg-background border border-border/50 rounded-xl px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={saveLinkSettings}
                      disabled={linkSaving}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-heading font-bold uppercase tracking-wider hover:bg-primary/90 transition-colors disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" /> {linkSaving ? "Saving..." : "Save rules"}
                    </button>
                    {linkSaved && <span className="text-xs text-green-400 font-sans">Saved.</span>}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <input
                  value={linkQuery}
                  onChange={(e) => setLinkQuery(e.target.value)}
                  placeholder="Search by Minecraft name, account, email or Discord..."
                  className="flex-1 bg-card border border-border/40 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                />
                <button
                  onClick={fetchLinks}
                  className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>

              {linksLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : links.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Link2 className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">Nobody has linked yet</p>
                  <p className="text-muted-foreground/60 text-xs font-sans mt-2">
                    Players link by running /link in game and entering the code at heronika.com/link
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {links
                    .filter(l => {
                      const q = linkQuery.trim().toLowerCase();
                      if (!q) return true;
                      return [l.mcName, l.username, l.email, l.discordName, l.uuid]
                        .filter(Boolean).some((v: string) => String(v).toLowerCase().includes(q));
                    })
                    .map(l => (
                      <div key={l.playerId} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                            <Link2 className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{l.mcName}</span>
                              {l.activeBan ? (
                                <span className="text-xs font-heading font-bold px-2 py-0.5 rounded-full border text-red-400 bg-red-500/10 border-red-500/30">Banned</span>
                              ) : l.activeMute ? (
                                <span className="text-xs font-heading font-bold px-2 py-0.5 rounded-full border text-amber-400 bg-amber-500/10 border-amber-500/30">Muted</span>
                              ) : (
                                <span className="text-xs font-heading font-bold px-2 py-0.5 rounded-full border text-green-400 bg-green-500/10 border-green-500/30">Clear</span>
                              )}
                            </div>
                            <p className="text-muted-foreground text-xs font-sans">
                              Account: {l.username || "—"}{l.discordName ? ` · Discord: ${l.discordName}` : ""}
                            </p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5 break-all">{l.uuid}</p>
                            {l.updatedAt && (
                              <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">
                                Record updated {new Date(l.updatedAt).toLocaleString()}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => forceUnlink(l.playerId, l.mcName)}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-red-300 hover:border-red-500/40 font-heading font-bold uppercase tracking-wider transition-all"
                          >
                            <Unlink className="w-3.5 h-3.5" /> Unlink
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "mute-appeals" && hasTabAccess("mute-appeals") && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display font-black text-white text-2xl uppercase">Mute Appeals</h1>
                <p className="text-muted-foreground text-sm font-sans">Review submitted mute appeals from players</p>
              </div>
              {muteAppealsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : muteAppeals.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <MessageCircleMore className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No mute appeals yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {muteAppeals.map(appeal => {
                    const statusCfg = appeal.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted" }
                      : appeal.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={appeal.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                            <MessageCircleMore className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{appeal.minecraftUsername}</span>
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans">Discord: {appeal.discordUsername}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(appeal.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => { setSelectedMuteAppeal(appeal); setMuteAppealStatus(appeal.status); setMuteAppealNotes(appeal.adminNotes || ""); }}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all">
                            <Eye className="w-3.5 h-3.5" /> Review
                          </button>
                          {deleteMuteAppealConfirm === appeal.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteMuteAppeal(appeal.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setDeleteMuteAppealConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteMuteAppealConfirm(appeal.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <AnimatePresence>
                {selectedMuteAppeal && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
                    onClick={e => e.target === e.currentTarget && setSelectedMuteAppeal(null)}>
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                      className="w-full max-w-xl bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
                      <div className="h-1 bg-gradient-to-r from-primary to-accent" />
                      <div className="p-6 space-y-5 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-display font-bold text-white uppercase">Review Mute Appeal</h2>
                          <button onClick={() => setSelectedMuteAppeal(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                        </div>

                        <ApplicantProfileCard ign={selectedMuteAppeal.minecraftUsername} discord={selectedMuteAppeal.discordUsername} getRoleGradient={getRoleGradient} token={token} />

                        {/* Applicant Info Grid */}
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            ["Minecraft IGN", selectedMuteAppeal.minecraftUsername],
                            ["Discord", selectedMuteAppeal.discordUsername],
                            ["Submitted", new Date(selectedMuteAppeal.submittedAt).toLocaleDateString()],
                            ["Status", selectedMuteAppeal.status],
                          ].map(([k, v]) => (
                            <div key={k} className="bg-background/60 rounded-xl p-3">
                              <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-0.5">{k}</p>
                              <p className="text-white font-sans text-sm font-semibold capitalize">{v}</p>
                            </div>
                          ))}
                        </div>

                        {/* Appeal Q&A — numbered, matching form order */}
                        {(() => {
                          const rawA = typeof selectedMuteAppeal.customAnswers === "string" ? JSON.parse(selectedMuteAppeal.customAnswers || "{}") : (selectedMuteAppeal.customAnswers ?? {});
                          const answers = rawA as Record<string, string>;
                          const orderedQAs: Array<{ question: string; answer: string }> = [];
                          const usedKeys = new Set<string>();

                          const coreFields: Array<{ key: string; label: string }> = [
                            { key: "muteReason", label: "What were you muted for?" },
                            { key: "appealReason", label: "Why should you be unmuted?" },
                            { key: "additionalInfo", label: "Additional information" },
                          ];
                          for (const { key, label } of coreFields) {
                            const val = (selectedMuteAppeal as any)[key] || answers[key] || answers[label] || "";
                            if (val?.trim()) {
                              orderedQAs.push({ question: label, answer: val.trim() });
                              usedKeys.add(key);
                              usedKeys.add(label);
                            }
                          }

                          for (const [k, v] of Object.entries(answers)) {
                            if (!usedKeys.has(k) && v?.trim()) {
                              const qTitle = resolveQuestionLabel(k, banFormConfig);
                              orderedQAs.push({ question: qTitle, answer: v.trim() });
                            }
                          }

                          if (orderedQAs.length === 0) return null;
                          return (
                            <div>
                              <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-2">Appeal Responses</p>
                              <div className="space-y-3">
                                {orderedQAs.map(({ question, answer }, idx) => (
                                  <div key={idx} className="bg-background/60 border border-border/40 rounded-xl overflow-hidden">
                                    <div className="px-4 py-2.5 bg-primary/10 border-b border-border/30 flex items-center gap-2">
                                      <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                                      <p className="text-xs font-heading font-bold text-white tracking-wide">{question}</p>
                                    </div>
                                    <div className="px-4 py-3">
                                      <p className="text-white/90 font-sans text-sm whitespace-pre-wrap leading-relaxed">{answer}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}

                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Status</label>
                          <select value={muteAppealStatus} onChange={e => setMuteAppealStatus(e.target.value)} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                            <option value="pending">Pending</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option>
                          </select>
                        </div>
                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Admin Note</label>
                          <textarea value={muteAppealNotes} onChange={e => setMuteAppealNotes(e.target.value)} rows={3} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => setSelectedMuteAppeal(null)} className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white">Close</button>
                          <button onClick={() => updateMuteAppeal(selectedMuteAppeal.id, muteAppealStatus, muteAppealNotes)} disabled={muteAppealSaving}
                            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] disabled:opacity-60">
                            {muteAppealSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ── Reports ──────────────────────────────────────── */}
          {activeTab === "reports" && hasTabAccess("reports") && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display font-black text-white text-2xl uppercase">Player Reports</h1>
                <p className="text-muted-foreground text-sm font-sans">Review player reports and manage investigations</p>
              </div>
              {reportsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : reports.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Flag className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No reports yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {reports.map(report => {
                    const statusCfg = report.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Resolved" }
                      : report.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Dismissed" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={report.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
                            <Flag className="w-5 h-5 text-red-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{report.minecraftUsername}</span>
                              <span className="text-muted-foreground text-xs font-sans">→ reported</span>
                              <span className="text-white font-heading font-bold">{report.reportedPlayer}</span>
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans truncate max-w-xs">{report.reason}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(report.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => { setSelectedReport(report); setReportStatus(report.status); setReportNotes(report.adminNotes || ""); }}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all">
                            <Eye className="w-3.5 h-3.5" /> Review
                          </button>
                          {deleteReportConfirm === report.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteReport(report.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setDeleteReportConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteReportConfirm(report.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <AnimatePresence>
                {selectedReport && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
                    onClick={e => e.target === e.currentTarget && setSelectedReport(null)}>
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                      className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl">
                      <div className="h-1 bg-gradient-to-r from-red-500 to-orange-500" />
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-display font-bold text-white uppercase">Review Report</h2>
                          <button onClick={() => setSelectedReport(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                        </div>
                        <ApplicantProfileCard ign={selectedReport.minecraftUsername} discord={selectedReport.discordUsername} getRoleGradient={getRoleGradient} token={token} />
                        <div className="grid grid-cols-2 gap-3">
                          {[["Reporter", selectedReport.minecraftUsername], ["Reported Player", selectedReport.reportedPlayer], ["Discord", selectedReport.discordUsername], ["Submitted", new Date(selectedReport.submittedAt).toLocaleDateString()]].map(([k, v]) => (
                            <div key={k} className="bg-background/60 rounded-xl p-3"><p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-0.5">{k}</p><p className="text-white font-sans text-sm font-semibold">{v}</p></div>
                          ))}
                        </div>
                        {selectedReport.reason && <div><p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Reason</p><div className="bg-background/60 rounded-xl p-4 text-sm text-muted-foreground font-sans">{selectedReport.reason}</div></div>}
                        {selectedReport.evidence && <div><p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Evidence</p><div className="bg-background/60 rounded-xl p-4 text-sm text-muted-foreground font-sans">{selectedReport.evidence}</div></div>}
                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Status</label>
                          <select value={reportStatus} onChange={e => setReportStatus(e.target.value)} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                            <option value="pending">Pending</option><option value="accepted">Resolved</option><option value="rejected">Dismissed</option>
                          </select>
                        </div>
                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Admin Note</label>
                          <textarea value={reportNotes} onChange={e => setReportNotes(e.target.value)} rows={3} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => setSelectedReport(null)} className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white">Close</button>
                          <button onClick={() => updateReport(selectedReport.id, reportStatus, reportNotes)} disabled={reportSaving}
                            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] disabled:opacity-60">
                            {reportSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ── Suggestions ──────────────────────────────────── */}
          {activeTab === "suggestions" && hasTabAccess("suggestions") && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display font-black text-white text-2xl uppercase">Suggestions</h1>
                <p className="text-muted-foreground text-sm font-sans">Review gameplay, feature, and content suggestions from the community</p>
              </div>
              {suggestionsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : suggestions.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Sparkles className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No suggestions yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {suggestions.map(s => {
                    const statusCfg = s.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Accepted" }
                      : s.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={s.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5 text-yellow-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{s.title || s.minecraftUsername}</span>
                              {s.category && <span className="text-xs font-heading text-muted-foreground bg-muted/30 border border-border/30 rounded px-2 py-0.5">{s.category}</span>}
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans">By: {s.minecraftUsername}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(s.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => { setSelectedSuggestion(s); setSuggestionStatus(s.status); setSuggestionNotes(s.adminNotes || ""); }}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all">
                            <Eye className="w-3.5 h-3.5" /> Review
                          </button>
                          {deleteSuggestionConfirm === s.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteSuggestion(s.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setDeleteSuggestionConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteSuggestionConfirm(s.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <AnimatePresence>
                {selectedSuggestion && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
                    onClick={e => e.target === e.currentTarget && setSelectedSuggestion(null)}>
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                      className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl">
                      <div className="h-1 bg-gradient-to-r from-yellow-500 to-amber-500" />
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-display font-bold text-white uppercase">Review Suggestion</h2>
                          <button onClick={() => setSelectedSuggestion(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                        </div>
                        <ApplicantProfileCard ign={selectedSuggestion.minecraftUsername} discord={selectedSuggestion.discordUsername} getRoleGradient={getRoleGradient} token={token} />
                        <div className="grid grid-cols-2 gap-3">
                          {[["From", selectedSuggestion.minecraftUsername], ["Category", selectedSuggestion.category || "—"], ["Title", selectedSuggestion.title || "—"], ["Submitted", new Date(selectedSuggestion.submittedAt).toLocaleDateString()]].map(([k, v]) => (
                            <div key={k} className="bg-background/60 rounded-xl p-3"><p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-0.5">{k}</p><p className="text-white font-sans text-sm font-semibold">{v}</p></div>
                          ))}
                        </div>
                        {selectedSuggestion.suggestion && <div><p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Suggestion</p><div className="bg-background/60 rounded-xl p-4 text-sm text-muted-foreground font-sans whitespace-pre-wrap">{selectedSuggestion.suggestion}</div></div>}
                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Status</label>
                          <select value={suggestionStatus} onChange={e => setSuggestionStatus(e.target.value)} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                            <option value="pending">Pending</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option>
                          </select>
                        </div>
                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Admin Note</label>
                          <textarea value={suggestionNotes} onChange={e => setSuggestionNotes(e.target.value)} rows={3} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => setSelectedSuggestion(null)} className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white">Close</button>
                          <button onClick={() => updateSuggestion(selectedSuggestion.id, suggestionStatus, suggestionNotes)} disabled={suggestionSaving}
                            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] disabled:opacity-60">
                            {suggestionSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ── Feedback ──────────────────────────────────────── */}
          {activeTab === "feedback" && hasTabAccess("feedback") && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display font-black text-white text-2xl uppercase">Feedback</h1>
                <p className="text-muted-foreground text-sm font-sans">Review player feedback on updates, features, and server experience</p>
              </div>
              {feedbackLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : feedbackList.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <MessageSquareText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No feedback yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {feedbackList.map(fb => {
                    const statusCfg = fb.status === "accepted"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Reviewed" }
                      : fb.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Dismissed" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={fb.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                            <MessageSquareText className="w-5 h-5 text-blue-400" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{fb.minecraftUsername}</span>
                              {fb.rating && <span className="text-xs font-heading text-amber-400">★ {fb.rating}</span>}
                              {fb.category && <span className="text-xs font-heading text-muted-foreground bg-muted/30 border border-border/30 rounded px-2 py-0.5">{fb.category}</span>}
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                            </div>
                            <p className="text-muted-foreground text-xs font-sans truncate max-w-xs">{fb.feedbackText}</p>
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(fb.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button onClick={() => { setSelectedFeedback(fb); setFeedbackStatus(fb.status); setFeedbackNotes(fb.adminNotes || ""); }}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all">
                            <Eye className="w-3.5 h-3.5" /> Review
                          </button>
                          {deleteFeedbackConfirm === fb.id ? (
                            <div className="flex gap-1">
                              <button onClick={() => deleteFeedback(fb.id)} className="p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"><Check className="w-4 h-4" /></button>
                              <button onClick={() => setDeleteFeedbackConfirm(null)} className="p-2 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteFeedbackConfirm(fb.id)} className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <AnimatePresence>
                {selectedFeedback && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
                    onClick={e => e.target === e.currentTarget && setSelectedFeedback(null)}>
                    <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                      className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl">
                      <div className="h-1 bg-gradient-to-r from-blue-500 to-cyan-500" />
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-display font-bold text-white uppercase">Review Feedback</h2>
                          <button onClick={() => setSelectedFeedback(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                        </div>
                        <ApplicantProfileCard ign={selectedFeedback.minecraftUsername} discord={selectedFeedback.discordUsername} getRoleGradient={getRoleGradient} token={token} />
                        <div className="grid grid-cols-2 gap-3">
                          {[["From", selectedFeedback.minecraftUsername], ["Rating", selectedFeedback.rating || "—"], ["Category", selectedFeedback.category || "—"], ["Submitted", new Date(selectedFeedback.submittedAt).toLocaleDateString()]].map(([k, v]) => (
                            <div key={k} className="bg-background/60 rounded-xl p-3"><p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-0.5">{k}</p><p className="text-white font-sans text-sm font-semibold">{v}</p></div>
                          ))}
                        </div>
                        {selectedFeedback.feedbackText && <div><p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Feedback</p><div className="bg-background/60 rounded-xl p-4 text-sm text-muted-foreground font-sans whitespace-pre-wrap">{selectedFeedback.feedbackText}</div></div>}
                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Status</label>
                          <select value={feedbackStatus} onChange={e => setFeedbackStatus(e.target.value)} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                            <option value="pending">Pending</option><option value="accepted">Reviewed</option><option value="rejected">Dismissed</option>
                          </select>
                        </div>
                        <div><label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Admin Note</label>
                          <textarea value={feedbackNotes} onChange={e => setFeedbackNotes(e.target.value)} rows={3} className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => setSelectedFeedback(null)} className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white">Close</button>
                          <button onClick={() => updateFeedback(selectedFeedback.id, feedbackStatus, feedbackNotes)} disabled={feedbackSaving}
                            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] disabled:opacity-60">
                            {feedbackSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}



          {/* ── Partners ─────────────────────────────────────── */}
          {activeTab === "partners" && hasTabAccess("partners") && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Partners & Youtubers</h1>
                  <p className="text-muted-foreground text-sm font-sans">Manage partner cards shown on the public Partners page</p>
                </div>
                <button onClick={() => openPartnerForm()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all">
                  <Plus className="w-4 h-4" /> Add Partner
                </button>
              </div>

              {/* Add/Edit form */}
              <AnimatePresence>
                {partnerFormOpen && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                    className="bg-card border border-primary/30 rounded-2xl p-5">
                    <h3 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-4">
                      {partnerEditingId ? "Edit Partner" : "Add New Partner"}
                    </h3>
                    <form onSubmit={savePartner} className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          { key: "name", label: "Name / Channel Name", placeholder: "e.g. CoolMCPlayer", req: true },
                          { key: "subscriberCount", label: "Subscriber Count", placeholder: "e.g. 10,000", req: false },
                          { key: "channelUrl", label: "Channel URL", placeholder: "https://youtube.com/@...", req: false },
                          { key: "avatarUrl", label: "Avatar / Profile Image URL", placeholder: "https://...", req: false },
                        ].map(({ key, label, placeholder, req }) => (
                          <div key={key}>
                            <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">{label}</label>
                            <input type="text" required={req} placeholder={placeholder}
                              value={(partnerForm as Record<string, string | number>)[key] as string}
                              onChange={e => setPartnerForm(f => ({ ...f, [key]: e.target.value }))}
                              className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Platform</label>
                          <select value={partnerForm.platform} onChange={e => setPartnerForm(f => ({ ...f, platform: e.target.value }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                            {["YouTube","TikTok","Twitch","Instagram","Twitter","Other"].map(p => <option key={p} value={p}>{p}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Display Order</label>
                          <input type="number" value={partnerForm.displayOrder}
                            onChange={e => setPartnerForm(f => ({ ...f, displayOrder: Number(e.target.value) }))}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Description</label>
                        <textarea value={partnerForm.description} onChange={e => setPartnerForm(f => ({ ...f, description: e.target.value }))}
                          rows={2} placeholder="Short bio / description..."
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                      </div>
                      {partnerError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" />{partnerError}</p>}
                      <div className="flex gap-3">
                        <button type="button" onClick={() => setPartnerFormOpen(false)}
                          className="flex-1 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white hover:border-border transition-all">
                          Cancel
                        </button>
                        <button type="submit" disabled={partnerSaving}
                          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                          {partnerSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          {partnerEditingId ? "Save Changes" : "Add Partner"}
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>

              {partnersLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : partnersList.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Star className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No partners yet</p>
                  <p className="text-muted-foreground/60 font-sans text-sm mt-1">Click "Add Partner" to add your first creator card.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {partnersList.map(p => (
                    <div key={p.id} className={`bg-card border rounded-2xl p-4 flex items-center gap-4 ${p.active ? "border-border/40" : "border-border/20 opacity-50"}`}>
                      {p.avatarUrl ? (
                        <img src={p.avatarUrl} alt={p.name} className="w-12 h-12 rounded-full object-cover border border-border/40 shrink-0" />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                          <Star className="w-5 h-5 text-primary/60" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-white font-heading font-bold text-sm">{p.name}</span>
                          <span className="text-xs font-heading text-muted-foreground px-2 py-0.5 rounded-full bg-white/5 border border-border/30">{p.platform}</span>
                          {!p.active && <span className="text-xs text-amber-400 font-heading">(hidden)</span>}
                        </div>
                        {p.subscriberCount && <p className="text-xs text-muted-foreground font-sans">{p.subscriberCount} subscribers</p>}
                        {p.channelUrl && <p className="text-xs text-muted-foreground/60 font-sans truncate">{p.channelUrl}</p>}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => togglePartnerActive(p)} className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-400 hover:bg-amber-500/10 transition-colors" title={p.active ? "Hide" : "Show"}>
                          {p.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => openPartnerForm(p)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {partnerDeleteConfirm === p.id ? (
                          <div className="flex items-center gap-1">
                            <button onClick={() => deletePartner(p.id)} className="p-1.5 rounded-lg text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                            <button onClick={() => setPartnerDeleteConfirm(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-3.5 h-3.5" /></button>
                          </div>
                        ) : (
                          <button onClick={() => setPartnerDeleteConfirm(p.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Partner Apps ──────────────────────────────────── */}
          {activeTab === "partner-apps" && hasTabAccess("partner-apps") && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Partner Applications</h1>
                  <p className="text-muted-foreground text-sm font-sans">Review partner/creator applications and toggle whether new ones are accepted</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-heading font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border ${partnerAppsOpen ? "text-green-400 bg-green-500/10 border-green-500/30" : "text-red-400 bg-red-500/10 border-red-500/30"}`}>
                    {partnerAppsOpen ? "Open" : "Closed"}
                  </span>
                  <button onClick={() => openFormBuilder("partner")}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 transition-all">
                    <FileText className="w-4 h-4" /> Edit Form
                  </button>
                  <button onClick={() => togglePartnerApps(!partnerAppsOpen)} disabled={partnerAppsToggling}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm transition-all ${partnerAppsOpen ? "border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20" : "bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:scale-105"}`}>
                    {partnerAppsToggling ? <Loader2 className="w-4 h-4 animate-spin" /> : partnerAppsOpen ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                    {partnerAppsOpen ? "Close Apps" : "Open Apps"}
                  </button>
                </div>
              </div>

              {partnerAppsLoading ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
              ) : partnerApps.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <Send className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No applications yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {partnerApps.map(app => {
                    const statusCfg = app.status === "approved"
                      ? { color: "text-green-400 bg-green-500/10 border-green-500/30", label: "Approved" }
                      : app.status === "rejected"
                      ? { color: "text-red-400 bg-red-500/10 border-red-500/30", label: "Rejected" }
                      : { color: "text-amber-400 bg-amber-500/10 border-amber-500/30", label: "Pending" };
                    return (
                      <div key={app.id} className="bg-card border border-border/40 rounded-2xl p-5 flex items-start justify-between gap-4">
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                            <Star className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <span className="text-white font-heading font-bold">{app.name}</span>
                              <span className={`text-xs font-heading font-bold px-2 py-0.5 rounded-full border ${statusCfg.color}`}>{statusCfg.label}</span>
                              <span className="text-xs font-heading text-muted-foreground">{app.platform}</span>
                            </div>
                            {app.discord && <p className="text-muted-foreground text-xs font-sans">Discord: {app.discord}</p>}
                            {app.subscriberCount && <p className="text-muted-foreground text-xs font-sans">{app.subscriberCount} subscribers</p>}
                            <p className="text-muted-foreground/60 text-xs font-sans mt-0.5">{new Date(app.submittedAt).toLocaleDateString()}</p>
                          </div>
                        </div>
                        <button onClick={() => { setSelectedPartnerApp(app); setPartnerAppStatus(app.status); setPartnerAppNotes(app.adminNotes || ""); }}
                          className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/40 text-xs text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider transition-all">
                          <Eye className="w-3.5 h-3.5" /> Review
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Review modal */}
              <AnimatePresence>
                {selectedPartnerApp && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
                    onClick={e => { if (e.target === e.currentTarget) setSelectedPartnerApp(null); }}>
                    <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                      className="bg-card border border-border/40 rounded-2xl p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="font-display font-bold text-white text-lg">{selectedPartnerApp.name}</h3>
                          <p className="text-muted-foreground text-sm">{selectedPartnerApp.platform} • {selectedPartnerApp.subscriberCount}</p>
                        </div>
                        <button onClick={() => setSelectedPartnerApp(null)} className="p-2 rounded-xl text-muted-foreground hover:text-white hover:bg-white/5 transition-colors"><X className="w-4 h-4" /></button>
                      </div>
                      <ApplicantProfileCard ign={selectedPartnerApp.name} discord={selectedPartnerApp.discord} getRoleGradient={getRoleGradient} token={token} />
                      <div className="space-y-3 mb-5">
                        {selectedPartnerApp.channelUrl && (
                          <div><p className="text-xs font-heading uppercase tracking-wider text-muted-foreground mb-1">Channel URL</p>
                            <a href={selectedPartnerApp.channelUrl} target="_blank" rel="noopener noreferrer" className="text-primary text-sm font-sans underline break-all">{selectedPartnerApp.channelUrl}</a></div>
                        )}
                        {selectedPartnerApp.discord && (
                          <div><p className="text-xs font-heading uppercase tracking-wider text-muted-foreground mb-1">Discord</p>
                            <p className="text-white text-sm font-sans">{selectedPartnerApp.discord}</p></div>
                        )}
                        {selectedPartnerApp.contentType && (
                          <div><p className="text-xs font-heading uppercase tracking-wider text-muted-foreground mb-1">Content Type</p>
                            <p className="text-white text-sm font-sans">{selectedPartnerApp.contentType}</p></div>
                        )}
                        <div><p className="text-xs font-heading uppercase tracking-wider text-muted-foreground mb-1">Why Partner?</p>
                          <p className="text-white text-sm font-sans whitespace-pre-wrap">{selectedPartnerApp.whyPartner}</p></div>
                        {selectedPartnerApp.additionalInfo && (
                          <div><p className="text-xs font-heading uppercase tracking-wider text-muted-foreground mb-1">Additional Info</p>
                            <p className="text-white text-sm font-sans whitespace-pre-wrap">{selectedPartnerApp.additionalInfo}</p></div>
                        )}
                        {selectedPartnerApp.customAnswers && (() => {
                          const answers = typeof selectedPartnerApp.customAnswers === "string" ? JSON.parse(selectedPartnerApp.customAnswers || "{}") : selectedPartnerApp.customAnswers;
                          const entries = Object.entries(answers as Record<string, string>).filter(([, v]) => v?.trim());
                          if (entries.length === 0) return null;
                          return (
                            <div className="space-y-3 pt-2">
                              <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1">Additional Questions & Answers</p>
                              {entries.map(([k, v]) => {
                                const qTitle = resolveQuestionLabel(k, partnerFormConfig);
                                return (
                                  <div key={k} className="bg-background/60 border border-border/40 rounded-xl p-3.5 space-y-1">
                                    <p className="text-xs font-heading font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
                                      <span>{qTitle}</span>
                                    </p>
                                    <p className="text-white font-sans text-sm whitespace-pre-wrap leading-relaxed pl-3">{v}</p>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                      <div className="space-y-3">
                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1.5">Status</label>
                          <select value={partnerAppStatus} onChange={e => setPartnerAppStatus(e.target.value)}
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                            <option value="pending">Pending</option>
                            <option value="approved">Approved</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-heading uppercase tracking-wider text-muted-foreground block mb-1">Review Note</label>
                          <p className="text-[11px] text-muted-foreground/60 font-sans mb-1.5">This note will be shown to the applicant when they check their status</p>
                          <textarea value={partnerAppNotes} onChange={e => setPartnerAppNotes(e.target.value)} rows={3}
                            placeholder="Optional note visible to the applicant..."
                            className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                        </div>
                        <button onClick={() => updatePartnerApp(selectedPartnerApp.id, partnerAppStatus, partnerAppNotes)} disabled={appealSaving}
                          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary/20 border border-primary/40 text-primary hover:bg-primary/30 transition-all disabled:opacity-60">
                          {appealSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                          Save Review
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ── Rules & Information Management ───────────────── */}
          {activeTab === "rules" && hasTabAccess("rules") && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Rules & Informations</h1>
                  <p className="text-muted-foreground text-sm font-sans">Manage server rules, staff information boxes, requirements, and general server info cards</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {!canManageRules && (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-heading font-bold text-sky-400 bg-sky-500/10 border border-sky-500/30">
                      <Shield className="w-3.5 h-3.5" /> Read-Only Staff Access
                    </div>
                  )}
                  {canManageRules && (
                    <>
                      <button onClick={() => openSectionModal("create")}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-xs border border-primary/40 text-primary hover:bg-primary/10 transition-all">
                        <Plus className="w-3.5 h-3.5" /> Target Section
                      </button>
                      {rulesActiveSubTab === "rules" ? (
                        <>
                          <button onClick={() => openInfoCardForm(undefined, "rules")}
                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-xs border border-primary/40 text-primary hover:bg-primary/10 transition-all">
                            <Plus className="w-3.5 h-3.5" /> Notice Box
                          </button>
                          <button onClick={() => openRuleForm()}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]">
                            <Plus className="w-4 h-4" /> Add Rule
                          </button>
                        </>
                      ) : rulesActiveSubTab === "staff-info" ? (
                        <button onClick={() => openInfoCardForm(undefined, "staff-info")}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]">
                          <Plus className="w-4 h-4" /> Add Staff Info Box
                        </button>
                      ) : rulesActiveSubTab === "general" ? (
                        <button onClick={() => openInfoCardForm(undefined, "general")}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]">
                          <Plus className="w-4 h-4" /> Add General Info Box
                        </button>
                      ) : (
                        <button onClick={() => openInfoCardForm(undefined, rulesActiveSubTab)}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]">
                          <Plus className="w-4 h-4" /> Add Content Box
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Sub-tab Pills (Dynamic Target Sections) */}
              <div className="flex items-center gap-2 border-b border-border/40 pb-4 flex-wrap">
                {targetSections.map((sec) => {
                  const isActive = rulesActiveSubTab === sec.id;
                  const count = sec.id === "rules"
                    ? rulesList.length + infoCards.filter(c => c.section === "rules").length
                    : infoCards.filter(c => c.section === sec.id).length;
                  return (
                    <button
                      key={sec.id}
                      onClick={() => setRulesActiveSubTab(sec.id)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl font-heading font-bold text-xs uppercase tracking-wider transition-all ${
                        isActive
                          ? "bg-primary text-white shadow-lg shadow-primary/25 border border-primary scale-[1.01]"
                          : "bg-card border border-border/40 text-muted-foreground hover:text-white hover:bg-white/5"
                      }`}
                    >
                      {getCardIcon(sec.icon, "w-3.5 h-3.5")}
                      {sec.title} ({count})
                    </button>
                  );
                })}
                {canManageRules && (
                  <button
                    onClick={() => openSectionModal("create")}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-heading font-bold text-xs uppercase tracking-wider border border-dashed border-primary/40 text-primary hover:bg-primary/10 hover:border-primary transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Section
                  </button>
                )}
              </div>

              {/* ── Sub-tab 1: SERVER RULES ── */}
              {rulesActiveSubTab === "rules" && (
                <div className="space-y-6">
                  {/* Notice Boxes on Rules Page */}
                  {infoCards.filter(c => c.section === "rules").length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xs font-heading font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" /> Server Rules Notice & Guidance Boxes
                        </h2>
                        <span className="text-[11px] text-muted-foreground font-sans">Appears prominently at top of Server Rules</span>
                      </div>
                      <div className="space-y-2">
                        {infoCards.filter(c => c.section === "rules").sort((a,b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((card, idx, arr) => (
                          <div key={card.id} className={`bg-card border rounded-xl p-4 flex items-start gap-3.5 ${card.active ? "border-amber-500/30 bg-amber-500/[0.03]" : "border-border/20 opacity-50"}`}>
                            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0 mt-0.5 text-amber-400">
                              {getCardIcon(card.icon, "w-4 h-4")}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className="text-xs font-heading font-bold text-amber-400 uppercase tracking-wider">{card.category || "Notice"}</span>
                                <span className="text-sm font-display font-bold text-white">{card.title}</span>
                                {!card.active && <span className="text-[11px] px-1.5 py-0.5 rounded bg-white/5 text-muted-foreground font-sans">(hidden)</span>}
                              </div>
                              {card.subtitle && <p className="text-xs text-muted-foreground mb-1.5 font-sans">{card.subtitle}</p>}
                              <div className="mt-1">
                                <FormattedRuleText text={card.content} />
                              </div>
                            </div>
                            {canManageRules && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button onClick={() => moveInfoCardOrder(card, "up")} disabled={idx === 0}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-colors disabled:opacity-20" title="Move Up">
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => moveInfoCardOrder(card, "down")} disabled={idx === arr.length - 1}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-colors disabled:opacity-20" title="Move Down">
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => toggleInfoCardActive(card)} className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-400 hover:bg-amber-500/10 transition-colors" title={card.active ? "Hide" : "Show"}>
                                  {card.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                </button>
                                <button onClick={() => openInfoCardForm(card, "rules")} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Edit">
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {infoCardDeleteConfirm === card.id ? (
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => deleteInfoCard(card.id)} className="p-1.5 rounded-lg text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => setInfoCardDeleteConfirm(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-3.5 h-3.5" /></button>
                                  </div>
                                ) : (
                                  <button onClick={() => setInfoCardDeleteConfirm(card.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors" title="Delete">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Standard Rules List */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-heading font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5" /> Server Rule Clauses ({rulesList.length})
                      </h2>
                    </div>

                    {rulesLoading ? (
                      <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                    ) : rulesList.length === 0 ? (
                      <div className="bg-card border border-border/40 rounded-2xl p-12 text-center text-muted-foreground">No rules yet — click Add Rule</div>
                    ) : (
                      <div className="space-y-2">
                        {rulesList.map(rule => (
                          <div key={rule.id} className={`bg-card border rounded-xl p-4 flex items-start gap-3 ${rule.active ? "border-border/40" : "border-border/20 opacity-50"}`}>
                            <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                              <BookOpen className="w-3.5 h-3.5 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs font-heading font-bold text-primary uppercase tracking-wider">{rule.category}</span>
                                {!rule.active && <span className="text-xs text-muted-foreground font-sans">(hidden)</span>}
                              </div>
                              <div className="mt-1">
                                <FormattedRuleText text={rule.rule} />
                              </div>
                            </div>
                            {canManageRules && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button onClick={() => toggleRuleActive(rule)} className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-400 hover:bg-amber-500/10 transition-colors" title={rule.active ? "Hide" : "Show"}>
                                  {rule.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                </button>
                                <button onClick={() => openRuleForm(rule)} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {ruleDeleteConfirm === rule.id ? (
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => deleteRule(rule.id)} className="p-1.5 rounded-lg text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => setRuleDeleteConfirm(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-3.5 h-3.5" /></button>
                                  </div>
                                ) : (
                                  <button onClick={() => setRuleDeleteConfirm(rule.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ── Sub-tab 2: STAFF INFORMATION ── */}
              {rulesActiveSubTab === "staff-info" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-display font-bold text-white uppercase flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-primary" /> Staff Information Content Boxes
                      </h2>
                      <p className="text-xs text-muted-foreground font-sans">Manage requirements, staff responsibilities, guidelines, and application policies displayed on the Staff Information page.</p>
                    </div>
                  </div>

                  {infoCardsLoading ? (
                    <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                  ) : infoCards.filter(c => c.section === "staff-info").length === 0 ? (
                    <div className="bg-card border border-border/40 rounded-2xl p-12 text-center space-y-3">
                      <UserCheck className="w-10 h-10 text-muted-foreground mx-auto" />
                      <p className="text-muted-foreground font-heading text-sm">No staff information boxes found.</p>
                      <button onClick={() => openInfoCardForm(undefined, "staff-info")}
                        className="px-4 py-2 rounded-xl text-xs font-display font-bold uppercase tracking-wider bg-primary text-white hover:bg-primary/90 transition-colors">
                        Create First Staff Box
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {infoCards.filter(c => c.section === "staff-info").sort((a,b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((card, idx, arr) => (
                        <div key={card.id} className={`bg-card border rounded-xl p-5 transition-all ${card.active ? "border-border/40 shadow-sm" : "border-border/20 opacity-50"}`}>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3.5 flex-1 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5 text-primary">
                                {getCardIcon(card.icon, "w-4 h-4")}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                  {card.category && (
                                    <span className="text-[11px] font-heading font-bold text-primary uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 border border-primary/20">
                                      {card.category}
                                    </span>
                                  )}
                                  <h3 className="font-display font-bold text-white text-base tracking-wide">{card.title}</h3>
                                  {!card.active && (
                                    <span className="text-[11px] px-2 py-0.5 rounded bg-white/5 text-muted-foreground font-sans">
                                      (Hidden from website)
                                    </span>
                                  )}
                                </div>
                                {card.subtitle && (
                                  <p className="text-xs text-muted-foreground font-sans mb-3">{card.subtitle}</p>
                                )}
                                <div className="p-3.5 rounded-xl bg-background/50 border border-border/30">
                                  <FormattedRuleText text={card.content} />
                                </div>
                              </div>
                            </div>

                            {/* Action Buttons */}
                            {canManageRules && (
                              <div className="flex items-center gap-1 shrink-0 pt-1">
                                <button onClick={() => moveInfoCardOrder(card, "up")} disabled={idx === 0}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-colors disabled:opacity-20" title="Move Up">
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => moveInfoCardOrder(card, "down")} disabled={idx === arr.length - 1}
                                  className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-colors disabled:opacity-20" title="Move Down">
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => toggleInfoCardActive(card)} className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-400 hover:bg-amber-500/10 transition-colors" title={card.active ? "Hide" : "Show"}>
                                  {card.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                </button>
                                <button onClick={() => openInfoCardForm(card, "staff-info")} className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors" title="Edit Box">
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {infoCardDeleteConfirm === card.id ? (
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => deleteInfoCard(card.id)} className="p-1.5 rounded-lg text-red-400 bg-red-500/10 hover:bg-red-500/20 transition-colors"><Check className="w-3.5 h-3.5" /></button>
                                    <button onClick={() => setInfoCardDeleteConfirm(null)} className="p-1.5 rounded-lg text-muted-foreground hover:bg-white/5 transition-colors"><X className="w-3.5 h-3.5" /></button>
                                  </div>
                                ) : (
                                  <button onClick={() => setInfoCardDeleteConfirm(card.id)} className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors" title="Delete Box">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── Sub-tab 3: GENERAL INFO ── */}
              {rulesActiveSubTab === "general" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-base font-display font-bold text-white uppercase flex items-center gap-2">
                        <Info className="w-4 h-4 text-primary" /> General Server Information Cards
                      </h2>
                      <p className="text-xs text-muted-foreground font-sans">Manage server essentials, IP guidelines, connection advice, store notices, and general cards displayed on the General Info tab.</p>
                    </div>
                  </div>

                  {infoCardsLoading ? (
                    <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                  ) : infoCards.filter(c => c.section === "general").length === 0 ? (
                    <div className="bg-card border border-border/40 rounded-2xl p-12 text-center space-y-3">
                      <Info className="w-10 h-10 text-muted-foreground mx-auto" />
                      <p className="text-muted-foreground font-heading text-sm">No general information boxes found.</p>
                      {canManageRules && (
                        <button onClick={() => openInfoCardForm(undefined, "general")}
                          className="px-4 py-2 rounded-xl text-xs font-display font-bold uppercase tracking-wider bg-primary text-white hover:bg-primary/90 transition-colors">
                          Create First General Info Box
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {infoCards.filter(c => c.section === "general").sort((a,b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)).map((card, idx, arr) => (
                        <div key={card.id} className={`bg-card border rounded-xl p-5 flex flex-col justify-between ${card.active ? "border-border/40" : "border-border/20 opacity-50"}`}>
                          <div>
                            <div className="flex items-start justify-between gap-3 mb-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                                  {getCardIcon(card.icon, "w-4 h-4")}
                                </div>
                                <div>
                                  {card.category && (
                                    <span className="text-[10px] font-heading font-bold uppercase tracking-wider text-primary">
                                      {card.category}
                                    </span>
                                  )}
                                  <h3 className="font-display font-bold text-white text-base leading-tight">{card.title}</h3>
                                </div>
                              </div>
                              {canManageRules && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button onClick={() => moveInfoCardOrder(card, "up")} disabled={idx === 0}
                                    className="p-1 rounded text-muted-foreground hover:text-white disabled:opacity-20" title="Move Up">
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button onClick={() => moveInfoCardOrder(card, "down")} disabled={idx === arr.length - 1}
                                    className="p-1 rounded text-muted-foreground hover:text-white disabled:opacity-20" title="Move Down">
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button onClick={() => toggleInfoCardActive(card)} className="p-1 rounded text-muted-foreground hover:text-amber-400" title={card.active ? "Hide" : "Show"}>
                                    {card.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                  </button>
                                  <button onClick={() => openInfoCardForm(card, "general")} className="p-1 rounded text-muted-foreground hover:text-primary" title="Edit">
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>
                                  {infoCardDeleteConfirm === card.id ? (
                                    <div className="flex items-center gap-1">
                                      <button onClick={() => deleteInfoCard(card.id)} className="p-1 rounded text-red-400 bg-red-500/10 hover:bg-red-500/20"><Check className="w-3 h-3" /></button>
                                      <button onClick={() => setInfoCardDeleteConfirm(null)} className="p-1 rounded text-muted-foreground hover:bg-white/5"><X className="w-3 h-3" /></button>
                                    </div>
                                  ) : (
                                    <button onClick={() => setInfoCardDeleteConfirm(card.id)} className="p-1 rounded text-muted-foreground hover:text-red-400" title="Delete">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                            {card.subtitle && <p className="text-xs text-muted-foreground font-sans mb-2.5">{card.subtitle}</p>}
                            <div className="p-3 rounded-lg bg-background/50 border border-border/30 text-xs">
                              <FormattedRuleText text={card.content} />
                            </div>
                          </div>
                          {!card.active && (
                            <div className="mt-3 text-[10px] text-muted-foreground font-sans italic">
                              * Currently hidden from public website
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ── Sub-tab: CUSTOM TARGET SECTIONS ── */}
              {rulesActiveSubTab !== "rules" && rulesActiveSubTab !== "staff-info" && rulesActiveSubTab !== "general" && (() => {
                const currentSec = targetSections.find(s => s.id === rulesActiveSubTab) || {
                  id: rulesActiveSubTab,
                  title: formatSectionTitle(rulesActiveSubTab),
                  icon: "Info",
                  subtitle: "",
                  isDefault: false
                };
                const secCards = infoCards.filter(c => c.section === rulesActiveSubTab).sort((a,b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
                return (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card border border-border/40 rounded-xl p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                          {getCardIcon(currentSec.icon, "w-5 h-5")}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-base font-display font-bold text-white uppercase">{currentSec.title}</h2>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-muted-foreground border border-border/30">
                              section: {currentSec.id}
                            </span>
                          </div>
                          {currentSec.subtitle && <p className="text-xs text-muted-foreground font-sans mt-0.5">{currentSec.subtitle}</p>}
                        </div>
                      </div>
                      {canManageRules && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            onClick={() => openInfoCardForm(undefined, currentSec.id)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-heading font-bold text-white bg-primary hover:bg-primary/90 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" /> Add Box
                          </button>
                          <button
                            onClick={() => openSectionModal("edit", currentSec)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-heading font-bold text-muted-foreground hover:text-white bg-white/5 hover:bg-white/10 border border-border/40 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit Section
                          </button>
                          {sectionDeleteConfirm === currentSec.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                onClick={() => handleDeleteSection(currentSec.id)}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-heading font-bold text-white bg-red-600 hover:bg-red-700 transition-colors"
                              >
                                <Check className="w-3.5 h-3.5" /> Confirm Delete
                              </button>
                              <button
                                onClick={() => setSectionDeleteConfirm(null)}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-white bg-white/5 transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setSectionDeleteConfirm(currentSec.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-heading font-bold text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {infoCardsLoading ? (
                      <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                    ) : secCards.length === 0 ? (
                      <div className="bg-card border border-border/40 rounded-2xl p-12 text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-muted-foreground mx-auto">
                          {getCardIcon(currentSec.icon, "w-6 h-6")}
                        </div>
                        <p className="text-muted-foreground font-heading text-sm">No content boxes found in this section.</p>
                        {canManageRules && (
                          <button onClick={() => openInfoCardForm(undefined, currentSec.id)}
                            className="px-4 py-2 rounded-xl text-xs font-display font-bold uppercase tracking-wider bg-primary text-white hover:bg-primary/90 transition-colors">
                            Create First Box in {currentSec.title}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {secCards.map((card, idx, arr) => (
                          <div key={card.id} className={`bg-card border rounded-xl p-5 flex flex-col justify-between ${card.active ? "border-border/40" : "border-border/20 opacity-50"}`}>
                            <div>
                              <div className="flex items-start justify-between gap-3 mb-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                                    {getCardIcon(card.icon, "w-4 h-4")}
                                  </div>
                                  <div>
                                    {card.category && (
                                      <span className="text-[10px] font-heading font-bold uppercase tracking-wider text-primary">
                                        {card.category}
                                      </span>
                                    )}
                                    <h3 className="font-display font-bold text-white text-base leading-tight">{card.title}</h3>
                                  </div>
                                </div>
                                {canManageRules && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button onClick={() => moveInfoCardOrder(card, "up")} disabled={idx === 0}
                                      className="p-1 rounded text-muted-foreground hover:text-white disabled:opacity-20" title="Move Up">
                                      <ArrowUp className="w-3 h-3" />
                                    </button>
                                    <button onClick={() => moveInfoCardOrder(card, "down")} disabled={idx === arr.length - 1}
                                      className="p-1 rounded text-muted-foreground hover:text-white disabled:opacity-20" title="Move Down">
                                      <ArrowDown className="w-3 h-3" />
                                    </button>
                                    <button onClick={() => toggleInfoCardActive(card)} className="p-1 rounded text-muted-foreground hover:text-amber-400" title={card.active ? "Hide" : "Show"}>
                                      {card.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                    </button>
                                    <button onClick={() => openInfoCardForm(card, currentSec.id)} className="p-1 rounded text-muted-foreground hover:text-primary" title="Edit">
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    {infoCardDeleteConfirm === card.id ? (
                                      <div className="flex items-center gap-1">
                                        <button onClick={() => deleteInfoCard(card.id)} className="p-1 rounded text-red-400 bg-red-500/10 hover:bg-red-500/20"><Check className="w-3 h-3" /></button>
                                        <button onClick={() => setInfoCardDeleteConfirm(null)} className="p-1 rounded text-muted-foreground hover:bg-white/5"><X className="w-3 h-3" /></button>
                                      </div>
                                    ) : (
                                      <button onClick={() => setInfoCardDeleteConfirm(card.id)} className="p-1 rounded text-muted-foreground hover:text-red-400" title="Delete">
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                              {card.subtitle && <p className="text-xs text-muted-foreground font-sans mb-2.5">{card.subtitle}</p>}
                              <div className="p-3 rounded-lg bg-background/50 border border-border/30 text-xs">
                                <FormattedRuleText text={card.content} />
                              </div>
                            </div>
                            {!card.active && (
                              <div className="mt-3 text-[10px] text-muted-foreground font-sans italic">
                                * Currently hidden from public website
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ── Global Permissions Matrix Tab ──────────────── */}
          {activeTab === "permissions" && hasTabAccess("permissions") && (
            <div className="space-y-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Global Role Permissions</h1>
                  <p className="text-muted-foreground text-sm font-sans">Configure base permission matrix for each role across the server</p>
                </div>
                <button
                  onClick={saveRoleColors}
                  disabled={roleColorsSaving}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white shadow-[0_0_15px_hsl(var(--primary)_/_0.3)] hover:scale-105 transition-all disabled:opacity-60"
                >
                  {roleColorsSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save All Role Permissions
                </button>
              </div>

              {colorSuccess && (
                <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-sans flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" /> {colorSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6">
                {/* Role Selection Column */}
                <div className="bg-card border border-border/40 rounded-2xl p-4 space-y-2">
                  <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-muted-foreground px-2 mb-3">Select Role</h3>
                  <div className="space-y-1 max-h-[500px] overflow-y-auto pr-1">
                    {activeAllRoles.map(roleName => {
                      const isSelected = selectedRoleForPerms.toLowerCase() === roleName.toLowerCase();
                      const g = roleGradientFor(roleName);
                      const roleConfig = resolveRoleColorEntry(roleName, roleColorsDraft, roleColors, serverRoleColors);
                      const permList = roleConfig?.permissions || DEFAULT_ROLE_BASE_PERMISSIONS[roleName] || DEFAULT_ROLE_BASE_PERMISSIONS[roleName.toLowerCase()] || [];
                      const isFull = permList.includes("*");
                      return (
                        <button
                          key={roleName}
                          onClick={() => {
                            setSelectedRoleForPerms(roleName);
                            setRoleBasePermsDraft([...permList]);
                          }}
                          className={`w-full flex items-center justify-between p-3 rounded-xl text-left border transition-all ${isSelected ? "border-primary bg-primary/10 shadow-sm" : "border-border/20 bg-background/40 hover:bg-background/80"}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-3 h-3 rounded-full shrink-0" style={{ background: `linear-gradient(135deg, ${g.start}, ${g.end})` }} />
                            <span className="font-heading font-bold text-white text-xs truncate">{roleName}</span>
                          </div>
                          <span className="text-[10px] font-heading font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-muted-foreground">
                            {isFull ? "Full Access" : `${permList.length} perms`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Permission Matrix Grid for Selected Role */}
                <div className="bg-card border border-border/40 rounded-2xl p-6 space-y-6">
                  <div className="flex items-center justify-between pb-4 border-b border-border/30 flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-4 h-4 rounded-full" style={{ background: `linear-gradient(135deg, ${roleGradientFor(selectedRoleForPerms).start}, ${roleGradientFor(selectedRoleForPerms).end})` }} />
                      <div>
                        <h2 className="font-display font-black text-white text-xl uppercase">{selectedRoleForPerms} Base Permissions</h2>
                        <p className="text-xs text-muted-foreground font-sans">Set default access rights for members assigned the {selectedRoleForPerms} role</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const allKeys = PERMISSION_DEFINITIONS.map(p => p.key);
                          setRoleBasePermsDraft(allKeys);
                          updateRolePermissionsInDraft(selectedRoleForPerms, allKeys);
                        }}
                        className="text-xs font-heading uppercase px-3 py-1.5 rounded-lg border border-primary/40 text-primary hover:bg-primary/10 transition-colors"
                      >
                        Allow All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRoleBasePermsDraft([]);
                          updateRolePermissionsInDraft(selectedRoleForPerms, []);
                        }}
                        className="text-xs font-heading uppercase px-3 py-1.5 rounded-lg border border-border/50 text-muted-foreground hover:text-white transition-colors"
                      >
                        Deny All
                      </button>
                    </div>
                  </div>

                  {["apex", "administrator", "owner", "co-owner"].includes(selectedRoleForPerms.toLowerCase()) ? (
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-sans flex items-center gap-3">
                      <Crown className="w-5 h-5 shrink-0" />
                      <span>This executive role has full administrative access (<strong>*</strong>) across all tabs and features by default.</span>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {(["Applications & Appeals", "Community & Content", "Administration & Management"] as const).map(catName => (
                        <div key={catName} className="space-y-3">
                          <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-primary flex items-center gap-2">
                            <Shield className="w-3.5 h-3.5" /> {catName}
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {PERMISSION_DEFINITIONS.filter(p => p.category === catName).map(p => {
                              const isAllowed = roleBasePermsDraft.includes("*") || roleBasePermsDraft.includes(p.key);
                              return (
                                <div
                                  key={p.key}
                                  onClick={() => {
                                    const nextPerms = isAllowed
                                      ? roleBasePermsDraft.filter(k => k !== p.key && k !== "*")
                                      : [...roleBasePermsDraft.filter(k => k !== "*"), p.key];
                                    setRoleBasePermsDraft(nextPerms);
                                    updateRolePermissionsInDraft(selectedRoleForPerms, nextPerms);
                                  }}
                                  className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-start justify-between gap-3 ${isAllowed ? "border-primary/50 bg-primary/10 shadow-sm" : "border-border/30 bg-background/40 hover:bg-background"}`}
                                >
                                  <div>
                                    <div className="text-xs font-heading font-bold text-white mb-0.5">{p.label}</div>
                                    <div className="text-[11px] text-muted-foreground font-sans leading-snug">{p.desc}</div>
                                  </div>
                                  <div className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${isAllowed ? "bg-primary" : "bg-muted-foreground/30"}`}>
                                    <div className={`w-4 h-4 rounded-full bg-white transition-transform ${isAllowed ? "translate-x-4" : "translate-x-0"}`} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === "tier-tests" && hasTabAccess("tier-tests") && token && (
            <TierTestsSection token={token} />
          )}

          {/* ── Audit Logs ──────────────────────────────────── */}
          {activeTab === "logs" && isExecutive && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h1 className="font-display font-black text-white text-2xl uppercase">Audit Logs</h1>
                  <p className="text-muted-foreground text-sm font-sans">Administrative action history — visible to executive roles only</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <select value={auditFilter} onChange={e => { setAuditFilter(e.target.value); fetchAuditLogs(1, e.target.value); }}
                    className="bg-background border border-border/50 rounded-xl px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                    <option value="">All Actions</option>
                    <option value="deletions">All Deletions</option>
                    <option value="edits">All Edits & Updates</option>
                    <option value="creates">All New Additions</option>
                    <option value="permissions">Roles & Permissions</option>
                    <option value="applications">Applications & Appeals</option>
                    <option value="tier_test">Tier Tests</option>
                    <option value="player_suspend">Player Suspend</option>
                    <option value="player_unsuspend">Player Unsuspend</option>
                    <option value="player_role">Player Role Change</option>
                    <option value="chat_delete">Chat Delete</option>
                    <option value="settings_update">Settings Update</option>
                    <option value="admin_update">Admin User Updates</option>
                  </select>
                  <button onClick={() => fetchAuditLogs(auditPage, auditFilter)} disabled={auditLoading}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary font-heading font-bold text-sm hover:bg-primary/20 transition-colors disabled:opacity-50">
                    {auditLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    Refresh
                  </button>
                  <div className="flex items-center gap-1.5 pl-2 border-l border-border/40">
                    <button
                      onClick={() => exportDataToCSV("audit_logs_export", auditLogs)}
                      title="Export Audit Logs to CSV"
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-heading font-bold uppercase tracking-wider transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
                    </button>
                    <button
                      onClick={() => exportDataToJSON("audit_logs_export", auditLogs)}
                      title="Export Audit Logs to JSON"
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 text-xs font-heading font-bold uppercase tracking-wider transition-colors"
                    >
                      <FileCode className="w-3.5 h-3.5" /> JSON
                    </button>
                  </div>
                </div>
              </div>

              {auditLoading ? (
                <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
              ) : auditLogs.length === 0 ? (
                <div className="bg-card border border-border/40 rounded-2xl p-12 text-center">
                  <ScrollText className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <p className="text-muted-foreground font-heading font-semibold uppercase tracking-wider text-sm">No audit log entries yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map(log => {
                    const isDel = /delete|suspend|reject/.test(log.action);
                    const isGood = /unsuspend|accept|approv/.test(log.action);
                    const isSys = /settings|role|password|color/.test(log.action);
                    const severityColor = isDel
                      ? "border-red-500/30 bg-red-500/5"
                      : isGood
                      ? "border-green-500/30 bg-green-500/5"
                      : isSys
                      ? "border-violet-500/30 bg-violet-500/5"
                      : "border-border/40 bg-card";
                    const dotColor = isDel ? "bg-red-500" : isGood ? "bg-green-500" : isSys ? "bg-violet-500" : "bg-blue-400";
                    const isExpanded = auditExpandedId === log.id;
                    let parsedDetails: Record<string, unknown> | null = null;
                    if (log.details) {
                      try { parsedDetails = JSON.parse(log.details); } catch {}
                    }
                    const actorG = roleGradientFor(log.actorRole);
                    return (
                      <div key={log.id} className={`border rounded-xl overflow-hidden transition-all ${severityColor}`}>
                        <div className="flex items-start gap-3 p-4">
                          <div className={`w-2 h-2 rounded-full mt-2 shrink-0 ${dotColor}`} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-white font-heading font-bold text-sm uppercase tracking-wider">
                                  {log.action.replace(/_/g, " ")}
                                </span>
                                {log.target && (
                                  <span className="text-xs font-sans text-muted-foreground/80 truncate max-w-[200px]">→ {log.target}</span>
                                )}
                              </div>
                              <span className="text-[11px] text-muted-foreground/50 font-sans shrink-0">
                                {new Date(log.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 mt-1.5">
                              <span className="inline-block text-[11px] font-heading font-black text-white uppercase tracking-wider px-2 py-0.5 rounded-full"
                                style={{ background: `linear-gradient(135deg, ${actorG.start}, ${actorG.end})` }}>
                                {log.actorRole}
                              </span>
                              <span className="text-xs text-white/70 font-sans">{log.actor}</span>
                            </div>
                          </div>
                          {parsedDetails && (
                            <button onClick={() => setAuditExpandedId(isExpanded ? null : log.id)}
                              className="shrink-0 p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/10 transition-colors">
                              <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                            </button>
                          )}
                        </div>
                        {isExpanded && parsedDetails && (
                          <div className="border-t border-white/5 bg-black/20 px-4 py-3">
                            <pre className="text-[11px] font-mono text-muted-foreground whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
                              {JSON.stringify(parsedDetails, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Pagination */}
              <div className="flex items-center justify-between pt-2">
                <button onClick={() => fetchAuditLogs(auditPage - 1, auditFilter)} disabled={auditPage <= 1 || auditLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold text-sm transition-all disabled:opacity-30">
                  <ChevronLeft className="w-4 h-4" /> Previous
                </button>
                <span className="text-xs font-heading text-muted-foreground uppercase tracking-wider">Page {auditPage}</span>
                <button onClick={() => fetchAuditLogs(auditPage + 1, auditFilter)} disabled={!auditHasMore || auditLoading}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold text-sm transition-all disabled:opacity-30">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* Staff App Review Modal */}
      <AnimatePresence>
        {selectedApp && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setSelectedApp(null)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-xl bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6 space-y-5 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display font-bold text-white uppercase">Review Application</h2>
                  <button onClick={() => setSelectedApp(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>

                <ApplicantProfileCard ign={selectedApp.minecraftUsername} discord={selectedApp.discordUsername} getRoleGradient={getRoleGradient} token={token} />

                {/* Applicant Info Grid */}
                <div className="grid grid-cols-2 gap-3">
                  {(() => {
                    const rawA = typeof selectedApp.customAnswers === "string" ? JSON.parse(selectedApp.customAnswers || "{}") : selectedApp.customAnswers;
                    const tz = selectedApp.timezone || (rawA as Record<string, string>)?.timezone || "Not specified";
                    return [
                      ["Minecraft IGN", selectedApp.minecraftUsername],
                      ["Discord", selectedApp.discordUsername],
                      ["Age", selectedApp.age || "Not specified"],
                      ["Timezone", tz],
                      ["Hours/Week", selectedApp.hoursPerWeek || "Not specified"],
                      ["Submitted", new Date(selectedApp.submittedAt).toLocaleDateString()],
                    ];
                  })().map(([k, v]) => (
                    <div key={k} className="bg-background/60 rounded-xl p-3">
                      <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-0.5">{k}</p>
                      <p className="text-white font-sans text-sm font-semibold">{v}</p>
                    </div>
                  ))}
                </div>

                {/* Application Responses — numbered Q&A matching form order */}
                {(() => {
                  const rawA = typeof selectedApp.customAnswers === "string" ? JSON.parse(selectedApp.customAnswers || "{}") : (selectedApp.customAnswers ?? {});
                  const answers = rawA as Record<string, string>;

                  const orderedQAs: Array<{ question: string; answer: string }> = [];
                  const usedKeys = new Set<string>();

                  // First add core textarea fields in a logical order
                  const coreFields: Array<{ key: string; label: string }> = [
                    { key: "whyApply", label: formConfig?.fields?.find(f => f.id === "whyApply")?.label || "Why do you want to be staff?" },
                    { key: "experience", label: formConfig?.fields?.find(f => f.id === "experience")?.label || "Previous staff experience" },
                  ];
                  for (const { key, label } of coreFields) {
                    const val = (selectedApp as any)[key] || answers[key] || answers[label] || "";
                    if (val?.trim()) {
                      orderedQAs.push({ question: label, answer: val.trim() });
                      usedKeys.add(key);
                      usedKeys.add(label);
                    }
                  }

                  // Then add custom answers using formConfig order if available
                  if (formConfig?.fields) {
                    for (const field of formConfig.fields) {
                      if (["minecraftUsername","discordUsername","age","timezone","hoursPerWeek","whyApply","experience"].includes(field.id)) continue;
                      const val = answers[field.id] ?? answers[field.label] ?? "";
                      if (val?.trim() && !usedKeys.has(field.id) && !usedKeys.has(field.label)) {
                        orderedQAs.push({ question: field.label, answer: val.trim() });
                        usedKeys.add(field.id);
                        usedKeys.add(field.label);
                      }
                    }
                  }

                  // Finally add any remaining custom answer entries (legacy ID keys etc.)
                  for (const [k, v] of Object.entries(answers)) {
                    if (!usedKeys.has(k) && k !== "timezone" && v?.trim()) {
                      const qTitle = resolveQuestionLabel(k, formConfig);
                      orderedQAs.push({ question: qTitle, answer: v.trim() });
                    }
                  }

                  if (orderedQAs.length === 0) return null;
                  return (
                    <div>
                      <p className="text-xs font-heading text-muted-foreground uppercase tracking-wider mb-2">Application Responses</p>
                      <div className="space-y-3">
                        {orderedQAs.map(({ question, answer }, idx) => (
                          <div key={idx} className="bg-background/60 border border-border/40 rounded-xl overflow-hidden">
                            <div className="px-4 py-2.5 bg-primary/10 border-b border-border/30 flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[10px] font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                              <p className="text-xs font-heading font-bold text-white tracking-wide">{question}</p>
                            </div>
                            <div className="px-4 py-3">
                              <p className="text-white/90 font-sans text-sm whitespace-pre-wrap leading-relaxed">{answer}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Status</label>
                    <select value={appStatus} onChange={e => setAppStatus(e.target.value)}
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                      <option value="pending">Pending</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1">Review Note</label>
                    <p className="text-[11px] text-muted-foreground/60 font-sans mb-1.5">This note will be shown to the applicant when they check their status</p>
                    <textarea value={appNotes} onChange={e => setAppNotes(e.target.value)} rows={3}
                      placeholder="Optional note visible to the applicant..."
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                  </div>
                </div>

                <div className="flex gap-3">
                  <button onClick={() => setSelectedApp(null)}
                    className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Close</button>
                  <button onClick={() => updateApp(selectedApp.id, appStatus, appNotes)} disabled={appSaving}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                    {appSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Builder App Review Modal */}
      <AnimatePresence>
        {selectedBuilderApp && (
          <TeamAppReviewModal
            app={selectedBuilderApp}
            status={builderAppStatus}
            notes={builderAppNotes}
            saving={builderAppSaving}
            teamLabel="Builder"
            onStatus={setBuilderAppStatus}
            onNotes={setBuilderAppNotes}
            onClose={() => setSelectedBuilderApp(null)}
            onSave={() => updateBuilderApp(selectedBuilderApp.id, builderAppStatus, builderAppNotes)}
            formConfig={builderFormConfig}
            getRoleGradient={getRoleGradient}
            token={token}
          />
        )}
      </AnimatePresence>

      {/* Developer App Review Modal */}
      <AnimatePresence>
        {selectedDeveloperApp && (
          <TeamAppReviewModal
            app={selectedDeveloperApp}
            status={developerAppStatus}
            notes={developerAppNotes}
            saving={developerAppSaving}
            teamLabel="Developer"
            onStatus={setDeveloperAppStatus}
            onNotes={setDeveloperAppNotes}
            onClose={() => setSelectedDeveloperApp(null)}
            onSave={() => updateDeveloperApp(selectedDeveloperApp.id, developerAppStatus, developerAppNotes)}
            formConfig={developerFormConfig}
            getRoleGradient={getRoleGradient}
            token={token}
          />
        )}
      </AnimatePresence>

      {/* Ban Appeal Review Modal - rendered inline within the ban-appeals tab above */}

      {/* Rule Form Modal */}
      <AnimatePresence>
        {ruleFormOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setRuleFormOpen(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-xl bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-display font-bold text-white uppercase">{ruleEditingId ? "Edit Rule" : "Add Rule"}</h2>
                    <p className="text-xs text-muted-foreground font-sans">Supports Discord & Markdown formatting, bullet points, and multi-line paragraphs.</p>
                  </div>
                  <button onClick={() => setRuleFormOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={saveRule} className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Category</label>
                      <input required value={ruleForm.category} onChange={e => setRuleForm(f => ({ ...f, category: e.target.value }))}
                        placeholder="e.g. General, Chat, PvP, Economy..."
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Display Order</label>
                      <input type="number" value={ruleForm.displayOrder} onChange={e => setRuleForm(f => ({ ...f, displayOrder: parseInt(e.target.value) || 0 }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider">Rule Description & Rules</label>
                      {/* Formatting Helper Chips */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button type="button" onClick={() => setRuleForm(f => ({ ...f, rule: f.rule + "**bold text**" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          **Bold**
                        </button>
                        <button type="button" onClick={() => setRuleForm(f => ({ ...f, rule: f.rule + "*italic text*" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          *Italic*
                        </button>
                        <button type="button" onClick={() => setRuleForm(f => ({ ...f, rule: f.rule + "__underlined__" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          __Underline__
                        </button>
                        <button type="button" onClick={() => setRuleForm(f => ({ ...f, rule: f.rule + "`code`" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          `Code`
                        </button>
                        <button type="button" onClick={() => setRuleForm(f => ({ ...f, rule: f.rule + (f.rule.endsWith("\n") ? "" : "\n") + "• " }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          • Bullet
                        </button>
                      </div>
                    </div>

                    <textarea required value={ruleForm.rule} onChange={e => setRuleForm(f => ({ ...f, rule: e.target.value }))}
                      rows={5} placeholder="Describe the rule clearly with paragraphs, spacing, and bullet points..."
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-y whitespace-pre-wrap leading-relaxed" />
                  </div>

                  {/* Live Formatted Preview Box */}
                  {ruleForm.rule.trim() && (
                    <div className="p-3.5 rounded-xl bg-background/80 border border-primary/20 space-y-1.5">
                      <div className="text-[10px] font-heading font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5" /> Live Website Preview
                      </div>
                      <div className="text-sm font-sans pl-1">
                        <FormattedRuleText text={ruleForm.rule} />
                      </div>
                    </div>
                  )}

                  {ruleError && <p className="text-red-400 text-sm font-sans">{ruleError}</p>}
                  <div className="flex gap-3 pt-1">
                    <button type="button" onClick={() => setRuleFormOpen(false)}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Cancel</button>
                    <button type="submit" disabled={ruleSaving}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                      {ruleSaving ? "Saving..." : ruleEditingId ? "Update Rule" : "Add Rule"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Info Card Create/Edit Modal */}
      <AnimatePresence>
        {infoCardModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setInfoCardModalOpen(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-2xl bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-display font-bold text-white uppercase">{infoCardEditingId ? "Edit Content Box" : "Create Content Box"}</h2>
                    <p className="text-xs text-muted-foreground font-sans">Customize dynamic info cards & notices with rich markdown formatting and live preview.</p>
                  </div>
                  <button onClick={() => setInfoCardModalOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>

                <form onSubmit={saveInfoCard} className="space-y-4">
                  {/* Section Target Selector */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider">Target Section *</label>
                      <button
                        type="button"
                        onClick={() => setIsCreatingNewSectionInline(v => !v)}
                        className="text-xs font-heading font-bold text-primary hover:text-accent flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isCreatingNewSectionInline ? "Close Creator" : "Create New Section"}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {targetSections.map((sec) => {
                        const isSelected = infoCardForm.section === sec.id;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => {
                              setInfoCardForm(f => ({ ...f, section: sec.id }));
                              setIsCreatingNewSectionInline(false);
                            }}
                            className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-heading font-bold uppercase transition-all truncate ${
                              isSelected
                                ? "bg-primary text-white border border-primary shadow-sm shadow-primary/20 scale-[1.01]"
                                : "bg-background border border-border/40 text-muted-foreground hover:text-white hover:border-border"
                            }`}
                            title={sec.title}
                          >
                            {getCardIcon(sec.icon, "w-3.5 h-3.5 shrink-0")}
                            <span className="truncate">{sec.title}</span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingNewSectionInline(true);
                          setInlineSectionForm({
                            title: "",
                            id: "",
                            icon: "Shield",
                            subtitle: "",
                          });
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-heading font-bold uppercase transition-all border border-dashed ${
                          isCreatingNewSectionInline
                            ? "bg-accent/15 border-accent text-accent"
                            : "bg-background/50 border-primary/40 text-primary hover:bg-primary/10 hover:border-primary"
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" /> New Section
                      </button>
                    </div>

                    {/* Inline Quick Section Creator */}
                    <AnimatePresence>
                      {isCreatingNewSectionInline && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden mt-3"
                        >
                          <div className="p-3.5 rounded-xl bg-background/90 border border-primary/30 space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-display font-bold text-white uppercase flex items-center gap-1.5">
                                <Plus className="w-3.5 h-3.5 text-primary" /> Create Target Section
                              </span>
                              <span className="text-[11px] text-muted-foreground font-sans">
                                Will be added to sections list & selected
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-heading text-muted-foreground uppercase mb-1">Section Title *</label>
                                <input
                                  type="text"
                                  value={inlineSectionForm.title}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setInlineSectionForm(prev => ({
                                      ...prev,
                                      title: val,
                                      id: slugifySectionId(val),
                                    }));
                                  }}
                                  placeholder="e.g. Tier Rules, Store FAQ"
                                  className="w-full bg-card border border-border/50 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] font-heading text-muted-foreground uppercase mb-1">Section Slug / ID *</label>
                                <input
                                  type="text"
                                  value={inlineSectionForm.id}
                                  onChange={e => setInlineSectionForm(prev => ({ ...prev, id: slugifySectionId(e.target.value) }))}
                                  placeholder="e.g. tier-rules"
                                  className="w-full bg-card border border-border/50 rounded-lg px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-primary"
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-heading text-muted-foreground uppercase mb-1">Icon</label>
                                <select
                                  value={inlineSectionForm.icon}
                                  onChange={e => setInlineSectionForm(prev => ({ ...prev, icon: e.target.value }))}
                                  className="w-full bg-card border border-border/50 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-primary"
                                >
                                  {AVAILABLE_SECTION_ICONS.map(ic => (
                                    <option key={ic.value} value={ic.value}>{ic.label}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-heading text-muted-foreground uppercase mb-1">Subtitle / Note (Optional)</label>
                                <input
                                  type="text"
                                  value={inlineSectionForm.subtitle}
                                  onChange={e => setInlineSectionForm(prev => ({ ...prev, subtitle: e.target.value }))}
                                  placeholder="e.g. Guidelines & requirements"
                                  className="w-full bg-card border border-border/50 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary"
                                />
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setIsCreatingNewSectionInline(false)}
                                className="px-3 py-1 rounded-lg text-xs font-heading font-bold text-muted-foreground hover:text-white"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={!inlineSectionForm.title.trim() || !inlineSectionForm.id.trim()}
                                onClick={async () => {
                                  const title = inlineSectionForm.title.trim();
                                  const id = inlineSectionForm.id.trim() || slugifySectionId(title);
                                  if (!title || !id) return;
                                  const newSec: TargetSection = {
                                    id,
                                    title,
                                    subtitle: inlineSectionForm.subtitle.trim(),
                                    icon: inlineSectionForm.icon || "Info",
                                    isDefault: false,
                                    displayOrder: targetSections.length + 1,
                                  };
                                  await handleSaveSection(newSec);
                                  setInfoCardForm(f => ({ ...f, section: id }));
                                  setIsCreatingNewSectionInline(false);
                                  setInlineSectionForm({ title: "", id: "", icon: "Shield", subtitle: "" });
                                }}
                                className="px-3.5 py-1.5 rounded-lg text-xs font-display font-bold uppercase bg-gradient-to-r from-primary to-accent text-white hover:scale-105 transition-all disabled:opacity-50"
                              >
                                Create & Select Section
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Title and Category Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Card Title *</label>
                      <input required value={infoCardForm.title} onChange={e => setInfoCardForm(f => ({ ...f, title: e.target.value }))}
                        placeholder="e.g. Staff Hierarchy & Expectations"
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Badge / Category</label>
                      <input value={infoCardForm.category} onChange={e => setInfoCardForm(f => ({ ...f, category: e.target.value }))}
                        placeholder="e.g. Requirements, Notice"
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>

                  {/* Subtitle and Icon Picker Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Subtitle (Optional)</label>
                      <input value={infoCardForm.subtitle} onChange={e => setInfoCardForm(f => ({ ...f, subtitle: e.target.value }))}
                        placeholder="e.g. Please read before applying or opening a ticket"
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Icon</label>
                      <select value={infoCardForm.icon} onChange={e => setInfoCardForm(f => ({ ...f, icon: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-3 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                        <option value="Info">Info (Standard)</option>
                        <option value="UserCheck">UserCheck (Staff)</option>
                        <option value="Shield">Shield (Rules)</option>
                        <option value="AlertTriangle">Alert / Warning</option>
                        <option value="Star">Star (Highlight)</option>
                        <option value="Sparkles">Sparkles (Special)</option>
                        <option value="BookOpen">Book (Guides)</option>
                        <option value="CheckCircle2">Checkmark</option>
                        <option value="Heart">Heart (Community)</option>
                        <option value="Award">Award / Trophy</option>
                        <option value="Flame">Flame (Hot/PVP)</option>
                        <option value="Clock">Clock / Time</option>
                        <option value="Swords">Swords (Combat)</option>
                        <option value="HelpCircle">Help / FAQ</option>
                        <option value="FileText">File / Document</option>
                      </select>
                    </div>
                  </div>

                  {/* Content Area with Markdown Helper Buttons */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider">Content & Description *</label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button type="button" onClick={() => setInfoCardForm(f => ({ ...f, content: f.content + "**bold text**" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          **Bold**
                        </button>
                        <button type="button" onClick={() => setInfoCardForm(f => ({ ...f, content: f.content + "*italic text*" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          *Italic*
                        </button>
                        <button type="button" onClick={() => setInfoCardForm(f => ({ ...f, content: f.content + "__underlined__" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          __Underline__
                        </button>
                        <button type="button" onClick={() => setInfoCardForm(f => ({ ...f, content: f.content + "`code`" }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          `Code`
                        </button>
                        <button type="button" onClick={() => setInfoCardForm(f => ({ ...f, content: f.content + (f.content.endsWith("\n") ? "" : "\n") + "• " }))}
                          className="px-2 py-0.5 rounded text-[11px] font-mono bg-white/5 hover:bg-white/10 text-muted-foreground hover:text-white border border-border/40 transition-colors">
                          • Bullet
                        </button>
                      </div>
                    </div>

                    <textarea required value={infoCardForm.content} onChange={e => setInfoCardForm(f => ({ ...f, content: e.target.value }))}
                      rows={6} placeholder="Enter your card text, bullet points, policies, links, or guidelines..."
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-y whitespace-pre-wrap leading-relaxed" />
                  </div>

                  {/* Live Website Preview */}
                  {infoCardForm.content.trim() && (
                    <div className="p-3.5 rounded-xl bg-background/80 border border-primary/20 space-y-2">
                      <div className="text-[10px] font-heading font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                        <Eye className="w-3.5 h-3.5" /> Live Website Preview
                      </div>
                      <div className="p-3 rounded-lg bg-card border border-border/30">
                        <div className="flex items-center gap-2 mb-1.5">
                          {infoCardForm.category && (
                            <span className="text-[10px] font-heading font-bold uppercase tracking-wider text-primary px-1.5 py-0.5 rounded bg-primary/10">
                              {infoCardForm.category}
                            </span>
                          )}
                          <span className="text-sm font-display font-bold text-white">{infoCardForm.title || "Untitled Card"}</span>
                        </div>
                        {infoCardForm.subtitle && <p className="text-xs text-muted-foreground font-sans mb-2">{infoCardForm.subtitle}</p>}
                        <div className="text-sm font-sans pl-1">
                          <FormattedRuleText text={infoCardForm.content} />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Order & Active Status Row */}
                  <div className="flex items-center justify-between gap-4 pt-1 flex-wrap">
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-heading text-muted-foreground uppercase tracking-wider">Display Order</label>
                      <input type="number" value={infoCardForm.displayOrder} onChange={e => setInfoCardForm(f => ({ ...f, displayOrder: parseInt(e.target.value) || 0 }))}
                        className="w-20 bg-background border border-border/50 rounded-xl px-3 py-1.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input type="checkbox" checked={infoCardForm.active} onChange={e => setInfoCardForm(f => ({ ...f, active: e.target.checked }))}
                        className="w-4 h-4 rounded text-primary border-border/50 bg-background focus:ring-0" />
                      <span className="text-xs font-heading uppercase tracking-wider text-white">Active (Visible on Website)</span>
                    </label>
                  </div>

                  {infoCardError && <p className="text-red-400 text-sm font-sans">{infoCardError}</p>}

                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setInfoCardModalOpen(false)}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">
                      Cancel
                    </button>
                    <button type="submit" disabled={infoCardSaving}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60 shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]">
                      {infoCardSaving ? "Saving..." : infoCardEditingId ? "Update Content Box" : "Save Content Box"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Target Section Create / Edit Modal */}
      <AnimatePresence>
        {sectionModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setSectionModalOpen(false)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-display font-bold text-white uppercase">
                      {sectionModalMode === "edit" ? "Edit Target Section" : "Create Target Section"}
                    </h2>
                    <p className="text-xs text-muted-foreground font-sans">
                      {sectionModalMode === "edit"
                        ? "Update target section name, description, and display icon."
                        : "Define a new target section for content boxes and website guidelines."}
                    </p>
                  </div>
                  <button onClick={() => setSectionModalOpen(false)} className="text-muted-foreground hover:text-white">
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const title = sectionForm.title.trim();
                    const id = sectionForm.id.trim() || slugifySectionId(title);
                    if (!title || !id) return;
                    const isEdit = sectionModalMode === "edit";
                    const existing = isEdit ? targetSections.find(s => s.id === sectionForm.originalId) : null;
                    const sec: TargetSection = {
                      id,
                      title,
                      subtitle: sectionForm.subtitle.trim(),
                      icon: sectionForm.icon || "Info",
                      isDefault: existing?.isDefault ?? false,
                      displayOrder: existing?.displayOrder ?? targetSections.length + 1,
                    };
                    await handleSaveSection(sec);
                    if (isEdit && sectionForm.originalId && sectionForm.originalId !== id) {
                      setTargetSections(prev => prev.filter(s => s.id !== sectionForm.originalId));
                      if (rulesActiveSubTab === sectionForm.originalId) {
                        setRulesActiveSubTab(id);
                      }
                    } else if (!isEdit) {
                      setRulesActiveSubTab(id);
                    }
                    setSectionModalOpen(false);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">
                      Section Title *
                    </label>
                    <input
                      required
                      value={sectionForm.title}
                      onChange={e => {
                        const val = e.target.value;
                        setSectionForm(f => ({
                          ...f,
                          title: val,
                          ...(sectionModalMode === "create" ? { id: slugifySectionId(val) } : {}),
                        }));
                      }}
                      placeholder="e.g. Tier Rules, Store FAQ, Punishment Guidelines"
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider">
                        Section Slug / Key *
                      </label>
                      <span className="text-[10px] text-muted-foreground font-mono">used as target ID</span>
                    </div>
                    <input
                      required
                      value={sectionForm.id}
                      onChange={e => setSectionForm(f => ({ ...f, id: slugifySectionId(e.target.value) }))}
                      placeholder="e.g. tier-rules"
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-mono text-sm focus:outline-none focus:border-primary/60"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">
                        Display Icon
                      </label>
                      <select
                        value={sectionForm.icon}
                        onChange={e => setSectionForm(f => ({ ...f, icon: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-3 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                      >
                        {AVAILABLE_SECTION_ICONS.map(ic => (
                          <option key={ic.value} value={ic.value}>{ic.label}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">
                        Icon Preview
                      </label>
                      <div className="flex items-center gap-2 h-[42px] px-3 rounded-xl bg-background border border-border/50 text-primary">
                        {getCardIcon(sectionForm.icon, "w-5 h-5")}
                        <span className="text-xs text-white font-heading">{sectionForm.icon || "Info"}</span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">
                      Subtitle / Description (Optional)
                    </label>
                    <input
                      value={sectionForm.subtitle}
                      onChange={e => setSectionForm(f => ({ ...f, subtitle: e.target.value }))}
                      placeholder="e.g. Official guidelines for player tier evaluations"
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60"
                    />
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setSectionModalOpen(false)}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!sectionForm.title.trim() || !sectionForm.id.trim()}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60 shadow-[0_0_15px_hsl(var(--primary)_/_0.3)]"
                    >
                      {sectionModalMode === "edit" ? "Save Section" : "Create Target Section"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Form Builder Modal */}
      <AnimatePresence>
        {formBuilderOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setFormBuilderOpen(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-2xl bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-lg font-display font-bold text-white uppercase">Form Builder</h2>
                  <button onClick={() => setFormBuilderOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                <p className="text-muted-foreground text-xs font-sans mb-5">
                  Editing the <span className="text-white font-semibold">{builderTarget === "ban" ? "Ban Appeal" : builderTarget === "partner" ? "Partner Application" : builderTarget === "builder" ? "Builder Application" : builderTarget === "developer" ? "Developer Application" : "Staff Application"}</span> form. Edit question labels, toggle required/optional, show/hide fields, or add custom questions.
                </p>

                {formBuilderLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <Loader2 className="w-7 h-7 animate-spin text-primary" />
                  </div>
                ) : formSaveError && !formDraft ? (
                  <div className="flex items-center gap-2 text-red-400 text-sm font-sans bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 mb-4">
                    <AlertTriangle className="w-4 h-4 shrink-0" />{formSaveError}
                  </div>
                ) : formDraft ? (
                  <>
                    <div className="space-y-2 mb-4 max-h-[55vh] overflow-y-auto pr-1">
                      {formDraft.fields.map((field) => (
                        <div key={field.id} className={`bg-background/60 border rounded-xl p-4 space-y-3 ${field.active ? "border-border/40" : "border-border/20 opacity-50"}`}>
                          <div className="flex items-center gap-2">
                            <span className={`shrink-0 text-[10px] font-heading font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                              field.type === "textarea" ? "text-blue-400 bg-blue-500/10 border-blue-500/30"
                              : field.type === "select" ? "text-purple-400 bg-purple-500/10 border-purple-500/30"
                              : "text-green-400 bg-green-500/10 border-green-500/30"
                            }`}>{field.type}</span>
                            {field.core && <span className="shrink-0 text-[10px] font-heading font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded uppercase tracking-wider">Core</span>}
                            <div className="flex-1" />
                            <button
                              onClick={() => updateDraftField(field.id, { required: !field.required })}
                              className={`flex items-center gap-1 text-xs font-heading font-bold uppercase tracking-wider px-2.5 py-1 rounded-lg border transition-all ${field.required ? "text-red-400 bg-red-500/10 border-red-500/30 hover:bg-red-500/20" : "text-muted-foreground border-border/30 hover:text-white hover:border-white/20"}`}
                              title="Toggle required"
                            >
                              <Star className="w-3 h-3" />{field.required ? "Required" : "Optional"}
                            </button>
                            <button
                              onClick={() => updateDraftField(field.id, { active: !field.active })}
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-white hover:bg-white/5 transition-colors" title={field.active ? "Hide field" : "Show field"}
                            >
                              {field.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            {!field.core && (
                              <button onClick={() => removeDraftField(field.id)}
                                className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[10px] font-heading text-muted-foreground uppercase tracking-wider mb-1">Question Label</label>
                              <input value={field.label} onChange={e => updateDraftField(field.id, { label: e.target.value })}
                                className="w-full bg-card border border-border/50 rounded-lg px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                            </div>
                            <div>
                              <label className="block text-[10px] font-heading text-muted-foreground uppercase tracking-wider mb-1">Field Type</label>
                              <select value={field.type} disabled={field.core} onChange={e => updateDraftField(field.id, { type: e.target.value as FormField["type"], options: e.target.value === "select" ? (field.options?.length && field.options.length > 1 ? field.options : (field.id === "timezone" ? ["EST/EDT (North America)", "CST/CDT (North America)", "PST/PDT (North America)", "GMT/BST (Europe)", "CET/CEST (Europe)", "AEST/AEDT (Australia)", "Asia/Oceania", "Other"] : ["Option 1", "Option 2"])) : undefined })}
                                className="w-full bg-card border border-border/50 rounded-lg px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60 disabled:opacity-50 cursor-pointer">
                                <option value="text">Text (Single Line)</option>
                                <option value="textarea">Textarea (Multi-line)</option>
                                <option value="select">Select (Dropdown)</option>
                              </select>
                            </div>
                            {field.type !== "select" && (
                              <div>
                                <label className="block text-[10px] font-heading text-muted-foreground uppercase tracking-wider mb-1">Placeholder</label>
                                <input value={field.placeholder} onChange={e => updateDraftField(field.id, { placeholder: e.target.value })}
                                  className="w-full bg-card border border-border/50 rounded-lg px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                              </div>
                            )}
                            {field.type === "select" && (
                              <div>
                                <label className="block text-[10px] font-heading text-muted-foreground uppercase tracking-wider mb-1">Options (comma separated)</label>
                                <input value={(field.options ?? []).join(", ")} onChange={e => updateDraftField(field.id, { options: e.target.value.split(",").map(o => o.trim()).filter(Boolean) })}
                                  className="w-full bg-card border border-border/50 rounded-lg px-3 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <button onClick={addCustomField}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-border/50 text-muted-foreground hover:text-white hover:border-primary/40 font-heading font-bold uppercase tracking-wider text-xs transition-all mb-5">
                      <Plus className="w-4 h-4" /> Add Custom Question
                    </button>

                    {formSaveError && (
                      <div className="flex items-center gap-2 text-red-400 text-sm font-sans bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 mb-4">
                        <AlertTriangle className="w-4 h-4 shrink-0" />{formSaveError}
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button onClick={() => setFormBuilderOpen(false)}
                        className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Cancel</button>
                      <button onClick={saveFormConfig} disabled={formSaving}
                        className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                        {formSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                        Save Form
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vote Site Modal */}
      <AnimatePresence>
        {vsFormOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setVsFormOpen(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-display font-bold text-white uppercase">{vsEditingId ? "Edit Vote Site" : "Add Vote Site"}</h2>
                  <button onClick={() => setVsFormOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={saveVoteSite} className="space-y-4">
                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Icon</label>
                      <input value={vsForm.icon} onChange={e => setVsForm(f => ({ ...f, icon: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-3 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60 text-center text-xl" />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Site Name</label>
                      <input required value={vsForm.name} onChange={e => setVsForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Planet Minecraft"
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Vote URL</label>
                    <input required type="url" value={vsForm.url} onChange={e => setVsForm(f => ({ ...f, url: e.target.value }))} placeholder="https://..."
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                  </div>
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Description</label>
                    <input value={vsForm.description} onChange={e => setVsForm(f => ({ ...f, description: e.target.value }))} placeholder="Vote to earn..."
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Reward</label>
                      <input value={vsForm.reward} onChange={e => setVsForm(f => ({ ...f, reward: e.target.value }))} placeholder="e.g. 2 Vote Keys + 500 Coins"
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Cooldown</label>
                      <input value={vsForm.cooldown} onChange={e => setVsForm(f => ({ ...f, cooldown: e.target.value }))} placeholder="Every 24 hours"
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Color Gradient</label>
                      <select value={vsForm.colorGradient} onChange={e => setVsForm(f => ({ ...f, colorGradient: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                        <option value="from-primary to-accent">Primary</option>
                        <option value="from-green-500 to-emerald-600">Green</option>
                        <option value="from-amber-500 to-yellow-600">Amber</option>
                        <option value="from-blue-500 to-cyan-600">Blue</option>
                        <option value="from-purple-500 to-violet-600">Purple</option>
                        <option value="from-red-500 to-rose-600">Red</option>
                        <option value="from-teal-500 to-cyan-600">Teal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Display Order</label>
                      <input type="number" value={vsForm.displayOrder} onChange={e => setVsForm(f => ({ ...f, displayOrder: parseInt(e.target.value) || 0 }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>
                  {vsError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {vsError}</p>}
                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setVsFormOpen(false)}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Cancel</button>
                    <button type="submit" disabled={vsSaving}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                      {vsSaving ? "Saving..." : vsEditingId ? "Save Changes" : "Add Vote Site"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Store Categories Manager Modal */}
      <AnimatePresence>
        {storeCatManagerOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setStoreCatManagerOpen(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="flex items-center justify-between p-5 border-b border-border/40 bg-background/50">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-primary/20 text-primary"><Settings className="w-5 h-5" /></div>
                  <h3 className="font-display font-bold text-white uppercase tracking-wider">Manage Store Categories</h3>
                </div>
                <button onClick={() => setStoreCatManagerOpen(false)} className="text-muted-foreground hover:text-white transition-colors"><X className="w-5 h-5" /></button>
              </div>
              <div className="p-5 space-y-4">
                {storeCategories.map((cat, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-background border border-border/50">
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-white">{cat.label}</span>
                      <span className="text-xs text-muted-foreground">({cat.id})</span>
                    </div>
                    <button onClick={() => {
                      const newCats = storeCategories.filter((_, i) => i !== idx);
                      saveExtraSettings({ storeCategories: newCats });
                    }} className="text-red-400 hover:text-red-300 text-sm">Delete</button>
                  </div>
                ))}
                
                <div className="pt-4 border-t border-border/50">
                  <h4 className="text-sm font-bold text-white mb-3">Add New Category</h4>
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <input type="text" placeholder="ID (e.g. survival)" id="newCatId" className="w-full bg-background border border-border/50 rounded-xl px-3 py-2 text-white text-sm" />
                    <input type="text" placeholder="Label (e.g. Survival Ranks)" id="newCatLabel" className="w-full bg-background border border-border/50 rounded-xl px-3 py-2 text-white text-sm" />
                  </div>
                  <button onClick={() => {
                    const rawId = (document.getElementById('newCatId') as HTMLInputElement)?.value || '';
                    const rawLabel = (document.getElementById('newCatLabel') as HTMLInputElement)?.value || '';
                    const id = rawId.trim().toLowerCase().replace(/\s+/g, '-');
                    const label = rawLabel.trim();
                    if (id && label) {
                      const exists = storeCategories.some(c => c.id.toLowerCase().trim() === id);
                      if (!exists) {
                        saveExtraSettings({ storeCategories: [...storeCategories, { id, label, icon: 'Swords', color: 'from-blue-500 to-purple-500' }] });
                      }
                      const idEl = document.getElementById('newCatId') as HTMLInputElement;
                      const labelEl = document.getElementById('newCatLabel') as HTMLInputElement;
                      if (idEl) idEl.value = '';
                      if (labelEl) labelEl.value = '';
                    }
                  }} className="w-full py-2 bg-primary/20 text-primary font-bold rounded-xl hover:bg-primary/30 transition">Add Category</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Store Item Modal */}
      <AnimatePresence>
        {storeFormOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setStoreFormOpen(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-display font-bold text-white uppercase">{storeEditingId ? "Edit Item" : "Add Store Item"}</h2>
                  <button onClick={() => setStoreFormOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={saveStoreItem} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Category</label>
                      <select value={storeForm.category} onChange={e => setStoreForm(f => ({ ...f, category: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                        {allStoreCategories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Color Theme</label>
                      <select value={storeForm.colorTheme} onChange={e => setStoreForm(f => ({ ...f, colorTheme: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                        {COLOR_THEME_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Icon (emoji)</label>
                      <input value={storeForm.icon} onChange={e => setStoreForm(f => ({ ...f, icon: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Name</label>
                      <input required value={storeForm.name} onChange={e => setStoreForm(f => ({ ...f, name: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Price ($)</label>
                      <input required value={storeForm.price} onChange={e => setStoreForm(f => ({ ...f, price: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Sale Price (optional)</label>
                      <input placeholder="Leave blank for no sale" value={storeForm.salePrice} onChange={e => setStoreForm(f => ({ ...f, salePrice: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Badge (optional)</label>
                      <input placeholder="e.g. Most Popular" value={storeForm.badge} onChange={e => setStoreForm(f => ({ ...f, badge: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>
                  <div className="flex items-center gap-4 p-4 rounded-xl border border-border/40 bg-muted/20">
                    <button type="button" onClick={() => setStoreForm(f => ({ ...f, featured: !f.featured }))}
                      className="flex items-center gap-2 text-sm text-white font-heading">
                      {storeForm.featured
                        ? <ToggleRight className="w-6 h-6 text-amber-400" />
                        : <ToggleLeft className="w-6 h-6 text-muted-foreground" />}
                      <Star className={`w-4 h-4 ${storeForm.featured ? "text-amber-400" : "text-muted-foreground"}`} />
                      Featured Rank
                    </button>
                    {storeForm.featured && (
                      <input placeholder="Featured label e.g. Best Value" value={storeForm.featuredLabel}
                        onChange={e => setStoreForm(f => ({ ...f, featuredLabel: e.target.value }))}
                        className="flex-1 bg-background border border-border/50 rounded-xl px-4 py-2 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Display Order</label>
                      <input type="number" value={storeForm.displayOrder} onChange={e => setStoreForm(f => ({ ...f, displayOrder: parseInt(e.target.value) || 0 }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>
                  {(storeForm.category === "ls-money" || storeForm.category === "bw-coins") && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Amount (e.g. 5,000)</label>
                        <input value={storeForm.amount} onChange={e => setStoreForm(f => ({ ...f, amount: e.target.value }))}
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                      </div>
                      <div>
                        <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Unit</label>
                        <select value={storeForm.unit} onChange={e => setStoreForm(f => ({ ...f, unit: e.target.value }))}
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                          <option>Money</option><option>Coins</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Bonus (e.g. +2,000 Bonus)</label>
                        <input value={storeForm.bonus} onChange={e => setStoreForm(f => ({ ...f, bonus: e.target.value }))}
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                      </div>
                      <div>
                        <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Per Unit Cost (e.g. 0.03)</label>
                        <input value={storeForm.perUnit} onChange={e => setStoreForm(f => ({ ...f, perUnit: e.target.value }))}
                          className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                      </div>
                    </div>
                  )}
                  {storeForm.category !== "ls-money" && storeForm.category !== "bw-coins" && (
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Features (one per line)</label>
                      <textarea rows={5} value={Array.isArray(storeForm.features) ? storeForm.features.join("\n") : storeForm.features as unknown as string}
                        onChange={e => setStoreForm(f => ({ ...f, features: e.target.value as unknown as string[] }))}
                        placeholder="Cyan Chat Color&#10;/nick command&#10;1.5x Coin Multiplier"
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                    </div>
                  )}
                  {storeError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {storeError}</p>}
                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setStoreFormOpen(false)}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Cancel</button>
                    <button type="submit" disabled={storeSaving}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                      {storeSaving ? "Saving..." : storeEditingId ? "Save Changes" : "Add Item"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gamemode Modal */}
      <AnimatePresence>
        {gmFormOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
            onClick={e => e.target === e.currentTarget && setGmFormOpen(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl my-4">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-display font-bold text-white uppercase">{gmEditingId ? "Edit Gamemode" : "Add Gamemode"}</h2>
                  <button onClick={() => setGmFormOpen(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={saveGamemode} className="space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Icon (emoji)</label>
                      <input value={gmForm.icon} onChange={e => setGmForm(f => ({ ...f, icon: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Title</label>
                      <input required value={gmForm.title} onChange={e => setGmForm(f => ({ ...f, title: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Status</label>
                      <select value={gmForm.status} onChange={e => setGmForm(f => ({ ...f, status: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                        <option value="active">Live Now</option>
                        <option value="coming-soon">Coming Soon</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Players</label>
                      <input value={gmForm.players} onChange={e => setGmForm(f => ({ ...f, players: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                    </div>
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Color Theme</label>
                      <select value={gmForm.colorTheme} onChange={e => setGmForm(f => ({ ...f, colorTheme: e.target.value }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                        {["red","orange","blue","green","purple","cyan","yellow"].map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Description</label>
                    <textarea rows={3} value={gmForm.description} onChange={e => setGmForm(f => ({ ...f, description: e.target.value }))}
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Features (one per line)</label>
                    <textarea rows={4} value={Array.isArray(gmForm.features) ? gmForm.features.join("\n") : gmForm.features as unknown as string}
                      onChange={e => setGmForm(f => ({ ...f, features: e.target.value as unknown as string[] }))}
                      placeholder="Steal hearts on kill&#10;Permanent heart loss on death&#10;Alliance system"
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                  </div>
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Display Order</label>
                    <input type="number" value={gmForm.displayOrder} onChange={e => setGmForm(f => ({ ...f, displayOrder: parseInt(e.target.value) || 0 }))}
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-2.5 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                  </div>
                  {gmError && <p className="text-red-400 text-sm font-sans flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> {gmError}</p>}
                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setGmFormOpen(false)}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Cancel</button>
                    <button type="submit" disabled={gmSaving}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                      {gmSaving ? "Saving..." : gmEditingId ? "Save Changes" : "Add Gamemode"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Announcement Modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={e => e.target === e.currentTarget && setShowForm(false)}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-lg bg-card border border-border/50 rounded-2xl overflow-hidden shadow-2xl">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-lg font-display font-bold text-white uppercase">{editing ? "Edit Announcement" : "New Announcement"}</h2>
                  <button onClick={() => setShowForm(false)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
                </div>
                <form onSubmit={saveAnnouncement} className="space-y-4">
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Title</label>
                    <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required placeholder="Announcement title..."
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60" />
                  </div>
                  <div>
                    <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Body</label>
                    <textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} rows={5} required placeholder="Write your announcement..."
                      className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60 resize-none" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-heading text-muted-foreground uppercase tracking-wider mb-1.5">Type</label>
                      <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as AnnouncementType }))}
                        className="w-full bg-background border border-border/50 rounded-xl px-4 py-3 text-white font-sans text-sm focus:outline-none focus:border-primary/60">
                        {TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                      </select>
                    </div>
                    <div className="flex items-end pb-1">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <div onClick={() => setForm(f => ({ ...f, pinned: !f.pinned }))}
                          className={`w-11 h-6 rounded-full transition-colors relative ${form.pinned ? "bg-primary" : "bg-muted"}`}>
                          <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${form.pinned ? "translate-x-5" : "translate-x-0.5"}`} />
                        </div>
                        <span className="text-sm font-heading text-white">Pin</span>
                      </label>
                    </div>
                  </div>

                  {/* Email Broadcast Toggle */}
                  <div className="p-3.5 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-heading font-bold text-white uppercase tracking-wider">Email Registered Players</div>
                        <div className="text-[11px] text-muted-foreground font-sans">Automatically dispatch announcement to all registered emails</div>
                      </div>
                    </div>
                    <label className="flex items-center cursor-pointer shrink-0">
                      <div onClick={() => setForm(f => ({ ...f, notifyEmail: !f.notifyEmail }))}
                        className={`w-11 h-6 rounded-full transition-colors relative ${form.notifyEmail ? "bg-primary" : "bg-muted"}`}>
                        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${form.notifyEmail ? "translate-x-5" : "translate-x-0.5"}`} />
                      </div>
                    </label>
                  </div>

                  {saveError && <p className="text-red-400 text-sm font-sans">{saveError}</p>}
                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => setShowForm(false)}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm border border-border/50 text-muted-foreground hover:text-white transition-colors">Cancel</button>
                    <button type="submit" disabled={saving}
                      className="flex-1 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-gradient-to-r from-primary to-accent text-white hover:scale-[1.02] transition-all disabled:opacity-60">
                      {saving ? "Saving..." : editing ? "Save Changes" : "Post"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Discord-style Permission Overrides Modal ──────── */}
      <AnimatePresence>
        {overrideModalMember && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={e => e.target === e.currentTarget && setOverrideModalMember(null)}>
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-card border border-border/50 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="h-1 bg-gradient-to-r from-primary to-accent" />
              <div className="p-5 border-b border-border/30 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-display font-black text-white uppercase">Permission Overrides</h2>
                    <p className="text-xs text-muted-foreground font-sans">Custom overrides for <strong className="text-white">{overrideModalMember.username}</strong> ({overrideModalMember.role})</p>
                  </div>
                </div>
                <button onClick={() => setOverrideModalMember(null)} className="text-muted-foreground hover:text-white"><X className="w-5 h-5" /></button>
              </div>

              <div className="p-5 flex-1 overflow-y-auto space-y-5">
                <div className="bg-background/60 border border-border/30 rounded-xl p-3.5 text-xs text-muted-foreground font-sans space-y-1.5">
                  <p>🟢 <strong className="text-green-400">ALLOW:</strong> Explicitly grants permission to this member, overriding role settings.</p>
                  <p>🔴 <strong className="text-red-400">DENY:</strong> Explicitly revokes permission from this member, overriding role settings.</p>
                  <p>⚪ <strong className="text-white">INHERIT:</strong> Uses the member's default base role permissions.</p>
                </div>

                {(["Applications & Appeals", "Community & Content", "Administration & Management"] as const).map(catName => (
                  <div key={catName} className="space-y-2.5">
                    <h3 className="text-xs font-heading font-bold uppercase tracking-wider text-primary">{catName}</h3>
                    <div className="space-y-2">
                      {PERMISSION_DEFINITIONS.filter(p => p.category === catName).map(p => {
                        const stateVal = memberOverridesDraft[p.key];
                        return (
                          <div key={p.key} className="flex items-center justify-between p-3 rounded-xl border border-border/30 bg-background/40 gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-heading font-bold text-white truncate">{p.label}</div>
                              <div className="text-[11px] text-muted-foreground font-sans line-clamp-1">{p.desc}</div>
                            </div>
                            <div className="flex items-center gap-1 bg-background border border-border/40 p-1 rounded-xl shrink-0">
                              <button
                                type="button"
                                onClick={() => setMemberOverridesDraft(prev => ({ ...prev, [p.key]: true }))}
                                className={`px-2.5 py-1 rounded-lg text-xs font-heading font-bold transition-all flex items-center gap-1 ${stateVal === true ? "bg-green-500/20 text-green-400 border border-green-500/40" : "text-muted-foreground hover:text-white"}`}
                              >
                                <Check className="w-3 h-3" /> Allow
                              </button>
                              <button
                                type="button"
                                onClick={() => setMemberOverridesDraft(prev => { const n = { ...prev }; delete n[p.key]; return n; })}
                                className={`px-2.5 py-1 rounded-lg text-xs font-heading font-bold transition-all ${stateVal === undefined || stateVal === null ? "bg-white/10 text-white border border-white/20" : "text-muted-foreground hover:text-white"}`}
                              >
                                Inherit
                              </button>
                              <button
                                type="button"
                                onClick={() => setMemberOverridesDraft(prev => ({ ...prev, [p.key]: false }))}
                                className={`px-2.5 py-1 rounded-lg text-xs font-heading font-bold transition-all flex items-center gap-1 ${stateVal === false ? "bg-red-500/20 text-red-400 border border-red-500/40" : "text-muted-foreground hover:text-white"}`}
                              >
                                <X className="w-3 h-3" /> Deny
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {overrideError && <div className="px-5 text-red-400 text-xs font-sans">{overrideError}</div>}
              {overrideSuccess && <div className="px-5 text-green-400 text-xs font-sans">{overrideSuccess}</div>}

              <div className="p-4 border-t border-border/30 flex justify-end gap-3 bg-background/50">
                <button type="button" onClick={() => setOverrideModalMember(null)} className="px-4 py-2 rounded-xl border border-border/50 text-muted-foreground hover:text-white text-xs font-heading uppercase">Cancel</button>
                <button type="button" onClick={saveMemberOverrides} disabled={overrideSaving}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-heading font-bold uppercase text-xs hover:scale-105 transition-all disabled:opacity-60">
                  {overrideSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save Overrides
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

class AdminErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean; error: any }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("AdminPage rendering error caught by boundary:", error, errorInfo);
  }

  handleReset = () => {
    localStorage.removeItem("admin_token");
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const errDetail = String(this.state.error?.stack || this.state.error?.message || this.state.error || "Unknown render error");
      return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-display font-black text-white uppercase tracking-wider mb-2">Session Error Occurred</h2>
          <p className="text-muted-foreground text-sm font-sans max-w-md mb-3">
            An unexpected error occurred in the Admin Panel interface. Click below to clear your session token and log in again.
          </p>
          <div className="bg-card border border-red-500/30 rounded-xl p-3 max-w-xl text-left mb-6 text-xs text-red-400 font-mono overflow-x-auto">
            {errDetail}
          </div>
          <button
            onClick={this.handleReset}
            className="px-6 py-3 rounded-xl font-display font-bold uppercase tracking-wider text-sm bg-primary text-white hover:scale-105 transition-all shadow-lg shadow-primary/20"
          >
            Reset Session & Sign In
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AdminPageWrapper() {
  return (
    <AdminErrorBoundary>
      <AdminPage />
    </AdminErrorBoundary>
  );
}
