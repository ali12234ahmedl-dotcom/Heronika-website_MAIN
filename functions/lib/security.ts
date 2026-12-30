const encoder = new TextEncoder();

export const EMAIL_CODE_MAX_ATTEMPTS = 5;
export const EMAIL_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export const ADMIN_VALID_ROLES = [
  "apex",
  "administrator",
  "admin",
  "owner",
  "co-owner",
  "supervisor",
  "associate",
  "tier test coordinator",
  "tier test manager",
  "apprentice",
  "developer",
  "developer+",
  "builder",
  "staff",
];

export const ADMIN_COOKIE_NAME = "hn_admin_session";
export const PLAYER_COOKIE_NAME = "hn_player_session";

export const TRUE_OWNER_ROLES = new Set(["owner", "co-owner", "apex"]);
export const EXECUTIVE_ROLES = new Set(["owner", "co-owner", "apex", "administrator", "admin"]);
export const ELEVATED_STAFF_ROLES = new Set(["owner", "co-owner", "apex", "administrator", "admin", "supervisor"]);

export const PRIVILEGED_PERMISSIONS = new Set([
  "*",
  "manage_permissions",
  "manage_roles",
  "manage_staff",
]);

function splitRoles(role?: string | null): string[] {
  if (!role || typeof role !== "string") return [];
  return role.split(",").map((r) => r.trim().toLowerCase()).filter(Boolean);
}

export function isTrueOwner(role?: string | null): boolean {
  return splitRoles(role).some((r) => TRUE_OWNER_ROLES.has(r));
}

export function hasExecutiveRole(role?: string | null): boolean {
  return splitRoles(role).some((r) => EXECUTIVE_ROLES.has(r));
}

export function hasElevatedStaffRole(role?: string | null): boolean {
  return splitRoles(role).some((r) => ELEVATED_STAFF_ROLES.has(r));
}

export function getRoleRank(role?: string | null): number {
  const roles = splitRoles(role);
  let best = 0;
  for (const r of roles) {
    if (r === "owner") best = Math.max(best, 100);
    else if (r === "co-owner" || r === "apex") best = Math.max(best, 90);
    else if (r === "administrator" || r === "admin") best = Math.max(best, 70);
    else if (r === "supervisor") best = Math.max(best, 50);
    else if (ADMIN_VALID_ROLES.includes(r)) best = Math.max(best, 20);
  }
  return best;
}

export function containsPrivilegedPermission(raw: unknown): boolean {
  if (!raw) return false;
  if (Array.isArray(raw)) {
    return raw.some((p) => PRIVILEGED_PERMISSIONS.has(String(p).trim().toLowerCase()));
  }
  if (typeof raw === "string") {
    try {
      return containsPrivilegedPermission(JSON.parse(raw));
    } catch {
      return PRIVILEGED_PERMISSIONS.has(raw.trim().toLowerCase());
    }
  }
  if (typeof raw === "object") {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (v === true && PRIVILEGED_PERMISSIONS.has(k.trim().toLowerCase())) {
        return true;
      }
    }
  }
  return false;
}

export function parseCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return null;
}

function shouldUseSecureCookie(request: Request): boolean {
  try {
    const url = new URL(request.url);
    if (url.protocol === "https:") return true;
    const host = url.hostname.toLowerCase();
    return host !== "localhost" && host !== "127.0.0.1";
  } catch {
    return true;
  }
}

export function buildSessionCookie(name: string, value: string, maxAgeSec: number, request: Request): string {
  const secure = shouldUseSecureCookie(request) ? "; Secure" : "";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}

export function clearSessionCookie(name: string, request: Request): string {
  const secure = shouldUseSecureCookie(request) ? "; Secure" : "";
  return `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function isAllowedMutationOrigin(request: Request, configuredOrigins?: string): boolean {
  const requestOrigin = (() => {
    try {
      return new URL(request.url).origin;
    } catch {
      return "";
    }
  })();

  const allowed = new Set(DEFAULT_ALLOWED_ORIGINS);
  if (requestOrigin) allowed.add(requestOrigin);
  if (configuredOrigins) {
    for (const o of configuredOrigins.split(",")) {
      const clean = o.trim();
      if (clean && clean !== "*") allowed.add(clean);
    }
  }

  const origin = request.headers.get("origin");
  if (origin) return allowed.has(origin);

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowed.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  // Require Origin or Referer on cookie-authenticated state changes
  return false;
}

export function hasStaffRole(role?: string | null): boolean {
  if (!role || typeof role !== "string") return false;
  const roles = role.split(",").map((r) => r.trim().toLowerCase()).filter(Boolean);
  return roles.some((r) => ADMIN_VALID_ROLES.includes(r));
}

export function parseOverridesObject(raw: unknown): Record<string, boolean> {
  if (!raw) return {};
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  return parsed as Record<string, boolean>;
}

export function hasAnyStaffPrivilege(role?: string | null, overrides?: unknown): boolean {
  if (hasStaffRole(role)) return true;
  const parsedOverrides = parseOverridesObject(overrides);
  return Object.values(parsedOverrides).some((v) => v === true);
}

/** Strict allowlist for public site settings. Secrets are NEVER returned. */
export function pickPublicSettings(row: Record<string, any> | null | undefined, roleColors: unknown = {}) {
  const src = row ?? {};
  return {
    serverName: src.serverName ?? "SERVER NAME",
    serverIp: src.serverIp ?? "servername.net",
    discordUrl: src.discordUrl ?? "https://discord.gg/servername",
    primaryColor: src.primaryColor ?? "0 84% 60%",
    secondaryColor: src.secondaryColor ?? "25 95% 53%",
    bannerEnabled: Boolean(src.bannerEnabled),
    bannerText: src.bannerText ?? "",
    bannerColor: src.bannerColor ?? "primary",
    bannerLink: src.bannerLink ?? "",
    maintenanceMode: Boolean(src.maintenanceMode),
    maintenanceMessage: src.maintenanceMessage ?? "We are performing scheduled maintenance.",
    maintenanceSubtitle: src.maintenanceSubtitle ?? "We'll be back shortly. Follow our Discord for live updates.",
    faviconUrl: src.faviconUrl ?? "",
    logoUrl: src.logoUrl ?? "",
    tickerText: src.tickerText ?? "",
    partnerAppsOpen: Boolean(src.partnerAppsOpen),
    staffAppsOpen: Boolean(src.staffAppsOpen),
    builderAppsOpen: Boolean(src.builderAppsOpen),
    developerAppsOpen: Boolean(src.developerAppsOpen),
    banAppealsOpen: Boolean(src.banAppealsOpen),
    roleColors,
    updatedAt: src.updatedAt ?? null,
  };
}

export function generateSecureCode(digits = 6): string {
  const min = 10 ** (digits - 1);
  const range = 9 * min; // e.g., 900000 for 6 digits
  const limit = Math.floor(0x100000000 / range) * range;
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return String(min + (buf[0] % range));
    }
  }
}

export async function hashVerificationCode(
  code: string,
  email: string,
  purpose: string,
  secret: string,
  accountId?: number | null,
): Promise<string> {
  const normalized = `${purpose.trim().toLowerCase()}|${email.trim().toLowerCase()}|${accountId ?? ""}|${code.trim()}`;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(normalized));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

const ALLOWED_IMAGE_DATA_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
]);

/** Safe attachment sanitizer: rejects SVG, HTML, javascript:, and unknown data URLs. */
export function sanitizeAttachmentUrl(url?: unknown): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed.slice(0, 1000);
  }
  if (trimmed.startsWith("data:") && trimmed.length <= 3 * 1024 * 1024) {
    const match = trimmed.match(/^data:([^;,]+)(;base64)?,/i);
    if (!match) return null;
    const mime = match[1].trim().toLowerCase();
    if (!ALLOWED_IMAGE_DATA_MIMES.has(mime)) return null;
    return trimmed;
  }
  return null;
}

const ALLOWED_LOGO_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/x-icon",
  "image/vnd.microsoft.icon",
]);

export function isAllowedLogoMime(mime?: string | null): boolean {
  if (!mime) return false;
  const clean = mime.split(";")[0].trim().toLowerCase();
  return ALLOWED_LOGO_MIMES.has(clean);
}

const DEFAULT_LOGO_ALLOWED_HOSTS = new Set([
  "heronika.net",
  "www.heronika.net",
  "heronika.com",
  "www.heronika.com",
  "heronika-website.pages.dev",
  "cdn.discordapp.com",
  "media.discordapp.net",
  "i.imgur.com",
  "imgur.com",
  "raw.githubusercontent.com",
  "avatars.githubusercontent.com",
  "crafatar.com",
  "mc-heads.net",
  "minotar.net",
]);

function isPrivateOrLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (h === "localhost" || h === "0.0.0.0" || h === "::1" || h.endsWith(".local") || h.endsWith(".internal")) {
    return true;
  }
  if (h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80:")) return true;
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

export function validateLogoFetchUrl(
  rawUrl: string,
  requestOrigin: string,
  extraAllowedHosts?: string,
): URL | null {
  try {
    const parsed = new URL(rawUrl, requestOrigin);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.origin === requestOrigin) return parsed;
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrLocalHost(host)) return null;

    const allowed = new Set(DEFAULT_LOGO_ALLOWED_HOSTS);
    if (extraAllowedHosts) {
      for (const h of extraAllowedHosts.split(",")) {
        const clean = h.trim().toLowerCase();
        if (clean) allowed.add(clean);
      }
    }
    if (allowed.has(host)) return parsed;
    return null;
  } catch {
    return null;
  }
}

const DEFAULT_ALLOWED_ORIGINS = new Set([
  "https://heronika.net",
  "https://www.heronika.net",
  "https://heronika.com",
  "https://www.heronika.com",
  "https://heronika-website.pages.dev",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://localhost:8788",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:8788",
]);

export function resolveCorsHeaders(request: Request, configuredOrigins?: string): Record<string, string> {
  const origin = request.headers.get("origin");
  const requestOrigin = (() => {
    try {
      return new URL(request.url).origin;
    } catch {
      return "";
    }
  })();

  const allowed = new Set(DEFAULT_ALLOWED_ORIGINS);
  if (requestOrigin) allowed.add(requestOrigin);
  if (configuredOrigins) {
    for (const o of configuredOrigins.split(",")) {
      const clean = o.trim();
      if (clean && clean !== "*") allowed.add(clean);
    }
  }

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
  };

  if (origin && allowed.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  } else if (!origin && requestOrigin) {
    headers["Access-Control-Allow-Origin"] = requestOrigin;
  }

  return headers;
}

export function parsePriceToCents(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

export function formatCents(cents: number): string {
  const safe = Math.max(0, Math.round(cents));
  if (safe % 100 === 0) return String(safe / 100);
  return (safe / 100).toFixed(2);
}

/** Simple sliding-window in-memory rate limiter. */
export class MemoryRateLimiter {
  private readonly store = new Map<string, { count: number; firstSeen: number }>();
  private readonly maxHits: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;

  constructor(maxHits: number, windowMs: number, maxEntries = 2000) {
    this.maxHits = maxHits;
    this.windowMs = windowMs;
    this.maxEntries = maxEntries;
  }

  check(key: string): { allowed: boolean; retryAfterSec?: number } {
    const now = Date.now();
    const entry = this.store.get(key);
    if (!entry || now - entry.firstSeen >= this.windowMs) {
      this.store.set(key, { count: 1, firstSeen: now });
      this.cleanup(now);
      return { allowed: true };
    }
    entry.count += 1;
    if (entry.count > this.maxHits) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.firstSeen + this.windowMs - now) / 1000));
      return { allowed: false, retryAfterSec };
    }
    return { allowed: true };
  }

  private cleanup(now: number) {
    if (this.store.size <= this.maxEntries) return;
    for (const [k, v] of this.store.entries()) {
      if (now - v.firstSeen >= this.windowMs) this.store.delete(k);
    }
  }
}
