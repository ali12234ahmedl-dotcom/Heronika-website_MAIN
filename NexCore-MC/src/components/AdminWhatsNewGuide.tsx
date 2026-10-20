import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  BookOpen,
  Search,
  X,
  ChevronDown,
  CheckCircle2,
  Shield,
  Ban,
  Link2,
  FileSpreadsheet,
  Store,
  Ticket,
  Sliders,
  HelpCircle,
  Info,
  Lightbulb,
  Check,
  Plus,
  Trash2,
  Clock,
  ArrowUpRight,
  Zap,
  MessageSquare,
  KeyRound,
  Users,
  Trophy,
  Share2,
  ScrollText,
  LucideIcon,
  Flame,
  FileText,
  BellRing
} from "lucide-react";
import { type TabId } from "./AdminSearchBar";

export interface FeatureGuideItem {
  id: string;
  title: string;
  category: "Recent Highlights" | "Moderation & Appeals" | "Rules & Content" | "Accounts & Security" | "Store & Monetization" | "System & Controls";
  badge: "NEW" | "UPDATED" | "PRO TIP" | "CORE SYSTEM";
  badgeColor: string;
  icon: LucideIcon;
  iconColor: string;
  iconBg: string;
  summary: string;
  targetTab?: TabId;
  targetTabLabel?: string;
  howToUse: {
    steps: { stepNumber: number; title: string; desc: string; codeSnippet?: string }[];
    proTips?: string[];
    quickExample?: string;
  };
}

const FEATURE_GUIDES: FeatureGuideItem[] = [
  {
    id: "discord-webhook-notifications",
    title: "Discord Webhook Alerts for Bans, Appeals & Applications",
    category: "Moderation & Appeals",
    badge: "NEW",
    badgeColor: "bg-red-500/15 text-red-400 border-red-500/30",
    icon: BellRing,
    iconColor: "text-red-400",
    iconBg: "bg-red-500/10 border-red-500/25",
    summary: "Instant real-time Discord embed alerts sent directly to your staff channels whenever players submit ban appeals, mute appeals, staff applications, or player reports.",
    targetTab: "settings",
    targetTabLabel: "Settings Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Create a Webhook in Your Discord Server",
          desc: "In your Discord server, go to your desired staff channel (e.g. #appeals-staff or #mod-logs). Click Channel Settings (⚙️) → Integrations → Webhooks → click 'New Webhook' and click 'Copy Webhook URL'.",
        },
        {
          stepNumber: 2,
          title: "Paste URL in Admin Panel Server Settings",
          desc: "In this Admin Panel, navigate to the 'Settings' tab. Scroll down to the 'Discord Webhook URL' field, paste your copied Discord webhook link, and click 'Test Webhook' to verify delivery.",
        },
        {
          stepNumber: 3,
          title: "Save Server Settings",
          desc: "Click 'Save Server Settings'. All future ban appeals, mute appeals, staff applications, builder/dev apps, and player reports will immediately trigger rich embeds in your Discord channel!",
        },
        {
          stepNumber: 4,
          title: "Automated Review Decisions in Discord",
          desc: "When staff review an appeal in the Admin Panel and mark it 'Approved' or 'Rejected', the system automatically posts a follow-up green or red embed with the reviewer's name and internal admin notes.",
        },
        {
          stepNumber: 5,
          title: "Connecting In-Game Bans (LiteBans / AdvancedBan)",
          desc: "To connect in-game bans from your Minecraft server: open plugins/LiteBans/config.yml, set 'webhook_url:' to your webhook, and set the appeal message to your website URL (https://heronika.net/appeal).",
          codeSnippet: "discord:\n  webhook_url: \"https://discord.com/api/webhooks/...\"\nmessages:\n  appeal_message: \"Appeal at: https://heronika.net/appeal\"",
        },
      ],
      proTips: [
        "Embeds include the player's 3D Minecraft skin thumbnail (via Crafatar) so staff can recognize the player instantly.",
        "You can test the webhook at any time from Admin Panel → Settings → 'Test Webhook'.",
        "If you want different alerts in different channels, you can also configure the Discord Bot Token and Channel ID in Server Settings.",
      ],
      quickExample: "Discord Embed Fields: 👤 Minecraft IGN, 💬 Discord Tag, 🔨 Ban Reason, 📝 Statement, 🛡️ Reviewed By",
    },
  },
  {
    id: "rules-dynamic-cards",
    title: "Dynamic Target Sections & Rules Info Cards",
    category: "Rules & Content",
    badge: "NEW",
    badgeColor: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: BookOpen,
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-500/10 border-emerald-500/25",
    summary: "Create unlimited custom sections on the /rules page (e.g. Staff Guidelines, Discord Rules, Punishments) and populate them with styled markdown cards.",
    targetTab: "rules",
    targetTabLabel: "Rules & Info Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Navigate to the Rules & Info Tab",
          desc: "Click on 'Rules & Info' in the left admin sidebar.",
        },
        {
          stepNumber: 2,
          title: "Manage Custom Target Sections",
          desc: "Click the 'Manage Sections' button at the top. You can create brand new section slugs (e.g., 'discord-rules', 'staff-guide', 'combat-rules') or choose from ready-made presets, and select a Lucide icon for each.",
        },
        {
          stepNumber: 3,
          title: "Create or Edit Info Cards",
          desc: "Click '+ New Card' or edit an existing card. Pick your target section from the dropdown, choose an icon, enter a title, and optional subtitle.",
        },
        {
          stepNumber: 4,
          title: "Format with Rich Markdown",
          desc: "In the Card Content textarea, write markdown! It fully supports bold text, bullet points (- or *), numbered lists, code snippets, and emojis.",
          codeSnippet: "**Rule 1:** Be respectful to all members.\n- Do not grief or exploit.\n- Report bugs to staff immediately.",
        },
        {
          stepNumber: 5,
          title: "Reorder & Toggle Active",
          desc: "Set the Display Order number to sort your cards. Use the Active switch to immediately publish or hide any card without deleting it.",
        },
      ],
      proTips: [
        "Cards update on the public `/rules` page in real-time with zero server restart required.",
        "You can embed colored warning notes using bullet lists with emojis like ⚠️ or 📌.",
      ],
      quickExample: "Public URL: /rules (cards automatically group by their chosen target section)",
    },
  },
  {
    id: "ban-mute-appeals",
    title: "Ban & Mute Appeals with Database Persistence",
    category: "Moderation & Appeals",
    badge: "NEW",
    badgeColor: "bg-red-500/15 text-red-400 border-red-500/30",
    icon: Ban,
    iconColor: "text-red-400",
    iconBg: "bg-red-500/10 border-red-500/25",
    summary: "Review player ban and mute appeals inline with player defense details, toggle appeals server-wide in the database, and save administrative decisions.",
    targetTab: "ban-appeals",
    targetTabLabel: "Ban Appeals Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Open Appeals Management",
          desc: "Click 'Ban Appeals' or 'Mute Appeals' in the admin sidebar.",
        },
        {
          stepNumber: 2,
          title: "Toggle Appeal Submissions Server-Wide",
          desc: "Use the prominent toggle at the top ('Appeals Open' / 'Appeals Closed'). This persists directly into the Turso database and controls the public `/appeal` form availability.",
        },
        {
          stepNumber: 3,
          title: "Inspect Player Appeal Details",
          desc: "Click 'Open' or click any appeal card to open the high-priority modal. View the player's Minecraft IGN, Discord handle, original ban reason, appeal defense, and timestamp.",
        },
        {
          stepNumber: 4,
          title: "Update Decision & Add Admin Notes",
          desc: "Change the status to 'Approved', 'Rejected', or 'Under Review'. Add internal staff notes to explain the decision, then click 'Save'.",
        },
      ],
      proTips: [
        "Decisions are tracked in the database and audit logs for accountability.",
        "When an appeal is approved, staff can copy the player's Minecraft IGN with 1-click to unban them in-game.",
      ],
      quickExample: "Status options: Pending (Amber) → Under Review (Blue) → Approved (Green) / Rejected (Red)",
    },
  },
  {
    id: "account-linking",
    title: "Minecraft In-Game Account Linking System",
    category: "Accounts & Security",
    badge: "NEW",
    badgeColor: "bg-sky-500/15 text-sky-400 border-sky-500/30",
    icon: Link2,
    iconColor: "text-sky-400",
    iconBg: "bg-sky-500/10 border-sky-500/25",
    summary: "Enables players to securely link their website account to their Minecraft player account with in-game one-time codes, ensuring verified identities.",
    targetTab: "link",
    targetTabLabel: "Link Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Configure Link Settings",
          desc: "Go to the 'Link' tab in the admin panel to view linked player accounts, UUID verification, and sync status.",
        },
        {
          stepNumber: 2,
          title: "Direct Players to Link Page",
          desc: "Players navigate to `/link` on the website. The system generates a unique one-time verification token.",
          codeSnippet: "/link 481920",
        },
        {
          stepNumber: 3,
          title: "Player In-Game Verification",
          desc: "The player logs into the Minecraft server and enters `/link <code>` into the in-game chat to complete the cryptographic link.",
        },
        {
          stepNumber: 4,
          title: "Managing & Unlinking",
          desc: "If a player lost access to their account or changed IGN, admins can search their username in the 'Link' tab and click 'Unlink' to reset.",
        },
      ],
      proTips: [
        "Prevents impersonation during store purchases and support ticket submissions.",
        "Linked accounts automatically pull high-resolution Minecraft avatar skins from Crafatar.",
      ],
      quickExample: "Public Link Page: /link | In-Game Command: /link <code>",
    },
  },
  {
    id: "discord-edge-embeds",
    title: "Dynamic Discord Embeds & Edge Open Graph Rewriter",
    category: "Recent Highlights",
    badge: "UPDATED",
    badgeColor: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
    icon: Share2,
    iconColor: "text-indigo-400",
    iconBg: "bg-indigo-500/10 border-indigo-500/25",
    summary: "Cloudflare Edge workers dynamically generate rich Discord embed cards with live server logo, branding colors, and description whenever links are shared.",
    targetTab: "settings",
    targetTabLabel: "Settings Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Go to Server Settings",
          desc: "Click 'Settings' in the left sidebar to access site branding and visual theme options.",
        },
        {
          stepNumber: 2,
          title: "Set Server Logo & Metadata",
          desc: "Paste or upload your high-resolution server logo in 'Server Logo URL', write your 'Server Name' and 'Hero Description'.",
        },
        {
          stepNumber: 3,
          title: "Save Branding Changes",
          desc: "Click 'Save Server Settings'. The edge rewrite engine at `/api/logo.png` and HTML metadata headers will automatically reflect your new branding.",
        },
        {
          stepNumber: 4,
          title: "Test on Discord",
          desc: "Copy any page URL from your site (e.g. `https://yourdomain.com/store`) and paste it into a Discord text channel. Discord will display a glowing preview card!",
        },
      ],
      proTips: [
        "The edge worker supports HEAD and GET crawler requests, guaranteeing Discord Bot will never show a broken image.",
        "You can also set custom primary and secondary HSL brand accent colors in Settings.",
      ],
      quickExample: "Direct Logo URL for embeds: /api/logo.png",
    },
  },
  {
    id: "app-cooldowns-form-builder",
    title: "Application Cooldowns & Dynamic Form Builder",
    category: "Moderation & Appeals",
    badge: "NEW",
    badgeColor: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: FileText,
    iconColor: "text-amber-400",
    iconBg: "bg-amber-500/10 border-amber-500/25",
    summary: "Prevent application spam with automated per-account cooldown timers and customize application questions dynamically without modifying code.",
    targetTab: "staff-apps",
    targetTabLabel: "Staff Apps Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Open Any Application Tab",
          desc: "Select 'Staff Apps', 'Builder Apps', or 'Developer Apps' from the admin sidebar.",
        },
        {
          stepNumber: 2,
          title: "Open Form Configuration",
          desc: "Click the 'Form Configuration' or 'Customize Questions' button. You can add new fields: Short Text, Long Textarea, or Select Dropdowns.",
        },
        {
          stepNumber: 3,
          title: "Configure Cooldowns",
          desc: "The system enforces per-account cooldowns. If an applicant submits an application or gets rejected, they are locked from resubmitting for the configured duration.",
        },
        {
          stepNumber: 4,
          title: "Review Submissions with Custom Answers",
          desc: "When reviewing applications, all custom field answers appear organized neatly in the applicant's profile card.",
        },
      ],
      proTips: [
        "Use 'Select' dropdown fields to ask applicants about their timezone or preferred game modes.",
        "Toggle 'Applications Open/Closed' at any time to freeze submissions during busy periods.",
      ],
      quickExample: "Cooldowns are tied to player account ID, preventing spam even if they change their Discord tag.",
    },
  },
  {
    id: "permissions-matrix",
    title: "Global Role Permissions Matrix & Individual Overrides",
    category: "System & Controls",
    badge: "CORE SYSTEM",
    badgeColor: "bg-purple-500/15 text-purple-400 border-purple-500/30",
    icon: KeyRound,
    iconColor: "text-purple-400",
    iconBg: "bg-purple-500/10 border-purple-500/25",
    summary: "Control exactly what each staff role can access with an interactive permissions matrix, plus assign custom individual permission overrides.",
    targetTab: "permissions",
    targetTabLabel: "Permissions Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Open Global Permissions Tab",
          desc: "Navigate to 'Permissions' in the admin sidebar.",
        },
        {
          stepNumber: 2,
          title: "Select Role from Left Panel",
          desc: "Click on any role (Apex, Administrator, Supervisor, Associate, Tier Test Manager, Builder, Developer, etc.).",
        },
        {
          stepNumber: 3,
          title: "Toggle Specific Permissions",
          desc: "Toggle permissions on or off across three categories: Applications & Appeals, Community & Content, and Administration. Or click 'Allow All' / 'Deny All'.",
        },
        {
          stepNumber: 4,
          title: "Save Permissions",
          desc: "Click 'Save All Role Permissions' at top right. All staff members with that role will immediately receive the updated access rights.",
        },
        {
          stepNumber: 5,
          title: "Set Individual Member Overrides",
          desc: "Need to grant one specific Builder access to review tickets? Go to 'Team Members' tab, click 'Edit' on that user, and toggle their personal overrides!",
        },
      ],
      proTips: [
        "Executive roles (Apex, Administrator, Owner) have full wildcard access (*) by default.",
        "Staff visibility on the public website can be toggled per member in the 'Team Members' tab.",
      ],
      quickExample: "Builder role can have `manage_builder_apps`, while specific senior builders can get override for `manage_rules`.",
    },
  },
  {
    id: "one-click-export",
    title: "1-Click Data Export System (CSV & JSON)",
    category: "System & Controls",
    badge: "NEW",
    badgeColor: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    icon: FileSpreadsheet,
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-500/10 border-emerald-500/25",
    summary: "Instantly download clean, formatted spreadsheets (CSV) or raw JSON data for store orders, registered players, and audit logs.",
    targetTab: "orders",
    targetTabLabel: "Orders Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Visit Orders, Players, or Audit Logs",
          desc: "Click on 'Orders', 'Players', or 'Audit Logs' in the admin sidebar.",
        },
        {
          stepNumber: 2,
          title: "Locate the Export Buttons",
          desc: "Look at the top right of the section header next to the Refresh button. You'll see green 'CSV' and blue 'JSON' buttons.",
        },
        {
          stepNumber: 3,
          title: "Download Spreadsheet or JSON",
          desc: "Click 'CSV' to export directly into an Excel/Google Sheets compatible spreadsheet, or 'JSON' for backup/developer use.",
        },
      ],
      proTips: [
        "CSV files include full column headers: Player IGN, Item Name, Price, Status, Date, Notes.",
        "Great for monthly financial bookkeeping, staff audits, and server backups.",
      ],
      quickExample: "Filename format: `orders_export_2026-10-20.csv`",
    },
  },
  {
    id: "admin-search-bar",
    title: "Global Admin Search Palette (Ctrl + K)",
    category: "Recent Highlights",
    badge: "PRO TIP",
    badgeColor: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    icon: Search,
    iconColor: "text-amber-400",
    iconBg: "bg-amber-500/10 border-amber-500/25",
    summary: "Instant fuzzy command-palette search across every admin feature, tool, setting, application type, and audit log.",
    targetTab: "dashboard",
    targetTabLabel: "Dashboard Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Trigger the Search Palette",
          desc: "Press `Ctrl + K` (or `Cmd + K` on macOS) anywhere in the admin panel, or click the search bar at the top.",
          codeSnippet: "Ctrl + K  (or Cmd + K on Mac)",
        },
        {
          stepNumber: 2,
          title: "Type Any Keyword",
          desc: "Start typing: 'coupon', 'discord', 'ban', 'tier', 'permission', 'avatar', 'export', 'color', etc.",
        },
        {
          stepNumber: 3,
          title: "Navigate Instantly",
          desc: "Use the Up/Down arrow keys and hit Enter, or click any result to jump straight to that tab and tool.",
        },
      ],
      proTips: [
        "Search entries are categorized by section (Overview, Store, Moderation, Content, Settings).",
        "Press `Esc` at any time to close the search modal.",
      ],
      quickExample: "Type 'ban' to jump directly to Ban Appeals in 1 keystroke.",
    },
  },
  {
    id: "store-sales-coupons",
    title: "Store Packages, Featured Ribbons & Coupon Engine",
    category: "Store & Monetization",
    badge: "CORE SYSTEM",
    badgeColor: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
    icon: Store,
    iconColor: "text-cyan-400",
    iconBg: "bg-cyan-500/10 border-cyan-500/25",
    summary: "Manage full server store catalog: set regular & sale prices, featured badges ('POPULAR', 'BEST VALUE'), color themes, and promotional discount coupons.",
    targetTab: "store",
    targetTabLabel: "Store Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Create or Edit Store Packages",
          desc: "Go to 'Store' tab and click '+ Add Item'. Set name, price, optional discounted sale price, and category (Ranks, Keys, Coins).",
        },
        {
          stepNumber: 2,
          title: "Set Featured Ribbons & Color Themes",
          desc: "Enable 'Featured' and enter a label (e.g. 'BEST VALUE', '50% OFF'). Pick a color theme (red, gold, cyan, purple, emerald) to make the package glow.",
        },
        {
          stepNumber: 3,
          title: "Generate Coupon Codes",
          desc: "Go to the 'Coupons' tab. Click '+ Create Coupon' to specify a discount code (e.g. 'SUMMER20'), discount percentage or fixed amount, maximum uses, and expiration date.",
        },
        {
          stepNumber: 4,
          title: "Track Incoming Orders",
          desc: "Go to 'Orders' to monitor player purchases in real time and verify delivery status.",
        },
      ],
      proTips: [
        "If a package has a sale price lower than its regular price, the store card automatically displays a strikethrough price and savings badge.",
        "You can manage custom store categories in the Settings tab.",
      ],
      quickExample: "Coupons support minimum order thresholds and automatic expiry dates.",
    },
  },
  {
    id: "tier-tests-leaderboard",
    title: "PvP Tier Tests Rating & Leaderboard Tracker",
    category: "Recent Highlights",
    badge: "UPDATED",
    badgeColor: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
    icon: Trophy,
    iconColor: "text-yellow-400",
    iconBg: "bg-yellow-500/10 border-yellow-500/25",
    summary: "Record PvP combat tier tests (HT1 to LT5) across Sword, Crystal, Axe, Netherite Pot, and UHC with live public leaderboard sync.",
    targetTab: "tier-tests",
    targetTabLabel: "Tier Tests Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Open Tier Tests Tab",
          desc: "Click 'Tier Tests' in the admin sidebar (available to Tier Test Coordinators, Managers, and Admins).",
        },
        {
          stepNumber: 2,
          title: "Record a Player Test",
          desc: "Click '+ Record Test'. Enter the player's Minecraft IGN, select the Gamemode (Sword, Crystal, Axe, etc.), and choose their tested Tier (HT1, LT1, HT2, LT2, etc.).",
        },
        {
          stepNumber: 3,
          title: "Add Tester Notes",
          desc: "Write brief notes regarding combat mechanics, movement, or match score for future reference.",
        },
        {
          stepNumber: 4,
          title: "View Live Public Leaderboard",
          desc: "Tested players immediately sync to the server's public Tier List page with custom tier badges and ranking.",
        },
      ],
      proTips: [
        "Tier rankings can be filtered by category (Sword, Crystal, Netherite, etc.) on the public leaderboard.",
        "Tier Test Coordinators can update a player's rank when they re-test and improve.",
      ],
      quickExample: "Tiers: HT1 (High Tier 1 - Elite) down to LT5.",
    },
  },
  {
    id: "public-chat-moderation",
    title: "Live Public Web Chat Moderation & Purge",
    category: "Moderation & Appeals",
    badge: "CORE SYSTEM",
    badgeColor: "bg-teal-500/15 text-teal-400 border-teal-500/30",
    icon: MessageSquare,
    iconColor: "text-teal-400",
    iconBg: "bg-teal-500/10 border-teal-500/25",
    summary: "Real-time moderation for the public website player chat. Monitor conversations and instantly delete toxic or spam messages with 1-click.",
    targetTab: "public-chat",
    targetTabLabel: "Public Chat Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Open Public Chat Moderation",
          desc: "Click 'Public Chat' in the admin sidebar.",
        },
        {
          stepNumber: 2,
          title: "Inspect Live Message Stream",
          desc: "View recent messages sent by players on the website chat, including player IGN, role badge, and timestamp.",
        },
        {
          stepNumber: 3,
          title: "Delete Inappropriate Messages",
          desc: "Hover over any offensive or spam message and click the red trash icon. The message is immediately removed from the chat stream for all players.",
        },
      ],
      proTips: [
        "Chat purge events are recorded in the Audit Logs to prevent moderator abuse.",
        "If a user repeatedly spams, click on their username to view their account in the Players tab and apply a suspension.",
      ],
      quickExample: "Instant deletion with websocket broadcast ensures all connected users see the purge instantly.",
    },
  },
  {
    id: "audit-logs-tracker",
    title: "Executive Audit Logs & Security History",
    category: "System & Controls",
    badge: "CORE SYSTEM",
    badgeColor: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    icon: ScrollText,
    iconColor: "text-blue-400",
    iconBg: "bg-blue-500/10 border-blue-500/25",
    summary: "Comprehensive audit logging tracking every admin action (deletions, edits, bans, permission changes, settings updates) with actor role and diffs.",
    targetTab: "logs",
    targetTabLabel: "Audit Logs Tab",
    howToUse: {
      steps: [
        {
          stepNumber: 1,
          title: "Open Audit Logs Tab",
          desc: "Click 'Audit Logs' at the bottom of the sidebar (visible to Executive / Owner roles).",
        },
        {
          stepNumber: 2,
          title: "Filter by Action Type",
          desc: "Use the filter dropdown to isolate: All Deletions, Edits & Updates, New Additions, Roles & Permissions, Applications, or Settings.",
        },
        {
          stepNumber: 3,
          title: "Expand Detailed Payloads",
          desc: "Click the chevron arrow on any log entry to view full JSON before/after snapshots and parameters.",
        },
        {
          stepNumber: 4,
          title: "Export for Archiving",
          desc: "Click 'CSV' or 'JSON' to download an unalterable archive of server administrative history.",
        },
      ],
      proTips: [
        "Logs include color-coded severity indicators: Red for deletions/suspensions, Green for approvals, Violet for system settings.",
        "Actor usernames and rank gradients are preserved to identify who made each change.",
      ],
      quickExample: "Example log: `settings_update → Branding saved by Ali (Apex)`",
    },
  },
];

interface CustomStaffNote {
  id: string;
  title: string;
  author: string;
  date: string;
  tag: string;
  content: string;
}

const DEFAULT_STAFF_NOTES: CustomStaffNote[] = [
  {
    id: "note-0",
    title: "Discord Webhook Integration for Bans & Applications",
    author: "System Management",
    date: "Just Now",
    tag: "Discord Integration",
    content: "All Ban Appeals, Mute Appeals, Staff Applications, and Player Reports are now hooked up to Discord! Put your webhook URL in Admin Settings → Discord Webhook URL to receive live embeds with 3D skin thumbnails and review decisions.",
  },
  {
    id: "note-1",
    title: "Ban Appeals System Live on Turso DB",
    author: "Server Management",
    date: "Recent",
    tag: "Feature Update",
    content: "The Ban Appeals and Mute Appeals tabs now persist directly into the database. You can review appeals inline, approve or reject them with internal notes, and toggle appeal availability server-wide.",
  },
  {
    id: "note-2",
    title: "Rules & Info Dynamic Cards",
    author: "Administration",
    date: "Recent",
    tag: "Content System",
    content: "All sections on /rules are now dynamically editable! You can add new target sections (e.g. Discord Rules, Staff Guidelines) and create rich markdown cards with custom icons and display order.",
  },
  {
    id: "note-3",
    title: "Discord Embeds & Logo Edge Caching",
    author: "Dev Team",
    date: "Recent",
    tag: "Integration",
    content: "Sharing website links on Discord now displays glowing rich embeds with the official server logo via /api/logo.png and dynamic Open Graph tags without refresh flashing.",
  },
];

interface AdminWhatsNewGuideProps {
  onNavigate: (tabId: TabId) => void;
  adminUsername?: string;
  adminRole?: string;
}

export function AdminWhatsNewGuide({ onNavigate, adminUsername = "Admin", adminRole = "Staff" }: AdminWhatsNewGuideProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [expandedCardId, setExpandedCardId] = useState<string | null>("discord-webhook-notifications");
  const [readGuides, setReadGuides] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem("heronika_admin_read_guides");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Custom staff notes
  const [staffNotes, setStaffNotes] = useState<CustomStaffNote[]>(() => {
    try {
      const saved = localStorage.getItem("heronika_admin_custom_notes");
      return saved ? JSON.parse(saved) : DEFAULT_STAFF_NOTES;
    } catch {
      return DEFAULT_STAFF_NOTES;
    }
  });
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteTag, setNewNoteTag] = useState("Update");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const toggleRead = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = { ...readGuides, [id]: !readGuides[id] };
    setReadGuides(next);
    try {
      localStorage.setItem("heronika_admin_read_guides", JSON.stringify(next));
    } catch {}
  };

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleAddCustomNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() || !newNoteContent.trim()) return;
    const newNote: CustomStaffNote = {
      id: "note-" + Date.now(),
      title: newNoteTitle.trim(),
      author: `${adminUsername} (${adminRole})`,
      date: new Date().toLocaleDateString(),
      tag: newNoteTag.trim() || "Staff Note",
      content: newNoteContent.trim(),
    };
    const next = [newNote, ...staffNotes];
    setStaffNotes(next);
    try {
      localStorage.setItem("heronika_admin_custom_notes", JSON.stringify(next));
    } catch {}
    setNewNoteTitle("");
    setNewNoteContent("");
    setNewNoteOpen(false);
  };

  const handleDeleteCustomNote = (id: string) => {
    const next = staffNotes.filter(n => n.id !== id);
    setStaffNotes(next);
    try {
      localStorage.setItem("heronika_admin_custom_notes", JSON.stringify(next));
    } catch {}
  };

  const categories = useMemo(() => {
    return [
      "All",
      "Recent Highlights",
      "Moderation & Appeals",
      "Rules & Content",
      "Accounts & Security",
      "Store & Monetization",
      "System & Controls",
    ];
  }, []);

  const filteredGuides = useMemo(() => {
    return FEATURE_GUIDES.filter(guide => {
      if (selectedCategory !== "All" && guide.category !== selectedCategory) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      const matchTitle = guide.title.toLowerCase().includes(q);
      const matchSummary = guide.summary.toLowerCase().includes(q);
      const matchCategory = guide.category.toLowerCase().includes(q);
      const matchSteps = guide.howToUse.steps.some(
        s => s.title.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q)
      );
      return matchTitle || matchSummary || matchCategory || matchSteps;
    });
  }, [searchQuery, selectedCategory]);

  const readCount = useMemo(() => {
    return Object.values(readGuides).filter(Boolean).length;
  }, [readGuides]);

  return (
    <div className="space-y-8 pb-12">
      {/* ── Top Hero Banner ── */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 via-background to-primary/10 p-6 md:p-8 shadow-xl">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-20 w-80 h-80 rounded-full bg-primary/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-heading font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 animate-pulse text-amber-400" />
              What's New & Feature Guide
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-black text-white uppercase tracking-wide">
              Newly Added Features & How-To Guides
            </h1>
            <p className="text-muted-foreground text-sm font-sans leading-relaxed">
              Explore all recently developed tools, systems, and controls. Each feature below includes an interactive, step-by-step <strong>"How to Use"</strong> guide with direct jump shortcuts to the corresponding admin tabs!
            </p>
          </div>

          {/* Quick Stats Pill */}
          <div className="flex md:flex-col gap-3 shrink-0">
            <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-md">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <div className="text-lg font-heading font-black text-white">{FEATURE_GUIDES.length} Features</div>
                <div className="text-[11px] text-muted-foreground uppercase font-sans tracking-wider">Fully Documented</div>
              </div>
            </div>

            <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-black/40 border border-white/10 backdrop-blur-md">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-lg font-heading font-black text-white">{readCount} / {FEATURE_GUIDES.length}</div>
                <div className="text-[11px] text-muted-foreground uppercase font-sans tracking-wider">Guides Reviewed</div>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="mt-8 pt-6 border-t border-white/10 space-y-4">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search features by name, keyword, or how-to steps (e.g. 'discord', 'appeal', 'store', 'export')..."
              className="w-full pl-11 pr-10 py-3 rounded-2xl bg-black/50 border border-border/60 text-white placeholder-muted-foreground/60 text-sm font-sans focus:outline-none focus:border-amber-400/70 focus:ring-1 focus:ring-amber-400/50 transition-all shadow-inner"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-muted-foreground hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {categories.map(cat => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-heading font-bold uppercase tracking-wider shrink-0 transition-all ${
                    active
                      ? "bg-amber-500 text-black shadow-[0_0_15px_rgba(245,158,11,0.35)] font-black"
                      : "bg-white/[0.04] text-muted-foreground hover:text-white hover:bg-white/[0.08] border border-white/5"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Internal Staff Notes / Update Announcements ── */}
      <div className="rounded-2xl border border-border/40 bg-card p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-heading font-bold text-white uppercase tracking-wider">
                Staff Team Update Board
              </h2>
              <p className="text-xs text-muted-foreground font-sans">
                Internal patch notes & guidelines posted by server management for the staff team
              </p>
            </div>
          </div>
          <button
            onClick={() => setNewNoteOpen(!newNoteOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 text-xs font-heading font-bold uppercase tracking-wider transition-all"
          >
            <Plus className="w-3.5 h-3.5" /> Post Staff Update Note
          </button>
        </div>

        {/* Add Note Form */}
        <AnimatePresence>
          {newNoteOpen && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleAddCustomNote}
              className="p-4 rounded-xl bg-black/40 border border-primary/30 space-y-3 overflow-hidden"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-heading font-bold uppercase text-muted-foreground block mb-1">
                    Update Title
                  </label>
                  <input
                    type="text"
                    value={newNoteTitle}
                    onChange={e => setNewNoteTitle(e.target.value)}
                    placeholder="e.g. Updated Lifesteal Rules & Kit Config"
                    className="w-full px-3 py-2 rounded-xl bg-background border border-border/50 text-white text-xs font-sans focus:outline-none focus:border-primary"
                    required
                  />
                </div>
                <div>
                  <label className="text-[11px] font-heading font-bold uppercase text-muted-foreground block mb-1">
                    Tag / Category
                  </label>
                  <input
                    type="text"
                    value={newNoteTag}
                    onChange={e => setNewNoteTag(e.target.value)}
                    placeholder="e.g. Maintenance, Patch Notes, Policy"
                    className="w-full px-3 py-2 rounded-xl bg-background border border-border/50 text-white text-xs font-sans focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-heading font-bold uppercase text-muted-foreground block mb-1">
                  What was updated & how staff should handle it
                </label>
                <textarea
                  rows={3}
                  value={newNoteContent}
                  onChange={e => setNewNoteContent(e.target.value)}
                  placeholder="Describe what was added or changed, and any instructions for moderators/staff..."
                  className="w-full px-3 py-2 rounded-xl bg-background border border-border/50 text-white text-xs font-sans focus:outline-none focus:border-primary resize-none"
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewNoteOpen(false)}
                  className="px-3 py-1.5 rounded-xl border border-border/40 text-muted-foreground hover:text-white text-xs font-heading uppercase"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-primary to-accent text-white font-heading font-bold uppercase text-xs hover:opacity-90 shadow-sm"
                >
                  Publish Note
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Existing Notes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {staffNotes.map(note => (
            <div
              key={note.id}
              className="p-3.5 rounded-xl bg-background/50 border border-border/30 hover:border-border/60 transition-all flex flex-col justify-between space-y-2 group"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-heading font-bold px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20 uppercase tracking-wider">
                    {note.tag}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground/60 font-sans">{note.date}</span>
                    <button
                      onClick={() => handleDeleteCustomNote(note.id)}
                      title="Delete Note"
                      className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-red-400 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <h3 className="font-heading font-bold text-white text-xs leading-snug">{note.title}</h3>
                <p className="text-[11px] text-muted-foreground font-sans line-clamp-3 leading-relaxed">
                  {note.content}
                </p>
              </div>
              <div className="text-[10px] text-muted-foreground/50 font-sans pt-1 border-t border-white/5">
                Posted by {note.author}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Feature Cards Section Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-xl font-display font-black text-white uppercase tracking-wider flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-400" />
            Detailed Feature Walkthroughs ({filteredGuides.length})
          </h2>
          <p className="text-xs text-muted-foreground font-sans">
            Click on any feature card to view its complete step-by-step "How to Use" guide, code examples, and direct jump shortcuts.
          </p>
        </div>

        <button
          onClick={() => {
            if (expandedCardId) setExpandedCardId(null);
            else setExpandedCardId(filteredGuides[0]?.id || null);
          }}
          className="text-xs font-heading font-bold uppercase tracking-wider text-muted-foreground hover:text-white px-3 py-1.5 rounded-xl border border-border/40 hover:bg-white/5 transition-colors"
        >
          {expandedCardId ? "Collapse Active Guide" : "Expand First Guide"}
        </button>
      </div>

      {/* ── Feature Cards List ── */}
      <div className="space-y-4">
        {filteredGuides.length === 0 ? (
          <div className="p-12 text-center rounded-2xl border border-border/40 bg-card space-y-3">
            <Search className="w-10 h-10 text-muted-foreground mx-auto opacity-50" />
            <h3 className="font-heading font-bold text-white text-base uppercase">No matching features found</h3>
            <p className="text-xs text-muted-foreground font-sans max-w-md mx-auto">
              We couldn't find any feature guide matching "{searchQuery}". Try searching for another keyword or select "All" categories.
            </p>
            <button
              onClick={() => { setSearchQuery(""); setSelectedCategory("All"); }}
              className="mt-2 px-4 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/30 text-xs font-heading font-bold uppercase tracking-wider transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filteredGuides.map(guide => {
            const isExpanded = expandedCardId === guide.id;
            const isRead = !!readGuides[guide.id];
            const Icon = guide.icon;

            return (
              <div
                key={guide.id}
                className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? "bg-card border-amber-500/40 shadow-lg shadow-amber-500/5 ring-1 ring-amber-500/20"
                    : "bg-card/70 border-border/40 hover:border-border hover:bg-card"
                }`}
              >
                {/* Card Main Bar */}
                <div
                  onClick={() => setExpandedCardId(isExpanded ? null : guide.id)}
                  className="p-5 sm:p-6 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl ${guide.iconBg} border flex items-center justify-center shrink-0 shadow-sm`}>
                      <Icon className={`w-5 h-5 ${guide.iconColor}`} />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-heading font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${guide.badgeColor}`}>
                          {guide.badge}
                        </span>
                        <span className="text-[10px] font-heading uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-muted-foreground">
                          {guide.category}
                        </span>
                        {isRead && (
                          <span className="text-[10px] font-heading uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                            <Check className="w-3 h-3" /> Read
                          </span>
                        )}
                      </div>

                      <h3 className="font-heading font-bold text-white text-base sm:text-lg tracking-wide group-hover:text-primary transition-colors">
                        {guide.title}
                      </h3>

                      <p className="text-xs text-muted-foreground font-sans line-clamp-2 leading-relaxed">
                        {guide.summary}
                      </p>
                    </div>
                  </div>

                  {/* Right side controls */}
                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={e => toggleRead(guide.id, e)}
                      title={isRead ? "Mark as Unread" : "Mark as Understood & Read"}
                      className={`p-2 rounded-xl border text-xs font-heading font-bold uppercase transition-all flex items-center gap-1.5 ${
                        isRead
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25"
                          : "bg-white/[0.03] border-border/40 text-muted-foreground hover:text-white hover:bg-white/10"
                      }`}
                    >
                      <CheckCircle2 className={`w-4 h-4 ${isRead ? "text-emerald-400" : "text-muted-foreground"}`} />
                      <span className="hidden sm:inline">{isRead ? "Reviewed" : "Mark Read"}</span>
                    </button>

                    {guide.targetTab && (
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          onNavigate(guide.targetTab!);
                        }}
                        title={`Jump directly to ${guide.targetTabLabel || guide.targetTab}`}
                        className="px-3 py-2 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/25 text-xs font-heading font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-sm"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Open</span> Tab
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <div className={`p-2 rounded-xl text-muted-foreground transition-transform duration-200 ${isExpanded ? "rotate-180 text-amber-400" : ""}`}>
                      <ChevronDown className="w-5 h-5" />
                    </div>
                  </div>
                </div>

                {/* Expanded "How to Use" Section */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="border-t border-border/40 bg-black/30 p-5 sm:p-7 space-y-6"
                    >
                      {/* Section Title */}
                      <div className="flex items-center justify-between pb-3 border-b border-white/5 flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <Sliders className="w-4 h-4 text-amber-400" />
                          <span className="font-heading font-black text-white text-xs uppercase tracking-wider">
                            Step-By-Step "How to Use" Guide
                          </span>
                        </div>
                        {guide.targetTab && (
                          <span className="text-[11px] font-sans text-muted-foreground">
                            Located in: <strong className="text-white">{guide.targetTabLabel || guide.targetTab}</strong>
                          </span>
                        )}
                      </div>

                      {/* Numbered Steps */}
                      <div className="space-y-3.5">
                        {guide.howToUse.steps.map(step => (
                          <div
                            key={step.stepNumber}
                            className="flex items-start gap-3.5 p-3.5 rounded-xl bg-background/60 border border-border/30 hover:border-border/60 transition-all"
                          >
                            <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center font-heading font-bold text-xs shrink-0 mt-0.5 shadow-inner">
                              {step.stepNumber}
                            </div>
                            <div className="flex-1 min-w-0 space-y-1">
                              <h4 className="font-heading font-bold text-white text-sm">
                                {step.title}
                              </h4>
                              <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                                {step.desc}
                              </p>
                              {step.codeSnippet && (
                                <div className="mt-2 relative">
                                  <pre className="p-3 rounded-lg bg-black/60 border border-white/10 text-xs font-mono text-emerald-400 overflow-x-auto">
                                    {step.codeSnippet}
                                  </pre>
                                  <button
                                    onClick={() => handleCopyCode(step.codeSnippet!, `step-${guide.id}-${step.stepNumber}`)}
                                    className="absolute right-2 top-2 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[10px] font-heading uppercase text-white transition-colors"
                                  >
                                    {copiedCode === `step-${guide.id}-${step.stepNumber}` ? "Copied!" : "Copy"}
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Pro Tips & Best Practices Callout */}
                      {guide.howToUse.proTips && guide.howToUse.proTips.length > 0 && (
                        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-2">
                          <div className="flex items-center gap-2 text-amber-400 font-heading font-bold text-xs uppercase tracking-wider">
                            <Lightbulb className="w-4 h-4 shrink-0" />
                            Important Tips & Best Practices
                          </div>
                          <ul className="space-y-1.5 pl-6 list-disc text-xs text-amber-200/80 font-sans">
                            {guide.howToUse.proTips.map((tip, idx) => (
                              <li key={idx}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Quick Example */}
                      {guide.howToUse.quickExample && (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-white/[0.02] border border-white/5 text-xs text-muted-foreground font-sans">
                          <Info className="w-4 h-4 text-primary shrink-0" />
                          <span>{guide.howToUse.quickExample}</span>
                        </div>
                      )}

                      {/* Bottom Action Footer */}
                      <div className="pt-2 flex items-center justify-between flex-wrap gap-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={e => toggleRead(guide.id, e)}
                            className={`px-4 py-2 rounded-xl text-xs font-heading font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
                              isRead
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-white/5 text-muted-foreground hover:text-white border border-white/10"
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {isRead ? "Mark as Not Reviewed" : "Mark as Understood & Finished"}
                          </button>
                        </div>

                        {guide.targetTab && (
                          <button
                            type="button"
                            onClick={() => onNavigate(guide.targetTab!)}
                            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-display font-black uppercase tracking-wider text-xs shadow-[0_0_20px_rgba(245,158,11,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
                          >
                            <Zap className="w-4 h-4 fill-current" />
                            Take Me to {guide.targetTabLabel || guide.targetTab}
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
