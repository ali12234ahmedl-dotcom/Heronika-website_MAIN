import type { Client } from "@libsql/client/web";
import { eq, desc, asc, count, sql, and, gt, or, isNull } from "drizzle-orm";
import * as schema from "../../api-server/lib/db/src/schema";
import { createDb, type Db } from "../lib/db";
import { initDb } from "../lib/init";
import { signToken, verifyToken, ADMIN_TOKEN_TTL_SEC, PLAYER_TOKEN_TTL_SEC, type TokenPayload } from "../lib/jwt";
import { hashPassword, verifyPassword, needsRehash, MIN_PASSWORD_LENGTH } from "../lib/password";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_VALID_ROLES,
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_TTL_MS,
  MAX_LOGO_BYTES,
  MemoryRateLimiter,
  PLAYER_COOKIE_NAME,
  buildSessionCookie,
  clearSessionCookie,
  constantTimeEqual,
  containsPrivilegedPermission,
  formatCents,
  generateSecureCode,
  getRoleRank,
  hasAnyStaffPrivilege,
  hasElevatedStaffRole,
  hasStaffRole,
  hashVerificationCode,
  isAllowedLogoMime,
  isAllowedMutationOrigin,
  isTrueOwner,
  parseCookie,
  parseOverridesObject,
  parsePriceToCents,
  pickPublicSettings,
  resolveCorsHeaders,
  sanitizeAttachmentUrl,
  validateLogoFetchUrl,
} from "../lib/security";

interface Env {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  JWT_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
  BREVO_SENDER_NAME?: string;
  DISCORD_BOT_TOKEN?: string;
  DISCORD_GUILD_ID?: string;
  DISCORD_PUBLIC_KEY?: string;
  CORS_ORIGINS?: string;
  LOGO_ALLOWED_HOSTS?: string;
  PAYMENT_WEBHOOK_SECRET?: string;
  ADMIN_BOOTSTRAP_PASSWORD?: string;
  /**
   * Shared secret for the Discord bot's /bot/sync call. The bot holds this
   * instead of a database credential, so losing it costs one endpoint rather
   * than the whole database.
   */
  BOT_API_SECRET?: string;
}

interface HandlerCtx {
  request: Request;
  env: Env;
  params: string[];
  pathParams: Record<string, string>;
  body: any;
  rawBody: string;
  db: Db;
  admin?: TokenPayload;
  player?: TokenPayload;
}

type Handler = (ctx: HandlerCtx) => Promise<Response> | Response;

interface Route {
  method: string;
  pattern: string[];
  handler: Handler;
  needsDb?: boolean;
}

/**
 * The key every login token is signed with.
 *
 * There used to be a hardcoded fallback here, used whenever JWT_SECRET was
 * missing from the environment. That is worse than no authentication at all:
 * the fallback lives in this repository and in every commit of its history,
 * and anyone holding it can sign a token claiming to be the owner. No password
 * needed, no account needed, nothing in the logs to see.
 *
 * So there is no fallback now. A missing secret stops logins with a message
 * that says exactly what to do, instead of quietly letting the site run on a
 * key that is effectively public.
 *
 * Set it in Cloudflare Pages -> Settings -> Environment variables. Any long
 * random string; changing it signs everyone out, which is the point.
 */
const getSecret = (env: Env): string => {
  const secret = env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET is not set. Add it in Cloudflare Pages > Settings > " +
      "Environment variables before anyone can sign in.",
    );
  }
  return secret;
};

const STAFF_REQUEST_COOLDOWN_MS = 2 * 60 * 1000;
const STAFF_IGNORE_TIMEOUT_MS = 5 * 60 * 1000;

function encodeStaffRequest(messageId: number, requester: string, action: string): string {
  return `staff:${action}:${btoa(JSON.stringify({ messageId, requester }))}`;
}

function decodeStaffRequest(customId: string): { messageId: number; requester: string } | null {
  if (!customId.startsWith("staff:")) return null;
  try {
    const value = JSON.parse(atob(customId.split(":").slice(2).join(":")));
    if (!Number.isInteger(value.messageId) || typeof value.requester !== "string" || !value.requester) return null;
    return value;
  } catch {
    return null;
  }
}

async function verifyDiscordInteraction(request: Request, rawBody: string, publicKey: string): Promise<boolean> {
  const signature = request.headers.get("x-signature-ed25519");
  const timestamp = request.headers.get("x-signature-timestamp");
  if (!signature || !timestamp) return false;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      Uint8Array.from(publicKey.match(/.{1,2}/g) || [], (part) => parseInt(part, 16)),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      "Ed25519",
      key,
      Uint8Array.from(signature.match(/.{1,2}/g) || [], (part) => parseInt(part, 16)),
      new TextEncoder().encode(timestamp + rawBody),
    );
  } catch {
    return false;
  }
}




let dbCache: { db: Db; client: Client } | null = null;
let initPromise: Promise<void> | null = null;

function getDb(env: Env): { db: Db; client: Client } {
  if (!dbCache) dbCache = createDb(env);
  return dbCache;
}

async function ensureReady(env: Env): Promise<{ db: Db; client: Client }> {
  const { db, client } = getDb(env);
  if (!initPromise) {
    initPromise = initDb(client, db, {
      adminBootstrapPassword: env.ADMIN_BOOTSTRAP_PASSWORD,
    }).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return { db, client };
}




function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function jsonWithCookies(data: unknown, cookies: string[], status = 200): Response {
  const headers = new Headers({ "Content-Type": "application/json" });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(JSON.stringify(data), { status, headers });
}

function extractAuthToken(
  ctx: HandlerCtx,
  cookieName: string,
): { token: string | null; csrfError?: Response } {
  const authHeader = ctx.request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const t = authHeader.slice(7).trim();
    if (t) return { token: t };
  }
  const cookieToken = parseCookie(ctx.request.headers.get("cookie"), cookieName);
  if (!cookieToken) return { token: null };
  const method = ctx.request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    if (!isAllowedMutationOrigin(ctx.request, ctx.env.CORS_ORIGINS)) {
      return { token: null, csrfError: error("Cross-origin request blocked", 403) };
    }
  }
  return { token: cookieToken };
}

function error(message: string, status = 500): Response {
  return json({ error: message }, status);
}

function randomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sanitizeText(s: unknown, maxLen = 350): string {
  if (typeof s !== "string") return "";
  let clean = s.replace(/<[^>]*>/g, ""); // strip all HTML tags
  clean = clean.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  clean = clean.replace(/\n{3,}/g, "\n\n"); // collapse multiple newlines to max 2
  clean = clean.trim();
  if (clean.length > maxLen) {
    clean = clean.slice(0, maxLen);
  }
  return clean;
}

async function writeAuditLog(
  ctx: HandlerCtx,
  action: string,
  target: string,
  details?: Record<string, unknown> | null,
  actorOverride?: { username: string; role?: string }
): Promise<void> {
  try {
    let actor = actorOverride?.username || ctx.admin?.username || "";
    let actorRole = actorOverride?.role || ctx.admin?.role || "";

    if (!actor) {
      const adminTok = extractAuthToken(ctx, ADMIN_COOKIE_NAME).token;
      if (adminTok) {
        const payload = await verifyToken(adminTok, getSecret(ctx.env));
        if (payload?.username) {
          actor = payload.username;
          actorRole = payload.role || "";
        }
      }
    }
    if (!actor) actor = "system";

    await ctx.db.insert(schema.auditLogTable).values({
      action,
      actor,
      actorRole,
      target,
      details: details ? JSON.stringify(details) : null,
      createdAt: Date.now(),
    });
  } catch (err) {
    console.error("writeAuditLog error:", err);
  }
}

interface DiscordField {
  name: string;
  value: string;
  inline?: boolean;
}

async function sendDiscordWebhookNotification(
  ctx: HandlerCtx,
  embed: {
    title: string;
    description?: string;
    color?: number;
    fields?: DiscordField[];
    thumbnailUrl?: string;
    footerText?: string;
  }
): Promise<void> {
  try {
    const [settings] = await ctx.db
      .select({
        serverName: schema.siteSettingsTable.serverName,
        logoUrl: schema.siteSettingsTable.logoUrl,
        discordWebhookUrl: schema.siteSettingsTable.discordWebhookUrl,
      })
      .from(schema.siteSettingsTable)
      .limit(1);

    const webhookUrl = settings?.discordWebhookUrl?.trim() || (ctx.env as any)?.DISCORD_WEBHOOK_URL;
    if (!webhookUrl) return;

    const serverName = settings?.serverName || "Heronika";
    const logoUrl = settings?.logoUrl || undefined;

    const cleanFields = (embed.fields || [])
      .map(f => ({
        name: String(f.name || "").slice(0, 250) || "Field",
        value: String(f.value || "").trim().slice(0, 1020) || "N/A",
        inline: !!f.inline,
      }))
      .filter(f => f.name.length > 0 && f.value.length > 0);

    const payload = {
      username: `${serverName} Alerts`,
      avatar_url: logoUrl,
      embeds: [
        {
          title: String(embed.title || "Notification").slice(0, 250),
          description: embed.description ? String(embed.description).slice(0, 2000) : undefined,
          color: embed.color ?? 0x5865F2,
          fields: cleanFields.length > 0 ? cleanFields : undefined,
          thumbnail: embed.thumbnailUrl ? { url: embed.thumbnailUrl } : undefined,
          timestamp: new Date().toISOString(),
          footer: {
            text: String(embed.footerText || `${serverName} Staff Alerts`).slice(0, 250),
            icon_url: logoUrl,
          },
        },
      ],
    };

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Discord webhook alert rejected:", res.status, errText);
    }
  } catch (err) {
    console.error("Discord webhook alert error:", err);
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function verifyTurnstile(token: unknown, env: Env): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || typeof token !== "string" || token.length < 4) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

async function sendVerificationEmail(email: string, code: string, env: Env): Promise<{ ok: true } | { ok: false; message: string }> {
  const apiKey = env.BREVO_API_KEY;
  const senderEmail = env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) {
    return { ok: false, message: "Email service is not configured yet. Please contact an admin." };
  }
  const senderName = env.BREVO_SENDER_NAME || "HERONIKA Network";
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email, name: email }],
      subject: "Your HERONIKA verification code",
      htmlContent: `
        <div style="background:#0a0a0a;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
          <div style="max-width:480px;margin:0 auto;background:#111;border:1px solid #2a2a2a;border-radius:16px;overflow:hidden;">
            <div style="background:linear-gradient(90deg,#7c3aed,#a855f7,#f5c518);height:6px;"></div>
            <div style="padding:32px;">
              <div style="text-align:center;font-size:22px;font-weight:bold;letter-spacing:2px;color:#fff;">HERONIKA <span style="color:#a855f7;">NETWORK</span></div>
              <p style="color:#a1a1a1;font-size:14px;line-height:1.6;margin:20px 0 24px;text-align:center;">
                Welcome! Use the code below to verify your email and finish creating your account.
              </p>
              <div style="text-align:center;background:#161616;border:1px dashed #7c3aed;border-radius:12px;padding:18px;letter-spacing:10px;font-size:30px;font-weight:bold;color:#f5c518;">
                ${code}
              </div>
              <p style="color:#6b6b6b;font-size:12px;text-align:center;margin-top:20px;">This code expires in 10 minutes. If you didn't request this, you can ignore this email.</p>
            </div>
          </div>
        </div>`,
    }),
  });
  if (res.status === 201 || res.ok) return { ok: true };
  const text = await res.text().catch(() => "");
  return { ok: false, message: "Failed to send the verification email. Please try again in a moment." };
}

async function sendAnnouncementBroadcastEmail(
  announcement: { title: string; body: string; type?: string; authorName?: string },
  recipients: { email: string; username?: string }[],
  env: Env
): Promise<{ sent: number; failed: number }> {
  const apiKey = env.BREVO_API_KEY;
  const senderEmail = env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail || recipients.length === 0) {
    return { sent: 0, failed: 0 };
  }
  const senderName = env.BREVO_SENDER_NAME || "HERONIKA Network";
  const typeLabel = (announcement.type || "announcement").toUpperCase();
  const safeTitle = (announcement.title || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const formattedBody = (announcement.body || "")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n\n/g, "</p><p style=\"margin:0 0 16px;color:#d1d5db;line-height:1.7;font-size:15px;\">")
    .replace(/\n/g, "<br/>");

  const badgeColor =
    announcement.type === "event" ? "#ec4899" :
    announcement.type === "maintenance" ? "#f59e0b" :
    announcement.type === "update" ? "#3b82f6" : "#a855f7";

  const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#090a0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="background-color:#090a0f;padding:40px 16px;">
    <div style="max-width:600px;margin:0 auto;background:#13151f;border:1px solid #232738;border-radius:18px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.5);">
      <div style="background:linear-gradient(90deg,#8b5cf6,#ec4899,#f59e0b);height:6px;width:100%;"></div>
      <div style="padding:32px 32px 20px;text-align:center;border-bottom:1px solid #1e2230;">
        <div style="font-size:24px;font-weight:900;letter-spacing:2px;color:#ffffff;text-transform:uppercase;">
          HERONIKA <span style="color:#a855f7;">NETWORK</span>
        </div>
        <div style="margin-top:6px;font-size:13px;color:#9ca3af;letter-spacing:1px;">
          OFFICIAL NETWORK ANNOUNCEMENT
        </div>
      </div>
      <div style="padding:32px;">
        <div style="margin-bottom:16px;">
          <span style="display:inline-block;padding:4px 12px;border-radius:20px;background:${badgeColor}22;border:1px solid ${badgeColor}66;color:${badgeColor};font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">
            ${typeLabel}
          </span>
          <span style="color:#6b7280;font-size:13px;margin-left:10px;">
            by <strong style="color:#e5e7eb;">${(announcement.authorName || "Staff").replace(/</g, "&lt;")}</strong>
          </span>
        </div>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#ffffff;line-height:1.4;">
          ${safeTitle}
        </h1>
        <div style="background:#0c0d14;border:1px solid #1e2230;border-radius:12px;padding:22px;margin-bottom:28px;">
          <p style="margin:0 0 16px;color:#d1d5db;line-height:1.7;font-size:15px;">
            ${formattedBody}
          </p>
        </div>
        <div style="text-align:center;padding:20px 0 10px;">
          <a href="https://heronika.net" target="_blank" style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;border-radius:10px;box-shadow:0 4px 15px rgba(124,58,237,0.4);">
            Visit Website & Dashboard
          </a>
          <div style="margin-top:14px;color:#9ca3af;font-size:13px;">
            Minecraft Server IP: <strong style="color:#f59e0b;font-family:monospace;font-size:14px;">play.heronika.net</strong>
          </div>
        </div>
      </div>
      <div style="background:#0c0d14;padding:24px 32px;border-top:1px solid #1e2230;text-align:center;">
        <p style="margin:0 0 6px;color:#6b7280;font-size:12px;">
          You received this email because you have a registered account on HERONIKA Network.
        </p>
        <p style="margin:0;color:#4b5563;font-size:11px;">
          &copy; ${new Date().getFullYear()} HERONIKA Network. All rights reserved.
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;

  const chunkSize = 50;
  let sentCount = 0;
  let failCount = 0;

  for (let i = 0; i < recipients.length; i += chunkSize) {
    const chunk = recipients.slice(i, i + chunkSize);
    const bccList = chunk.map((r) => ({
      email: r.email.trim(),
      name: (r.username || r.email).trim(),
    }));

    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: senderEmail, name: senderName }],
          bcc: bccList,
          subject: `[HERONIKA] ${announcement.title}`,
          htmlContent,
        }),
      });

      if (res.ok || res.status === 201) {
        sentCount += chunk.length;
      } else {
        const errTxt = await res.text().catch(() => "");
        console.error("Brevo broadcast error:", res.status, errTxt);
        failCount += chunk.length;
      }
    } catch (err) {
      console.error("Brevo broadcast exception:", err);
      failCount += chunk.length;
    }
  }

  return { sent: sentCount, failed: failCount };
}


function match(segments: string[], pattern: string[]): Record<string, string> | null {
  if (segments.length !== pattern.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < segments.length; i++) {
    const p = pattern[i];
    if (p.startsWith(":")) out[p.slice(1)] = decodeURIComponent(segments[i]);
    else if (p !== segments[i]) return null;
  }
  return out;
}

const EMAIL_SEND_LIMITER = new MemoryRateLimiter(3, 10 * 60 * 1000);
const EMAIL_VERIFY_LIMITER = new MemoryRateLimiter(10, 10 * 60 * 1000);

async function issueEmailCode(
  ctx: HandlerCtx,
  email: string,
  purpose: string,
  accountId: number | null,
  clientIp: string,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const em = email.trim().toLowerCase();
  const rate = EMAIL_SEND_LIMITER.check(`${clientIp}|${em}|${purpose}`);
  if (!rate.allowed) {
    return { ok: false, status: 429, message: "Please wait before requesting another code." };
  }

  const recent = await ctx.db
    .select({ id: schema.emailCodesTable.id })
    .from(schema.emailCodesTable)
    .where(and(
      sql`lower(${schema.emailCodesTable.email}) = ${em}`,
      eq(schema.emailCodesTable.purpose, purpose),
      gt(schema.emailCodesTable.createdAt, Date.now() - 45000),
    ))
    .orderBy(desc(schema.emailCodesTable.createdAt))
    .limit(1);
  if (recent.length > 0) {
    return { ok: false, status: 429, message: "Please wait a moment before requesting a new code." };
  }

  const code = generateSecureCode(6);
  const sent = await sendVerificationEmail(em, code, ctx.env);
  if (!sent.ok) return { ok: false, status: 502, message: sent.message };

  // Invalidate any previous unused codes for this email & purpose
  await ctx.db
    .update(schema.emailCodesTable)
    .set({ used: true })
    .where(and(
      sql`lower(${schema.emailCodesTable.email}) = ${em}`,
      eq(schema.emailCodesTable.purpose, purpose),
      eq(schema.emailCodesTable.used, false),
    ));

  const codeHash = await hashVerificationCode(code, em, purpose, getSecret(ctx.env), accountId);
  await ctx.db.insert(schema.emailCodesTable).values({
    email: em,
    code: codeHash,
    purpose,
    accountId,
    attempts: 0,
    requestIp: clientIp,
    createdAt: Date.now(),
    expiresAt: Date.now() + EMAIL_CODE_TTL_MS,
    used: false,
  });

  return { ok: true };
}

async function verifyAndConsumeEmailCode(
  ctx: HandlerCtx,
  email: string,
  codeInput: string,
  purpose: string,
  accountId: number | null | undefined,
  clientIp: string,
): Promise<{ ok: true; id: number } | { ok: false; status: number; message: string }> {
  const em = email.trim().toLowerCase();
  const rate = EMAIL_VERIFY_LIMITER.check(`${clientIp}|${em}|${purpose}`);
  if (!rate.allowed) {
    return { ok: false, status: 429, message: "Too many verification attempts. Please try again later." };
  }

  const conds = [
    sql`lower(${schema.emailCodesTable.email}) = ${em}`,
    eq(schema.emailCodesTable.purpose, purpose),
    eq(schema.emailCodesTable.used, false),
  ];
  if (accountId !== undefined && accountId !== null) {
    conds.push(eq(schema.emailCodesTable.accountId, accountId));
  }

  const [verification] = await ctx.db
    .select()
    .from(schema.emailCodesTable)
    .where(and(...conds))
    .orderBy(desc(schema.emailCodesTable.createdAt))
    .limit(1);

  if (!verification || verification.expiresAt < Date.now()) {
    return { ok: false, status: 400, message: "Invalid or expired verification code." };
  }
  if ((verification.attempts ?? 0) >= EMAIL_CODE_MAX_ATTEMPTS) {
    await ctx.db.update(schema.emailCodesTable).set({ used: true }).where(eq(schema.emailCodesTable.id, verification.id));
    return { ok: false, status: 429, message: "Too many failed attempts. Please request a new code." };
  }

  const expectedHash = await hashVerificationCode(
    codeInput,
    em,
    purpose,
    getSecret(ctx.env),
    verification.accountId ?? null,
  );
  if (!constantTimeEqual(verification.code, expectedHash)) {
    const nextAttempts = (verification.attempts ?? 0) + 1;
    await ctx.db
      .update(schema.emailCodesTable)
      .set({
        attempts: nextAttempts,
        used: nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS,
      })
      .where(eq(schema.emailCodesTable.id, verification.id));
    if (nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      return { ok: false, status: 429, message: "Too many failed attempts. Please request a new code." };
    }
    return { ok: false, status: 400, message: "Invalid or expired verification code." };
  }

  await ctx.db.update(schema.emailCodesTable).set({ used: true }).where(eq(schema.emailCodesTable.id, verification.id));
  return { ok: true, id: verification.id };
}

function getClientIp(request: Request): string {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

function parseJsonStringArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function requireAdmin(ctx: HandlerCtx): Promise<TokenPayload | Response> {
  const { token, csrfError } = extractAuthToken(ctx, ADMIN_COOKIE_NAME);
  if (csrfError) return csrfError;
  if (!token) return error("Unauthorized", 401);
  const payload = await verifyToken(token, getSecret(ctx.env));
  if (!payload) return error("Invalid or expired token", 401);

  // Strictly reject player tokens and require explicit admin token type
  if (payload.type === "player" || payload.type !== "admin") {
    return error("Admin privileges required", 403);
  }

  const tokenVersion = typeof payload.tv === "number" ? payload.tv : 0;

  if (payload.isPlayer) {
    const [playerRow] = await ctx.db
      .select()
      .from(schema.playersTable)
      .where(eq(schema.playersTable.id, payload.id))
      .limit(1);
    if (!playerRow) return error("Session revoked", 401);
    if (playerRow.suspended) return error("Account suspended", 403);
    if ((playerRow.tokenVersion ?? 0) !== tokenVersion) {
      return error("Session expired or revoked", 401);
    }
    const overrides = parseOverridesObject(playerRow.overrides);
    if (!hasAnyStaffPrivilege(playerRow.role, overrides)) {
      return error("Staff privileges required", 403);
    }
    const freshPayload: TokenPayload = {
      ...payload,
      id: playerRow.id,
      username: playerRow.username,
      minecraftUsername: playerRow.minecraftUsername,
      role: playerRow.role,
      permissions: [],
      overrides,
      type: "admin",
      isPlayer: true,
      tv: playerRow.tokenVersion ?? 0,
    };
    ctx.admin = freshPayload;
    return freshPayload;
  }

  const [adminRow] = await ctx.db
    .select()
    .from(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.id, payload.id))
    .limit(1);
  if (!adminRow) return error("Session revoked", 401);
  if ((adminRow.tokenVersion ?? 0) !== tokenVersion) {
    return error("Session expired or revoked", 401);
  }
  const permissions = parseJsonStringArray(adminRow.permissions);
  const overrides = parseOverridesObject(adminRow.overrides);
  if (!hasAnyStaffPrivilege(adminRow.role, overrides) && permissions.length === 0) {
    return error("Staff privileges required", 403);
  }
  const freshPayload: TokenPayload = {
    ...payload,
    id: adminRow.id,
    username: adminRow.username,
    role: adminRow.role,
    permissions,
    overrides,
    type: "admin",
    isPlayer: false,
    tv: adminRow.tokenVersion ?? 0,
  };
  ctx.admin = freshPayload;
  return freshPayload;
}

async function getVerifiedChatActor(ctx: HandlerCtx): Promise<{
  id: number;
  type: "admin" | "player";
  username: string;
  minecraftUsername?: string;
  role: string;
  isStaff: boolean;
} | null> {
  const candidates: Array<string | null> = [
    extractAuthToken(ctx, ADMIN_COOKIE_NAME).token,
    extractAuthToken(ctx, PLAYER_COOKIE_NAME).token,
  ];
  for (const token of candidates) {
    if (!token) continue;
    const payload = await verifyToken(token, getSecret(ctx.env));
    if (!payload) continue;

    if (payload.type === "admin") {
      const adminRes = await requireAdmin(ctx);
      if (adminRes instanceof Response) continue;
      return {
        id: adminRes.id,
        type: "admin",
        username: adminRes.username,
        minecraftUsername: typeof adminRes.minecraftUsername === "string" ? adminRes.minecraftUsername : undefined,
        role: String(adminRes.role || "staff").toLowerCase(),
        isStaff: true,
      };
    }

    if (payload.type === "player") {
      const playerRes = await requirePlayer(ctx);
      if (playerRes instanceof Response) continue;
      const role = String(playerRes.role || "player").toLowerCase();
      return {
        id: playerRes.id,
        type: "player",
        username: playerRes.username,
        minecraftUsername: typeof playerRes.minecraftUsername === "string" ? playerRes.minecraftUsername : undefined,
        role,
        isStaff: hasStaffRole(role),
      };
    }
  }

  return null;
}

async function getOptionalPlayer(ctx: HandlerCtx): Promise<TokenPayload | null> {
  const { token, csrfError } = extractAuthToken(ctx, PLAYER_COOKIE_NAME);
  if (csrfError || !token) return null;
  const res = await requirePlayer(ctx);
  return res instanceof Response ? null : res;
}

const DEFAULT_ROLE_BASE_PERMISSIONS: Record<string, string[]> = {
  apprentice: ["manage_rules", "manage_staff_apps", "manage_dev_apps", "manage_tier_tests"],
  associate: ["manage_staff_apps"],
  supervisor: ["*"],
  "tier test coordinator": ["manage_tier_tests"],
  "tier test manager": ["manage_tier_tests"],
  builder: ["manage_builder_apps"],
  developer: ["manage_dev_apps"],
  "developer+": ["manage_dev_apps"],
  staff: ["manage_staff_apps", "manage_rules"],
};

async function hasEffectivePermission(ctx: HandlerCtx, admin: TokenPayload, permKey: string): Promise<boolean> {
  const role = String(admin.role || "").toLowerCase().trim();
  if (["apex", "administrator", "admin", "owner", "co-owner"].includes(role)) return true;
  if (permKey === "dashboard") return true;

  // 1. Check overrides
  let overrides: Record<string, boolean> = {};
  if ((admin as any).overrides) {
    const o = (admin as any).overrides;
    if (typeof o === "string") {
      try { overrides = JSON.parse(o); } catch {}
    } else if (typeof o === "object" && o !== null) {
      overrides = o;
    }
  }
  if (overrides[permKey] === true) return true;
  if (overrides[permKey] === false) return false;

  // 2. Direct permissions
  let directPerms: string[] = [];
  if (Array.isArray((admin as any).permissions)) directPerms = (admin as any).permissions;
  else if (typeof (admin as any).permissions === "string") {
    try {
      const p = JSON.parse((admin as any).permissions);
      if (Array.isArray(p)) directPerms = p;
    } catch {}
  }
  if (directPerms.includes("*") || directPerms.includes(permKey)) return true;

  // 3. Role Base Permissions from site settings and defaults
  let siteRc: Record<string, { permissions?: string[] }> = {};
  try {
    const [settings] = await ctx.db.select({ roleColors: schema.siteSettingsTable.roleColors }).from(schema.siteSettingsTable).limit(1);
    siteRc = parseRoleColors(settings?.roleColors ?? null);
  } catch {}

  const roles = role.split(",").map(r => r.trim()).filter(Boolean);
  for (const r of roles) {
    const rConfig = siteRc[r] || siteRc[r.toLowerCase()];
    const rolePerms = rConfig?.permissions || DEFAULT_ROLE_BASE_PERMISSIONS[r] || DEFAULT_ROLE_BASE_PERMISSIONS[r.toLowerCase()];
    if (Array.isArray(rolePerms)) {
      if (rolePerms.includes("*") || rolePerms.includes(permKey)) return true;
    }
  }

  // 4. Fallback aliases
  if (["manage_staff_apps", "manage_builder_apps", "manage_dev_apps", "manage_ban_appeals", "manage_mute_appeals", "manage_reports"].includes(permKey)) {
    if (directPerms.includes("manage_appeals") || directPerms.includes("manage_staff")) return true;
  }
  if (permKey === "manage_partners" && directPerms.includes("manage_content")) return true;

  return false;
}

async function requirePermission(ctx: HandlerCtx, permKey: string): Promise<TokenPayload | Response> {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const allowed = await hasEffectivePermission(ctx, admin, permKey);
  if (!allowed) {
    return error(`Access denied. Missing required permission: ${permKey}`, 403);
  }
  return admin;
}

async function getEffectivePermissions(ctx: HandlerCtx, admin: TokenPayload): Promise<string[]> {
  let perms: string[] = [];
  if (Array.isArray((admin as any).permissions)) {
    perms = [...(admin as any).permissions];
  } else if (typeof (admin as any).permissions === "string") {
    try {
      const parsed = JSON.parse((admin as any).permissions);
      if (Array.isArray(parsed)) perms = [...parsed];
    } catch {}
  }
  const role = String(admin.role || "").toLowerCase().trim();
  try {
    const [settings] = await ctx.db.select({ roleColors: schema.siteSettingsTable.roleColors }).from(schema.siteSettingsTable).limit(1);
    const rc = parseRoleColors(settings?.roleColors ?? null);
    const roleConfig = rc[admin.role || ""] || rc[role];
    if (roleConfig?.permissions && Array.isArray(roleConfig.permissions)) {
      perms = Array.from(new Set([...perms, ...roleConfig.permissions]));
    }
  } catch {}
  return perms;
}

async function requireOwnerOf(ctx: HandlerCtx): Promise<TokenPayload | Response> {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const role = String(admin.role || "").toLowerCase().trim();
  if (["apex", "administrator", "admin", "supervisor", "owner", "co-owner"].includes(role)) {
    return admin;
  }
  const perms = await getEffectivePermissions(ctx, admin);
  if (perms.includes("manage_staff") || perms.includes("manage_staff_visibility") || perms.includes("manage_roles") || perms.includes("manage_permissions") || perms.includes("*")) {
    return admin;
  }
  return error("Executive permission required", 403);
}

// Only Apex, Administrator, Admin, Owner, and Co-Owner can manage roles & role permissions
async function requireRoleManager(ctx: HandlerCtx): Promise<TokenPayload | Response> {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const role = String(admin.role || "").toLowerCase().trim();
  if (["apex", "administrator", "admin", "owner", "co-owner"].includes(role)) return admin;
  const perms = await getEffectivePermissions(ctx, admin);
  if (perms.includes("manage_permissions") || perms.includes("*")) return admin;
  return error("Only Apex, Administrator, Admin, Owner or Co-Owner can manage roles and permissions", 403);
}

// ADMIN_VALID_ROLES imported from ../lib/security

const ALL_PLAYER_ROLES = [
  "player",
  "apex", "administrator", "admin", "supervisor", "associate", "tier test coordinator", "tier test manager", "apprentice",
  "rogue", "knight", "titan", "divine", "reaper", "soVEREIGN".toLowerCase(),
  "developer", "developer+", "builder", "staff",
];

function parseRoleColors(raw: unknown): Record<string, { start: string; end: string; name?: string; permissions?: string[] }> {
  if (!raw) return {};
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (!parsed || typeof parsed !== "object") return {};
  const out: Record<string, { start: string; end: string; name?: string; permissions?: string[] }> = {};
  for (const [key, val] of Object.entries(parsed as Record<string, any>)) {
    if (!key || typeof val !== "object" || val === null) continue;
    const trimmed = String(key).trim();
    if (!trimmed) continue;
    const start = String((val as any).start || "#64748b");
    const end = String((val as any).end || "#334155");
    const name = typeof (val as any).name === "string" && (val as any).name.trim() ? (val as any).name.trim() : trimmed;
    const permissions = Array.isArray((val as any).permissions)
      ? (val as any).permissions.map((p: any) => String(p).trim()).filter(Boolean)
      : undefined;
    const entry = { start, end, name, ...(permissions && permissions.length > 0 ? { permissions } : {}) };
    out[trimmed] = entry;
    out[trimmed.toLowerCase()] = entry;
  }
  return out;
}

async function requirePlayer(ctx: HandlerCtx): Promise<TokenPayload | Response> {
  const { token, csrfError } = extractAuthToken(ctx, PLAYER_COOKIE_NAME);
  if (csrfError) return csrfError;
  if (!token) return error("Login required", 401);
  const payload = await verifyToken(token, getSecret(ctx.env));
  if (!payload) return error("Invalid or expired token", 401);
  if (payload.type !== "player") return error("Invalid token type", 401);

  const [playerRow] = await ctx.db
    .select()
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, payload.id))
    .limit(1);
  if (!playerRow) return error("Session revoked", 401);
  if (playerRow.suspended) return error("Your account has been suspended. Contact an admin.", 403);
  const tokenVersion = typeof payload.tv === "number" ? payload.tv : 0;
  if ((playerRow.tokenVersion ?? 0) !== tokenVersion) {
    return error("Session expired or revoked", 401);
  }
  const fresh: TokenPayload = {
    ...payload,
    id: playerRow.id,
    username: playerRow.username,
    minecraftUsername: playerRow.minecraftUsername,
    role: playerRow.role ?? "player",
    type: "player",
    tv: playerRow.tokenVersion ?? 0,
  };
  ctx.player = fresh;
  return fresh;
}




const routes: Route[] = [];

function route(method: string, pattern: string[], handler: Handler, needsDb = true) {
  routes.push({ method, pattern, handler, needsDb });
}


route("GET", ["healthz"], () => json({ status: "ok" }), false);

route("POST", ["discord-interactions"], async (ctx) => {
  if (!ctx.env.DISCORD_PUBLIC_KEY || !(await verifyDiscordInteraction(ctx.request, ctx.rawBody, ctx.env.DISCORD_PUBLIC_KEY))) {
    return error("Invalid Discord signature", 401);
  }

  const interaction = ctx.body as any;
  if (interaction.type === 1) return json({ type: 1 });
  if (interaction.type !== 3) return error("Unsupported interaction", 400);

  const customId = String(interaction.data?.custom_id || "");
  const request = decodeStaffRequest(customId);
  if (!request) return error("Invalid staff request", 400);

  const [settings] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  const staffRoleId = settings?.discordStaffRoleId;
  const memberRoles = Array.isArray(interaction.member?.roles) ? interaction.member.roles.map(String) : [];
  if (!staffRoleId || !memberRoles.includes(staffRoleId)) {
    return json({ type: 4, data: { content: "You are not authorized to manage staff requests.", flags: 64 } });
  }

  const action = customId.split(":")[1];
  const now = new Date();
  const [staffRequest] = await ctx.db
    .select()
    .from(schema.chatStaffRequestsTable)
    .where(and(eq(schema.chatStaffRequestsTable.messageId, request.messageId), eq(schema.chatStaffRequestsTable.requester, request.requester)))
    .limit(1);

  if (!staffRequest || staffRequest.status !== "pending" || staffRequest.expiresAt.getTime() <= now.getTime()) {
    return json({ type: 4, data: { content: "This staff request has expired or was already handled.", flags: 64 } });
  }

  if (action === "help" || action === "resolved") {
    await ctx.db.update(schema.chatStaffRequestsTable)
      .set({ status: action })
      .where(eq(schema.chatStaffRequestsTable.id, staffRequest.id));
  } else if (action === "ignore") {
    await ctx.db.update(schema.chatStaffRequestsTable)
      .set({ status: "ignored", expiresAt: new Date(Date.now() + STAFF_IGNORE_TIMEOUT_MS) })
      .where(eq(schema.chatStaffRequestsTable.id, staffRequest.id));
    await ctx.db.delete(schema.publicChatMessagesTable).where(eq(schema.publicChatMessagesTable.id, request.messageId));
  } else {
    return error("Invalid staff action", 400);
  }

  if (action === "help") {
    await ctx.db.insert(schema.publicChatMessagesTable).values({
      author: "Heronika Network",
      role: "system",
      text: "A staff member has taken your request and will help you shortly.",
      recipient: request.requester,
      createdAt: new Date(),
    });
  }

  const responseText = action === "help"
    ? `Request accepted for ${request.requester}.`
    : action === "ignore"
      ? `Request ignored and ${request.requester} timed out for 5 minutes.`
      : `Request for ${request.requester} marked as resolved.`;
  return json({
    type: 7,
    data: {
      content: responseText,
      components: [],
    },
  });
});


route("GET", ["discord-stats"], async (ctx) => {
  const url = new URL(ctx.request.url);
  let invite = String(url.searchParams.get("invite") || "heronika").trim();
  invite = invite.replace(/^https?:\/\/(?:www\.)?discord(?:app)?\.com\/invite\//, "");
  const token = ctx.env.DISCORD_BOT_TOKEN;
  try {
    if (token) {
      const authHeaders = { Authorization: `Bot ${token}`, "User-Agent": "HERONIKA-Website/1.0" };
      const guildsRes = await fetch("https://discord.com/api/v10/users/@me/guilds?with_counts=true", { headers: authHeaders });
      if (guildsRes.ok) {
        const guilds: any[] = await guildsRes.json();
        if (guilds.length > 0) {
          const target = ctx.env.DISCORD_GUILD_ID;
          const guild = guilds.find(g => String(g.id) === target) ?? guilds[0];
          let online: number | null = guild.approximate_presence_count ?? null;
          try {
            const w = await fetch(`https://discord.com/api/v10/guilds/${guild.id}/widget.json`);
            if (w.ok) {
              const wd: any = await w.json();
              if (typeof wd.presence_count === "number") online = wd.presence_count;
            }
          } catch {}
          return json({
            members: guild.member_count ?? guild.approximate_member_count ?? null,
            online,
            cached: false,
          });
        }
      }
    }
    const res = await fetch(`https://discord.com/api/v10/invites/${encodeURIComponent(invite)}?with_counts=true`, {
      headers: { "User-Agent": "HERONIKA-Website/1.0" },
    });
    if (!res.ok) return json({ members: null, online: null, cached: false });
    const d: any = await res.json();
    return json({
      members: d.approximate_member_count ?? null,
      online: d.approximate_presence_count ?? null,
      cached: false,
    });
  } catch {
    return json({ members: null, online: null, cached: false });
  }
});


// Admin login rate limiting: max 5 attempts per IP per 5 minutes
const ADMIN_LOGIN_LIMITS = new Map<string, { count: number; firstAttempt: number }>();
const ADMIN_LOGIN_MAX = 5;
const ADMIN_LOGIN_WINDOW = 5 * 60 * 1000; // 5 minutes

function checkAdminLoginRate(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = ADMIN_LOGIN_LIMITS.get(ip);
  if (!entry || now - entry.firstAttempt > ADMIN_LOGIN_WINDOW) {
    ADMIN_LOGIN_LIMITS.set(ip, { count: 1, firstAttempt: now });
    return { allowed: true };
  }
  entry.count++;
  if (entry.count > ADMIN_LOGIN_MAX) {
    const retryAfterSec = Math.ceil((entry.firstAttempt + ADMIN_LOGIN_WINDOW - now) / 1000);
    return { allowed: false, retryAfterSec };
  }
  return { allowed: true };
}

// Cleanup stale entries periodically
if (ADMIN_LOGIN_LIMITS.size > 500) {
  const now = Date.now();
  for (const [k, v] of ADMIN_LOGIN_LIMITS.entries()) {
    if (now - v.firstAttempt > ADMIN_LOGIN_WINDOW) ADMIN_LOGIN_LIMITS.delete(k);
  }
}

route("POST", ["admin", "login"], async (ctx) => {
  const clientIp = ctx.request.headers.get("cf-connecting-ip") || ctx.request.headers.get("x-forwarded-for") || "unknown";
  const rateCheck = checkAdminLoginRate(clientIp);
  if (!rateCheck.allowed) {
    return error(`Too many login attempts. Try again in ${rateCheck.retryAfterSec}s.`, 429);
  }
  const { username, password } = ctx.body as any || {};
  if (!username || !password) return error("username and password required", 400);

  // 1. Try finding in adminUsersTable first
  let [adminUser] = await ctx.db
    .select()
    .from(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.username, String(username)))
    .limit(1);

  // The bootstrap backdoor that used to sit here has been removed.
  //
  // It created a full owner account for a fixed username and a fixed password
  // written into this file. Dormant while an account of that name exists, live
  // again the moment one is deleted or the site is deployed fresh -- and the
  // password is in this repository's history forever, so it could never be
  // made safe by changing it here.
  //
  // To create the first account, insert one row into admin_users with a hash
  // from hashPassword(), or use /admin/register while signed in as an owner.

  if (adminUser) {
    const valid = await verifyPassword(String(password), adminUser.passwordHash);
    if (!valid) return error("Invalid credentials", 401);

    let parsedPerms: string[] = [];
    if (adminUser.permissions) {
      try {
        const p = typeof adminUser.permissions === "string" ? JSON.parse(adminUser.permissions) : adminUser.permissions;
        if (Array.isArray(p)) parsedPerms = p;
      } catch {}
    }
    let parsedOverrides: Record<string, boolean> = {};
    if (adminUser.overrides) {
      try {
        const o = typeof adminUser.overrides === "string" ? JSON.parse(adminUser.overrides) : adminUser.overrides;
        if (o && typeof o === "object") parsedOverrides = o;
      } catch {}
    }

    if (needsRehash(adminUser.passwordHash)) {
      const upgraded = await hashPassword(String(password));
      await ctx.db.update(schema.adminUsersTable).set({ passwordHash: upgraded }).where(eq(schema.adminUsersTable.id, adminUser.id));
    }

    const token = await signToken({
      id: adminUser.id,
      username: adminUser.username,
      role: adminUser.role,
      permissions: parsedPerms,
      overrides: parsedOverrides,
      type: "admin",
      isPlayer: false,
      tv: adminUser.tokenVersion ?? 0,
    }, getSecret(ctx.env), ADMIN_TOKEN_TTL_SEC);

    return jsonWithCookies(
      {
        id: adminUser.id,
        username: adminUser.username,
        role: adminUser.role,
        permissions: parsedPerms,
        overrides: parsedOverrides,
        avatarUrl: adminUser.avatarUrl,
        roleStartColor: adminUser.roleStartColor,
        roleEndColor: adminUser.roleEndColor,
      },
      [buildSessionCookie(ADMIN_COOKIE_NAME, token, ADMIN_TOKEN_TTL_SEC, ctx.request)],
    );
  }

  // 2. Check playersTable for staff accounts!
  const [playerUser] = await ctx.db
    .select()
    .from(schema.playersTable)
    .where(or(
      eq(schema.playersTable.username, String(username)),
      sql`lower(${schema.playersTable.username}) = ${String(username).toLowerCase()}`,
      sql`lower(${schema.playersTable.minecraftUsername}) = ${String(username).toLowerCase()}`,
      sql`lower(${schema.playersTable.email}) = ${String(username).toLowerCase()}`
    ))
    .limit(1);

  if (!playerUser) {
    return error("Invalid credentials", 401);
  }

  const valid = await verifyPassword(String(password), playerUser.passwordHash);
  if (!valid) return error("Invalid credentials", 401);

  if (playerUser.suspended) {
    return error("Your account is suspended", 403);
  }

  // Check if playerUser has staff privileges
  const playerRoles = String(playerUser.role || "").split(",").map(r => r.trim().toLowerCase()).filter(Boolean);
  let parsedOverrides: Record<string, boolean> = {};
  if (playerUser.overrides) {
    try {
      const o = typeof playerUser.overrides === "string" ? JSON.parse(playerUser.overrides) : playerUser.overrides;
      if (o && typeof o === "object") parsedOverrides = o;
    } catch {}
  }

  const hasStaffRole = playerRoles.some(r => ADMIN_VALID_ROLES.includes(r) || ["owner", "co-owner", "admin", "apex", "administrator"].includes(r));
  const hasStaffOverride = Object.values(parsedOverrides).some(val => val === true);

  if (!hasStaffRole && !hasStaffOverride) {
    return error("Access denied. This account does not have staff permissions to access the admin panel.", 403);
  }

  if (needsRehash(playerUser.passwordHash)) {
    const upgraded = await hashPassword(String(password));
    await ctx.db.update(schema.playersTable).set({ passwordHash: upgraded }).where(eq(schema.playersTable.id, playerUser.id));
  }

  const token = await signToken({
    id: playerUser.id,
    username: playerUser.username,
    role: playerUser.role,
    permissions: [],
    overrides: parsedOverrides,
    type: "admin",
    isPlayer: true,
    tv: playerUser.tokenVersion ?? 0,
  }, getSecret(ctx.env), ADMIN_TOKEN_TTL_SEC);

  return jsonWithCookies(
    {
      id: playerUser.id,
      username: playerUser.username,
      minecraftUsername: playerUser.minecraftUsername,
      role: playerUser.role,
      permissions: [],
      overrides: parsedOverrides,
      avatarUrl: null,
    },
    [buildSessionCookie(ADMIN_COOKIE_NAME, token, ADMIN_TOKEN_TTL_SEC, ctx.request)],
  );
});

route("POST", ["admin", "logout"], (ctx) => {
  return jsonWithCookies(
    { ok: true },
    [clearSessionCookie(ADMIN_COOKIE_NAME, ctx.request)],
  );
}, false);

route("POST", ["admin", "register"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { username, password, role = "staff", roleStartColor, roleEndColor, avatarUrl, permissions, overrides, hidden = 0 } = ctx.body as any || {};
  if (!username || !password) return error("username and password required", 400);
  if (String(password).length < MIN_PASSWORD_LENGTH) {
    return error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }
  const roleClean = String(role).trim();
  if (!roleClean || !/^[\w\s+\-.]+$/i.test(roleClean)) return error("Invalid role name. Use letters, numbers, spaces, +, - only.", 400);

  const callerIsTrueOwner = isTrueOwner(adminRes.role);
  const callerRank = getRoleRank(adminRes.role);
  const targetRank = getRoleRank(roleClean);
  if (!callerIsTrueOwner && (hasElevatedStaffRole(roleClean) || targetRank >= callerRank)) {
    return error("Only owners can create owner, admin, or supervisor accounts.", 403);
  }
  if (!callerIsTrueOwner && (containsPrivilegedPermission(permissions) || containsPrivilegedPermission(overrides))) {
    return error("Only owners can grant privileged permissions.", 403);
  }

  const hash = await hashPassword(String(password));
  try {
    const permsStr = Array.isArray(permissions) ? JSON.stringify(permissions) : (permissions ? String(permissions) : null);
    const overridesStr = overrides ? (typeof overrides === "string" ? overrides : JSON.stringify(overrides)) : null;
    const [created] = await ctx.db
      .insert(schema.adminUsersTable)
      .values({
        username: String(username),
        passwordHash: hash,
        role: String(role),
        avatarUrl: avatarUrl ? String(avatarUrl).trim() : null,
        roleStartColor: roleStartColor || null,
        roleEndColor: roleEndColor || null,
        permissions: permsStr,
        overrides: overridesStr,
        hidden: hidden ? 1 : 0,
      })
      .returning({ id: schema.adminUsersTable.id, username: schema.adminUsersTable.username, role: schema.adminUsersTable.role, hidden: schema.adminUsersTable.hidden });
    return json(created, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("unique")) return error("Username already exists", 409);
    throw err;
  }
});

route("GET", ["admin", "me"], async (ctx) => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;

  // Check if token indicates a player account
  if ((admin as any).isPlayer) {
    const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, admin.id)).limit(1);
    if (row) {
      let parsedOverrides: Record<string, boolean> = {};
      if (row.overrides) {
        try {
          const o = typeof row.overrides === "string" ? JSON.parse(row.overrides) : row.overrides;
          if (o && typeof o === "object") parsedOverrides = o;
        } catch {}
      }
      return json({
        id: row.id,
        username: row.username,
        minecraftUsername: row.minecraftUsername,
        role: row.role,
        permissions: [],
        overrides: parsedOverrides,
        avatarUrl: null,
        createdAt: row.createdAt,
      });
    }
  }

  // Note: this function is also called for player login; return generic errors.
  const [row] = await ctx.db.select().from(schema.adminUsersTable).where(eq(schema.adminUsersTable.id, admin.id)).limit(1);
  if (!row) {
    return error("Admin not found", 404);
  }

  let parsedOverrides: Record<string, boolean> = {};
  if (row.overrides) {
    try {
      const o = typeof row.overrides === "string" ? JSON.parse(row.overrides) : row.overrides;
      if (o && typeof o === "object") parsedOverrides = o;
    } catch {}
  }
  let parsedPerms: string[] = [];
  if (row.permissions) {
    try {
      const p = typeof row.permissions === "string" ? JSON.parse(row.permissions) : row.permissions;
      if (Array.isArray(p)) parsedPerms = p;
    } catch {}
  }

  return json({ 
    id: row.id, 
    username: row.username, 
    role: row.role, 
    permissions: parsedPerms, 
    overrides: parsedOverrides,
    roleStartColor: row.roleStartColor, 
    roleEndColor: row.roleEndColor, 
    avatarUrl: row.avatarUrl,
    hidden: row.hidden,
    createdAt: row.createdAt,
  });
});

route("GET", ["admin", "public-staff"], async (ctx) => {
  const [settings] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  const roleColors = parseRoleColors(settings?.roleColors ?? null);
  const users = await ctx.db
    .select({
      id: schema.adminUsersTable.id,
      username: schema.adminUsersTable.username,
      role: schema.adminUsersTable.role,
      avatarUrl: schema.adminUsersTable.avatarUrl,
      roleStartColor: schema.adminUsersTable.roleStartColor,
      roleEndColor: schema.adminUsersTable.roleEndColor,
    })
    .from(schema.adminUsersTable)
    .where(or(eq(schema.adminUsersTable.hidden, 0), isNull(schema.adminUsersTable.hidden)))
    .orderBy(schema.adminUsersTable.id);
  return json(users.map(m => {
    const rc = roleColors[m.role] ?? roleColors[m.role.toLowerCase()];
    return {
      ...m,
      roleStartColor: rc?.start ?? m.roleStartColor ?? null,
      roleEndColor: rc?.end ?? m.roleEndColor ?? null,
    };
  }));
});

route("GET", ["public-chat"], async (ctx) => {
  const url = new URL(ctx.request.url);
  const query = url.searchParams.get("query")?.trim();
  const limitParam = parseInt(url.searchParams.get("limit") || "50", 10);
  const limit = Math.min(Math.max(1, isNaN(limitParam) ? 50 : limitParam), 100);
  const beforeParam = url.searchParams.get("before")?.trim();

  // Never trust a ?viewer= query param for private DMs; derive identity from verified auth token only.
  const actor = ctx.env.TURSO_DATABASE_URL ? await getVerifiedChatActor(ctx) : null;
  const viewerNames = actor
    ? Array.from(new Set([actor.username, actor.minecraftUsername].filter((n): n is string => Boolean(n && n.trim())).map((n) => n.toLowerCase())))
    : [];

  if (!ctx.env.TURSO_DATABASE_URL) {
    let list = [...LOCAL_PUBLIC_CHAT_MESSAGES];
    if (query) {
      const q = query.toLowerCase();
      list = list.filter(
        (m) =>
          m.author.toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q) ||
          m.text.toLowerCase().includes(q)
      );
    }
    if (beforeParam) {
      const beforeTime = !isNaN(Number(beforeParam)) ? Number(beforeParam) : Date.parse(beforeParam);
      if (!isNaN(beforeTime)) {
        list = list.filter((m) => {
          const t = typeof m.createdAt === "number" ? (m.createdAt > 1e12 ? m.createdAt : m.createdAt * 1000) : Date.parse(String(m.createdAt));
          return t < beforeTime;
        });
      }
    }
    list = list.filter((m) => !m.recipient);
    return json(list.slice(-limit));
  }

  const conditions = [];
  if (actor && viewerNames.length > 0) {
    const recipientChecks = viewerNames.map(
      (name) => sql`LOWER(${schema.publicChatMessagesTable.recipient}) = ${name}`,
    );
    const authorChecks = [
      sql`(${schema.publicChatMessagesTable.authorAccountId} = ${actor.id} AND ${schema.publicChatMessagesTable.authorAccountType} = ${actor.type})`,
      ...viewerNames.map(
        (name) => sql`(${schema.publicChatMessagesTable.authorAccountId} IS NULL AND LOWER(${schema.publicChatMessagesTable.author}) = ${name})`,
      ),
    ];
    conditions.push(
      sql`(${schema.publicChatMessagesTable.recipient} IS NULL OR ${or(...recipientChecks)} OR ${or(...authorChecks)})`,
    );
  } else {
    conditions.push(sql`${schema.publicChatMessagesTable.recipient} IS NULL`);
  }
  if (query) {
    const normalized = `%${query.toLowerCase()}%`;
    conditions.push(sql`(LOWER(${schema.publicChatMessagesTable.author}) LIKE ${normalized}
      OR LOWER(${schema.publicChatMessagesTable.role}) LIKE ${normalized}
      OR LOWER(${schema.publicChatMessagesTable.text}) LIKE ${normalized})`);
  }
  if (beforeParam) {
    const beforeTime = !isNaN(Number(beforeParam)) ? Number(beforeParam) : Date.parse(beforeParam);
    if (!isNaN(beforeTime)) {
      const beforeDate = new Date(beforeTime);
      const beforeSec = Math.floor(beforeTime / 1000);
      conditions.push(sql`(${schema.publicChatMessagesTable.createdAt} < ${beforeDate} OR ${schema.publicChatMessagesTable.createdAt} < ${beforeSec})`);
    }
  }

  const rows = await ctx.db
    .select()
    .from(schema.publicChatMessagesTable)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.publicChatMessagesTable.createdAt), desc(schema.publicChatMessagesTable.id))
    .limit(limit);

  return json(rows.reverse());
});

const CHAT_RATE_LIMITS = new Map<string, { count: number; firstSeen: number; lastText?: string; lastTime?: number }>();

function checkChatRateLimit(identifier: string, text?: string): { allowed: boolean; reason?: string } {
  const now = Date.now();
  const entry = CHAT_RATE_LIMITS.get(identifier) || { count: 0, firstSeen: now };

  if (now - entry.firstSeen > 10000) {
    entry.count = 1;
    entry.firstSeen = now;
  } else {
    entry.count += 1;
    if (entry.count > 5) {
      return { allowed: false, reason: "You are sending messages too fast. Please slow down (rate limit: 5 messages per 10s)." };
    }
  }

  if (text && entry.lastText === text && entry.lastTime && now - entry.lastTime < 45000) {
    return { allowed: false, reason: "Duplicate message detected. Please do not spam the same message." };
  }

  entry.lastText = text;
  entry.lastTime = now;
  CHAT_RATE_LIMITS.set(identifier, entry);

  if (CHAT_RATE_LIMITS.size > 1000) {
    for (const [k, v] of CHAT_RATE_LIMITS.entries()) {
      if (now - v.firstSeen > 30000) CHAT_RATE_LIMITS.delete(k);
    }
  }

  return { allowed: true };
}

const RESERVED_STAFF_NAMES = [
  "admin", "administrator", "owner", "co-owner", "staff", "system", "heronika", "heronika network",
  "moderator", "mod", "apex", "supervisor", "developer", "builder", "support"
];

// sanitizeAttachmentUrl imported from ../lib/security

route("POST", ["public-chat"], async (ctx) => {
  const clientIp = getClientIp(ctx.request);
  const body = ctx.body as any || {};
  let rawText = sanitizeText(body.text || "", 350);
  const { replyTo, reactions, pinned = 0, attachment } = body;

  const cleanAttachment = attachment ? sanitizeAttachmentUrl(typeof attachment === "object" ? attachment.url : attachment) : null;
  const attachmentObj = cleanAttachment ? (typeof attachment === "object" ? { ...attachment, url: cleanAttachment } : { type: "image", url: cleanAttachment }) : null;

  if (!rawText && !attachmentObj) {
    return error("Message text or attachment required", 400);
  }

  const rateCheck = checkChatRateLimit(clientIp, rawText);
  if (!rateCheck.allowed) {
    return error(rateCheck.reason || "Rate limit exceeded", 429);
  }

  const actor = ctx.env.TURSO_DATABASE_URL ? await getVerifiedChatActor(ctx) : null;
  const isVerifiedStaff = Boolean(actor?.isStaff);
  const verifiedUsername = actor ? (actor.minecraftUsername || actor.username) : null;
  const verifiedRole = actor?.role || "player";

  const role = verifiedUsername ? verifiedRole : "player";
  let author = sanitizeText(verifiedUsername || String(body.author || "Guest"), 30);

  if (!isVerifiedStaff) {
    const lower = author.toLowerCase();
    const isImpersonating = RESERVED_STAFF_NAMES.some(
      (name) => lower === name || lower.startsWith(name + " ") || lower.includes("heronika")
    );
    if (isImpersonating) {
      author = `Guest_${generateSecureCode(4)}`;
    }
  }

  if (author.length > 30) author = author.slice(0, 30);
  const allowPin = isVerifiedStaff && pinned ? 1 : 0;

  const activeTimeout = await ctx.db
    .select()
    .from(schema.chatStaffRequestsTable)
    .where(and(
      eq(schema.chatStaffRequestsTable.requester, author),
      eq(schema.chatStaffRequestsTable.status, "ignored"),
      gt(schema.chatStaffRequestsTable.expiresAt, new Date()),
    ))
    .limit(1);
  if (activeTimeout.length > 0) {
    return error("You are timed out from chat for 5 minutes.", 429);
  }

  let recipient: string | null = null;
  let finalMessageText = rawText;
  if (rawText.toLowerCase().startsWith("/msg ")) {
    if (!actor) {
      return error("Sign in to send private messages.", 401);
    }
    const parts = rawText.split(" ");
    if (parts.length > 2) {
      recipient = parts[1];
      finalMessageText = parts.slice(2).join(" ");
    }
  }

  const isStaffRequest = finalMessageText.toLowerCase().includes("@staff");
  if (isStaffRequest) {
    const activeRequest = await ctx.db
      .select()
      .from(schema.chatStaffRequestsTable)
      .where(and(
        eq(schema.chatStaffRequestsTable.requester, author),
        gt(schema.chatStaffRequestsTable.expiresAt, new Date()),
        or(
          eq(schema.chatStaffRequestsTable.status, "pending"),
          eq(schema.chatStaffRequestsTable.status, "ignored"),
        ),
      ))
      .limit(1);
    if (activeRequest.length > 0) {
      return error("Your staff request is already active. Please wait for staff to respond.", 429);
    }
  }

  if (!ctx.env.TURSO_DATABASE_URL) {
    const message = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      author,
      role,
      text: finalMessageText,
      recipient,
      replyTo: replyTo ? (typeof replyTo === "string" ? replyTo : JSON.stringify(replyTo)) : null,
      reactions: reactions ? (typeof reactions === "string" ? reactions : JSON.stringify(reactions)) : null,
      pinned: allowPin,
      attachment: attachmentObj ? JSON.stringify(attachmentObj) : null,
      edited: 0,
      createdAt: Date.now(),
    };
    LOCAL_PUBLIC_CHAT_MESSAGES.push(message);
    if (LOCAL_PUBLIC_CHAT_MESSAGES.length > 500) {
      LOCAL_PUBLIC_CHAT_MESSAGES.splice(0, LOCAL_PUBLIC_CHAT_MESSAGES.length - 500);
    }
    return json({ success: true, localOnly: true, message }, 201);
  }

  try {
    const [created] = await ctx.db
      .insert(schema.publicChatMessagesTable)
      .values({
        author,
        authorAccountId: actor?.id ?? null,
        authorAccountType: actor?.type ?? null,
        role,
        text: finalMessageText,
        recipient,
        replyTo: replyTo ? (typeof replyTo === "string" ? replyTo : JSON.stringify(replyTo)) : null,
        reactions: reactions ? (typeof reactions === "string" ? reactions : JSON.stringify(reactions)) : null,
        pinned: allowPin,
        attachment: attachmentObj ? JSON.stringify(attachmentObj) : null,
        edited: 0,
        createdAt: new Date(),
      })
      .returning();

    if (isStaffRequest) {
      await ctx.db.insert(schema.chatStaffRequestsTable).values({
        messageId: created.id,
        requester: author,
        expiresAt: new Date(Date.now() + STAFF_REQUEST_COOLDOWN_MS),
      });

      // Discord interactions require a bot/application webhook, not an incoming webhook.
      try {
        const [settings] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
        const webhookUrl = settings?.discordWebhookUrl;
        const botToken = settings?.discordBotToken || ctx.env.DISCORD_BOT_TOKEN;
        const channelId = settings?.discordChannelId;
        const alertUrl = botToken && channelId
          ? `https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages`
          : webhookUrl
            ? `${webhookUrl}${webhookUrl.includes("?") ? "&" : "?"}with_components=true`
            : null;
        if (alertUrl) {
          const discordPayload: Record<string, unknown> = {
            embeds: [{
              title: "🔔 Staff Mention in Chat",
              description: `**${author}** mentioned \`@staff\` in the public chat.\n\n**Message:**\n${finalMessageText}`,
              color: 16724787,
              timestamp: new Date().toISOString(),
              footer: { text: "Heronika Chat Alerts" }
            }],
            username: "Heronika Chat Alert",
          };
          if (botToken && channelId) {
            discordPayload.components = [{
              type: 1,
              components: [
                { type: 2, style: 3, label: "Help user", custom_id: encodeStaffRequest(created.id, author, "help") },
                { type: 2, style: 4, label: "Ignore user", custom_id: encodeStaffRequest(created.id, author, "ignore") },
                { type: 2, style: 2, label: "Mark resolved", custom_id: encodeStaffRequest(created.id, author, "resolved") },
              ],
            }];
          }

          const discordResponse = await fetch(alertUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(botToken && channelId ? { Authorization: `Bot ${botToken}` } : {}),
            },
            body: JSON.stringify(discordPayload)
          });
          if (!discordResponse.ok) {
            const discordError = await discordResponse.text();
            console.error("Discord staff alert rejected:", discordResponse.status, discordError);
          }
        }
      } catch (err) {
        console.error("Discord webhook failed", err);
      }
    }

    return json({ success: true, message: { ...created, recipient } }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Public chat insert failed:", message);
    return error(message || "Unable to save message", 500);
  }
});

route("PATCH", ["public-chat", ":id"], async (ctx) => {
  const id = Number(ctx.pathParams.id);
  if (isNaN(id)) return error("Invalid message ID", 400);

  const actor = ctx.env.TURSO_DATABASE_URL ? await getVerifiedChatActor(ctx) : null;
  if (!actor) {
    return error("Authentication required", 401);
  }
  const isVerifiedStaff = actor.isStaff;

  const { text, reactions, pinned } = (ctx.body as any) || {};

  if (!ctx.env.TURSO_DATABASE_URL) {
    const msg = LOCAL_PUBLIC_CHAT_MESSAGES.find((m) => m.id === id);
    if (!msg) return error("Message not found", 404);
    const isAuthor = msg.authorAccountId != null && msg.authorAccountId === actor.id && msg.authorAccountType === actor.type;
    if ((text !== undefined) && !isAuthor && !isVerifiedStaff) {
      return error("You can only edit your own messages", 403);
    }
    if (pinned !== undefined && !isVerifiedStaff) {
      return error("Staff permission required to pin messages", 403);
    }
    if (text !== undefined) {
      msg.text = sanitizeText(text, 350);
      msg.edited = 1;
    }
    if (reactions !== undefined) {
      msg.reactions = typeof reactions === "string" ? reactions : JSON.stringify(reactions);
    }
    if (pinned !== undefined && isVerifiedStaff) {
      msg.pinned = pinned ? 1 : 0;
    }
    return json({ success: true, localOnly: true, message: msg });
  }

  try {
    const [existing] = await ctx.db
      .select()
      .from(schema.publicChatMessagesTable)
      .where(eq(schema.publicChatMessagesTable.id, id))
      .limit(1);
    if (!existing) return error("Message not found", 404);

    const isAuthor = existing.authorAccountId != null
      && existing.authorAccountId === actor.id
      && existing.authorAccountType === actor.type;

    if (text !== undefined && !isAuthor && !isVerifiedStaff) {
      return error("You can only edit your own messages", 403);
    }
    if (pinned !== undefined && !isVerifiedStaff) {
      return error("Staff permission required to pin messages", 403);
    }
    if (existing.recipient && !isAuthor && !isVerifiedStaff) {
      const names = [actor.username, actor.minecraftUsername].filter(Boolean).map((n) => String(n).toLowerCase());
      if (!names.includes(existing.recipient.toLowerCase())) {
        return error("Forbidden", 403);
      }
    }

    const updates: Record<string, any> = {};
    if (text !== undefined) {
      updates.text = sanitizeText(text, 350);
      updates.edited = 1;
    }
    if (reactions !== undefined) {
      updates.reactions = typeof reactions === "string" ? reactions : JSON.stringify(reactions);
    }
    if (pinned !== undefined && isVerifiedStaff) {
      updates.pinned = pinned ? 1 : 0;
    }

    if (Object.keys(updates).length === 0) return error("No fields to update", 400);

    const [updated] = await ctx.db
      .update(schema.publicChatMessagesTable)
      .set(updates)
      .where(eq(schema.publicChatMessagesTable.id, id))
      .returning();

    if (!updated) return error("Message not found", 404);
    return json({ success: true, message: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Public chat update failed:", message);
    return error("Failed to update message", 500);
  }
});

route("GET", ["admin", "public-chat"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_chat");
  if (adminRes instanceof Response) return adminRes;
  const url = new URL(ctx.request.url);
  const query = url.searchParams.get("query")?.trim();
  if (query) {
    const normalized = `%${query.toLowerCase()}%`;
    const rows = await ctx.db
      .select()
      .from(schema.publicChatMessagesTable)
      .where(sql`LOWER(${schema.publicChatMessagesTable.author}) LIKE ${normalized}
        OR LOWER(${schema.publicChatMessagesTable.role}) LIKE ${normalized}
        OR LOWER(${schema.publicChatMessagesTable.text}) LIKE ${normalized}`)
      .orderBy(desc(schema.publicChatMessagesTable.createdAt))
      .limit(200);
    return json(rows);
  }
  const rows = await ctx.db
    .select()
    .from(schema.publicChatMessagesTable)
    .orderBy(desc(schema.publicChatMessagesTable.createdAt))
    .limit(200);
  return json(rows);
});

route("DELETE", ["public-chat", ":id"], async (ctx) => {
  const id = Number(ctx.pathParams.id);
  if (isNaN(id)) return error("Invalid message ID", 400);

  const actor = ctx.env.TURSO_DATABASE_URL ? await getVerifiedChatActor(ctx) : null;
  if (!actor) {
    return error("Authentication required", 401);
  }

  if (!ctx.env.TURSO_DATABASE_URL) {
    const idx = LOCAL_PUBLIC_CHAT_MESSAGES.findIndex((m) => m.id === id);
    if (idx === -1) return error("Message not found", 404);
    const target = LOCAL_PUBLIC_CHAT_MESSAGES[idx];
    const isAuthor = target.authorAccountId != null && target.authorAccountId === actor.id && target.authorAccountType === actor.type;
    if (!isAuthor && !actor.isStaff) {
      return error("You can only delete your own messages", 403);
    }
    LOCAL_PUBLIC_CHAT_MESSAGES.splice(idx, 1);
    await writeAuditLog(ctx, "delete_chat_message", `Chat message #${id} (${target?.author || "unknown"})`, { id, text: target?.text });
    return json({ success: true, localOnly: true });
  }

  try {
    const [existing] = await ctx.db.select().from(schema.publicChatMessagesTable).where(eq(schema.publicChatMessagesTable.id, id)).limit(1);
    if (!existing) return error("Message not found", 404);

    const isAuthor = existing.authorAccountId != null
      && existing.authorAccountId === actor.id
      && existing.authorAccountType === actor.type;
    if (!isAuthor && !actor.isStaff) {
      return error("You can only delete your own messages", 403);
    }

    await ctx.db
      .delete(schema.publicChatMessagesTable)
      .where(eq(schema.publicChatMessagesTable.id, id));
    await writeAuditLog(ctx, "delete_chat_message", `Chat message #${id} (${existing.author || "unknown"})`, { id, text: existing.text });
    return json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Public chat delete failed:", message);
    return error("Failed to delete message", 500);
  }
});

route("DELETE", ["admin", "public-chat", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_chat");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  if (isNaN(id)) return error("Invalid message ID", 400);

  if (!ctx.env.TURSO_DATABASE_URL) {
    const idx = LOCAL_PUBLIC_CHAT_MESSAGES.findIndex((m) => m.id === id);
    if (idx !== -1) {
      const removed = LOCAL_PUBLIC_CHAT_MESSAGES[idx];
      LOCAL_PUBLIC_CHAT_MESSAGES.splice(idx, 1);
      await writeAuditLog(ctx, "delete_chat_message", `Chat message #${id} (${removed?.author || "unknown"})`, { id, text: removed?.text });
    }
    return json({ success: true, localOnly: true });
  }

  try {
    const [existing] = await ctx.db.select().from(schema.publicChatMessagesTable).where(eq(schema.publicChatMessagesTable.id, id)).limit(1);
    await ctx.db
      .delete(schema.publicChatMessagesTable)
      .where(eq(schema.publicChatMessagesTable.id, id));
    await writeAuditLog(ctx, "delete_chat_message", `Chat message #${id} (${existing?.author || "unknown"})`, { id, text: existing?.text });
    return json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Admin public chat delete failed:", message);
    return error("Failed to delete message", 500);
  }
});

route("GET", ["role-colors"], async (ctx) => {
  const [settings] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  return json(parseRoleColors(settings?.roleColors ?? null));
});

route("GET", ["admin", "role-colors"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const [settings] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  return json(parseRoleColors(settings?.roleColors ?? null));
});

route("PUT", ["admin", "role-colors"], async (ctx) => {
  const adminRes = await requireRoleManager(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = (ctx.body as Record<string, any>) || {};
  const callerIsTrueOwner = isTrueOwner(adminRes.role);
  const clean: Record<string, { start: string; end: string; name?: string; permissions?: string[] }> = {};
  for (const [role, c] of Object.entries(body)) {
    const rawStart = String(c?.start || "").trim();
    const rawEnd = String(c?.end || "").trim();
    const rawName = typeof c?.name === "string" && c.name.trim() ? c.name.trim() : undefined;
    const rawPerms = Array.isArray(c?.permissions)
      ? c.permissions.map((p: any) => String(p).trim()).filter(Boolean)
      : undefined;
    if (!callerIsTrueOwner && rawPerms && containsPrivilegedPermission(rawPerms)) {
      return error("Only owners can grant privileged role permissions.", 403);
    }
    if (!callerIsTrueOwner && isTrueOwner(role)) {
      return error("Only owners can modify owner role settings.", 403);
    }
    if (rawStart && rawEnd) {
      clean[role.trim()] = {
        start: rawStart,
        end: rawEnd,
        ...(rawName ? { name: rawName } : {}),
        ...(rawPerms && rawPerms.length > 0 ? { permissions: rawPerms } : {}),
      };
    }
  }
  const [existing] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  if (existing) {
    await ctx.db
      .update(schema.siteSettingsTable)
      .set({ roleColors: JSON.stringify(clean) })
      .where(eq(schema.siteSettingsTable.id, existing.id));
  } else {
    await ctx.db.insert(schema.siteSettingsTable).values({
      roleColors: JSON.stringify(clean),
    });
  }
  await writeAuditLog(ctx, "update_role_colors", "Role Colors & Permissions", { roleCount: Object.keys(clean).length });
  return json(clean);
});

route("GET", ["admin", "users"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const users = await ctx.db
    .select({
      id: schema.adminUsersTable.id,
      username: schema.adminUsersTable.username,
      role: schema.adminUsersTable.role,
      avatarUrl: schema.adminUsersTable.avatarUrl,
      roleStartColor: schema.adminUsersTable.roleStartColor,
      roleEndColor: schema.adminUsersTable.roleEndColor,
      permissions: schema.adminUsersTable.permissions,
      overrides: schema.adminUsersTable.overrides,
      hidden: schema.adminUsersTable.hidden,
      createdAt: schema.adminUsersTable.createdAt,
    })
    .from(schema.adminUsersTable);
  return json(users);
});

route("PATCH", ["admin", "users", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  if (!Number.isInteger(id) || id <= 0) return error("Invalid user ID", 400);

  const [targetUser] = await ctx.db
    .select()
    .from(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.id, id))
    .limit(1);
  if (!targetUser) return error("User not found", 404);

  const callerIsTrueOwner = isTrueOwner(adminRes.role);
  const callerRank = getRoleRank(adminRes.role);
  const targetRank = getRoleRank(targetUser.role);
  if (!callerIsTrueOwner && (isTrueOwner(targetUser.role) || targetRank >= callerRank)) {
    return error("You cannot modify an account with an equal or higher role.", 403);
  }

  const body = ctx.body as any || {};
  const { role, password, username, roleStartColor, roleEndColor, overrides } = body;
  if (role !== undefined) {
    if (!/^[\w\s+\-.]+$/i.test(String(role).trim())) return error("Invalid role name. Use letters, numbers, spaces, +, - only.", 400);
    if (!callerIsTrueOwner && (hasElevatedStaffRole(String(role)) || getRoleRank(String(role)) >= callerRank)) {
      return error("Only owners can assign owner, admin, or supervisor roles.", 403);
    }
  }
  if (!callerIsTrueOwner && ("permissions" in body && containsPrivilegedPermission(body.permissions))) {
    return error("Only owners can grant privileged permissions.", 403);
  }
  if (!callerIsTrueOwner && ("overrides" in body && containsPrivilegedPermission(body.overrides))) {
    return error("Only owners can grant privileged permission overrides.", 403);
  }

  const updates: Record<string, unknown> = {};
  if (role !== undefined) updates.role = role;
  if (username !== undefined) {
    if (String(username).trim().length < 2) return error("Username too short", 400);
    updates.username = String(username).trim();
  }
  if (password !== undefined) {
    if (String(password).length < MIN_PASSWORD_LENGTH) {
      return error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
    }
    updates.passwordHash = await hashPassword(String(password));
  }
  if ("avatarUrl" in body) updates.avatarUrl = body.avatarUrl || null;
  if ("roleStartColor" in body) updates.roleStartColor = String(body.roleStartColor || "") || null;
  if ("roleEndColor" in body) updates.roleEndColor = String(body.roleEndColor || "") || null;
  if ("hidden" in body) updates.hidden = body.hidden ? 1 : 0;
  if ("permissions" in body) updates.permissions = Array.isArray(body.permissions) ? JSON.stringify(body.permissions) : (body.permissions || null);
  if ("overrides" in body) updates.overrides = typeof body.overrides === "string" ? body.overrides : (body.overrides ? JSON.stringify(body.overrides) : null);

  if (role !== undefined || password !== undefined || "permissions" in body || "overrides" in body) {
    updates.tokenVersion = sql`COALESCE(${schema.adminUsersTable.tokenVersion}, 0) + 1`;
  }

  const [updated] = await ctx.db
    .update(schema.adminUsersTable)
    .set(updates)
    .where(eq(schema.adminUsersTable.id, id))
    .returning({
      id: schema.adminUsersTable.id,
      username: schema.adminUsersTable.username,
      role: schema.adminUsersTable.role,
      avatarUrl: schema.adminUsersTable.avatarUrl,
      roleStartColor: schema.adminUsersTable.roleStartColor,
      roleEndColor: schema.adminUsersTable.roleEndColor,
      permissions: schema.adminUsersTable.permissions,
      overrides: schema.adminUsersTable.overrides,
      hidden: schema.adminUsersTable.hidden,
    });
  if (!updated) return error("User not found", 404);
  await writeAuditLog(ctx, "update_admin_user", `Admin User #${id} (${updated.username})`, { updatedFields: Object.keys(updates) });
  return json(updated);
});

route("DELETE", ["admin", "users", ":id"], async (ctx) => {
  const admin = await requireOwnerOf(ctx);
  if (admin instanceof Response) return admin;
  const id = Number(ctx.pathParams.id);
  if (!Number.isInteger(id) || id <= 0) return error("Invalid user ID", 400);
  if (!admin.isPlayer && admin.id === id) {
    return error("You cannot delete your own admin account.", 400);
  }

  const [targetUser] = await ctx.db
    .select({ id: schema.adminUsersTable.id, username: schema.adminUsersTable.username, role: schema.adminUsersTable.role })
    .from(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.id, id))
    .limit(1);
  if (!targetUser) return error("User not found", 404);

  const callerIsTrueOwner = isTrueOwner(admin.role);
  const callerRank = getRoleRank(admin.role);
  if (!callerIsTrueOwner && (isTrueOwner(targetUser.role) || getRoleRank(targetUser.role) >= callerRank)) {
    return error("You cannot delete an account with an equal or higher role.", 403);
  }

  if (isTrueOwner(targetUser.role)) {
    const allAdmins = await ctx.db.select({ id: schema.adminUsersTable.id, role: schema.adminUsersTable.role }).from(schema.adminUsersTable);
    const remainingOwners = allAdmins.filter((a) => a.id !== id && isTrueOwner(a.role));
    if (remainingOwners.length === 0) {
      return error("Cannot delete the last owner account.", 400);
    }
  }

  const [deleted] = await ctx.db
    .delete(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.id, id))
    .returning({ id: schema.adminUsersTable.id, username: schema.adminUsersTable.username });
  if (!deleted) return error("User not found", 404);
  await writeAuditLog(ctx, "delete_admin_user", `Admin User #${id} (${deleted.username || ""})`, { id });
  return json({ success: true });
});

route("GET", ["admin", "audit-log"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;

  const url = new URL(ctx.request.url);
  const limitParam = parseInt(url.searchParams.get("limit") || "50", 10);
  const offsetParam = parseInt(url.searchParams.get("offset") || "0", 10);
  const limit = Math.min(Math.max(1, isNaN(limitParam) ? 50 : limitParam), 100);
  const offset = Math.max(0, isNaN(offsetParam) ? 0 : offsetParam);
  const actionFilter = url.searchParams.get("action")?.trim();
  const conditions: any[] = [];
  if (actionFilter) {
    if (actionFilter === "deletions") {
      conditions.push(sql`LOWER(${schema.auditLogTable.action}) LIKE '%delete%' OR LOWER(${schema.auditLogTable.action}) LIKE '%suspend%' OR LOWER(${schema.auditLogTable.action}) LIKE '%deny%'`);
    } else if (actionFilter === "edits") {
      conditions.push(sql`LOWER(${schema.auditLogTable.action}) LIKE '%edit%' OR LOWER(${schema.auditLogTable.action}) LIKE '%update%' OR LOWER(${schema.auditLogTable.action}) LIKE '%change%'`);
    } else if (actionFilter === "creates") {
      conditions.push(sql`LOWER(${schema.auditLogTable.action}) LIKE '%create%' OR LOWER(${schema.auditLogTable.action}) LIKE '%add%'`);
    } else if (actionFilter === "permissions") {
      conditions.push(sql`LOWER(${schema.auditLogTable.action}) LIKE '%permission%' OR LOWER(${schema.auditLogTable.action}) LIKE '%role%'`);
    } else if (actionFilter === "applications") {
      conditions.push(sql`LOWER(${schema.auditLogTable.action}) LIKE '%app%' OR LOWER(${schema.auditLogTable.action}) LIKE '%appeal%' OR LOWER(${schema.auditLogTable.action}) LIKE '%report%' OR LOWER(${schema.auditLogTable.action}) LIKE '%suggestion%' OR LOWER(${schema.auditLogTable.action}) LIKE '%feedback%'`);
    } else if (actionFilter === "tier_test") {
      conditions.push(sql`LOWER(${schema.auditLogTable.action}) LIKE '%tier%'`);
    } else {
      conditions.push(eq(schema.auditLogTable.action, actionFilter));
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalRow] = await ctx.db
    .select({ count: sql<number>`count(*)` })
    .from(schema.auditLogTable)
    .where(whereClause);

  const logs = await ctx.db
    .select()
    .from(schema.auditLogTable)
    .where(whereClause)
    .orderBy(desc(schema.auditLogTable.createdAt), desc(schema.auditLogTable.id))
    .limit(limit)
    .offset(offset);

  return json({
    total: totalRow?.count || 0,
    limit,
    offset,
    logs,
  });
});

route("POST", ["admin", "change-password"], async (ctx) => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const { currentPassword, newPassword } = ctx.body as any || {};
  if (!currentPassword || !newPassword) return error("Both passwords required", 400);
  if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
    return error(`New password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }
  const [user] = await ctx.db
    .select()
    .from(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.id, admin.id))
    .limit(1);
  if (!user) return error("User not found", 404);
  const valid = await verifyPassword(String(currentPassword), user.passwordHash);
  if (!valid) return error("Current password is incorrect", 401);
  const hash = await hashPassword(String(newPassword));
  await ctx.db
    .update(schema.adminUsersTable)
    .set({
      passwordHash: hash,
      tokenVersion: sql`COALESCE(${schema.adminUsersTable.tokenVersion}, 0) + 1`,
    })
    .where(eq(schema.adminUsersTable.id, admin.id));
  await writeAuditLog(ctx, "change_admin_password", `Admin User #${admin.id} (${user.username})`, null);
  return json({ success: true });
});


route("POST", ["players", "send-code"], async (ctx) => {
  const { email, username, turnstile, mode } = ctx.body as any || {};
  const clientIp = getClientIp(ctx.request);
  const genericMsg = "If eligible, a verification code has been sent to the associated email address.";

  const ok = await verifyTurnstile(turnstile, ctx.env);
  if (!ok) return error("Bot verification failed. Please try again.", 403);

  let em = String(email || "").trim().toLowerCase();

  if (mode === "forgot") {
    if (!em && !username) return error("Email or username is required", 400);
    const identifier = em || String(username).trim().toLowerCase();
    const isEmail = EMAIL_RE.test(identifier);
    const [existing] = isEmail
      ? await ctx.db.select().from(schema.playersTable).where(sql`lower(email) = ${identifier}`).limit(1)
      : await ctx.db.select().from(schema.playersTable).where(sql`lower(username) = ${identifier}`).limit(1);
    if (!existing || !existing.email) {
      return json({ ok: true, message: genericMsg });
    }
    em = String(existing.email).trim().toLowerCase();
    const issued = await issueEmailCode(ctx, em, "reset", existing.id, clientIp);
    if (!issued.ok && issued.status === 429) return error(issued.message, 429);
    return json({ ok: true, message: genericMsg });
  }

  if (mode === "reset") {
    const payload = await requirePlayer(ctx);
    if (payload instanceof Response) return payload;
    const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
    if (!row) return error("Account not found", 404);
    if (!em) em = String(row.email || "").trim().toLowerCase();
    if (!em) return error("Your account has no email yet. Add one in your Profile first.", 400);
    if (!EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
    if (String(row.email || "").trim().toLowerCase() !== em) return error("This email is not attached to your account", 400);
    const issued = await issueEmailCode(ctx, em, "reset", row.id, clientIp);
    if (!issued.ok) return error(issued.message, issued.status);
    return json({ ok: true, email: em });
  }

  if (mode === "email_change") {
    const payload = await requirePlayer(ctx);
    if (payload instanceof Response) return payload;
    if (!em || !EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
    const [taken] = await ctx.db
      .select({ id: schema.playersTable.id })
      .from(schema.playersTable)
      .where(sql`lower(email) = ${em}`)
      .limit(1);
    if (taken) return json({ ok: true, message: genericMsg });
    const issued = await issueEmailCode(ctx, em, "email_change", payload.id, clientIp);
    if (!issued.ok) return error(issued.message, issued.status);
    return json({ ok: true, message: genericMsg });
  }

  // Default: register
  if (!em || !EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
  const uname = String(username || "").trim();
  if (uname) {
    if (uname.length < 3 || uname.length > 50) return error("Username must be 3–50 characters", 400);
    const [taken] = await ctx.db
      .select({ id: schema.playersTable.id })
      .from(schema.playersTable)
      .where(sql`lower(username) = ${uname.toLowerCase()}`)
      .limit(1);
    if (taken) return json({ ok: true, message: genericMsg });
  }
  const [existingEmail] = await ctx.db
    .select({ id: schema.playersTable.id })
    .from(schema.playersTable)
    .where(sql`lower(email) = ${em}`)
    .limit(1);
  if (existingEmail) return json({ ok: true, message: genericMsg });

  const issued = await issueEmailCode(ctx, em, "register", null, clientIp);
  if (!issued.ok && issued.status === 429) return error(issued.message, 429);
  if (!issued.ok) return error(issued.message, issued.status);
  return json({ ok: true, message: genericMsg });
});

route("POST", ["players", "forgot-password"], async (ctx) => {
  const { email, username, turnstile } = ctx.body as any || {};
  const identifier = String(email || username || "").trim().toLowerCase();
  if (!identifier) return error("Email or username is required", 400);
  const genericMsg = "If the account exists and has an email attached, a reset code has been sent.";

  const ok = await verifyTurnstile(turnstile, ctx.env);
  if (!ok) return error("Bot verification failed. Please try again.", 403);

  const clientIp = getClientIp(ctx.request);
  const isEmail = EMAIL_RE.test(identifier);
  const [existing] = isEmail
    ? await ctx.db.select().from(schema.playersTable).where(sql`lower(email) = ${identifier}`).limit(1)
    : await ctx.db.select().from(schema.playersTable).where(sql`lower(username) = ${identifier}`).limit(1);
  if (!existing || !existing.email) {
    return json({ ok: true, message: genericMsg });
  }

  const em = String(existing.email).trim().toLowerCase();
  const issued = await issueEmailCode(ctx, em, "reset", existing.id, clientIp);
  if (!issued.ok && issued.status === 429) return error(issued.message, 429);
  return json({ ok: true, message: genericMsg });
});

route("POST", ["players", "reset-password-with-code"], async (ctx) => {
  const { email, code, newPassword } = ctx.body as any || {};
  if (!email || !code || !newPassword) {
    return error("Email, verification code, and new password are required.", 400);
  }
  const em = String(email).trim().toLowerCase();
  const pw = String(newPassword);
  if (pw.length < MIN_PASSWORD_LENGTH) {
    return error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`, 400);
  }

  const [player] = await ctx.db.select().from(schema.playersTable).where(sql`lower(email) = ${em}`).limit(1);
  if (!player) return error("Invalid or expired verification code.", 400);

  const checked = await verifyAndConsumeEmailCode(ctx, em, String(code).trim(), "reset", player.id, getClientIp(ctx.request));
  if (!checked.ok) return error(checked.message, checked.status);

  const hash = await hashPassword(pw);
  const nextTv = (player.tokenVersion ?? 0) + 1;
  await ctx.db
    .update(schema.playersTable)
    .set({ passwordHash: hash, tokenVersion: nextTv })
    .where(eq(schema.playersTable.id, player.id));

  const role = player.role ?? "player";
  const token = await signToken(
    { id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, role, type: "player", tv: nextTv },
    getSecret(ctx.env),
    PLAYER_TOKEN_TTL_SEC,
  );
  return jsonWithCookies(
    { id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, email: player.email, role },
    [buildSessionCookie(PLAYER_COOKIE_NAME, token, PLAYER_TOKEN_TTL_SEC, ctx.request)],
  );
});

route("POST", ["players", "register"], async (ctx) => {
  const { username, password, minecraftUsername, email, code } = ctx.body as any || {};
  if (!username || !password || !minecraftUsername || !email) {
    return error("username, password, minecraftUsername and email are required", 400);
  }
  if (!code) return error("Verification code is required. Check your email.", 400);
  const em = String(email).trim().toLowerCase();
  if (!EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
  if (String(username).length < 3 || String(username).length > 50) {
    return error("Username must be 3–50 characters", 400);
  }
  if (String(password).length < MIN_PASSWORD_LENGTH) {
    return error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }

  const checked = await verifyAndConsumeEmailCode(ctx, em, String(code).trim(), "register", null, getClientIp(ctx.request));
  if (!checked.ok) return error(checked.message, checked.status);

  const hash = await hashPassword(String(password));
  try {
    const [created] = await ctx.db
      .insert(schema.playersTable)
      .values({ username: String(username), passwordHash: hash, minecraftUsername: String(minecraftUsername), email: em, tokenVersion: 0 })
      .returning({
        id: schema.playersTable.id,
        username: schema.playersTable.username,
        minecraftUsername: schema.playersTable.minecraftUsername,
        role: schema.playersTable.role,
        email: schema.playersTable.email,
        tokenVersion: schema.playersTable.tokenVersion,
      });
    const token = await signToken(
      { id: created.id, username: created.username, minecraftUsername: created.minecraftUsername, role: created.role ?? "player", type: "player", tv: created.tokenVersion ?? 0 },
      getSecret(ctx.env),
      PLAYER_TOKEN_TTL_SEC,
    );
    return jsonWithCookies(
      { id: created.id, username: created.username, minecraftUsername: created.minecraftUsername, email: created.email ?? null, role: created.role ?? "player" },
      [buildSessionCookie(PLAYER_COOKIE_NAME, token, PLAYER_TOKEN_TTL_SEC, ctx.request)],
      201,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("unique")) return error("Username or email already registered", 409);
    throw err;
  }
});

// Player login rate limiting: max 10 attempts per IP per 5 minutes
const PLAYER_LOGIN_LIMITS = new Map<string, { count: number; firstAttempt: number }>();
const PLAYER_LOGIN_MAX = 10;
const PLAYER_LOGIN_WINDOW = 5 * 60 * 1000;

function checkPlayerLoginRate(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = PLAYER_LOGIN_LIMITS.get(ip);
  if (!entry || now - entry.firstAttempt > PLAYER_LOGIN_WINDOW) {
    PLAYER_LOGIN_LIMITS.set(ip, { count: 1, firstAttempt: now });
    return { allowed: true };
  }
  entry.count++;
  if (entry.count > PLAYER_LOGIN_MAX) {
    const retryAfterSec = Math.ceil((entry.firstAttempt + PLAYER_LOGIN_WINDOW - now) / 1000);
    return { allowed: false, retryAfterSec };
  }
  // Cleanup stale entries
  if (PLAYER_LOGIN_LIMITS.size > 1000) {
    for (const [k, v] of PLAYER_LOGIN_LIMITS.entries()) {
      if (now - v.firstAttempt > PLAYER_LOGIN_WINDOW) PLAYER_LOGIN_LIMITS.delete(k);
    }
  }
  return { allowed: true };
}

route("POST", ["players", "login"], async (ctx) => {
  const clientIp = ctx.request.headers.get("cf-connecting-ip") || ctx.request.headers.get("x-forwarded-for") || "unknown";
  const rateCheck = checkPlayerLoginRate(clientIp);
  if (!rateCheck.allowed) {
    return error(`Too many login attempts. Try again in ${rateCheck.retryAfterSec}s.`, 429);
  }
  const { username, password, turnstile } = ctx.body as any || {};
  const identifier = String(username || "").trim();
  if (!identifier || !password) return error("Username or email and password are required", 400);
  const ok = await verifyTurnstile(turnstile, ctx.env);
  if (!ok) return error("Bot verification failed. Please try again.", 403);
  const isEmail = EMAIL_RE.test(identifier);
  const [player] = isEmail
    ? await ctx.db.select().from(schema.playersTable).where(sql`lower(email) = ${identifier.toLowerCase()}`).limit(1)
    : await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.username, identifier)).limit(1);
  if (!player) return error("Invalid credentials", 401);
  if (player.suspended) return error("Your account has been suspended. Contact an admin.", 403);
  const valid = await verifyPassword(String(password), player.passwordHash);
  if (!valid) return error("Invalid credentials", 401);
  if (needsRehash(player.passwordHash)) {
    const upgraded = await hashPassword(String(password));
    await ctx.db.update(schema.playersTable).set({ passwordHash: upgraded }).where(eq(schema.playersTable.id, player.id));
  }
  const role = player.role ?? "player";
  const token = await signToken(
    { id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, role, type: "player", tv: player.tokenVersion ?? 0 },
    getSecret(ctx.env),
    PLAYER_TOKEN_TTL_SEC,
  );
  return jsonWithCookies(
    { id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, email: player.email ?? null, role },
    [buildSessionCookie(PLAYER_COOKIE_NAME, token, PLAYER_TOKEN_TTL_SEC, ctx.request)],
  );
});

route("POST", ["players", "logout"], (ctx) => {
  return jsonWithCookies(
    { ok: true },
    [
      clearSessionCookie(PLAYER_COOKIE_NAME, ctx.request),
      clearSessionCookie(ADMIN_COOKIE_NAME, ctx.request),
    ],
  );
}, false);

route("GET", ["players", "me"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);
  return json({ id: row.id, username: row.username, minecraftUsername: row.minecraftUsername, email: row.email, role: row.role });
});

route("PATCH", ["players", "me"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const { username, minecraftUsername, email } = ctx.body as any || {};
  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);

  const update: Record<string, string> = {};

  if (username !== undefined) {
    const uname = String(username).trim();
    if (uname.length < 3 || uname.length > 50) return error("Username must be 3–50 characters", 400);
    if (uname.toLowerCase() !== row.username.toLowerCase()) {
      const [taken] = await ctx.db
        .select({ id: schema.playersTable.id })
        .from(schema.playersTable)
        .where(sql`lower(username) = ${uname.toLowerCase()}`)
        .limit(1);
      if (taken) return error("This username is already taken.", 409);
    }
    update.username = uname;
  }

  if (minecraftUsername !== undefined) {
    const mc = String(minecraftUsername).trim();
    if (!mc || mc.length > 50) return error("Minecraft username is required", 400);
    update.minecraftUsername = mc;
  }

  if (email !== undefined) {
    const em = String(email).trim().toLowerCase();
    if (!em) return error("Email is required", 400);
    if (!EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
    if (em !== String(row.email || "").toLowerCase()) {
      const [taken] = await ctx.db
        .select({ id: schema.playersTable.id })
        .from(schema.playersTable)
        .where(sql`lower(email) = ${em}`)
        .limit(1);
      if (taken) return error("This email is already used by another account.", 409);
      const codeInput = String(ctx.body?.code || "").trim();
      if (!codeInput) return error("A verification code is required to change your email.", 400);
      const checked = await verifyAndConsumeEmailCode(ctx, em, codeInput, "email_change", row.id, getClientIp(ctx.request));
      if (!checked.ok) return error(checked.message, checked.status);
    }
    update.email = em;
  }

  if (Object.keys(update).length === 0) return error("Nothing to update", 400);

  await ctx.db.update(schema.playersTable).set(update).where(eq(schema.playersTable.id, row.id));
  const fresh = { ...row, ...update };
  const token = await signToken(
    { id: fresh.id, username: fresh.username, minecraftUsername: fresh.minecraftUsername, role: fresh.role ?? "player", type: "player", tv: fresh.tokenVersion ?? 0 },
    getSecret(ctx.env),
    PLAYER_TOKEN_TTL_SEC,
  );
  return jsonWithCookies(
    { id: fresh.id, username: fresh.username, minecraftUsername: fresh.minecraftUsername, email: fresh.email ?? null, role: fresh.role ?? "player" },
    [buildSessionCookie(PLAYER_COOKIE_NAME, token, PLAYER_TOKEN_TTL_SEC, ctx.request)],
  );
});

route("POST", ["players", "change-password"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const { via, currentPassword, email, code, newPassword } = ctx.body as any || {};
  const pw = String(newPassword || "");
  if (pw.length < MIN_PASSWORD_LENGTH) {
    return error(`New password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }

  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);

  if (via === "code") {
    const em = String(email || row.email || "").trim().toLowerCase();
    if (!em) return error("Add an email to your account first", 400);
    if (String(row.email || "").trim().toLowerCase() !== em) return error("This email is not attached to your account", 400);
    if (!code) return error("Verification code is required", 400);
    const checked = await verifyAndConsumeEmailCode(ctx, em, String(code).trim(), "reset", row.id, getClientIp(ctx.request));
    if (!checked.ok) return error(checked.message, checked.status);
  } else {
    if (!currentPassword) return error("Current password is required", 400);
    const valid = await verifyPassword(String(currentPassword), row.passwordHash);
    if (!valid) return error("Current password is incorrect", 401);
  }

  const hash = await hashPassword(pw);
  const nextTv = (row.tokenVersion ?? 0) + 1;
  await ctx.db
    .update(schema.playersTable)
    .set({ passwordHash: hash, tokenVersion: nextTv })
    .where(eq(schema.playersTable.id, row.id));
  const token = await signToken(
    { id: row.id, username: row.username, minecraftUsername: row.minecraftUsername, role: row.role ?? "player", type: "player", tv: nextTv },
    getSecret(ctx.env),
    PLAYER_TOKEN_TTL_SEC,
  );
  return jsonWithCookies(
    { ok: true },
    [buildSessionCookie(PLAYER_COOKIE_NAME, token, PLAYER_TOKEN_TTL_SEC, ctx.request)],
  );
});

route("DELETE", ["players", "me"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);
  if (row.email) {
    await ctx.db.delete(schema.emailCodesTable).where(eq(schema.emailCodesTable.email, row.email));
  }
  await ctx.db.delete(schema.ordersTable).where(eq(schema.ordersTable.playerId, row.id));
  await ctx.db.delete(schema.votesTable).where(eq(schema.votesTable.playerUsername, row.username));
  await ctx.db.delete(schema.playersTable).where(eq(schema.playersTable.id, row.id));
  return jsonWithCookies(
    { ok: true },
    [
      clearSessionCookie(PLAYER_COOKIE_NAME, ctx.request),
      clearSessionCookie(ADMIN_COOKIE_NAME, ctx.request),
    ],
  );
});

route("POST", ["players", "claim-admin"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  // Re-check current DB role/permissions/suspension — never trust stale token claims.
  const [freshPlayer] = await ctx.db
    .select()
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, player.id))
    .limit(1);
  if (!freshPlayer) return error("Account not found", 401);
  if (freshPlayer.suspended) return error("Account suspended", 403);
  const overrides = parseOverridesObject(freshPlayer.overrides);
  if (!hasAnyStaffPrivilege(freshPlayer.role, overrides)) {
    return error("Insufficient role", 403);
  }
  const adminToken = await signToken(
    {
      id: freshPlayer.id,
      username: freshPlayer.username,
      minecraftUsername: freshPlayer.minecraftUsername,
      role: freshPlayer.role,
      overrides,
      type: "admin",
      isPlayer: true,
      tv: freshPlayer.tokenVersion ?? 0,
    },
    getSecret(ctx.env),
    ADMIN_TOKEN_TTL_SEC,
  );
  return jsonWithCookies(
    { ok: true },
    [buildSessionCookie(ADMIN_COOKIE_NAME, adminToken, ADMIN_TOKEN_TTL_SEC, ctx.request)],
  );
});

route("GET", ["players", "profile", ":ign"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_players");
  if (adminRes instanceof Response) return adminRes;
  const ign = String(ctx.pathParams.ign || "").trim().toLowerCase();
  if (!ign) return error("IGN is required", 400);

  const [player] = await ctx.db
    .select({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      role: schema.playersTable.role,
      suspended: schema.playersTable.suspended,
      createdAt: schema.playersTable.createdAt,
    })
    .from(schema.playersTable)
    .where(or(
      sql`lower(${schema.playersTable.minecraftUsername}) = ${ign}`,
      sql`lower(${schema.playersTable.username}) = ${ign}`
    ))
    .limit(1);

  if (!player) {
    return json({ found: false, minecraftUsername: ctx.pathParams.ign });
  }

  return json({
    found: true,
    id: player.id,
    username: player.username,
    minecraftUsername: player.minecraftUsername,
    email: player.email,
    role: player.role,
    suspended: !!player.suspended,
    createdAt: player.createdAt,
  });
});

route("GET", ["players"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_players");
  if (adminRes instanceof Response) return adminRes;
  const players = await ctx.db
    .select({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      overrides: schema.playersTable.overrides,
      createdAt: schema.playersTable.createdAt,
    })
    .from(schema.playersTable)
    .orderBy(desc(schema.playersTable.createdAt));
  return json(players);
});

route("GET", ["players", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_players");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [player] = await ctx.db
    .select({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      overrides: schema.playersTable.overrides,
      createdAt: schema.playersTable.createdAt,
    })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .limit(1);
  if (!player) return error("Player not found", 404);
  return json(player);
});

route("PATCH", ["players", ":id", "role"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_players");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  if (!Number.isInteger(id) || id <= 0) return error("Invalid player ID", 400);
  const { role } = ctx.body as any || {};
  if (!role) return error("Role is required", 400);

  const [targetPlayer] = await ctx.db
    .select({ id: schema.playersTable.id, role: schema.playersTable.role })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .limit(1);
  if (!targetPlayer) return error("Player not found", 404);

  let rolesArr: string[] = [];
  if (Array.isArray(role)) {
    rolesArr = role.map(r => String(r).trim().toLowerCase()).filter(Boolean);
  } else {
    rolesArr = String(role).split(",").map(r => r.trim().toLowerCase()).filter(Boolean);
  }

  for (const r of rolesArr) {
    if (!r || !/^[\w\s+\-.]+$/i.test(r)) {
      return error(`Invalid role name '${r}'. Use letters, numbers, spaces, +, - only.`, 400);
    }
  }
  if (rolesArr.length === 0) rolesArr = ["player"];
  const normalizedRole = rolesArr.join(",");

  const callerIsTrueOwner = isTrueOwner(adminRes.role);
  if (!callerIsTrueOwner && (hasElevatedStaffRole(targetPlayer.role) || hasElevatedStaffRole(normalizedRole))) {
    return error("Only owners can assign or modify elevated staff roles.", 403);
  }

  const [updated] = await ctx.db
    .update(schema.playersTable)
    .set({
      role: normalizedRole,
      tokenVersion: sql`COALESCE(${schema.playersTable.tokenVersion}, 0) + 1`,
    })
    .where(eq(schema.playersTable.id, id))
    .returning({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      overrides: schema.playersTable.overrides,
      createdAt: schema.playersTable.createdAt,
    });
  if (!updated) return error("Player not found", 404);
  await writeAuditLog(ctx, "change_player_role", `Player: ${updated.username} (${updated.minecraftUsername})`, { newRole: normalizedRole });
  return json(updated);
});

route("PATCH", ["players", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_players");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  if (!Number.isInteger(id) || id <= 0) return error("Invalid player ID", 400);

  const [targetPlayer] = await ctx.db
    .select({ id: schema.playersTable.id, role: schema.playersTable.role })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .limit(1);
  if (!targetPlayer) return error("Player not found", 404);

  const { minecraftUsername, email, newPassword, overrides } = ctx.body as any || {};
  const callerIsTrueOwner = isTrueOwner(adminRes.role);
  if (!callerIsTrueOwner && hasElevatedStaffRole(targetPlayer.role)) {
    return error("Only owners can modify elevated staff player accounts.", 403);
  }
  if (overrides !== undefined && !callerIsTrueOwner) {
    return error("Only owners can modify permission overrides.", 403);
  }

  const updates: Record<string, unknown> = {};
  if (minecraftUsername !== undefined) updates.minecraftUsername = minecraftUsername;
  if (email !== undefined) updates.email = email || null;
  if (newPassword) {
    if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
      return error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
    }
    updates.passwordHash = await hashPassword(String(newPassword));
    updates.tokenVersion = sql`COALESCE(${schema.playersTable.tokenVersion}, 0) + 1`;
  }
  if (overrides !== undefined) {
    updates.overrides = typeof overrides === "string" ? overrides : JSON.stringify(overrides);
    updates.tokenVersion = sql`COALESCE(${schema.playersTable.tokenVersion}, 0) + 1`;
  }
  if (Object.keys(updates).length === 0) return error("No fields to update", 400);
  const [updated] = await ctx.db
    .update(schema.playersTable)
    .set(updates)
    .where(eq(schema.playersTable.id, id))
    .returning({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      overrides: schema.playersTable.overrides,
      createdAt: schema.playersTable.createdAt,
    });
  if (!updated) return error("Player not found", 404);
  await writeAuditLog(ctx, updates.passwordHash ? "reset_player_password" : "update_player", `Player: ${updated.username} (${updated.minecraftUsername})`, { fields: Object.keys(updates) });
  return json(updated);
});

route("PATCH", ["players", ":id", "suspend"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_players");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  if (!Number.isInteger(id) || id <= 0) return error("Invalid player ID", 400);
  const [current] = await ctx.db
    .select({
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
    })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .limit(1);
  if (!current) return error("Player not found", 404);
  if (!isTrueOwner(adminRes.role) && hasElevatedStaffRole(current.role)) {
    return error("Only owners can suspend elevated staff accounts.", 403);
  }
  const [updated] = await ctx.db
    .update(schema.playersTable)
    .set({
      suspended: !current.suspended,
      tokenVersion: sql`COALESCE(${schema.playersTable.tokenVersion}, 0) + 1`,
    })
    .where(eq(schema.playersTable.id, id))
    .returning({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      createdAt: schema.playersTable.createdAt,
    });
  if (!updated) return error("Player not found", 404);
  await writeAuditLog(ctx, updated.suspended ? "suspend_player" : "unsuspend_player", `Player: ${updated.username} (${updated.minecraftUsername})`, { suspended: !!updated.suspended });
  return json(updated);
});

route("DELETE", ["players", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_players");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  if (!Number.isInteger(id) || id <= 0) return error("Invalid player ID", 400);
  const [current] = await ctx.db
    .select({ id: schema.playersTable.id, role: schema.playersTable.role })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .limit(1);
  if (!current) return error("Player not found", 404);
  if (!isTrueOwner(adminRes.role) && hasElevatedStaffRole(current.role)) {
    return error("Only owners can delete elevated staff accounts.", 403);
  }
  const [deleted] = await ctx.db
    .delete(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .returning({ id: schema.playersTable.id, username: schema.playersTable.username });
  if (!deleted) return error("Player not found", 404);
  await writeAuditLog(ctx, "delete_player", `Player #${id} (${deleted.username || ""})`, { id });
  return json({ success: true });
});


route("POST", ["orders"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const body = (ctx.body as any) || {};
  const itemId = Number(body.itemId);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return error("Valid itemId is required", 400);
  }

  const [storeItem] = await ctx.db
    .select()
    .from(schema.storeItemsTable)
    .where(and(eq(schema.storeItemsTable.id, itemId), eq(schema.storeItemsTable.active, true)))
    .limit(1);
  if (!storeItem) {
    return error("Store item not found or unavailable", 404);
  }

  const rawPrice = storeItem.salePrice && String(storeItem.salePrice).trim()
    ? storeItem.salePrice
    : storeItem.price;
  const baseCents = parsePriceToCents(rawPrice);
  if (baseCents === null) {
    return error("Store item has an invalid price configuration", 500);
  }

  let appliedCouponCode: string | null = null;
  let discountCents = 0;

  const requestedCoupon = typeof body.couponCode === "string" ? body.couponCode.trim().toUpperCase() : "";
  if (requestedCoupon) {
    const [coupon] = await ctx.db
      .select()
      .from(schema.couponsTable)
      .where(eq(schema.couponsTable.code, requestedCoupon))
      .limit(1);
    if (!coupon || !coupon.active) {
      return error("Invalid or expired coupon code", 400);
    }
    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      return error("This coupon has expired", 400);
    }
    const minOrderCents = (coupon.minOrder ?? 0) * 100;
    if (coupon.minOrder && coupon.minOrder > 0 && baseCents < minOrderCents) {
      return error(`Minimum order of ${coupon.minOrder} required for this coupon`, 400);
    }

    // Atomically increment uses_count only if max_uses is unset/0 or uses_count < max_uses
    const updatedCoupons = await ctx.db
      .update(schema.couponsTable)
      .set({ usesCount: sql`COALESCE(${schema.couponsTable.usesCount}, 0) + 1` })
      .where(and(
        eq(schema.couponsTable.id, coupon.id),
        eq(schema.couponsTable.active, true),
        or(
          isNull(schema.couponsTable.maxUses),
          eq(schema.couponsTable.maxUses, 0),
          sql`COALESCE(${schema.couponsTable.usesCount}, 0) < ${coupon.maxUses}`,
        ),
      ))
      .returning({ id: schema.couponsTable.id });

    if (updatedCoupons.length === 0) {
      return error("This coupon has reached its usage limit", 400);
    }

    if (coupon.type === "percent") {
      const pct = Math.min(Math.max(0, Number(coupon.value) || 0), 100);
      discountCents = Math.floor((baseCents * pct) / 100);
    } else {
      discountCents = Math.min(Math.max(0, Math.round((Number(coupon.value) || 0) * 100)), baseCents);
    }
    appliedCouponCode = coupon.code;
  }

  const finalCents = Math.max(0, baseCents - discountCents);
  const meta = (storeItem.meta && typeof storeItem.meta === "object")
    ? (storeItem.meta as Record<string, unknown>)
    : {};
  const derivedItemType = String(meta.type || (storeItem.category === "ls-money" || storeItem.category === "bw-coins" ? "currency" : "rank"));
  const safeNotes = typeof body.notes === "string" ? sanitizeText(body.notes, 300) : null;

  const [order] = await ctx.db
    .insert(schema.ordersTable)
    .values({
      playerId: player.id,
      playerUsername: player.username,
      minecraftUsername: String(player.minecraftUsername ?? player.username),
      itemId: storeItem.id,
      itemName: storeItem.name,
      itemType: derivedItemType,
      gamemode: storeItem.category,
      price: formatCents(finalCents),
      couponCode: appliedCouponCode,
      discountAmount: discountCents > 0 ? formatCents(discountCents) : null,
      paymentVerified: false,
      paymentReference: null,
      status: "pending",
      notes: safeNotes || null,
    })
    .returning();
  return json(order, 201);
});

route("POST", ["orders", "payment-webhook"], async (ctx) => {
  const expectedSecret = ctx.env.PAYMENT_WEBHOOK_SECRET;
  if (!expectedSecret) return error("Payment webhook is not configured", 503);
  const providedSecret = ctx.request.headers.get("x-payment-webhook-secret") || "";
  if (!providedSecret || !constantTimeEqual(providedSecret, expectedSecret)) {
    return error("Unauthorized", 401);
  }
  const { orderId, paymentReference, paidAmount, status } = (ctx.body as any) || {};
  const id = Number(orderId);
  if (!Number.isInteger(id) || id <= 0 || !paymentReference) {
    return error("orderId and paymentReference are required", 400);
  }
  if (status !== "paid" && status !== "confirmed" && status !== "completed") {
    return error("Unsupported payment status", 400);
  }

  const ref = String(paymentReference).trim().slice(0, 120);
  if (!ref) return error("Invalid paymentReference", 400);

  const [order] = await ctx.db.select().from(schema.ordersTable).where(eq(schema.ordersTable.id, id)).limit(1);
  if (!order) return error("Order not found", 404);

  if (order.paymentVerified) {
    if (order.paymentReference === ref) {
      return json({ ok: true, duplicate: true, order });
    }
    return error("Order has already been paid with a different payment reference", 409);
  }

  const [existingRef] = await ctx.db
    .select({ id: schema.ordersTable.id })
    .from(schema.ordersTable)
    .where(eq(schema.ordersTable.paymentReference, ref))
    .limit(1);
  if (existingRef && existingRef.id !== id) {
    return error("Payment reference has already been used for another order", 409);
  }

  const expectedCents = parsePriceToCents(order.price);
  const paidCents = parsePriceToCents(paidAmount);
  if (expectedCents === null || paidCents === null || paidCents < expectedCents) {
    return error("Paid amount does not match order total", 400);
  }

  let updated;
  try {
    [updated] = await ctx.db
      .update(schema.ordersTable)
      .set({
        paymentVerified: true,
        paymentReference: ref,
        status: "confirmed",
        updatedAt: new Date(),
      })
      .where(and(eq(schema.ordersTable.id, id), eq(schema.ordersTable.paymentVerified, false)))
      .returning();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("unique")) {
      return error("Payment reference has already been used", 409);
    }
    throw err;
  }
  if (!updated) {
    return error("Order was already verified", 409);
  }
  await writeAuditLog(ctx, "verify_order_payment", `Order #${id}`, { paymentReference: updated.paymentReference }, { username: "payment-webhook", role: "system" });
  return json({ ok: true, order: updated });
});

route("GET", ["orders", "my"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const orders = await ctx.db
    .select()
    .from(schema.ordersTable)
    .where(eq(schema.ordersTable.playerId, player.id))
    .orderBy(desc(schema.ordersTable.createdAt));
  return json(orders);
});

route("GET", ["orders"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_store");
  if (adminRes instanceof Response) return adminRes;
  const orders = await ctx.db
    .select()
    .from(schema.ordersTable)
    .orderBy(desc(schema.ordersTable.createdAt));
  return json(orders);
});

route("PATCH", ["orders", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_store");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, notes } = ctx.body as any || {};
  const validStatuses = ["pending", "confirmed", "completed", "cancelled"];
  if (status && !validStatuses.includes(String(status))) return error("Invalid status", 400);
  const [existingOrder] = await ctx.db.select().from(schema.ordersTable).where(eq(schema.ordersTable.id, id)).limit(1);
  if (!existingOrder) return error("Order not found", 404);
  if (status === "completed" && !existingOrder.paymentVerified) {
    return error("Cannot mark order as completed before payment is verified via webhook.", 409);
  }
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (status !== undefined) updates.status = status;
  if (notes !== undefined) updates.notes = notes;
  const [updated] = await ctx.db
    .update(schema.ordersTable)
    .set(updates)
    .where(eq(schema.ordersTable.id, id))
    .returning();
  if (!updated) return error("Order not found", 404);
  return json(updated);
});


route("GET", ["stats"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const [{ value: totalPlayers }] = await ctx.db.select({ value: count() }).from(schema.playersTable);
  const [{ value: totalOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable);
  const [{ value: totalAnnouncements }] = await ctx.db.select({ value: count() }).from(schema.announcementsTable);
  const [{ value: totalStaff }] = await ctx.db.select({ value: count() }).from(schema.adminUsersTable);
  const [{ value: pendingOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "pending"));
  const [{ value: completedOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "completed"));
  const [{ value: cancelledOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "cancelled"));
  const [{ value: confirmedOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "confirmed"));
  const recentOrders = await ctx.db.select().from(schema.ordersTable).orderBy(schema.ordersTable.createdAt).limit(5);
  const recentPlayers = await ctx.db
    .select({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      createdAt: schema.playersTable.createdAt,
    })
    .from(schema.playersTable)
    .orderBy(schema.playersTable.createdAt)
    .limit(5);
  return json({
    totalPlayers,
    totalOrders,
    totalAnnouncements,
    totalStaff,
    ordersByStatus: { pending: pendingOrders, confirmed: confirmedOrders, completed: completedOrders, cancelled: cancelledOrders },
    recentOrders,
    recentPlayers,
  });
});


const SETTINGS_DEFAULTS = {
  serverName: "SERVER NAME",
  serverIp: "servername.net",
  discordUrl: "https://discord.gg/servername",
  primaryColor: "0 84% 60%",
  secondaryColor: "25 95% 53%",
  bannerEnabled: false,
  bannerText: "",
  bannerColor: "primary",
  bannerLink: "",
  maintenanceMode: false,
  maintenanceMessage: "We are performing scheduled maintenance.",
  maintenanceSubtitle: "We'll be back shortly. Follow our Discord for live updates.",
  faviconUrl: "",
  logoUrl: "",
  tickerText: "",
  partnerAppsOpen: false,
  staffAppsOpen: false,
  banAppealsOpen: false,
};

const handleLogo = async (ctx: HandlerCtx) => {
  const isHead = ctx.request.method === "HEAD";
  const url = new URL(ctx.request.url);
  const fallbackLogo = async () => {
    try {
      const res = await fetch(`${url.origin}/images/heronika-icon-512.png`);
      if (res.ok) {
        const buffer = await res.arrayBuffer();
        return new Response(isHead ? null : buffer, {
          status: 200,
          headers: {
            "Content-Type": "image/png",
            "Content-Length": String(buffer.byteLength),
            "Cache-Control": "public, max-age=60",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
    } catch {}
    return new Response(null, { status: 404 });
  };

  try {
    const [row] = await ctx.db
      .select({ logoUrl: schema.siteSettingsTable.logoUrl })
      .from(schema.siteSettingsTable)
      .limit(1);
    const logoUrl = String(row?.logoUrl || "").trim();

    if (logoUrl.startsWith("data:")) {
      const match = logoUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return fallbackLogo();
      const mimeType = match[1].trim().toLowerCase();
      if (!isAllowedLogoMime(mimeType)) return fallbackLogo();
      const base64Data = match[2];
      if (base64Data.length > Math.ceil((MAX_LOGO_BYTES * 4) / 3) + 16) return fallbackLogo();
      const binaryString = atob(base64Data);
      if (binaryString.length > MAX_LOGO_BYTES) return fallbackLogo();
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return new Response(isHead ? null : bytes, {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Content-Length": String(len),
          "Cache-Control": "public, max-age=60, s-maxage=60",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const rawTarget = logoUrl || "/images/heronika-icon-512.png";
    const validatedUrl = validateLogoFetchUrl(rawTarget, url.origin, ctx.env.LOGO_ALLOWED_HOSTS);
    if (!validatedUrl) return fallbackLogo();

    const res = await fetch(validatedUrl.toString(), { redirect: "manual" });
    if (!res.ok) return fallbackLogo();

    const contentType = (res.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    if (!isAllowedLogoMime(contentType)) return fallbackLogo();

    const contentLengthHeader = Number(res.headers.get("Content-Length") || "0");
    if (contentLengthHeader > MAX_LOGO_BYTES) return fallbackLogo();

    const buffer = await res.arrayBuffer();
    if (buffer.byteLength > MAX_LOGO_BYTES) return fallbackLogo();

    return new Response(isHead ? null : buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "public, max-age=60",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return fallbackLogo();
  }
};

route("GET", ["logo"], handleLogo);
route("GET", ["logo.png"], handleLogo);
route("GET", ["logo.jpg"], handleLogo);
route("GET", ["logo.jpeg"], handleLogo);
route("GET", ["og-image.png"], handleLogo);
route("GET", ["og-image.jpg"], handleLogo);
route("HEAD", ["logo"], handleLogo);
route("HEAD", ["logo.png"], handleLogo);
route("HEAD", ["logo.jpg"], handleLogo);
route("HEAD", ["logo.jpeg"], handleLogo);
route("HEAD", ["og-image.png"], handleLogo);
route("HEAD", ["og-image.jpg"], handleLogo);

route("GET", ["settings"], async (ctx) => {
  const [row] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  const rc = parseRoleColors(row?.roleColors ?? null);
  return json(pickPublicSettings(row ?? SETTINGS_DEFAULTS, rc));
});

route("GET", ["admin", "settings"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const [row] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  const rc = parseRoleColors(row?.roleColors ?? null);
  return json({
    ...pickPublicSettings(row ?? SETTINGS_DEFAULTS, rc),
    hasDiscordWebhookUrl: Boolean(row?.discordWebhookUrl?.trim()),
    hasDiscordBotToken: Boolean(row?.discordBotToken?.trim()),
    discordGuildId: row?.discordGuildId ?? "",
    discordChannelId: row?.discordChannelId ?? "",
    discordStaffRoleId: row?.discordStaffRoleId ?? "",
  });
});

route("PATCH", ["settings"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.serverName?.toString().trim()) updates.serverName = body.serverName.toString().trim();
  if (body.serverIp?.toString().trim()) updates.serverIp = body.serverIp.toString().trim();
  if (body.discordUrl !== undefined) updates.discordUrl = body.discordUrl.toString().trim();
  if (body.primaryColor?.toString().trim()) updates.primaryColor = body.primaryColor.toString().trim();
  if (body.secondaryColor?.toString().trim()) updates.secondaryColor = body.secondaryColor.toString().trim();
  if (body.bannerEnabled !== undefined) updates.bannerEnabled = body.bannerEnabled;
  if (body.bannerText !== undefined) updates.bannerText = body.bannerText;
  if (body.bannerColor !== undefined) updates.bannerColor = body.bannerColor;
  if (body.bannerLink !== undefined) updates.bannerLink = body.bannerLink;
  if (body.maintenanceMode !== undefined) updates.maintenanceMode = body.maintenanceMode;
  if (body.maintenanceMessage !== undefined) updates.maintenanceMessage = body.maintenanceMessage;
  if (body.maintenanceSubtitle !== undefined) updates.maintenanceSubtitle = body.maintenanceSubtitle;
  if (body.faviconUrl !== undefined) updates.faviconUrl = body.faviconUrl;
  if (body.logoUrl !== undefined) updates.logoUrl = body.logoUrl;
  if (body.tickerText !== undefined) updates.tickerText = body.tickerText;
  if (body.partnerAppsOpen !== undefined) updates.partnerAppsOpen = body.partnerAppsOpen;

  // Never wipe stored secrets when admin form submits blank values.
  if (typeof body.discordWebhookUrl === "string" && body.discordWebhookUrl.trim()) {
    updates.discordWebhookUrl = body.discordWebhookUrl.trim();
  } else if (body.clearDiscordWebhookUrl === true) {
    updates.discordWebhookUrl = "";
  }
  if (typeof body.discordBotToken === "string" && body.discordBotToken.trim()) {
    updates.discordBotToken = body.discordBotToken.trim();
  } else if (body.clearDiscordBotToken === true) {
    updates.discordBotToken = "";
  }
  if (typeof body.discordGuildId === "string" && body.discordGuildId.trim()) {
    updates.discordGuildId = body.discordGuildId.trim();
  }
  if (typeof body.discordChannelId === "string" && body.discordChannelId.trim()) {
    updates.discordChannelId = body.discordChannelId.trim();
  }
  if (typeof body.discordStaffRoleId === "string" && body.discordStaffRoleId.trim()) {
    updates.discordStaffRoleId = body.discordStaffRoleId.trim();
  }

  const [existing] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  let result;
  if (existing) {
    [result] = await ctx.db.update(schema.siteSettingsTable).set({ ...updates, updatedAt: new Date() }).returning();
  } else {
    [result] = await ctx.db.insert(schema.siteSettingsTable).values({ ...SETTINGS_DEFAULTS, ...updates }).returning();
  }
  await writeAuditLog(ctx, "update_site_settings", "Site Settings", { updatedFields: Object.keys(updates) });
  const rc = parseRoleColors(result?.roleColors ?? null);
  return json({
    ...pickPublicSettings(result, rc),
    hasDiscordWebhookUrl: Boolean(result?.discordWebhookUrl?.trim()),
    hasDiscordBotToken: Boolean(result?.discordBotToken?.trim()),
    discordGuildId: result?.discordGuildId ?? "",
    discordChannelId: result?.discordChannelId ?? "",
    discordStaffRoleId: result?.discordStaffRoleId ?? "",
  });
});

route("POST", ["settings", "test-webhook"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  
  const [settings] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  const webhookUrl = settings?.discordWebhookUrl ?? null;
  
  if (!webhookUrl) {
    return error("No Discord Webhook URL saved. Please save the URL in Server Settings first.", 400);
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{
          title: "✅ Test Alert — Heronika Chat",
          description: "Your Discord webhook is working! Staff alerts will be sent here when someone types `@staff` in the chat.",
          color: 5763719,
          footer: { text: "Heronika Chat Alerts" }
        }],
        username: "Heronika Chat"
      })
    });

    if (!response.ok) {
      const txt = await response.text();
      return error(`Discord rejected the webhook: ${txt}`, 400);
    }
    return json({ ok: true, message: "Test message sent! Check your Discord channel." });
  } catch (err: any) {
    return error(err?.message || "Failed to send test message", 500);
  }
});

route("GET", ["store-items"], async (ctx) => {
  const items = await ctx.db
    .select()
    .from(schema.storeItemsTable)
    .where(eq(schema.storeItemsTable.active, true))
    .orderBy(asc(schema.storeItemsTable.displayOrder));
  return json(items);
});

route("GET", ["store-items", "all"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_store");
  if (adminRes instanceof Response) return adminRes;
  const items = await ctx.db
    .select()
    .from(schema.storeItemsTable)
    .orderBy(asc(schema.storeItemsTable.category), asc(schema.storeItemsTable.displayOrder));
  return json(items);
});

route("POST", ["store-items"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_store");
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const [item] = await ctx.db
    .insert(schema.storeItemsTable)
    .values({
      category: String(body.category ?? ""),
      name: String(body.name ?? ""),
      price: String(body.price ?? ""),
      salePrice: body.salePrice || null,
      icon: body.icon || "⭐",
      badge: body.badge || null,
      featured: body.featured ?? false,
      featuredLabel: body.featuredLabel || "Featured",
      features: (body.features as string[]) || [],
      colorTheme: body.colorTheme || "red",
      meta: (body.meta as Record<string, string | number>) || {},
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(item);
});

route("PATCH", ["store-items", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_store");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.category !== undefined) updates.category = body.category;
  if (body.name !== undefined) updates.name = body.name;
  if (body.price !== undefined) updates.price = body.price;
  if (body.salePrice !== undefined) updates.salePrice = body.salePrice || null;
  if (body.icon !== undefined) updates.icon = body.icon;
  if (body.badge !== undefined) updates.badge = body.badge || null;
  if (body.featured !== undefined) updates.featured = body.featured;
  if (body.featuredLabel !== undefined) updates.featuredLabel = body.featuredLabel || "Featured";
  if (body.features !== undefined) updates.features = body.features;
  if (body.colorTheme !== undefined) updates.colorTheme = body.colorTheme;
  if (body.meta !== undefined) updates.meta = body.meta;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [item] = await ctx.db.update(schema.storeItemsTable).set(updates).where(eq(schema.storeItemsTable.id, id)).returning();
  if (!item) return error("Not found", 404);
  return json(item);
});

route("DELETE", ["store-items", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_store");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.storeItemsTable).where(eq(schema.storeItemsTable.id, id));
  return json({ success: true });
});


route("GET", ["gamemodes"], async (ctx) => {
  const modes = await ctx.db
    .select()
    .from(schema.gamemodesTable)
    .where(eq(schema.gamemodesTable.active, true))
    .orderBy(asc(schema.gamemodesTable.displayOrder));
  return json(modes);
});

route("GET", ["gamemodes", "all"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_gamemodes");
  if (adminRes instanceof Response) return adminRes;
  const modes = await ctx.db.select().from(schema.gamemodesTable).orderBy(asc(schema.gamemodesTable.displayOrder));
  return json(modes);
});

route("POST", ["gamemodes"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_gamemodes");
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const [mode] = await ctx.db
    .insert(schema.gamemodesTable)
    .values({
      title: String(body.title ?? ""),
      icon: body.icon || "⚔️",
      status: body.status || "active",
      players: body.players || "Open",
      description: body.description || "",
      features: (body.features as string[]) || [],
      colorTheme: body.colorTheme || "red",
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(mode);
});

route("PATCH", ["gamemodes", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_gamemodes");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.icon !== undefined) updates.icon = body.icon;
  if (body.status !== undefined) updates.status = body.status;
  if (body.players !== undefined) updates.players = body.players;
  if (body.description !== undefined) updates.description = body.description;
  if (body.features !== undefined) updates.features = body.features;
  if (body.colorTheme !== undefined) updates.colorTheme = body.colorTheme;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [mode] = await ctx.db.update(schema.gamemodesTable).set(updates).where(eq(schema.gamemodesTable.id, id)).returning();
  if (!mode) return error("Not found", 404);
  return json(mode);
});

route("DELETE", ["gamemodes", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_gamemodes");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.gamemodesTable).where(eq(schema.gamemodesTable.id, id));
  return json({ success: true });
});


route("GET", ["vote-sites"], async (ctx) => {
  const rows = await ctx.db
    .select({
      id: schema.voteSitesTable.id,
      name: schema.voteSitesTable.name,
      url: schema.voteSitesTable.url,
      icon: schema.voteSitesTable.icon,
      description: schema.voteSitesTable.description,
      reward: schema.voteSitesTable.reward,
      cooldown: schema.voteSitesTable.cooldown,
      colorGradient: schema.voteSitesTable.colorGradient,
      displayOrder: schema.voteSitesTable.displayOrder,
      active: schema.voteSitesTable.active,
    })
    .from(schema.voteSitesTable)
    .where(eq(schema.voteSitesTable.active, true))
    .orderBy(asc(schema.voteSitesTable.displayOrder));
  return json(rows);
});

route("GET", ["vote-sites", "all"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.voteSitesTable).orderBy(asc(schema.voteSitesTable.displayOrder));
  return json(rows);
});

route("POST", ["vote-sites"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  if (!body.name || !body.url) return error("name and url are required", 400);
  const callbackToken = randomHex(32);
  const [row] = await ctx.db
    .insert(schema.voteSitesTable)
    .values({
      name: String(body.name),
      url: String(body.url),
      icon: body.icon || "🗳️",
      description: body.description || "",
      reward: body.reward || "",
      cooldown: body.cooldown || "Every 24 hours",
      colorGradient: body.colorGradient || "from-primary to-accent",
      displayOrder: body.displayOrder ?? 0,
      callbackToken,
    })
    .returning();
  return json(row, 201);
});

route("PATCH", ["vote-sites", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.url !== undefined) updates.url = body.url;
  if (body.icon !== undefined) updates.icon = body.icon;
  if (body.description !== undefined) updates.description = body.description;
  if (body.reward !== undefined) updates.reward = body.reward;
  if (body.cooldown !== undefined) updates.cooldown = body.cooldown;
  if (body.colorGradient !== undefined) updates.colorGradient = body.colorGradient;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [row] = await ctx.db.update(schema.voteSitesTable).set(updates).where(eq(schema.voteSitesTable.id, id)).returning();
  if (!row) return error("Vote site not found", 404);
  return json(row);
});

route("DELETE", ["vote-sites", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.voteSitesTable).where(eq(schema.voteSitesTable.id, id));
  return json({ success: true });
});


route("GET", ["faq"], async (ctx) => {
  const items = await ctx.db
    .select()
    .from(schema.faqItemsTable)
    .where(eq(schema.faqItemsTable.active, true))
    .orderBy(asc(schema.faqItemsTable.displayOrder));
  return json(items);
});

route("GET", ["faq", "all"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const items = await ctx.db.select().from(schema.faqItemsTable).orderBy(asc(schema.faqItemsTable.displayOrder));
  return json(items);
});

route("POST", ["faq"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const [item] = await ctx.db
    .insert(schema.faqItemsTable)
    .values({
      question: String(body.question ?? ""),
      answer: String(body.answer ?? ""),
      category: body.category || "General",
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(item);
});

route("PATCH", ["faq", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.question !== undefined) updates.question = body.question;
  if (body.answer !== undefined) updates.answer = body.answer;
  if (body.category !== undefined) updates.category = body.category;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [item] = await ctx.db.update(schema.faqItemsTable).set(updates).where(eq(schema.faqItemsTable.id, id)).returning();
  if (!item) return error("Not found", 404);
  return json(item);
});

route("DELETE", ["faq", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.faqItemsTable).where(eq(schema.faqItemsTable.id, id));
  return json({ success: true });
});


route("GET", ["coupons"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const coupons = await ctx.db.select().from(schema.couponsTable).orderBy(asc(schema.couponsTable.createdAt));
  return json(coupons);
});

route("POST", ["coupons", "validate"], async (ctx) => {
  const { code, orderAmount } = ctx.body as any || {};
  if (!code) return error("No code provided", 400);
  const [coupon] = await ctx.db
    .select()
    .from(schema.couponsTable)
    .where(eq(schema.couponsTable.code, String(code).toUpperCase().trim()));
  if (!coupon || !coupon.active) return error("Invalid or expired coupon code", 404);
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return error("This coupon has expired", 400);
  if (coupon.maxUses && coupon.maxUses > 0 && (coupon.usesCount ?? 0) >= coupon.maxUses) {
    return error("This coupon has reached its usage limit", 400);
  }
  const order = parseInt(String(orderAmount)) || 0;
  if (coupon.minOrder && coupon.minOrder > 0 && order < coupon.minOrder) {
    return error(`Minimum order of ${coupon.minOrder} required for this coupon`, 400);
  }
  let discount = 0;
  if (coupon.type === "percent") discount = Math.floor((order * coupon.value) / 100);
  else discount = Math.min(coupon.value, order);
  return json({ valid: true, coupon, discount, finalAmount: Math.max(0, order - discount) });
});

route("POST", ["coupons"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  if (!body.code || !body.value) return error("Code and value required", 400);
  try {
    const [coupon] = await ctx.db
      .insert(schema.couponsTable)
      .values({
        code: String(body.code).toUpperCase().trim(),
        type: body.type || "percent",
        value: parseInt(String(body.value)),
        minOrder: parseInt(String(body.minOrder)) || 0,
        maxUses: parseInt(String(body.maxUses)) || 0,
        expiresAt: body.expiresAt ? new Date(String(body.expiresAt)) : undefined,
      })
      .returning();
    return json(coupon);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.toLowerCase().includes("unique")) return error("Coupon code already exists", 400);
    throw err;
  }
});

route("PATCH", ["coupons", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.code !== undefined) updates.code = String(body.code).toUpperCase().trim();
  if (body.type !== undefined) updates.type = body.type;
  if (body.value !== undefined) updates.value = parseInt(String(body.value));
  if (body.minOrder !== undefined) updates.minOrder = parseInt(String(body.minOrder)) || 0;
  if (body.maxUses !== undefined) updates.maxUses = parseInt(String(body.maxUses)) || 0;
  if (body.expiresAt !== undefined) updates.expiresAt = body.expiresAt ? new Date(String(body.expiresAt)) : null;
  if (body.active !== undefined) updates.active = body.active;
  const [coupon] = await ctx.db.update(schema.couponsTable).set(updates).where(eq(schema.couponsTable.id, id)).returning();
  if (!coupon) return error("Not found", 404);
  return json(coupon);
});

route("DELETE", ["coupons", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.couponsTable).where(eq(schema.couponsTable.id, id));
  return json({ success: true });
});


const DEFAULT_FORM_CONFIG = {
  fields: [
    { id: "minecraftUsername", label: "Minecraft Username", type: "text", placeholder: "e.g. Steve", required: true, active: true, core: true },
    { id: "discordUsername", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true, core: true },
    { id: "age", label: "Age", type: "text", placeholder: "e.g. 16", required: true, active: true, core: false },
    { id: "timezone", label: "Timezone", type: "select", placeholder: "", required: true, active: true, core: false, options: ["UTC-12 to UTC-10", "UTC-9 to UTC-7 (US West)", "UTC-6 to UTC-4 (US East)", "UTC-3 to UTC-1", "UTC+0 to UTC+2 (Europe)", "UTC+3 to UTC+5", "UTC+6 to UTC+8 (Asia)", "UTC+9 to UTC+12"] },
    { id: "hoursPerWeek", label: "Hours per week", type: "text", placeholder: "e.g. 10-15 hours", required: false, active: true, core: false },
    { id: "whyApply", label: "Why do you want to be staff?", type: "textarea", placeholder: "Tell us why you want to join the team and what makes you a good fit...", required: true, active: true, core: false },
    { id: "experience", label: "Previous staff experience", type: "textarea", placeholder: "List any previous Minecraft staff experience, server names, roles, etc.", required: false, active: true, core: false },
  ],
};

const FIXED_FIELD_MAP: Record<string, string> = {
  minecraftUsername: "minecraft_username",
  discordUsername: "discord_username",
  age: "age",
  timezone: "timezone",
  hoursPerWeek: "hours_per_week",
  whyApply: "why_apply",
  experience: "experience",
};

const BAN_APPEAL_DEFAULT_CONFIG = {
  fields: [
    { id: "appealType", label: "What are you appealing?", type: "select", placeholder: "", required: true, active: true, options: ["Ban Appeal", "Mute Appeal"] },
    { id: "minecraftUsername", label: "Minecraft Username", type: "text", placeholder: "The name you were banned on", required: true, active: true, core: true },
    { id: "discordUsername", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true, core: true },
    { id: "banReason", label: "What were you banned for?", type: "textarea", placeholder: "Describe what happened and the reason you were banned...", required: true, active: true },
    { id: "appealReason", label: "Why should you be unbanned?", type: "textarea", placeholder: "Explain why you deserve a second chance...", required: true, active: true },
    { id: "additionalInfo", label: "Additional information", type: "textarea", placeholder: "Any extra context or screenshots...", required: false, active: true },
  ],
};

const BAN_APPEAL_FIXED_FIELD_MAP: Record<string, string> = {
  minecraftUsername: "minecraft_username",
  discordUsername: "discord_username",
  banReason: "ban_reason",
  appealReason: "appeal_reason",
  additionalInfo: "additional_info",
};

const PARTNER_FORM_CONFIG = {
  fields: [
    { id: "name", label: "Your name / channel", type: "text", placeholder: "e.g. Steve's SMP", required: true, active: true, core: true },
    { id: "platform", label: "Platform", type: "select", placeholder: "", required: true, active: true, options: ["YouTube", "TikTok", "Twitch", "Instagram", "Twitter", "Other"] },
    { id: "channelUrl", label: "Channel / social URL", type: "text", placeholder: "https://youtube.com/@you", required: true, active: true, core: true },
    { id: "discord", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true },
    { id: "subscriberCount", label: "Subscribers / followers", type: "text", placeholder: "e.g. 10,000", required: false, active: true },
    { id: "contentType", label: "Content type", type: "text", placeholder: "e.g. BedWars montages, LifeSteal series", required: false, active: true },
    { id: "whyPartner", label: "Why do you want to partner?", type: "textarea", placeholder: "Tell us why you want to partner with HERONIKA...", required: true, active: true },
    { id: "additionalInfo", label: "Additional information", type: "textarea", placeholder: "Anything else we should know...", required: false, active: true },
  ],
};

const PARTNER_FIXED_FIELD_MAP: Record<string, string> = {
  name: "name",
  platform: "platform",
  channelUrl: "channel_url",
  discord: "discord",
  subscriberCount: "subscriber_count",
  contentType: "content_type",
  whyPartner: "why_partner",
  additionalInfo: "additional_info",
};

function parseStoredConfig(raw: string | null | undefined, fallback: any): any {
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      
    }
  }
  return fallback;
}


function ensureAppealTypeField(config: any): any {
  const fields = Array.isArray(config?.fields) ? config.fields : [];
  if (!fields.some((f: any) => f.id === "appealType")) {
    return {
      ...config,
      fields: [
        { id: "appealType", label: "What are you appealing?", type: "select", placeholder: "", required: true, active: true, options: ["Ban Appeal", "Mute Appeal"] },
        ...fields,
      ],
    };
  }
  return config;
}

const BUILDER_FORM_CONFIG = {
  fields: [
    { id: "minecraftUsername", label: "Minecraft Username", type: "text", placeholder: "e.g. Steve", required: true, active: true, core: true },
    { id: "discordUsername", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true, core: true },
    { id: "timezone", label: "Timezone", type: "select", placeholder: "", required: true, active: true, core: false, options: ["UTC-12 to UTC-10", "UTC-9 to UTC-7 (US West)", "UTC-6 to UTC-4 (US East)", "UTC-3 to UTC-1", "UTC+0 to UTC+2 (Europe)", "UTC+3 to UTC+5", "UTC+6 to UTC+8 (Asia)", "UTC+9 to UTC+12"] },
    { id: "buildExperience", label: "What can you build?", type: "textarea", placeholder: "Tell us about your building style, areas of expertise (medieval, modern, redstone...)...", required: true, active: true },
    { id: "portfolio", label: "Portfolio / screenshots", type: "textarea", placeholder: "Paste links to your builds (Imgur, Planet Minecraft, Discord screenshots...) or describe them.", required: false, active: true },
    { id: "hoursPerWeek", label: "Hours per week", type: "text", placeholder: "e.g. 10-15 hours", required: false, active: true },
    { id: "whyJoin", label: "Why do you want to join the build team?", type: "textarea", placeholder: "Tell us why you want to help build our worlds...", required: true, active: true },
  ],
};

const DEVELOPER_FORM_CONFIG = {
  fields: [
    { id: "minecraftUsername", label: "Minecraft Username", type: "text", placeholder: "e.g. Steve", required: true, active: true, core: true },
    { id: "discordUsername", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true, core: true },
    { id: "timezone", label: "Timezone", type: "select", placeholder: "", required: true, active: true, core: false, options: ["UTC-12 to UTC-10", "UTC-9 to UTC-7 (US West)", "UTC-6 to UTC-4 (US East)", "UTC-3 to UTC-1", "UTC+0 to UTC+2 (Europe)", "UTC+3 to UTC+5", "UTC+6 to UTC+8 (Asia)", "UTC+9 to UTC+12"] },
    { id: "devExperience", label: "Developer experience", type: "textarea", placeholder: "Languages, plugins, past projects — tell us what you can do...", required: true, active: true },
    { id: "portfolio", label: "GitHub / portfolio", type: "text", placeholder: "https://github.com/you or other links", required: false, active: true },
    { id: "hoursPerWeek", label: "Hours per week", type: "text", placeholder: "e.g. 10-15 hours", required: false, active: true },
    { id: "whyJoin", label: "Why do you want to join the development team?", type: "textarea", placeholder: "Tell us why you want to help develop our server...", required: true, active: true },
  ],
};

const TEAM_FIXED_FIELD_MAP: Record<string, string> = {
  minecraftUsername: "minecraft_username",
  discordUsername: "discord_username",
};


function registerTeamApplicationRoutes(
  prefix: string,
  table: any,
  openCol: any,
  openColName: string,
  configCol: any,
  configColName: string,
  defaultConfig: any,
  teamLabel: string,
) {
  route("GET", [prefix, "status"], async (ctx) => {
    const [row] = await ctx.db.select({ open: openCol }).from(schema.siteSettingsTable).limit(1);
    return json({ open: row?.open ?? false });
  });

  route("GET", [prefix, "form"], async (ctx) => {
    const [row] = await ctx.db.select({ config: configCol }).from(schema.siteSettingsTable).limit(1);
    return json(parseStoredConfig(row?.config, defaultConfig));
  });

  route("PUT", [prefix, "form"], async (ctx) => {
    const adminRes = await requireOwnerOf(ctx);
    if (adminRes instanceof Response) return adminRes;
    await ctx.db.update(schema.siteSettingsTable).set({ [configColName]: JSON.stringify(ctx.body) });
    return json({ ok: true });
  });

  route("GET", [prefix, "check"], async (ctx) => {
    const player = await requirePlayer(ctx);
    if (player instanceof Response) return player;
    const [row] = await ctx.db
      .select({ id: table.id, status: table.status, submittedAt: table.submittedAt })
      .from(table)
      .where(or(
        eq(table.accountId, player.id),
        and(isNull(table.accountId), sql`LOWER(${table.minecraftUsername}) = LOWER(${String(player.minecraftUsername || "")})`),
      ))
      .orderBy(desc(table.submittedAt))
      .limit(1);
    if (!row) return json({ found: false });
    return json({ found: true, status: row.status, submittedAt: row.submittedAt });
  });

  route("POST", [prefix], async (ctx) => {
    const [cfg] = await ctx.db
      .select({ open: openCol, config: configCol })
      .from(schema.siteSettingsTable)
      .limit(1);
    if (!cfg?.open) return error(`${teamLabel} applications are currently closed.`, 403);

    const body = ctx.body as any || {};
    const formConfig = parseStoredConfig(cfg.config, defaultConfig);
    let collected: { fixed: Record<string, string>; custom: Record<string, string> };
    try {
      collected = collectAnswers(body, formConfig, TEAM_FIXED_FIELD_MAP);
    } catch (err) {
      return error(err instanceof Error ? err.message : "Please fill in all required fields.", 400);
    }
    const minecraftUsername = collected.fixed.minecraft_username || "";
    const discordUsername = collected.fixed.discord_username || "";
    if (!minecraftUsername || !discordUsername) {
      return error("Minecraft username and Discord username are required.", 400);
    }

    const [existing] = await ctx.db
      .select({ status: table.status })
      .from(table)
      .where(sql`LOWER(${table.minecraftUsername}) = LOWER(${minecraftUsername})`)
      .limit(1);
    if (existing && existing.status !== "rejected") {
      return json({ error: `An application for this Minecraft username already exists.`, existingStatus: existing.status }, 409);
    }

    const teamPlayer = await getOptionalPlayer(ctx);
    await ctx.db.insert(table).values({
      accountId: teamPlayer?.id ?? null,
      minecraftUsername,
      discordUsername,
      customAnswers: JSON.stringify(collected.custom),
    });

    sendDiscordWebhookNotification(ctx, {
      title: `🛠️ New ${teamLabel} Application Submitted`,
      color: 0x9B59B6,
      thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(minecraftUsername)}?overlay`,
      fields: [
        { name: "👤 Minecraft IGN", value: `\`${minecraftUsername}\``, inline: true },
        { name: "💬 Discord Tag", value: discordUsername, inline: true },
      ],
      footerText: `Heronika ${teamLabel} Recruitment`,
    }).catch(() => {});

    return json({ ok: true });
  });

  const appPermKey = prefix === "builder-applications" ? "manage_builder_apps" : "manage_dev_apps";

  route("GET", [prefix], async (ctx) => {
    const adminRes = await requirePermission(ctx, appPermKey);
    if (adminRes instanceof Response) return adminRes;
    const rows = await ctx.db.select().from(table).orderBy(desc(table.submittedAt));
    return json(rows);
  });

  route("PATCH", [prefix, ":id"], async (ctx) => {
    const adminRes = await requirePermission(ctx, appPermKey);
    if (adminRes instanceof Response) return adminRes;
    const id = Number(ctx.pathParams.id);
    const { status, adminNotes } = ctx.body as any || {};
    const updates: Record<string, unknown> = {};
    if (status !== undefined) updates.status = status;
    if (adminNotes !== undefined) updates.adminNotes = adminNotes;
    const rows = (await ctx.db.update(table).set(updates).where(eq(table.id, id)).returning()) as any[];
    if (rows[0]) {
      const actionName = status === "accepted" ? `approve_${teamLabel.toLowerCase()}_application` : status === "rejected" ? `deny_${teamLabel.toLowerCase()}_application` : `update_${teamLabel.toLowerCase()}_application`;
      await writeAuditLog(ctx, actionName, `${teamLabel} App #${id} (${rows[0].minecraftUsername || ""})`, { status: rows[0].status, adminNotes: rows[0].adminNotes });

      if (status) {
        const isApproved = status === "accepted" || status === "approved";
        const isRejected = status === "rejected";
        const statusTitle = isApproved ? `✅ ${teamLabel} Application Approved` : isRejected ? `❌ ${teamLabel} Application Denied` : `🔄 ${teamLabel} Application Updated`;
        const statusColor = isApproved ? 0x57F287 : isRejected ? 0xED4245 : 0xFEE75C;

        sendDiscordWebhookNotification(ctx, {
          title: statusTitle,
          color: statusColor,
          thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(rows[0].minecraftUsername || "")}?overlay`,
          fields: [
            { name: "👤 Applicant IGN", value: `\`${rows[0].minecraftUsername || ""}\``, inline: true },
            { name: "📋 Status", value: `**${String(rows[0].status).toUpperCase()}**`, inline: true },
            { name: "🛡️ Handled By", value: ctx.admin?.username || "Staff", inline: true },
            { name: "📝 Admin Notes", value: rows[0].adminNotes || "No notes provided" },
          ],
          footerText: `Heronika ${teamLabel} Recruitment`,
        }).catch(() => {});
      }
    }
    return json(rows[0]);
  });

  route("DELETE", [prefix, ":id"], async (ctx) => {
    const adminRes = await requirePermission(ctx, appPermKey);
    if (adminRes instanceof Response) return adminRes;
    const id = Number(ctx.pathParams.id);
    const rows = (await ctx.db.delete(table).where(eq(table.id, id)).returning()) as any[];
    if (!rows[0]) return error("Not found", 404);
    await writeAuditLog(ctx, `delete_${teamLabel.toLowerCase()}_application`, `${teamLabel} App #${id} (${rows[0].minecraftUsername || ""})`, { id });
    return json({ success: true });
  });

  route("POST", ["admin", prefix], async (ctx) => {
    const adminRes = await requirePermission(ctx, appPermKey);
    if (adminRes instanceof Response) return adminRes;
    const body = ctx.body as any || {};
    const minecraftUsername = String(body.minecraftUsername || "").trim();
    if (!minecraftUsername) return error("Minecraft username is required", 400);
    const [row] = (await ctx.db.insert(table).values({
      minecraftUsername,
      discordUsername: String(body.discordUsername || "").trim(),
      status: String(body.status || "pending").toLowerCase(),
      adminNotes: String(body.adminNotes || "").trim(),
      customAnswers: typeof body.customAnswers === "object" ? JSON.stringify(body.customAnswers) : String(body.customAnswers || "{}"),
      submittedAt: Date.now(),
    }).returning()) as any[];
    await writeAuditLog(ctx, `create_${teamLabel.toLowerCase()}_application`, `${teamLabel} App #${row.id} (${row.minecraftUsername})`, { status: row.status });
    return json(row, 201);
  });

  route("POST", [prefix, "toggle"], async (ctx) => {
    const adminRes = await requireOwnerOf(ctx);
    if (adminRes instanceof Response) return adminRes;
    const { open } = ctx.body as any || {};
    await ctx.db.update(schema.siteSettingsTable).set({ [openColName]: !!open });
    return json({ ok: true, open: !!open });
  });
}

registerTeamApplicationRoutes(
  "builder-applications",
  schema.builderApplicationsTable,
  schema.siteSettingsTable.builderAppsOpen,
  "builderAppsOpen",
  schema.siteSettingsTable.builderFormConfig,
  "builderFormConfig",
  BUILDER_FORM_CONFIG,
  "Builder",
);

registerTeamApplicationRoutes(
  "developer-applications",
  schema.developerApplicationsTable,
  schema.siteSettingsTable.developerAppsOpen,
  "developerAppsOpen",
  schema.siteSettingsTable.developerFormConfig,
  "developerFormConfig",
  DEVELOPER_FORM_CONFIG,
  "Developer",
);

function collectAnswers(body: any, formConfig: any, fixedMap: Record<string, string>): { fixed: Record<string, string>; custom: Record<string, string> } {
  const fixed: Record<string, string> = {};
  const custom: Record<string, string> = {};
  for (const field of (formConfig as { fields: Array<{ id: string; label: string; required?: boolean; active?: boolean }> }).fields ?? []) {
    if (field.active === false) continue;
    if (field.required && !body[field.id]?.toString().trim()) {
      throw new Error(`"${field.label}" is required.`);
    }
    const value = body[field.id]?.toString().trim() || "";
    const col = fixedMap[field.id];
    if (col) fixed[col] = value;
    else custom[field.id] = value;
  }
  return { fixed, custom };
}

route("GET", ["staff-applications", "status"], async (ctx) => {
  const [row] = await ctx.db.select({ open: schema.siteSettingsTable.staffAppsOpen }).from(schema.siteSettingsTable).limit(1);
  return json({ open: row?.open ?? false });
});

route("GET", ["staff-applications", "check"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const [row] = await ctx.db
    .select({ id: schema.staffApplicationsTable.id, status: schema.staffApplicationsTable.status, submittedAt: schema.staffApplicationsTable.submittedAt })
    .from(schema.staffApplicationsTable)
    .where(or(
      eq(schema.staffApplicationsTable.accountId, player.id),
      and(isNull(schema.staffApplicationsTable.accountId), sql`LOWER(${schema.staffApplicationsTable.minecraftUsername}) = LOWER(${String(player.minecraftUsername || "")})`),
    ))
    .orderBy(desc(schema.staffApplicationsTable.submittedAt))
    .limit(1);
  if (!row) return json({ found: false });

  const COOLDOWN_MS = 10 * 24 * 60 * 60 * 1000;
  const submittedMs = new Date(row.submittedAt as unknown as string).getTime();
  const elapsedMs = Date.now() - submittedMs;
  const inCooldown = row.status === "rejected" && elapsedMs < COOLDOWN_MS;
  const daysLeft = inCooldown ? Math.ceil((COOLDOWN_MS - elapsedMs) / (1000 * 60 * 60 * 24)) : 0;
  const canReapply = row.status === "rejected" && !inCooldown;

  return json({
    found: true,
    status: row.status,
    submittedAt: row.submittedAt,
    inCooldown,
    cooldownRemainingDays: daysLeft,
    canReapply,
  });
});

route("GET", ["staff-applications", "form"], async (ctx) => {
  const [row] = await ctx.db.select({ config: schema.siteSettingsTable.staffFormConfig }).from(schema.siteSettingsTable).limit(1);
  const raw = row?.config;
  if (raw) {
    try {
      return json(JSON.parse(raw));
    } catch {
      
    }
  }
  return json(DEFAULT_FORM_CONFIG);
});

route("PUT", ["staff-applications", "form"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  await ctx.db.update(schema.siteSettingsTable).set({ staffFormConfig: JSON.stringify(ctx.body) });
  return json({ ok: true });
});

route("POST", ["staff-applications"], async (ctx) => {
  const player = await getOptionalPlayer(ctx);
  const [cfg] = await ctx.db
    .select({ open: schema.siteSettingsTable.staffAppsOpen, config: schema.siteSettingsTable.staffFormConfig })
    .from(schema.siteSettingsTable)
    .limit(1);
  if (!cfg?.open) return error("Staff applications are currently closed.", 403);

  // The waiting period after a punishment, from the Link section. Checked
  // here as well as on the page, because the page can be skipped.
  const staffLinkSettings = await readLinkSettings(ctx);
  if (staffLinkSettings.requireLinkForApplications && !player) {
    return error("Sign in and link your Minecraft account before applying.", 401);
  }
  if (player) {
    const staffVerdict = applyVerdict(await readLink(ctx, player.id), staffLinkSettings, "staff");
    if (!staffVerdict.allowed) return error(staffVerdict.reason, 403);
  }

  let formConfig = DEFAULT_FORM_CONFIG;
  if (cfg.config) {
    try {
      formConfig = JSON.parse(cfg.config);
    } catch {
      
    }
  }

  const body = ctx.body as any || {};
  const customAnswers: Record<string, string> = {};
  for (const field of (formConfig as { fields: Array<{ id: string; label: string; required?: boolean; active?: boolean }> }).fields) {
    if (field.active === false) continue;
    if (field.required && !body[field.id]?.toString().trim()) {
      return error(`"${field.label}" is required.`, 400);
    }
    if (!FIXED_FIELD_MAP[field.id]) {
      customAnswers[field.id] = body[field.id]?.toString().trim() || "";
    }
  }

  const minecraftUsername = body.minecraftUsername?.toString().trim() || "";
  const discordUsername = body.discordUsername?.toString().trim() || "";
  if (!minecraftUsername || !discordUsername) {
    return error("Minecraft username and Discord username are required.", 400);
  }

  const [existing] = await ctx.db
    .select({ status: schema.staffApplicationsTable.status, submittedAt: schema.staffApplicationsTable.submittedAt })
    .from(schema.staffApplicationsTable)
    .where(player
      ? sql`${schema.staffApplicationsTable.accountId} = ${player.id}`
      : sql`LOWER(${schema.staffApplicationsTable.minecraftUsername}) = LOWER(${minecraftUsername})`)
    .orderBy(desc(schema.staffApplicationsTable.submittedAt))
    .limit(1);
  if (existing && existing.status !== "rejected") {
    return json({ error: "An active application for this Minecraft username already exists.", existingStatus: existing.status }, 409);
  }
  if (existing && existing.status === "rejected") {
    const COOLDOWN_MS = 10 * 24 * 60 * 60 * 1000;
    const submittedMs = new Date(existing.submittedAt as string).getTime();
    const elapsedMs = Date.now() - submittedMs;
    if (elapsedMs < COOLDOWN_MS) {
      const daysLeft = Math.ceil((COOLDOWN_MS - elapsedMs) / (1000 * 60 * 60 * 24));
      return json({ error: `You must wait 10 days between submissions. Cooldown active for ${daysLeft} more day(s).`, cooldownRemainingDays: daysLeft }, 429);
    }
  }

  await ctx.db.insert(schema.staffApplicationsTable).values({
    accountId: player?.id ?? null,
    minecraftUsername,
    discordUsername,
    age: body.age?.toString().trim() || "",
    timezone: body.timezone?.toString().trim() || "",
    whyApply: body.whyApply?.toString().trim() || "",
    experience: body.experience?.toString().trim() || "",
    hoursPerWeek: body.hoursPerWeek?.toString().trim() || "",
    customAnswers,
  });

  sendDiscordWebhookNotification(ctx, {
    title: "📋 New Staff Application Submitted",
    color: 0x3498DB,
    thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(minecraftUsername)}?overlay`,
    fields: [
      { name: "👤 Minecraft IGN", value: `\`${minecraftUsername}\``, inline: true },
      { name: "💬 Discord Tag", value: discordUsername, inline: true },
      { name: "🎂 Age & Timezone", value: `${body.age || "N/A"} | ${body.timezone || "N/A"}`, inline: true },
      { name: "⏱️ Hours/Week", value: body.hoursPerWeek || "N/A", inline: true },
      { name: "💼 Experience", value: (body.experience || "None specified").slice(0, 500) },
      { name: "❓ Why Apply", value: (body.whyApply || "None specified").slice(0, 500) },
    ],
    footerText: "Heronika Staff Recruitment",
  }).catch(() => {});

  return json({ ok: true });
});

route("GET", ["staff-applications"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_staff_apps");
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.staffApplicationsTable).orderBy(desc(schema.staffApplicationsTable.submittedAt));
  return json(rows);
});

route("PATCH", ["staff-applications", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_staff_apps");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, adminNotes } = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (status !== undefined) updates.status = status;
  if (adminNotes !== undefined) updates.adminNotes = adminNotes;
  const [row] = await ctx.db.update(schema.staffApplicationsTable).set(updates).where(eq(schema.staffApplicationsTable.id, id)).returning();
  if (row) {
    const actionName = status === "accepted" ? "approve_staff_application" : status === "rejected" ? "deny_staff_application" : "update_staff_application";
    await writeAuditLog(ctx, actionName, `Staff App #${id} (${row.minecraftUsername})`, { status: row.status, adminNotes: row.adminNotes });

    if (status) {
      const isApproved = status === "accepted" || status === "approved";
      const isRejected = status === "rejected";
      const statusTitle = isApproved ? "✅ Staff Application Approved" : isRejected ? "❌ Staff Application Denied" : "🔄 Staff Application Updated";
      const statusColor = isApproved ? 0x57F287 : isRejected ? 0xED4245 : 0xFEE75C;

      sendDiscordWebhookNotification(ctx, {
        title: statusTitle,
        color: statusColor,
        thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(row.minecraftUsername)}?overlay`,
        fields: [
          { name: "👤 Applicant IGN", value: `\`${row.minecraftUsername}\``, inline: true },
          { name: "📋 Status", value: `**${row.status.toUpperCase()}**`, inline: true },
          { name: "🛡️ Handled By", value: ctx.admin?.username || "Staff", inline: true },
          { name: "📝 Admin Notes", value: row.adminNotes || "No notes provided" },
        ],
        footerText: "Heronika Staff Recruitment",
      }).catch(() => {});
    }
  }
  return json(row);
});

route("POST", ["staff-applications", "toggle"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { open } = ctx.body as any || {};
  await ctx.db.update(schema.siteSettingsTable).set({ staffAppsOpen: !!open });
  return json({ ok: true, open: !!open });
});


route("GET", ["ban-appeals", "status"], async (ctx) => {
  const [row] = await ctx.db.select({ open: schema.siteSettingsTable.banAppealsOpen }).from(schema.siteSettingsTable).limit(1);
  return json({ open: !!row?.open });
});

route("POST", ["ban-appeals", "toggle"], async (ctx) => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const allowed = (await hasEffectivePermission(ctx, admin, "manage_ban_appeals")) || !(await requireOwnerOf(ctx) instanceof Response);
  if (!allowed) return error("Access denied: permission manage_ban_appeals required", 403);

  const { open } = ctx.body as any || {};
  const [existing] = await ctx.db.select({ id: schema.siteSettingsTable.id }).from(schema.siteSettingsTable).limit(1);
  if (existing) {
    await ctx.db.update(schema.siteSettingsTable).set({ banAppealsOpen: !!open }).where(eq(schema.siteSettingsTable.id, existing.id));
  } else {
    await ctx.db.insert(schema.siteSettingsTable).values({ banAppealsOpen: !!open });
  }
  await writeAuditLog(ctx, open ? "open_ban_appeals" : "close_ban_appeals", "Ban Appeals", { open: !!open });
  return json({ ok: true, open: !!open });
});

route("GET", ["ban-appeals", "form"], async (ctx) => {
  const [row] = await ctx.db.select({ config: schema.siteSettingsTable.banFormConfig }).from(schema.siteSettingsTable).limit(1);
  return json(ensureAppealTypeField(parseStoredConfig(row?.config, BAN_APPEAL_DEFAULT_CONFIG)));
});

route("PUT", ["ban-appeals", "form"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  await ctx.db.update(schema.siteSettingsTable).set({ banFormConfig: JSON.stringify(ctx.body) });
  return json({ ok: true });
});

route("GET", ["ban-appeals", "check"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const [row] = await ctx.db
    .select({ id: schema.banAppealsTable.id, status: schema.banAppealsTable.status, submittedAt: schema.banAppealsTable.submittedAt })
    .from(schema.banAppealsTable)
    .where(or(
      eq(schema.banAppealsTable.accountId, player.id),
      and(isNull(schema.banAppealsTable.accountId), sql`LOWER(${schema.banAppealsTable.minecraftUsername}) = LOWER(${String(player.minecraftUsername || "")})`),
    ))
    .orderBy(desc(schema.banAppealsTable.submittedAt))
    .limit(1);
  if (!row) return json({ found: false });
  return json({ found: true, status: row.status, submittedAt: row.submittedAt });
});

route("POST", ["ban-appeals"], async (ctx) => {
  // Appeals are submitted by a logged-in account, and only for that account's
  // own Minecraft name.
  //
  // This used to accept anonymous submissions for any name at all, which the
  // duplicate check below turned into a way to silence someone: whoever filed
  // first owned the name, and the real player was told an appeal "already
  // exists" and could never file one. Requiring the account closes that, and
  // it costs legitimate players nothing - the appeal page has always hidden
  // the form behind a sign-in card, so everyone reaching it is logged in.
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;

  const [cfg] = await ctx.db.select({ open: schema.siteSettingsTable.banAppealsOpen, config: schema.siteSettingsTable.banFormConfig }).from(schema.siteSettingsTable).limit(1);
  if (!cfg?.open) return error("Ban appeals are currently closed.", 403);
  const body = ctx.body as any || {};
  const formConfig = ensureAppealTypeField(parseStoredConfig(cfg.config, BAN_APPEAL_DEFAULT_CONFIG));
  let collected: { fixed: Record<string, string>; custom: Record<string, string> };
  try {
    collected = collectAnswers(body, formConfig, BAN_APPEAL_FIXED_FIELD_MAP);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Please fill in all required fields.", 400);
  }
  const minecraftUsername = collected.fixed.minecraft_username || body.minecraftUsername?.toString().trim() || "";
  if (!minecraftUsername) return error("Minecraft username is required.", 400);

  // The name on the appeal must be the name on the account. Read it from the
  // database rather than the token, so changing it mid-session cannot be used
  // to file under someone else.
  const [account] = await ctx.db
    .select({ minecraftUsername: schema.playersTable.minecraftUsername })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, player.id))
    .limit(1);
  if (!account) return error("Account not found.", 401);
  if (account.minecraftUsername.trim().toLowerCase() !== minecraftUsername.trim().toLowerCase()) {
    return error(
      `You can only appeal for your own Minecraft account (${account.minecraftUsername}). Change it in your profile first if it is wrong.`,
      403,
    );
  }

  // And, if the Link section says so, the account has to have a proven
  // Minecraft account with something actually worth appealing.
  const linkSettings = await readLinkSettings(ctx);
  const verdict = appealVerdict(await readLink(ctx, player.id), linkSettings);
  if (!verdict.allowed) return error(verdict.reason, 403);

  // Now that a name can only be used by its own account, an existing appeal
  // genuinely belongs to the person submitting - so this stops double
  // submissions rather than locking anybody out.
  const [existing] = await ctx.db
    .select({ status: schema.banAppealsTable.status })
    .from(schema.banAppealsTable)
    .where(sql`LOWER(${schema.banAppealsTable.minecraftUsername}) = LOWER(${minecraftUsername})`)
    .limit(1);
  if (existing && existing.status !== "rejected") {
    return json({ error: "You already have an appeal waiting to be reviewed.", existingStatus: existing.status }, 409);
  }
  await ctx.db.insert(schema.banAppealsTable).values({
    accountId: player.id,
    minecraftUsername,
    discordUsername: collected.fixed.discord_username || body.discordUsername?.toString().trim() || "",
    banReason: collected.fixed.ban_reason || "",
    appealReason: collected.fixed.appeal_reason || "",
    additionalInfo: collected.fixed.additional_info || "",
    customAnswers: JSON.stringify(collected.custom),
  });

  sendDiscordWebhookNotification(ctx, {
    title: "⚖️ New Ban Appeal Submitted",
    color: 0xED4245,
    thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(minecraftUsername)}?overlay`,
    fields: [
      { name: "👤 Minecraft IGN", value: `\`${minecraftUsername}\``, inline: true },
      { name: "💬 Discord Tag", value: collected.fixed.discord_username || body.discordUsername || "Not provided", inline: true },
      { name: "🔨 Ban Reason", value: collected.fixed.ban_reason || "None specified" },
      { name: "📝 Appeal Statement", value: collected.fixed.appeal_reason || "None specified" },
      { name: "ℹ️ Additional Info", value: collected.fixed.additional_info || "None" },
    ],
    footerText: "Heronika Ban Appeals",
  }).catch(() => {});

  return json({ ok: true });
});

route("GET", ["ban-appeals"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_ban_appeals");
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.banAppealsTable).orderBy(desc(schema.banAppealsTable.submittedAt));
  return json(rows);
});

route("PATCH", ["ban-appeals", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_ban_appeals");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, adminNotes } = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (status !== undefined) updates.status = status;
  if (adminNotes !== undefined) updates.adminNotes = adminNotes;
  const [row] = await ctx.db.update(schema.banAppealsTable).set(updates).where(eq(schema.banAppealsTable.id, id)).returning();
  if (row) {
    const actionName = status === "accepted" ? "approve_ban_appeal" : status === "rejected" ? "deny_ban_appeal" : "update_ban_appeal";
    await writeAuditLog(ctx, actionName, `Ban Appeal #${id} (${row.minecraftUsername})`, { status: row.status, adminNotes: row.adminNotes });

    if (status) {
      const isApproved = status === "accepted" || status === "approved";
      const isRejected = status === "rejected";
      const statusTitle = isApproved ? "✅ Ban Appeal Approved" : isRejected ? "❌ Ban Appeal Rejected" : "🔄 Ban Appeal Status Updated";
      const statusColor = isApproved ? 0x57F287 : isRejected ? 0xED4245 : 0xFEE75C;

      sendDiscordWebhookNotification(ctx, {
        title: statusTitle,
        color: statusColor,
        thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(row.minecraftUsername)}?overlay`,
        fields: [
          { name: "👤 Player IGN", value: `\`${row.minecraftUsername}\``, inline: true },
          { name: "📋 Decision", value: `**${row.status.toUpperCase()}**`, inline: true },
          { name: "🛡️ Handled By", value: ctx.admin?.username || "Staff", inline: true },
          { name: "📝 Admin Notes", value: row.adminNotes || "No notes provided" },
        ],
        footerText: "Heronika Ban Appeals",
      }).catch(() => {});
    }
  }
  return json(row);
});

route("DELETE", ["staff-applications", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_staff_apps");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [row] = await ctx.db.delete(schema.staffApplicationsTable).where(eq(schema.staffApplicationsTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  await writeAuditLog(ctx, "delete_staff_application", `Staff App #${id} (${row.minecraftUsername})`, { id });
  return json({ success: true });
});

route("POST", ["admin", "staff-applications"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_staff_apps");
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const minecraftUsername = String(body.minecraftUsername || "").trim();
  if (!minecraftUsername) return error("Minecraft username is required", 400);
  const [row] = await ctx.db.insert(schema.staffApplicationsTable).values({
    minecraftUsername,
    discordUsername: String(body.discordUsername || "").trim(),
    age: String(body.age || "").trim(),
    timezone: String(body.timezone || "").trim(),
    whyApply: String(body.whyApply || "").trim(),
    experience: String(body.experience || "").trim(),
    hoursPerWeek: String(body.hoursPerWeek || "").trim(),
    status: String(body.status || "pending").toLowerCase(),
    adminNotes: String(body.adminNotes || "").trim(),
    customAnswers: typeof body.customAnswers === "object" && body.customAnswers !== null ? body.customAnswers : {},
    submittedAt: new Date(),
  }).returning();
  await writeAuditLog(ctx, "create_staff_application", `Staff App #${row.id} (${row.minecraftUsername})`, { status: row.status });
  return json(row, 201);
});

route("DELETE", ["ban-appeals", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_ban_appeals");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [row] = await ctx.db.delete(schema.banAppealsTable).where(eq(schema.banAppealsTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  await writeAuditLog(ctx, "delete_ban_appeal", `Ban Appeal #${id} (${row.minecraftUsername})`, { id });
  return json({ success: true });
});

route("POST", ["admin", "ban-appeals"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_ban_appeals");
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const minecraftUsername = String(body.minecraftUsername || "").trim();
  if (!minecraftUsername) return error("Minecraft username is required", 400);
  const [row] = await ctx.db.insert(schema.banAppealsTable).values({
    minecraftUsername,
    discordUsername: String(body.discordUsername || "").trim(),
    banReason: String(body.banReason || "").trim(),
    appealReason: String(body.appealReason || "").trim(),
    additionalInfo: String(body.additionalInfo || "").trim(),
    status: String(body.status || "pending").toLowerCase(),
    adminNotes: String(body.adminNotes || "").trim(),
    customAnswers: typeof body.customAnswers === "object" ? JSON.stringify(body.customAnswers) : String(body.customAnswers || "{}"),
    submittedAt: new Date(),
  }).returning();
  await writeAuditLog(ctx, "create_ban_appeal", `Ban Appeal #${row.id} (${row.minecraftUsername})`, { status: row.status });
  return json(row, 201);
});


route("GET", ["rules"], async (ctx) => {
  const rows = await ctx.db
    .select()
    .from(schema.rulesTable)
    .where(eq(schema.rulesTable.active, true))
    .orderBy(asc(schema.rulesTable.displayOrder), asc(schema.rulesTable.id));
  return json(rows);
});

route("GET", ["rules", "all"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.rulesTable).orderBy(asc(schema.rulesTable.displayOrder), asc(schema.rulesTable.id));
  return json(rows);
});

route("POST", ["rules"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { category, rule, displayOrder } = ctx.body as any || {};
  if (!category?.toString().trim() || !rule?.toString().trim()) {
    return error("Category and rule are required.", 400);
  }
  const order = Number(displayOrder);
  const safeOrder = Number.isFinite(order) ? Math.trunc(order) : 0;
  try {
    const [row] = await ctx.db
      .insert(schema.rulesTable)
      .values({ category: category.toString().trim(), rule: rule.toString().trim(), displayOrder: safeOrder })
      .returning();
    return json(row);
  } catch (err) {
    console.error("rules insert failed:", err);
    return error(`Failed to save rule: ${err instanceof Error ? err.message : "unknown error"}`, 500);
  }
});

route("PATCH", ["rules", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.category !== undefined) updates.category = body.category;
  if (body.rule !== undefined) updates.rule = body.rule;
  if (body.displayOrder !== undefined) {
    const order = Number(body.displayOrder);
    updates.displayOrder = Number.isFinite(order) ? Math.trunc(order) : 0;
  }
  if (body.active !== undefined) updates.active = body.active;
  try {
    const [row] = await ctx.db.update(schema.rulesTable).set(updates).where(eq(schema.rulesTable.id, id)).returning();
    if (!row) return error("Rule not found", 404);
    return json(row);
  } catch (err) {
    console.error("rules update failed:", err);
    return error(`Failed to update rule: ${err instanceof Error ? err.message : "unknown error"}`, 500);
  }
});

route("DELETE", ["rules", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.rulesTable).where(eq(schema.rulesTable.id, id));
  return json({ ok: true });
});

route("GET", ["info-cards", "sections"], async (ctx) => {
  try {
    const [row] = await ctx.db
      .select({ targetSections: schema.siteSettingsTable.targetSections })
      .from(schema.siteSettingsTable)
      .limit(1);
    if (row?.targetSections) {
      try {
        return json(JSON.parse(row.targetSections));
      } catch {}
    }
    return json([]);
  } catch {
    return json([]);
  }
});

route("PUT", ["info-cards", "sections"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_rules");
  if (adminRes instanceof Response) return adminRes;
  const sectionsStr = JSON.stringify(ctx.body || []);
  try {
    const [existing] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
    if (existing) {
      await ctx.db
        .update(schema.siteSettingsTable)
        .set({ targetSections: sectionsStr, updatedAt: new Date() })
        .where(eq(schema.siteSettingsTable.id, existing.id));
    }
    return json({ ok: true, sections: ctx.body });
  } catch (err) {
    return error("Failed to save sections", 500);
  }
});

route("GET", ["info-cards"], async (ctx) => {
  const url = new URL(ctx.request.url);
  const section = url.searchParams.get("section")?.trim();
  const rows = await ctx.db
    .select()
    .from(schema.infoCardsTable)
    .where(
      section
        ? and(eq(schema.infoCardsTable.active, true), eq(schema.infoCardsTable.section, section))
        : eq(schema.infoCardsTable.active, true)
    )
    .orderBy(asc(schema.infoCardsTable.displayOrder), asc(schema.infoCardsTable.id));
  return json(rows);
});

route("GET", ["info-cards", "all"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_rules");
  if (adminRes instanceof Response) return adminRes;
  const url = new URL(ctx.request.url);
  const section = url.searchParams.get("section")?.trim();
  const rows = await ctx.db
    .select()
    .from(schema.infoCardsTable)
    .where(section ? eq(schema.infoCardsTable.section, section) : undefined)
    .orderBy(asc(schema.infoCardsTable.displayOrder), asc(schema.infoCardsTable.id));
  return json(rows);
});

route("POST", ["info-cards"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_rules");
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const title = String(body.title || "").trim();
  if (!title) return error("Title is required", 400);
  const section = String(body.section || "rules").trim();
  const category = String(body.category || "").trim();
  const subtitle = String(body.subtitle || "").trim();
  const content = String(body.content || "").trim();
  const icon = String(body.icon || "Info").trim();
  const order = Number(body.displayOrder);
  const displayOrder = Number.isFinite(order) ? Math.trunc(order) : 0;
  const active = body.active !== undefined ? !!body.active : true;

  try {
    const [row] = await ctx.db.insert(schema.infoCardsTable).values({
      section,
      category,
      title,
      subtitle,
      content,
      icon,
      displayOrder,
      active,
      createdAt: new Date(),
    }).returning();
    await writeAuditLog(ctx, "create_info_card", `Info Card "${row.title}" (${row.section})`, { id: row.id, section: row.section });
    return json(row, 201);
  } catch (err) {
    console.error("info-cards insert failed:", err);
    return error(`Failed to save card: ${err instanceof Error ? err.message : "unknown error"}`, 500);
  }
});

route("PATCH", ["info-cards", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_rules");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.section !== undefined) updates.section = String(body.section).trim();
  if (body.category !== undefined) updates.category = String(body.category).trim();
  if (body.title !== undefined) updates.title = String(body.title).trim();
  if (body.subtitle !== undefined) updates.subtitle = String(body.subtitle).trim();
  if (body.content !== undefined) updates.content = String(body.content).trim();
  if (body.icon !== undefined) updates.icon = String(body.icon).trim();
  if (body.displayOrder !== undefined) {
    const order = Number(body.displayOrder);
    updates.displayOrder = Number.isFinite(order) ? Math.trunc(order) : 0;
  }
  if (body.active !== undefined) updates.active = !!body.active;

  try {
    const [row] = await ctx.db.update(schema.infoCardsTable).set(updates).where(eq(schema.infoCardsTable.id, id)).returning();
    if (!row) return error("Card not found", 404);
    await writeAuditLog(ctx, "update_info_card", `Info Card "${row.title}"`, { id, updates: Object.keys(updates) });
    return json(row);
  } catch (err) {
    console.error("info-cards update failed:", err);
    return error(`Failed to update card: ${err instanceof Error ? err.message : "unknown error"}`, 500);
  }
});

route("DELETE", ["info-cards", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_rules");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [row] = await ctx.db.delete(schema.infoCardsTable).where(eq(schema.infoCardsTable.id, id)).returning();
  if (!row) return error("Card not found", 404);
  await writeAuditLog(ctx, "delete_info_card", `Info Card "${row.title}"`, { id });
  return json({ ok: true });
});


route("GET", ["partners"], async (ctx) => {
  const rows = await ctx.db
    .select({
      id: schema.partnersTable.id,
      name: schema.partnersTable.name,
      platform: schema.partnersTable.platform,
      channelUrl: schema.partnersTable.channelUrl,
      subscriberCount: schema.partnersTable.subscriberCount,
      avatarUrl: schema.partnersTable.avatarUrl,
      description: schema.partnersTable.description,
      displayOrder: schema.partnersTable.displayOrder,
    })
    .from(schema.partnersTable)
    .where(eq(schema.partnersTable.active, true))
    .orderBy(asc(schema.partnersTable.displayOrder), asc(schema.partnersTable.id));
  return json(rows);
});

route("GET", ["partners", "all"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_partners");
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.partnersTable).orderBy(asc(schema.partnersTable.displayOrder), asc(schema.partnersTable.id));
  return json(rows);
});

route("POST", ["partners"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_partners");
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  if (!body.name) return error("name required", 400);
  const [row] = await ctx.db
    .insert(schema.partnersTable)
    .values({
      name: String(body.name),
      platform: body.platform || "YouTube",
      channelUrl: body.channelUrl || "",
      subscriberCount: body.subscriberCount || "",
      avatarUrl: body.avatarUrl || "",
      description: body.description || "",
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(row, 201);
});

route("PATCH", ["partners", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_partners");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.platform !== undefined) updates.platform = body.platform;
  if (body.channelUrl !== undefined) updates.channelUrl = body.channelUrl;
  if (body.subscriberCount !== undefined) updates.subscriberCount = body.subscriberCount;
  if (body.avatarUrl !== undefined) updates.avatarUrl = body.avatarUrl;
  if (body.description !== undefined) updates.description = body.description;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [row] = await ctx.db.update(schema.partnersTable).set(updates).where(eq(schema.partnersTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  return json(row);
});

route("DELETE", ["partners", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_partners");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.partnersTable).where(eq(schema.partnersTable.id, id));
  return json({ success: true });
});

route("GET", ["partners", "applications", "status"], async (ctx) => {
  const [row] = await ctx.db.select({ open: schema.siteSettingsTable.partnerAppsOpen }).from(schema.siteSettingsTable).limit(1);
  return json({ open: row?.open ?? false });
});

route("GET", ["partners", "applications", "form"], async (ctx) => {
  const [row] = await ctx.db.select({ config: schema.siteSettingsTable.partnerFormConfig }).from(schema.siteSettingsTable).limit(1);
  return json(parseStoredConfig(row?.config, PARTNER_FORM_CONFIG));
});

route("PUT", ["partners", "applications", "form"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  await ctx.db.update(schema.siteSettingsTable).set({ partnerFormConfig: JSON.stringify(ctx.body) });
  return json({ ok: true });
});

route("POST", ["partners", "applications"], async (ctx) => {
  const [st] = await ctx.db.select({ open: schema.siteSettingsTable.partnerAppsOpen, config: schema.siteSettingsTable.partnerFormConfig }).from(schema.siteSettingsTable).limit(1);
  if (!st?.open) return error("Applications are currently closed", 403);

  // Media / partner applications carry the shorter waiting period.
  const partnerLinkSettings = await readLinkSettings(ctx);
  const partnerPlayer = await getOptionalPlayer(ctx);
  if (partnerLinkSettings.requireLinkForApplications && !partnerPlayer) {
    return error("Sign in and link your Minecraft account before applying.", 401);
  }
  if (partnerPlayer) {
    const partnerVerdict = applyVerdict(await readLink(ctx, partnerPlayer.id), partnerLinkSettings, "media");
    if (!partnerVerdict.allowed) return error(partnerVerdict.reason, 403);
  }
  const body = ctx.body as any || {};
  const formConfig = parseStoredConfig(st.config, PARTNER_FORM_CONFIG);
  let collected: { fixed: Record<string, string>; custom: Record<string, string> };
  try {
    collected = collectAnswers(body, formConfig, PARTNER_FIXED_FIELD_MAP);
  } catch (err) {
    return error(err instanceof Error ? err.message : "Invalid input.", 400);
  }
  const name = collected.fixed.name || body.name?.toString().trim() || "";
  const channelUrl = collected.fixed.channel_url || body.channelUrl?.toString().trim() || "";
  if (!name || !channelUrl) return error("Name and channel URL are required", 400);
  const [row] = await ctx.db
    .insert(schema.partnerApplicationsTable)
    .values({
      accountId: partnerPlayer?.id ?? null,
      name,
      discord: collected.fixed.discord || "",
      channelUrl,
      platform: collected.fixed.platform || "YouTube",
      subscriberCount: collected.fixed.subscriber_count || "",
      contentType: collected.fixed.content_type || "",
      whyPartner: collected.fixed.why_partner || "",
      additionalInfo: collected.fixed.additional_info || "",
      customAnswers: JSON.stringify(collected.custom),
    })
    .returning({ id: schema.partnerApplicationsTable.id, submittedAt: schema.partnerApplicationsTable.submittedAt });
  return json(row, 201);
});

route("GET", ["partners", "applications"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_partners");
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.partnerApplicationsTable).orderBy(desc(schema.partnerApplicationsTable.submittedAt));
  return json(rows);
});

route("PATCH", ["partners", "applications", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_partners");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, adminNotes } = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (status !== undefined) updates.status = status;
  if (adminNotes !== undefined) updates.adminNotes = adminNotes;
  const [row] = await ctx.db.update(schema.partnerApplicationsTable).set(updates).where(eq(schema.partnerApplicationsTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  const actionName = status === "accepted" ? "approve_partner_application" : status === "rejected" ? "deny_partner_application" : "update_partner_application";
  await writeAuditLog(ctx, actionName, `Partner App #${id} (${row.name})`, { status: row.status, adminNotes: row.adminNotes });
  return json(row);
});

route("GET", ["partners", "applications", "check"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const [row] = await ctx.db
    .select({ id: schema.partnerApplicationsTable.id, status: schema.partnerApplicationsTable.status, submittedAt: schema.partnerApplicationsTable.submittedAt })
    .from(schema.partnerApplicationsTable)
    .where(or(
      eq(schema.partnerApplicationsTable.accountId, player.id),
      and(
        isNull(schema.partnerApplicationsTable.accountId),
        or(
          sql`LOWER(${schema.partnerApplicationsTable.name}) = LOWER(${String(player.username || "")})`,
          sql`LOWER(${schema.partnerApplicationsTable.name}) = LOWER(${String(player.minecraftUsername || "")})`,
        ),
      ),
    ))
    .orderBy(desc(schema.partnerApplicationsTable.submittedAt))
    .limit(1);
  if (!row) return json({ found: false });
  return json({ found: true, status: row.status, submittedAt: row.submittedAt });
});

route("GET", ["support", "stats"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const [{ count }] = await ctx.db
    .select({ count: sql<number>`count(*)` })
    .from(schema.banAppealsTable)
    .where(eq(schema.banAppealsTable.status, "pending"));
    
  return json({
    bans: count,
    mutes: 0,
    reports: 0,
    suggestions: 0,
    feedback: 0
  });
});

// ── Developer Applications ──────────────────────────────────────────────────;
route("POST", ["partners", "applications", "toggle"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { open } = ctx.body as any || {};
  await ctx.db.update(schema.siteSettingsTable).set({ partnerAppsOpen: !!open });
  return json({ open: !!open });
});


route("GET", ["announcements"], async (ctx) => {
  const rows = await ctx.db
    .select({
      id: schema.announcementsTable.id,
      title: schema.announcementsTable.title,
      body: schema.announcementsTable.body,
      type: schema.announcementsTable.type,
      authorName: schema.announcementsTable.authorName,
      authorRole: schema.announcementsTable.authorRole,
      pinned: schema.announcementsTable.pinned,
      createdAt: schema.announcementsTable.createdAt,
      updatedAt: schema.announcementsTable.updatedAt,
    })
    .from(schema.announcementsTable)
    .orderBy(desc(schema.announcementsTable.pinned), desc(schema.announcementsTable.createdAt));
  return json(rows);
});

route("POST", ["announcements"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_content");
  if (adminRes instanceof Response) return adminRes;
  const { title, body, type, pinned, notifyEmail = true } = ctx.body as any || {};
  if (!title?.toString().trim() || !body?.toString().trim()) {
    return error("Title and body are required.", 400);
  }
  const [row] = await ctx.db
    .insert(schema.announcementsTable)
    .values({
      title: title.toString().trim(),
      body: body.toString().trim(),
      type: type?.toString().trim() || "update",
      pinned: !!pinned,
      authorName: adminRes.username || "Admin",
      authorRole: adminRes.role || "Staff",
    })
    .returning();

  let emailStats = { sent: 0, failed: 0 };
  if (notifyEmail !== false) {
    try {
      const usersWithEmail = await ctx.db
        .select({ email: schema.playersTable.email, username: schema.playersTable.username })
        .from(schema.playersTable)
        .where(
          and(
            sql`${schema.playersTable.email} IS NOT NULL`,
            sql`length(trim(${schema.playersTable.email})) > 3`,
            sql`lower(${schema.playersTable.email}) LIKE '%@%'`
          )
        );

      const seen = new Set<string>();
      const uniqueRecipients: { email: string; username?: string }[] = [];
      for (const u of usersWithEmail) {
        const em = (u.email || "").trim().toLowerCase();
        if (em && EMAIL_RE.test(em) && !seen.has(em)) {
          seen.add(em);
          uniqueRecipients.push({ email: em, username: u.username });
        }
      }

      if (uniqueRecipients.length > 0) {
        emailStats = await sendAnnouncementBroadcastEmail(
          {
            title: row.title,
            body: row.body,
            type: row.type,
            authorName: row.authorName,
          },
          uniqueRecipients,
          ctx.env
        );
      }
    } catch (emailErr) {
      console.error("Failed to broadcast announcement email on create:", emailErr);
    }
  }

  await writeAuditLog(ctx, "create_announcement", `Announcement: "${row.title}" (emailed to ${emailStats.sent} users)`, {
    announcementId: row.id,
    type: row.type,
    emailed: emailStats,
  });

  return json({ ...row, emailStats }, 201);
});

route("POST", ["announcements", ":id", "broadcast"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [announcement] = await ctx.db
    .select()
    .from(schema.announcementsTable)
    .where(eq(schema.announcementsTable.id, id))
    .limit(1);

  if (!announcement) return error("Announcement not found", 404);

  const usersWithEmail = await ctx.db
    .select({ email: schema.playersTable.email, username: schema.playersTable.username })
    .from(schema.playersTable)
    .where(
      and(
        sql`${schema.playersTable.email} IS NOT NULL`,
        sql`length(trim(${schema.playersTable.email})) > 3`,
        sql`lower(${schema.playersTable.email}) LIKE '%@%'`
      )
    );

  const seen = new Set<string>();
  const uniqueRecipients: { email: string; username?: string }[] = [];
  for (const u of usersWithEmail) {
    const em = (u.email || "").trim().toLowerCase();
    if (em && EMAIL_RE.test(em) && !seen.has(em)) {
      seen.add(em);
      uniqueRecipients.push({ email: em, username: u.username });
    }
  }

  if (uniqueRecipients.length === 0) {
    return json({ ok: true, message: "No registered users with valid email addresses found.", sent: 0, failed: 0 });
  }

  const emailStats = await sendAnnouncementBroadcastEmail(
    {
      title: announcement.title,
      body: announcement.body,
      type: announcement.type,
      authorName: announcement.authorName,
    },
    uniqueRecipients,
    ctx.env
  );

  await writeAuditLog(ctx, "broadcast_announcement", `Broadcasted announcement "${announcement.title}" to ${emailStats.sent} users`, {
    announcementId: announcement.id,
    emailed: emailStats,
  });

  return json({ ok: true, ...emailStats, totalRecipients: uniqueRecipients.length });
});

route("PATCH", ["announcements", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_content");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.body !== undefined) updates.body = body.body;
  if (body.type !== undefined) updates.type = body.type;
  if (body.pinned !== undefined) updates.pinned = !!body.pinned;
  updates.updatedAt = new Date();
  const [row] = await ctx.db.update(schema.announcementsTable).set(updates).where(eq(schema.announcementsTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  return json(row);
});

route("DELETE", ["announcements", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_content");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.announcementsTable).where(eq(schema.announcementsTable.id, id));
  return json({ ok: true });
});


route("GET", ["tier-tests"], async (ctx) => {
  const rows = await ctx.db.select().from(schema.tierTestsTable).orderBy(asc(schema.tierTestsTable.id));
  return json(rows);
});

route("POST", ["admin", "tier-tests"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_tier_tests");
  if (adminRes instanceof Response) return adminRes;
  const { ign, tester, tier, photo } = ctx.body as any || {};
  if (!ign || !tier) return error("ign and tier are required", 400);
  const [row] = await ctx.db
    .insert(schema.tierTestsTable)
    .values({
      ign: String(ign).trim(),
      tester: String(tester || "").trim(),
      tier: String(tier).trim(),
      photo: photo ? String(photo) : null,
      createdAt: Date.now(),
    })
    .returning();
  await writeAuditLog(ctx, "add_tier_test", `Tier Test: ${row.ign} (${row.tier})`, { tester: row.tester, tier: row.tier });
  return json(row, 201);
});

route("PUT", ["admin", "tier-tests", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_tier_tests");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { ign, tester, tier, photo } = ctx.body as any || {};
  const updates: Record<string, any> = {};
  if (ign !== undefined) updates.ign = String(ign).trim();
  if (tester !== undefined) updates.tester = String(tester).trim();
  if (tier !== undefined) updates.tier = String(tier).trim();
  if (photo !== undefined) updates.photo = photo ? String(photo) : null;

  const [row] = await ctx.db.update(schema.tierTestsTable).set(updates).where(eq(schema.tierTestsTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  await writeAuditLog(ctx, "edit_tier_test", `Tier Test #${id} (${row.ign})`, { updates });
  return json(row);
});

route("DELETE", ["admin", "tier-tests", ":id"], async (ctx) => {
  const adminRes = await requirePermission(ctx, "manage_tier_tests");
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [row] = await ctx.db.delete(schema.tierTestsTable).where(eq(schema.tierTestsTable.id, id)).returning({ id: schema.tierTestsTable.id, ign: schema.tierTestsTable.ign });
  if (!row) return error("Not found", 404);
  await writeAuditLog(ctx, "delete_tier_test", `Tier Test #${id} (${row.ign || ""})`, { id });
  return json({ success: true });
});

// ── Generic Application CRUD Routes ─────────────────────────
const CRUD_PERMISSIONS: Record<string, string> = {
  "mute-appeals": "manage_mute_appeals",
  "reports": "manage_reports",
  "suggestions": "manage_suggestions",
  "feedback": "manage_feedback",
};

function registerAppCrudRoutes(prefix: string, table: any, label: string) {
  const permKey = CRUD_PERMISSIONS[prefix] || "manage_staff_apps";

  route("GET", [prefix], async (ctx) => {
    const adminRes = await requirePermission(ctx, permKey);
    if (adminRes instanceof Response) return adminRes;
    const rows = await ctx.db.select().from(table).orderBy(desc(table.submittedAt));
    return json(rows);
  });

  route("POST", ["admin", prefix], async (ctx) => {
    const adminRes = await requirePermission(ctx, permKey);
    if (adminRes instanceof Response) return adminRes;
    const body = ctx.body as any || {};
    const minecraftUsername = String(body.minecraftUsername || body.name || "").trim();
    if (!minecraftUsername) return error("Minecraft username/name is required", 400);

    const values: Record<string, any> = {
      minecraftUsername,
      discordUsername: String(body.discordUsername || body.discord || "").trim(),
      status: String(body.status || "pending").toLowerCase(),
      adminNotes: String(body.adminNotes || "").trim(),
      customAnswers: typeof body.customAnswers === "object" ? JSON.stringify(body.customAnswers) : String(body.customAnswers || "{}"),
      submittedAt: Date.now(),
    };
    if (body.banReason !== undefined) values.banReason = String(body.banReason).trim();
    if (body.muteReason !== undefined) values.muteReason = String(body.muteReason).trim();
    if (body.appealReason !== undefined) values.appealReason = String(body.appealReason).trim();
    if (body.additionalInfo !== undefined) values.additionalInfo = String(body.additionalInfo).trim();
    if (body.age !== undefined) values.age = String(body.age).trim();
    if (body.timezone !== undefined) values.timezone = String(body.timezone).trim();
    if (body.whyApply !== undefined) values.whyApply = String(body.whyApply).trim();
    if (body.experience !== undefined) values.experience = String(body.experience).trim();
    if (body.hoursPerWeek !== undefined) values.hoursPerWeek = String(body.hoursPerWeek).trim();
    if (body.reportedPlayer !== undefined) values.reportedPlayer = String(body.reportedPlayer).trim();
    if (body.reason !== undefined) values.reason = String(body.reason).trim();
    if (body.evidence !== undefined) values.evidence = String(body.evidence).trim();
    if (body.title !== undefined) values.title = String(body.title).trim();
    if (body.suggestion !== undefined) values.suggestion = String(body.suggestion).trim();
    if (body.rating !== undefined) values.rating = String(body.rating).trim();
    if (body.feedbackText !== undefined) values.feedbackText = String(body.feedbackText).trim();
    if (body.category !== undefined) values.category = String(body.category).trim();

    const [row] = (await ctx.db.insert(table).values(values).returning()) as any[];
    await writeAuditLog(ctx, `create_${label.toLowerCase().replace(/\s+/g, "_")}`, `${label} #${row.id} (${row.minecraftUsername || row.name || ""})`, { status: row.status });
    return json(row, 201);
  });

  route("PATCH", [prefix, ":id"], async (ctx) => {
    const adminRes = await requirePermission(ctx, permKey);
    if (adminRes instanceof Response) return adminRes;
    const id = Number(ctx.pathParams.id);
    const body = ctx.body as any || {};
    const updates: Record<string, unknown> = {};
    if (body.minecraftUsername !== undefined) updates.minecraftUsername = String(body.minecraftUsername).trim();
    if (body.discordUsername !== undefined) updates.discordUsername = String(body.discordUsername).trim();
    if (body.status !== undefined) updates.status = String(body.status).toLowerCase();
    if (body.adminNotes !== undefined) updates.adminNotes = String(body.adminNotes).trim();
    if (body.customAnswers !== undefined) {
      updates.customAnswers = typeof body.customAnswers === "object" ? JSON.stringify(body.customAnswers) : String(body.customAnswers);
    }
    if (body.banReason !== undefined) updates.banReason = String(body.banReason).trim();
    if (body.muteReason !== undefined) updates.muteReason = String(body.muteReason).trim();
    if (body.appealReason !== undefined) updates.appealReason = String(body.appealReason).trim();
    if (body.additionalInfo !== undefined) updates.additionalInfo = String(body.additionalInfo).trim();
    if (body.age !== undefined) updates.age = String(body.age).trim();
    if (body.timezone !== undefined) updates.timezone = String(body.timezone).trim();
    if (body.whyApply !== undefined) updates.whyApply = String(body.whyApply).trim();
    if (body.experience !== undefined) updates.experience = String(body.experience).trim();
    if (body.hoursPerWeek !== undefined) updates.hoursPerWeek = String(body.hoursPerWeek).trim();
    if (body.reportedPlayer !== undefined) updates.reportedPlayer = String(body.reportedPlayer).trim();
    if (body.reason !== undefined) updates.reason = String(body.reason).trim();
    if (body.evidence !== undefined) updates.evidence = String(body.evidence).trim();
    if (body.title !== undefined) updates.title = String(body.title).trim();
    if (body.suggestion !== undefined) updates.suggestion = String(body.suggestion).trim();
    if (body.rating !== undefined) updates.rating = String(body.rating).trim();
    if (body.feedbackText !== undefined) updates.feedbackText = String(body.feedbackText).trim();
    if (body.category !== undefined) updates.category = String(body.category).trim();

    const [row] = (await ctx.db.update(table).set(updates).where(eq(table.id, id)).returning()) as any[];
    if (!row) return error("Not found", 404);
    const actionName = body.status === "accepted" || body.status === "approved" ? `approve_${label.toLowerCase().replace(/\s+/g, "_")}` : body.status === "rejected" ? `deny_${label.toLowerCase().replace(/\s+/g, "_")}` : `update_${label.toLowerCase().replace(/\s+/g, "_")}`;
    await writeAuditLog(ctx, actionName, `${label} #${id} (${row.minecraftUsername || row.name || ""})`, { status: row.status, adminNotes: row.adminNotes });

    if (body.status && (prefix === "mute-appeals" || prefix === "reports")) {
      const isApproved = body.status === "accepted" || body.status === "approved" || body.status === "resolved";
      const isRejected = body.status === "rejected" || body.status === "dismissed";
      const statusTitle = isApproved ? `✅ ${label} Approved / Resolved` : isRejected ? `❌ ${label} Rejected / Dismissed` : `🔄 ${label} Status Updated`;
      const statusColor = isApproved ? 0x57F287 : isRejected ? 0xED4245 : 0xFEE75C;

      sendDiscordWebhookNotification(ctx, {
        title: statusTitle,
        color: statusColor,
        thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(row.minecraftUsername || row.reportedPlayer || "")}?overlay`,
        fields: [
          { name: "👤 Player / Target", value: `\`${row.minecraftUsername || row.reportedPlayer || "User"}\``, inline: true },
          { name: "📋 Status", value: `**${String(row.status).toUpperCase()}**`, inline: true },
          { name: "🛡️ Handled By", value: ctx.admin?.username || "Staff", inline: true },
          { name: "📝 Notes", value: row.adminNotes || "None provided" },
        ],
        footerText: `Heronika ${label} System`,
      }).catch(() => {});
    }

    return json(row);
  });

  route("DELETE", [prefix, ":id"], async (ctx) => {
    const adminRes = await requirePermission(ctx, permKey);
    if (adminRes instanceof Response) return adminRes;
    const id = Number(ctx.pathParams.id);
    const [row] = (await ctx.db.delete(table).where(eq(table.id, id)).returning()) as any[];
    if (!row) return error("Not found", 404);
    await writeAuditLog(ctx, `delete_${label.toLowerCase().replace(/\s+/g, "_")}`, `${label} #${id} (${row.minecraftUsername || row.name || ""})`, { id });
    return json({ success: true });
  });
}

registerAppCrudRoutes("mute-appeals", schema.muteAppealsTable, "Mute Appeal");
registerAppCrudRoutes("reports", schema.reportsTable, "Player Report");
registerAppCrudRoutes("suggestions", schema.suggestionsTable, "Suggestion");
registerAppCrudRoutes("feedback", schema.feedbackTable, "Feedback");

/**
 * The public half of the four support forms.
 *
 * registerAppCrudRoutes above gives staff the list, edit and delete routes,
 * but it never registered a way for a player to submit one - so /mute-appeal,
 * /report-player, /suggestion and /feedback had no endpoint to post to, and
 * the page simply showed "Submitted" without sending anything. Every appeal
 * and report filed through the site was discarded in the browser. These are
 * the missing routes; the staff screens already waiting for the rows need no
 * changes.
 *
 * All four need a signed-in account, which is what the pages have always told
 * players ("Sign In Required"), and they record the account's own Minecraft
 * name rather than a typed one, so staff can trust who filed what.
 */
/** Form keys the shared support form sends; everything else is a custom answer. */
const SUPPORT_BODY_KEYS = ["name", "minecraftUsername", "discordContact", "reason", "details", "evidence", "reportedPlayer"];

function registerSupportSubmitRoute(
  prefix: string,
  table: any,
  toRow: (fields: Record<string, string>) => Record<string, any>,
  options: {
    validate?: (fields: Record<string, string>) => string | null;
    /**
     * Refuse a second submission while one is still pending.
     *
     * Only right where a player can genuinely only have one at a time. A
     * player may well need to report two different cheaters in one evening,
     * or send a second suggestion, so this stays off for everything but mute
     * appeals - those are about a single active punishment.
     */
    onePending?: boolean;
    /** Apply the Link section's appeal rules before accepting this. */
    appealGate?: boolean;
  } = {},
) {
  const { validate, onePending, appealGate } = options;
  route("POST", [prefix], async (ctx) => {
    const player = await requirePlayer(ctx);
    if (player instanceof Response) return player;

    const [account] = await ctx.db
      .select({ minecraftUsername: schema.playersTable.minecraftUsername, username: schema.playersTable.username })
      .from(schema.playersTable)
      .where(eq(schema.playersTable.id, player.id))
      .limit(1);
    if (!account) return error("Account not found.", 401);

    const body = (ctx.body as any) || {};
    const read = (key: string) => String(body[key] ?? "").trim();

    // The form keeps a draft in localStorage and can be submitted with every
    // box empty, which would file a blank row staff then have to clear out.
    const details = read("details");
    const reason = read("reason");
    if (!details && !reason) {
      return error("Please describe your request before sending it.", 400);
    }

    const fields: Record<string, string> = {
      name: read("name") || account.username,
      minecraftUsername: account.minecraftUsername,
      discordUsername: read("discordContact"),
      reason,
      details,
      evidence: read("evidence"),
      reportedPlayer: read("reportedPlayer"),
    };

    const problem = validate?.(fields);
    if (problem) return error(problem, 400);

    if (appealGate) {
      const verdict = appealVerdict(await readLink(ctx, player.id), await readLinkSettings(ctx));
      if (!verdict.allowed) return error(verdict.reason, 403);
    }

    if (onePending) {
      const [waiting] = await ctx.db
        .select({ id: table.id })
        .from(table)
        .where(sql`LOWER(${table.minecraftUsername}) = LOWER(${fields.minecraftUsername}) AND ${table.status} = 'pending'`)
        .limit(1);
      if (waiting) {
        return json({ error: "You already have an appeal waiting for staff. Please wait for a reply." }, 409);
      }
    }

    // Anything the form collected that has no column of its own is kept in
    // custom_answers, which the staff screens already display.
    const custom: Record<string, string> = {};
    for (const [key, value] of Object.entries(body)) {
      if (SUPPORT_BODY_KEYS.includes(key) || value === undefined || value === null) continue;
      const text = String(value).trim();
      if (text) custom[key] = text;
    }
    if (read("name") && read("name") !== account.username) custom["Name given"] = read("name");

    await ctx.db.insert(table).values({
      ...toRow(fields),
      minecraftUsername: fields.minecraftUsername,
      discordUsername: fields.discordUsername,
      customAnswers: JSON.stringify(custom),
      submittedAt: Date.now(),
    });

    if (prefix === "mute-appeals") {
      sendDiscordWebhookNotification(ctx, {
        title: "🔇 New Mute Appeal Submitted",
        color: 0xFEE75C,
        thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(fields.minecraftUsername)}?overlay`,
        fields: [
          { name: "👤 Minecraft IGN", value: `\`${fields.minecraftUsername}\``, inline: true },
          { name: "💬 Discord Tag", value: fields.discordUsername || "Not provided", inline: true },
          { name: "🔇 Mute Reason", value: fields.reason || "None specified" },
          { name: "📝 Appeal Statement", value: fields.details || "None specified" },
        ],
        footerText: "Heronika Mute Appeals",
      }).catch(() => {});
    } else if (prefix === "reports") {
      sendDiscordWebhookNotification(ctx, {
        title: "🚨 New Player Report Filed",
        color: 0xE67E22,
        thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(fields.reportedPlayer || fields.minecraftUsername)}?overlay`,
        fields: [
          { name: "🎯 Reported Player", value: `\`${fields.reportedPlayer || "Unknown"}\``, inline: true },
          { name: "👤 Filed By", value: `\`${fields.minecraftUsername}\``, inline: true },
          { name: "⚠️ Reason", value: fields.reason || fields.details || "None specified" },
          { name: "📷 Evidence Link", value: fields.evidence || "No link attached" },
        ],
        footerText: "Heronika Player Reports",
      }).catch(() => {});
    } else if (prefix === "suggestions") {
      sendDiscordWebhookNotification(ctx, {
        title: "💡 New Player Suggestion",
        color: 0x9B59B6,
        thumbnailUrl: `https://crafatar.com/avatars/${encodeURIComponent(fields.minecraftUsername)}?overlay`,
        fields: [
          { name: "✨ Title", value: fields.reason || fields.details.slice(0, 60), inline: true },
          { name: "👤 Player", value: `\`${fields.minecraftUsername}\``, inline: true },
          { name: "📝 Suggestion", value: fields.details || "None" },
        ],
        footerText: "Heronika Community Suggestions",
      }).catch(() => {});
    }

    return json({ ok: true });
  });
}

// A player has one active mute, so one appeal at a time is the whole point.
registerSupportSubmitRoute(
  "mute-appeals",
  schema.muteAppealsTable,
  (f) => ({
    muteReason: f.reason,
    appealReason: f.details,
    additionalInfo: f.evidence,
  }),
  { onePending: true, appealGate: true },
);

registerSupportSubmitRoute(
  "reports",
  schema.reportsTable,
  (f) => ({
    reportedPlayer: f.reportedPlayer,
    reason: f.reason || f.details,
    evidence: f.evidence,
  }),
  // A report with nobody named in it is not actionable.
  { validate: (f) => (f.reportedPlayer ? null : "Please enter the name of the player you are reporting.") },
);

registerSupportSubmitRoute("suggestions", schema.suggestionsTable, (f) => ({
  title: f.reason || f.details.slice(0, 60),
  suggestion: f.details,
  category: "General",
}));

// `rating` is a number column in the admin view, so the free-text summary
// belongs with the feedback itself rather than stuffed into it.
registerSupportSubmitRoute("feedback", schema.feedbackTable, (f) => ({
  rating: "5",
  feedbackText: [f.reason, f.details].filter(Boolean).join(" — "),
  category: "General",
}));

/**
 * The support pages ask for this on load and quietly fall back when it 404s,
 * which is what has been happening. Serving it keeps the field list in one
 * place; the admin panel can be given an editor for it later without the
 * pages needing another change.
 */
const SUPPORT_FORM_FIELDS = [
  { id: "name", label: "Your name", type: "text", placeholder: "Enter your name", required: false, active: true, core: true },
  { id: "minecraftUsername", label: "Minecraft username", type: "text", placeholder: "Enter your Minecraft username", required: false, active: true, core: true },
  { id: "discordContact", label: "Discord contact", type: "text", placeholder: "Discord name or tag", required: false, active: true, core: true },
  { id: "reason", label: "Reason", type: "text", placeholder: "Short summary of the request", required: false, active: true, core: true },
  { id: "details", label: "Request details", type: "textarea", placeholder: "Explain what you need help with", required: true, active: true, core: true },
  { id: "evidence", label: "Proof or extra context", type: "textarea", placeholder: "Paste screenshots, clips, logs, or anything useful", required: false, active: true, core: true },
];

route("GET", ["support", "form"], () => json({ fields: SUPPORT_FORM_FIELDS }), false);

// =======================================================================
//  Account linking
//
//  Three identities, one person: a website account, a Minecraft account and
//  a Discord account. The game already ties Minecraft to Discord through the
//  in-game /link command. What was missing is the website end, and the only
//  hard part is that a Cloudflare Worker cannot open a MySQL connection, so
//  the site can never read the game's database directly.
//
//  The Discord bot bridges it. It already talks to the game's MySQL, so once
//  every thirty seconds it posts here: the codes /link has handed out, and
//  what the game knows about each linked player's punishments. It takes back
//  any unlinks the website has queued. Nothing else crosses, and the bot
//  never holds a database credential - only BOT_API_SECRET, which lets it
//  call this one endpoint and nothing more.
//
//  What this buys, beyond a tidy profile page: the site finally knows that a
//  Minecraft name belongs to the person typing it, and whether they are
//  actually punished. Both gates below rest on that.
// =======================================================================

type LinkSettings = {
  /** Appeals need a proven Minecraft account. */
  requireLinkForAppeals: boolean;
  /** Appeals need an actual active punishment, not just a link. */
  requireActivePunishment: boolean;
  /** Staff and media applications need a proven Minecraft account. */
  requireLinkForApplications: boolean;
  /** Clean days needed before applying for staff. */
  staffMuteDays: number;
  staffBanDays: number;
  /** Clean days needed before applying as media / partner. */
  mediaMuteDays: number;
  mediaBanDays: number;
};

const DEFAULT_LINK_SETTINGS: LinkSettings = {
  requireLinkForAppeals: true,
  requireActivePunishment: true,
  requireLinkForApplications: true,
  staffMuteDays: 60,
  staffBanDays: 180,
  mediaMuteDays: 30,
  mediaBanDays: 90,
};

async function readLinkSettings(ctx: HandlerCtx): Promise<LinkSettings> {
  try {
    const [row] = await ctx.db
      .select({ config: schema.siteSettingsTable.linkSettings })
      .from(schema.siteSettingsTable)
      .limit(1);
    if (!row?.config) return { ...DEFAULT_LINK_SETTINGS };
    const parsed = JSON.parse(row.config);
    // Merge rather than replace, so a setting added later still has a value
    // on a site whose row was written before it existed.
    return { ...DEFAULT_LINK_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_LINK_SETTINGS };
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The bot, and only the bot. Fails closed when the secret is not configured. */
function requireBotSecret(ctx: HandlerCtx): Response | null {
  const expected = ctx.env.BOT_API_SECRET;
  if (!expected) return error("Bot endpoint is not configured.", 503);
  const given = ctx.request.headers.get("x-bot-secret") || "";
  // Length-independent compare is overkill for a shared secret sent over
  // TLS, but a plain !== leaks nothing useful here either way.
  if (given !== expected) return error("Unauthorized", 401);
  return null;
}

type LinkRow = {
  uuid: string;
  mcName: string;
  discordId: string | null;
  activeMute: boolean;
  activeBan: boolean;
  lastMuteAt: number | null;
  lastBanAt: number | null;
};

/** Whether this person may open an appeal, and why not when they may not. */
function appealVerdict(link: LinkRow | null, s: LinkSettings): { allowed: boolean; reason: string } {
  if (!link) {
    return s.requireLinkForAppeals
      ? { allowed: false, reason: "Link your Minecraft account first so we know the appeal is really yours." }
      : { allowed: true, reason: "" };
  }
  if (s.requireActivePunishment && !link.activeMute && !link.activeBan) {
    return { allowed: false, reason: "You have no active punishment to appeal." };
  }
  return { allowed: true, reason: "" };
}

/**
 * Whether this person may apply, and when they can if not.
 *
 * Measured from the last punishment rather than counting them, so a clean
 * stretch always eventually opens the door again.
 */
function applyVerdict(
  link: LinkRow | null,
  s: LinkSettings,
  kind: "staff" | "media",
): { allowed: boolean; reason: string; waitUntil: number | null } {
  if (!link) {
    return s.requireLinkForApplications
      ? { allowed: false, reason: "Link your Minecraft account first.", waitUntil: null }
      : { allowed: true, reason: "", waitUntil: null };
  }
  const muteDays = kind === "staff" ? s.staffMuteDays : s.mediaMuteDays;
  const banDays = kind === "staff" ? s.staffBanDays : s.mediaBanDays;

  if (link.activeBan) return { allowed: false, reason: "You are currently banned.", waitUntil: null };
  if (link.activeMute) return { allowed: false, reason: "You are currently muted.", waitUntil: null };

  const now = Date.now();
  const until: number[] = [];
  if (link.lastMuteAt && muteDays > 0) until.push(link.lastMuteAt + muteDays * DAY_MS);
  if (link.lastBanAt && banDays > 0) until.push(link.lastBanAt + banDays * DAY_MS);
  const waitUntil = until.filter((t) => t > now).sort((a, b) => b - a)[0] ?? null;

  if (waitUntil) {
    const days = Math.ceil((waitUntil - now) / DAY_MS);
    return {
      allowed: false,
      reason: `Your record is not clear yet. You can apply again in ${days} day${days === 1 ? "" : "s"}.`,
      waitUntil,
    };
  }
  return { allowed: true, reason: "", waitUntil: null };
}

async function readLink(ctx: HandlerCtx, playerId: number): Promise<LinkRow | null> {
  const [row] = await ctx.db
    .select({
      uuid: schema.minecraftLinksTable.uuid,
      mcName: schema.minecraftLinksTable.mcName,
      discordId: schema.minecraftLinksTable.discordId,
      activeMute: schema.minecraftLinksTable.activeMute,
      activeBan: schema.minecraftLinksTable.activeBan,
      lastMuteAt: schema.minecraftLinksTable.lastMuteAt,
      lastBanAt: schema.minecraftLinksTable.lastBanAt,
    })
    .from(schema.minecraftLinksTable)
    .where(eq(schema.minecraftLinksTable.playerId, playerId))
    .limit(1);
  return row ?? null;
}

// -----------------------------------------------------------------------
//  The bot's one endpoint
// -----------------------------------------------------------------------

route("POST", ["bot", "sync"], async (ctx) => {
  const denied = requireBotSecret(ctx);
  if (denied) return denied;

  const body = (ctx.body as any) || {};
  const codes: any[] = Array.isArray(body.codes) ? body.codes : [];
  const players: any[] = Array.isArray(body.players) ? body.players : [];
  const now = Date.now();

  // Codes are cheap and short-lived; replace the set rather than diffing it.
  await ctx.db.delete(schema.minecraftLinkCodesTable).where(sql`expires_at < ${now}`);
  for (const entry of codes.slice(0, 500)) {
    const code = String(entry?.code || "").trim().toUpperCase();
    const uuid = String(entry?.uuid || "").trim();
    if (!code || !uuid) continue;
    const mcName = String(entry?.name || entry?.mc_name || "").trim();
    const discordId = entry?.discord_id ? String(entry.discord_id) : null;
    const discordName = entry?.discord_name ? String(entry.discord_name) : null;
    const expiresAt = Number(entry?.expires_at) || now + 10 * 60 * 1000;

    // Refresh the row on every pass instead of writing it once.
    //
    // The bot learns a player's Discord id only from hn_links, so a player who
    // runs /link and then links Discord sends the id on a LATER pass. With
    // onConflictDoNothing that second pass was dropped and discord_id stayed
    // null, so the claim below linked the account with no Discord attached --
    // the game, the website and Discord never ended up agreeing.
    //
    // claimed_by / claimed_at are deliberately not touched: a claimed code
    // must stay claimed even though the game keeps sending it until it expires.
    await ctx.db
      .insert(schema.minecraftLinkCodesTable)
      .values({ code, uuid, mcName, discordId, discordName, expiresAt })
      .onConflictDoUpdate({
        target: schema.minecraftLinkCodesTable.code,
        set: { uuid, mcName, discordId, discordName, expiresAt },
      });
  }

  // Refresh what the game knows about everyone already linked. Matched on
  // uuid, because that is the identity that cannot be changed by renaming.
  let refreshed = 0;
  for (const entry of players.slice(0, 2000)) {
    const uuid = String(entry?.uuid || "").trim();
    if (!uuid) continue;
    const result = await ctx.db
      .update(schema.minecraftLinksTable)
      .set({
        mcName: String(entry?.name || entry?.mc_name || "").trim() || undefined,
        discordId: entry?.discord_id ? String(entry.discord_id) : null,
        activeMute: !!entry?.active_mute,
        activeBan: !!entry?.active_ban,
        lastMuteAt: entry?.last_mute_at ? Number(entry.last_mute_at) : null,
        lastBanAt: entry?.last_ban_at ? Number(entry.last_ban_at) : null,
        updatedAt: now,
      })
      .where(eq(schema.minecraftLinksTable.uuid, uuid));
    void result;
    refreshed += 1;
  }

  // Hand back the unlinks waiting to be cleared in game, and consider them
  // delivered. If the bot dies mid-pass the player is unlinked here anyway,
  // which is the safe direction to fail.
  const pending = await ctx.db
    .select({ id: schema.minecraftUnlinkRequestsTable.id, uuid: schema.minecraftUnlinkRequestsTable.uuid })
    .from(schema.minecraftUnlinkRequestsTable)
    .where(eq(schema.minecraftUnlinkRequestsTable.done, false))
    .limit(200);
  if (pending.length > 0) {
    await ctx.db
      .update(schema.minecraftUnlinkRequestsTable)
      .set({ done: true })
      .where(sql`done = 0 AND id <= ${pending[pending.length - 1].id}`);
  }

  // Tell the bot which Minecraft accounts this site actually cares about.
  //
  // Without this the bot would have to guess. Its obvious guess - everyone
  // who linked Discord in game - misses anybody who linked the website but
  // never used Discord, and those players would silently never have their
  // punishments synced, so the appeal gate would tell them they have nothing
  // to appeal. Naming them here keeps the bot's query small and exact.
  const watched = await ctx.db
    .select({ uuid: schema.minecraftLinksTable.uuid })
    .from(schema.minecraftLinksTable)
    .limit(5000);

  return json({
    ok: true,
    codes: codes.length,
    refreshed,
    unlink: pending.map((p) => p.uuid),
    uuids: watched.map((w) => w.uuid),
  });
});

// -----------------------------------------------------------------------
//  What a player sees and does
// -----------------------------------------------------------------------

route("GET", ["link", "me"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const settings = await readLinkSettings(ctx);
  const link = await readLink(ctx, player.id);

  return json({
    linked: !!link,
    minecraft: link ? { uuid: link.uuid, name: link.mcName } : null,
    discordLinked: !!link?.discordId,
    punishment: link ? { muted: link.activeMute, banned: link.activeBan } : null,
    appeal: appealVerdict(link, settings),
    staff: applyVerdict(link, settings, "staff"),
    media: applyVerdict(link, settings, "media"),
  });
});

route("POST", ["link", "claim"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;

  const code = String((ctx.body as any)?.code || "").trim().toUpperCase();
  if (!code) return error("Enter the code from /link in game.", 400);

  const [existing] = await ctx.db
    .select({ mcName: schema.minecraftLinksTable.mcName })
    .from(schema.minecraftLinksTable)
    .where(eq(schema.minecraftLinksTable.playerId, player.id))
    .limit(1);
  if (existing) {
    return error(`This account is already linked to ${existing.mcName}. Unlink it first.`, 409);
  }

  const [row] = await ctx.db
    .select()
    .from(schema.minecraftLinkCodesTable)
    .where(eq(schema.minecraftLinkCodesTable.code, code))
    .limit(1);
  // A code the site has never seen is usually not a wrong code -- it is a code
  // that has not arrived yet. The game writes it to MySQL the moment /link is
  // run, but the site only learns about it on the bot's next pass, so there is
  // a window of up to WEBSITE_SYNC_SECONDS where a perfectly valid code looks
  // unknown here. Saying "not valid" sent those players off to generate
  // another code, which lands in the same window and fails the same way.
  if (!row) {
    return error(
      "We don't have that code yet. Codes can take up to a minute to reach the website " +
      "after you run /link - wait a moment and try the same code again. If it still " +
      "fails, run /link in game for a new one.",
      404,
    );
  }
  if (row.claimedBy) return error("That code has already been used.", 409);
  if (row.expiresAt < Date.now()) return error("That code has expired. Run /link in game for a new one.", 410);

  // One Minecraft account cannot belong to two website accounts.
  const [taken] = await ctx.db
    .select({ playerId: schema.minecraftLinksTable.playerId })
    .from(schema.minecraftLinksTable)
    .where(eq(schema.minecraftLinksTable.uuid, row.uuid))
    .limit(1);
  if (taken) {
    return error("That Minecraft account is already linked to a different website account.", 409);
  }

  const now = Date.now();
  await ctx.db.insert(schema.minecraftLinksTable).values({
    playerId: player.id,
    uuid: row.uuid,
    mcName: row.mcName,
    discordId: row.discordId,
    discordName: row.discordName,
    linkedAt: now,
    updatedAt: now,
  });
  await ctx.db
    .update(schema.minecraftLinkCodesTable)
    .set({ claimedBy: player.id, claimedAt: now })
    .where(eq(schema.minecraftLinkCodesTable.code, code));

  // The typed name on the account was never verified; now there is a proven
  // one, so make them agree.
  await ctx.db
    .update(schema.playersTable)
    .set({ minecraftUsername: row.mcName })
    .where(eq(schema.playersTable.id, player.id));

  await writeAuditLog(ctx, "minecraft_linked", row.mcName, { uuid: row.uuid, playerId: player.id });
  return json({ ok: true, minecraft: { uuid: row.uuid, name: row.mcName } });
});

route("POST", ["link", "unlink", "send-code"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;

  const [account] = await ctx.db
    .select({ email: schema.playersTable.email })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, player.id))
    .limit(1);
  if (!account?.email) return error("Your account has no email. Add one in your profile first.", 400);

  const link = await readLink(ctx, player.id);
  if (!link) return error("Your account is not linked.", 404);

  // Unlinking is confirmed by email, not by a button, because the link is
  // what proves a punished player is who they say they are. Someone who
  // borrows an unlocked session should not be able to throw that away.
  const [recent] = await ctx.db
    .select({ expiresAt: schema.minecraftUnlinkCodesTable.expiresAt })
    .from(schema.minecraftUnlinkCodesTable)
    .where(eq(schema.minecraftUnlinkCodesTable.playerId, player.id))
    .limit(1);
  if (recent && recent.expiresAt - 14 * 60 * 1000 > Date.now()) {
    return error("A code was just sent. Check your email.", 429);
  }

  const code = generateSecureCode(6);
  const sent = await sendVerificationEmail(account.email, code, ctx.env);
  if (!sent.ok) return error(sent.message, 502);

  const codeHash = await hashVerificationCode(code, account.email, "minecraft_unlink", getSecret(ctx.env), player.id);
  await ctx.db.delete(schema.minecraftUnlinkCodesTable).where(eq(schema.minecraftUnlinkCodesTable.playerId, player.id));
  await ctx.db.insert(schema.minecraftUnlinkCodesTable).values({
    playerId: player.id,
    code: codeHash,
    expiresAt: Date.now() + EMAIL_CODE_TTL_MS,
  });
  return json({ ok: true });
});

route("POST", ["link", "unlink", "confirm"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;

  const code = String((ctx.body as any)?.code || "").trim();
  if (!code) return error("Enter the code from your email.", 400);

  const [account] = await ctx.db
    .select({ email: schema.playersTable.email })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, player.id))
    .limit(1);
  if (!account?.email) return error("Your account has no email.", 400);

  const [row] = await ctx.db
    .select()
    .from(schema.minecraftUnlinkCodesTable)
    .where(eq(schema.minecraftUnlinkCodesTable.playerId, player.id))
    .limit(1);
  if (!row) return error("Request a code first.", 404);
  if (row.attempts >= EMAIL_CODE_MAX_ATTEMPTS) return error("Too many wrong tries. Request a new code.", 429);
  if (row.expiresAt < Date.now()) return error("That code has expired. Request a new one.", 410);
  const expectedHash = await hashVerificationCode(code, account.email, "minecraft_unlink", getSecret(ctx.env), player.id);
  if (!constantTimeEqual(row.code, expectedHash)) {
    const nextAttempts = row.attempts + 1;
    await ctx.db
      .update(schema.minecraftUnlinkCodesTable)
      .set({ attempts: nextAttempts })
      .where(eq(schema.minecraftUnlinkCodesTable.playerId, player.id));
    if (nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      await ctx.db.delete(schema.minecraftUnlinkCodesTable).where(eq(schema.minecraftUnlinkCodesTable.playerId, player.id));
      return error("Too many wrong tries. Request a new code.", 429);
    }
    return error("That code is not right.", 400);
  }

  const link = await readLink(ctx, player.id);
  if (!link) return error("Your account is not linked.", 404);

  await ctx.db.delete(schema.minecraftLinksTable).where(eq(schema.minecraftLinksTable.playerId, player.id));
  await ctx.db.delete(schema.minecraftUnlinkCodesTable).where(eq(schema.minecraftUnlinkCodesTable.playerId, player.id));
  await ctx.db.insert(schema.minecraftUnlinkRequestsTable).values({
    uuid: link.uuid,
    reason: "player",
    requestedAt: Date.now(),
  });
  await writeAuditLog(ctx, "minecraft_unlinked", link.mcName, { uuid: link.uuid, playerId: player.id });
  return json({ ok: true });
});

// -----------------------------------------------------------------------
//  The Link section of the admin panel
// -----------------------------------------------------------------------

route("GET", ["admin", "links"], async (ctx) => {
  const staff = await requirePermission(ctx, "manage_players");
  if (staff instanceof Response) return staff;

  const search = (new URL(ctx.request.url).searchParams.get("q") || "").trim().toLowerCase();
  const rows = await ctx.db
    .select({
      playerId: schema.minecraftLinksTable.playerId,
      uuid: schema.minecraftLinksTable.uuid,
      mcName: schema.minecraftLinksTable.mcName,
      discordId: schema.minecraftLinksTable.discordId,
      discordName: schema.minecraftLinksTable.discordName,
      activeMute: schema.minecraftLinksTable.activeMute,
      activeBan: schema.minecraftLinksTable.activeBan,
      lastMuteAt: schema.minecraftLinksTable.lastMuteAt,
      lastBanAt: schema.minecraftLinksTable.lastBanAt,
      linkedAt: schema.minecraftLinksTable.linkedAt,
      updatedAt: schema.minecraftLinksTable.updatedAt,
      username: schema.playersTable.username,
      email: schema.playersTable.email,
    })
    .from(schema.minecraftLinksTable)
    .leftJoin(schema.playersTable, eq(schema.playersTable.id, schema.minecraftLinksTable.playerId))
    .orderBy(desc(schema.minecraftLinksTable.linkedAt))
    .limit(500);

  const filtered = search
    ? rows.filter((r) =>
        [r.mcName, r.username, r.email, r.discordName, r.uuid]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(search)),
      )
    : rows;
  return json(filtered);
});

route("DELETE", ["admin", "links", ":playerId"], async (ctx) => {
  const staff = await requirePermission(ctx, "manage_players");
  if (staff instanceof Response) return staff;

  const playerId = Number(ctx.pathParams.playerId);
  if (!Number.isFinite(playerId)) return error("Invalid player id", 400);

  const link = await readLink(ctx, playerId);
  if (!link) return error("That account is not linked.", 404);

  await ctx.db.delete(schema.minecraftLinksTable).where(eq(schema.minecraftLinksTable.playerId, playerId));
  await ctx.db.insert(schema.minecraftUnlinkRequestsTable).values({
    uuid: link.uuid,
    reason: "staff",
    requestedAt: Date.now(),
  });
  await writeAuditLog(ctx, "minecraft_unlinked_by_staff", link.mcName, { uuid: link.uuid, playerId });
  return json({ ok: true });
});

route("GET", ["admin", "link-settings"], async (ctx) => {
  const staff = await requirePermission(ctx, "manage_players");
  if (staff instanceof Response) return staff;
  return json(await readLinkSettings(ctx));
});

route("PUT", ["admin", "link-settings"], async (ctx) => {
  const owner = await requireOwnerOf(ctx);
  if (owner instanceof Response) return owner;

  const body = (ctx.body as any) || {};
  const current = await readLinkSettings(ctx);
  const bool = (key: keyof LinkSettings) =>
    typeof body[key] === "boolean" ? body[key] : (current[key] as boolean);
  // Clamped so a slip of the keyboard cannot lock applications for a decade.
  const days = (key: keyof LinkSettings) => {
    const n = Number(body[key]);
    if (!Number.isFinite(n) || n < 0) return current[key] as number;
    return Math.min(Math.round(n), 3650);
  };

  const next: LinkSettings = {
    requireLinkForAppeals: bool("requireLinkForAppeals"),
    requireActivePunishment: bool("requireActivePunishment"),
    requireLinkForApplications: bool("requireLinkForApplications"),
    staffMuteDays: days("staffMuteDays"),
    staffBanDays: days("staffBanDays"),
    mediaMuteDays: days("mediaMuteDays"),
    mediaBanDays: days("mediaBanDays"),
  };
  await ctx.db.update(schema.siteSettingsTable).set({ linkSettings: JSON.stringify(next) });
  await writeAuditLog(ctx, "link_settings_updated", "link", next);
  return json(next);
});



// CORS headers are resolved per-request via resolveCorsHeaders(request, env.CORS_ORIGINS)

const LOCAL_PUBLIC_CHAT_MESSAGES: Array<{
  id: number;
  author: string;
  authorAccountId?: number | null;
  authorAccountType?: string | null;
  role: string;
  text: string;
  replyTo?: string | null;
  reactions?: string | null;
  recipient?: string | null;
  pinned?: number;
  attachment?: string | null;
  edited?: number;
  createdAt: number;
}> = [];

function getLocalPublicChatMessages(query?: string): Array<any> {
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  const cutoff = Date.now() - SEVEN_DAYS_MS;
  const validMessages = LOCAL_PUBLIC_CHAT_MESSAGES.filter((message) => message.createdAt >= cutoff);
  LOCAL_PUBLIC_CHAT_MESSAGES.length = 0;
  LOCAL_PUBLIC_CHAT_MESSAGES.push(...validMessages);

  const normalized = query?.trim().toLowerCase();
  const filtered = normalized
    ? validMessages.filter((message) =>
        message.author.toLowerCase().includes(normalized)
        || message.role.toLowerCase().includes(normalized)
        || message.text.toLowerCase().includes(normalized)
      )
    : validMessages;
  return filtered.slice(-100).sort((a, b) => a.createdAt - b.createdAt);
}

export const onRequest: PagesFunction<Env> = async ({ request, env, params }) => {
  // Everything below is wrapped so that no failure can escape as an unhandled
  // exception. When one does, Cloudflare replaces the response with its own
  // "Worker threw exception" HTML page, which tells you nothing and floods the
  // caller's logs. The bot's own endpoint gets the real message back, because
  // it is the only caller that proves who it is; everyone else gets a generic
  // line, so a stack trace is never shown to the public.
  try {
  const corsHeaders = resolveCorsHeaders(request, env.CORS_ORIGINS);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const rawSegments = params.path === undefined
    ? []
    : Array.isArray(params.path)
      ? params.path
      : [params.path];
  const segments = rawSegments.map((s) => s.toLowerCase());
  const path = segments;

  let body: any = {};
  let rawBody = "";
  if (request.method !== "GET" && request.method !== "HEAD") {
    rawBody = await request.text();
    if (rawBody) {
      try { body = JSON.parse(rawBody); } catch { body = {}; }
    }
  }

  let matched: { route: Route; pathParams: Record<string, string> } | null = null;
  for (const r of routes) {
    if (r.method !== request.method) continue;
    const pathParams = match(path, r.pattern);
    if (pathParams) {
      matched = { route: r, pathParams };
      break;
    }
  }

  if (!matched) {
    return new Response(JSON.stringify({ error: "Not found", path: `/${segments.join("/")}`, method: request.method }), {
      status: 404,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }

  let db: Db | undefined;
  const isPublicChatRoute = matched.route.pattern.length === 1 && matched.route.pattern[0] === "public-chat";
  if (matched.route.needsDb !== false && !(isPublicChatRoute && !env.TURSO_DATABASE_URL)) {
    try {
      const ready = await ensureReady(env);
      db = ready.db;
    } catch (err) {
      console.error("DB init failed:", err);
      return new Response(JSON.stringify({ error: "Database unavailable" }), {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }
  }

  try {
    const result = await matched.route.handler({ request, env, params: path, pathParams: matched.pathParams, body, rawBody, db: db as Db });
    const headers = new Headers(result.headers);
    for (const [k, v] of Object.entries(corsHeaders)) {
      if (!headers.has(k)) headers.set(k, v);
    }
    return new Response(result.body, { status: result.status, headers });
  } catch (err) {
    console.error("Handler error:", err);
    return new Response(JSON.stringify({ error: "Server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
  } catch (fatal: any) {
    console.error("Unhandled failure:", fatal);
    const isBot = request.headers.get("x-bot-secret") && env.BOT_API_SECRET
      && request.headers.get("x-bot-secret") === env.BOT_API_SECRET;
    const detail = isBot
      ? { detail: String(fatal?.stack || fatal?.message || fatal).slice(0, 1500) }
      : {};
    return new Response(JSON.stringify({ error: "Server error", ...detail }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...CORS_HEADERS },
    });
  }
};
