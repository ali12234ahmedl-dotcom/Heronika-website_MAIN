import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  MIN_PASSWORD_LENGTH,
  TARGET_ITERATIONS,
  hashPassword,
  needsRehash,
  verifyPassword,
} from "../functions/lib/password.ts";
import {
  ADMIN_TOKEN_TTL_SEC,
  PLAYER_TOKEN_TTL_SEC,
  signToken,
  verifyToken,
} from "../functions/lib/jwt.ts";
import {
  constantTimeEqual,
  formatCents,
  generateSecureCode,
  hasAnyStaffPrivilege,
  hasStaffRole,
  hashVerificationCode,
  isAllowedLogoMime,
  parsePriceToCents,
  pickPublicSettings,
  resolveCorsHeaders,
  sanitizeAttachmentUrl,
  validateLogoFetchUrl,
} from "../functions/lib/security.ts";

const TEST_SECRET = "test-secret-key-for-security-regressions-123456";

test("password hashing uses 600k effective chained PBKDF2 and verifies legacy hashes", async () => {
  assert.equal(MIN_PASSWORD_LENGTH, 12);
  assert.equal(TARGET_ITERATIONS, 600000);

  const hash = await hashPassword("correct-horse-battery-staple");
  assert.match(hash, /^pbkdf2c\$600000\$6\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
  assert.equal(await verifyPassword("correct-horse-battery-staple", hash), true);
  assert.equal(await verifyPassword("wrong-password-attempt", hash), false);
  assert.equal(needsRehash(hash), false);

  // Build a legacy 100k pbkdf2$ hash and confirm migration-compatible verification
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMat = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode("legacy-password-1234"),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 100000 },
    keyMat,
    256,
  );
  const toHex = (arr: Uint8Array) => Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
  const legacyHash = `pbkdf2$100000$${toHex(salt)}$${toHex(new Uint8Array(bits))}`;
  assert.equal(await verifyPassword("legacy-password-1234", legacyHash), true);
  assert.equal(await verifyPassword("wrong-legacy-password", legacyHash), false);
  assert.equal(needsRehash(legacyHash), true);
});

test("JWT enforces HS256, token types, and shortened TTLs", async () => {
  assert.equal(ADMIN_TOKEN_TTL_SEC, 12 * 60 * 60);
  assert.equal(PLAYER_TOKEN_TTL_SEC, 7 * 24 * 60 * 60);

  const playerToken = await signToken(
    { id: 10, username: "steve", role: "player", type: "player", tv: 2 },
    TEST_SECRET,
    PLAYER_TOKEN_TTL_SEC,
  );
  const playerPayload = await verifyToken(playerToken, TEST_SECRET);
  assert.ok(playerPayload);
  assert.equal(playerPayload.type, "player");
  assert.equal(playerPayload.tv, 2);

  // Reject wrong secret
  assert.equal(await verifyToken(playerToken, "different-secret-key-000000000"), null);

  // Reject alg: none token forgery
  const fakeHeader = btoa(JSON.stringify({ alg: "none", typ: "JWT" })).replace(/=+$/g, "");
  const fakeBody = btoa(JSON.stringify({ id: 1, username: "admin", role: "owner", type: "admin", exp: Math.floor(Date.now() / 1000) + 3600 })).replace(/=+$/g, "");
  assert.equal(await verifyToken(`${fakeHeader}.${fakeBody}.`, TEST_SECRET), null);

  // Reject expired token
  const expired = await signToken({ id: 1, username: "admin", role: "owner", type: "admin" }, TEST_SECRET, -10);
  assert.equal(await verifyToken(expired, TEST_SECRET), null);
});

test("pickPublicSettings never leaks Discord webhook, bot token, or internal IDs", () => {
  const row = {
    serverName: "Heronika",
    serverIp: "play.heronika.net",
    discordUrl: "https://discord.gg/heronika",
    discordWebhookUrl: "https://discord.com/api/webhooks/123/secret",
    discordBotToken: "MTEz.secret.bot.token",
    discordGuildId: "1234567890",
    discordChannelId: "0987654321",
    discordStaffRoleId: "1122334455",
    linkSettings: '{"internal":true}',
    primaryColor: "265 84% 58%",
    secondaryColor: "45 97% 54%",
  };
  const pub = pickPublicSettings(row, {});
  assert.equal(pub.serverName, "Heronika");
  assert.equal("discordWebhookUrl" in pub, false);
  assert.equal("discordBotToken" in pub, false);
  assert.equal("discordGuildId" in pub, false);
  assert.equal("discordChannelId" in pub, false);
  assert.equal("discordStaffRoleId" in pub, false);
  assert.equal("linkSettings" in pub, false);
  assert.equal(JSON.stringify(pub).includes("secret"), false);
});

test("email verification codes are crypto-random and bound to purpose + email + accountId", async () => {
  const code = generateSecureCode(6);
  assert.match(code, /^\d{6}$/);

  const registerHash = await hashVerificationCode(code, "a@example.com", "register", TEST_SECRET, null);
  const resetHash = await hashVerificationCode(code, "a@example.com", "reset", TEST_SECRET, 42);
  const wrongAccountHash = await hashVerificationCode(code, "a@example.com", "reset", TEST_SECRET, 99);
  const wrongEmailHash = await hashVerificationCode(code, "b@example.com", "reset", TEST_SECRET, 42);

  assert.equal(constantTimeEqual(registerHash, resetHash), false);
  assert.equal(constantTimeEqual(resetHash, wrongAccountHash), false);
  assert.equal(constantTimeEqual(resetHash, wrongEmailHash), false);
  assert.equal(constantTimeEqual(resetHash, await hashVerificationCode(code, "A@EXAMPLE.COM", "reset", TEST_SECRET, 42)), true);
  assert.equal(registerHash.includes(code), false);
});

test("chat attachment sanitizer strips SVG and unsafe data URLs", () => {
  assert.equal(sanitizeAttachmentUrl("data:image/svg+xml;base64,PHN2Zz48c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+PC9zdmc+"), null);
  assert.equal(sanitizeAttachmentUrl("data:image/svg+xml,<svg onload=alert(1)>"), null);
  assert.equal(sanitizeAttachmentUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(sanitizeAttachmentUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeAttachmentUrl("data:image/png;base64,iVBORw0KGgo="), "data:image/png;base64,iVBORw0KGgo=");
  assert.equal(sanitizeAttachmentUrl("https://cdn.discordapp.com/attachments/1/2/pic.png"), "https://cdn.discordapp.com/attachments/1/2/pic.png");
});

test("logo URL validation and MIME allowlist block SSRF and non-images", () => {
  const origin = "https://heronika.net";
  assert.ok(validateLogoFetchUrl("/images/logo.png", origin));
  assert.ok(validateLogoFetchUrl("https://cdn.discordapp.com/icons/1/a.png", origin));
  assert.equal(validateLogoFetchUrl("http://127.0.0.1/admin", origin), null);
  assert.equal(validateLogoFetchUrl("http://169.254.169.254/latest/meta-data/", origin), null);
  assert.equal(validateLogoFetchUrl("https://10.0.0.1/secret.png", origin), null);
  assert.equal(validateLogoFetchUrl("https://192.168.1.5/logo.png", origin), null);
  assert.equal(validateLogoFetchUrl("https://evil.example/logo.png", origin), null);
  assert.equal(validateLogoFetchUrl("http://cdn.discordapp.com/icons/1/a.png", origin), null);

  assert.equal(isAllowedLogoMime("image/png"), true);
  assert.equal(isAllowedLogoMime("image/webp; charset=utf-8"), true);
  assert.equal(isAllowedLogoMime("image/svg+xml"), false);
  assert.equal(isAllowedLogoMime("text/html"), false);
});

test("CORS restricts origins instead of returning wildcard *", () => {
  const allowedReq = new Request("https://heronika.net/api/settings", {
    headers: { Origin: "https://heronika.net" },
  });
  const allowed = resolveCorsHeaders(allowedReq);
  assert.equal(allowed["Access-Control-Allow-Origin"], "https://heronika.net");
  assert.notEqual(allowed["Access-Control-Allow-Origin"], "*");

  const evilReq = new Request("https://heronika.net/api/settings", {
    headers: { Origin: "https://evil.example" },
  });
  const evil = resolveCorsHeaders(evilReq);
  assert.equal(evil["Access-Control-Allow-Origin"], undefined);
});

test("role helpers and price helpers behave strictly", () => {
  assert.equal(hasStaffRole("player"), false);
  assert.equal(hasStaffRole("vip,player"), false);
  assert.equal(hasStaffRole("admin"), true);
  assert.equal(hasStaffRole("player,developer"), true);
  assert.equal(hasAnyStaffPrivilege("player", {}), false);
  assert.equal(hasAnyStaffPrivilege("player", { manage_rules: true }), true);
  assert.equal(hasAnyStaffPrivilege("player", { manage_rules: false }), false);

  assert.equal(parsePriceToCents("10"), 1000);
  assert.equal(parsePriceToCents("$12.50"), 1250);
  assert.equal(parsePriceToCents("1,000"), 100000);
  assert.equal(formatCents(1000), "10");
  assert.equal(formatCents(1250), "12.50");
});

test("source regression guards across Cloudflare Worker and Express API", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const cfApi = fs.readFileSync(path.join(root, "functions/api/[[path]].ts"), "utf8");
  const expressAuth = fs.readFileSync(path.join(root, "api-server/src/middlewares/auth.ts"), "utf8");
  const expressAuthRoute = fs.readFileSync(path.join(root, "api-server/src/routes/auth.ts"), "utf8");
  const expressChat = fs.readFileSync(path.join(root, "api-server/src/routes/publicChat.ts"), "utf8");

  // 1. Player tokens rejected on admin guard in both runtimes
  assert.match(cfApi, /payload\.type === "player" \|\| payload\.type !== "admin"/);
  assert.match(expressAuth, /payload\.type === "player" \|\| payload\.type !== "admin"/);

  // 2. No hardcoded secrets or bootstrap backdoors
  assert.equal(expressAuthRoute.includes("B7nQ2cR4xV9mK3pL6tW8zF1jH5sD7uG0"), false);
  assert.equal(expressChat.includes("nexcore-admin-secret-2025"), false);

  // 3. No wildcard CORS in Cloudflare API
  assert.equal(cfApi.includes('"Access-Control-Allow-Origin": "*"'), false);

  // 4. No Math.random for verification codes
  assert.equal(cfApi.includes("Math.random() * 900000"), false);
  assert.equal(fs.readFileSync(path.join(root, "api-server/src/routes/players.ts"), "utf8").includes("Math.random() * 900000"), false);

  // 5. No ?viewer= DM spoofing
  assert.equal(cfApi.includes('url.searchParams.get("viewer")'), false);

  // 6. No adminNotes / reviewNote in public check responses
  assert.equal(cfApi.includes("reviewNote:"), false);
  assert.equal(fs.readFileSync(path.join(root, "api-server/src/routes/banAppeals.ts"), "utf8").includes("reviewNote:"), false);
  assert.equal(fs.readFileSync(path.join(root, "api-server/src/routes/staffApplications.ts"), "utf8").includes("reviewNote:"), false);
  assert.equal(fs.readFileSync(path.join(root, "api-server/src/routes/builderApplications.ts"), "utf8").includes("reviewNote:"), false);
  assert.equal(fs.readFileSync(path.join(root, "api-server/src/routes/developerApplications.ts"), "utf8").includes("reviewNote:"), false);
});
