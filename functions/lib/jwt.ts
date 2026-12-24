const encoder = new TextEncoder();

export const ADMIN_TOKEN_TTL_SEC = 12 * 60 * 60; // 12 hours (shortened from 7d)
export const PLAYER_TOKEN_TTL_SEC = 7 * 24 * 60 * 60; // 7 days (shortened from 30d)

function base64url(input: Uint8Array | string): string {
  const bytes = typeof input === "string" ? encoder.encode(input) : input;
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64urlDecode(str: string): Uint8Array<ArrayBuffer> {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function getKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export interface TokenPayload {
  id: number;
  username: string;
  role: string;
  type?: "admin" | "player";
  isPlayer?: boolean;
  tv?: number;
  [key: string]: unknown;
}

export async function signToken(
  payload: TokenPayload,
  secret: string,
  expiresInSec = ADMIN_TOKEN_TTL_SEC,
): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSec };
  const data = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(body))}`;
  const key = await getKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return `${data}.${base64url(new Uint8Array(sig))}`;
}

export async function verifyToken(token: string, secret: string): Promise<TokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  let header: { alg?: string; typ?: string };
  try {
    header = JSON.parse(new TextDecoder().decode(base64urlDecode(h))) as { alg?: string; typ?: string };
  } catch {
    return null;
  }
  if (header.alg !== "HS256") return null;

  const data = `${h}.${p}`;
  const key = await getKey(secret);
  let valid: boolean;
  try {
    valid = await crypto.subtle.verify("HMAC", key, base64urlDecode(s), encoder.encode(data));
  } catch {
    return null;
  }
  if (!valid) return null;
  let body: TokenPayload;
  try {
    body = JSON.parse(new TextDecoder().decode(base64urlDecode(p))) as TokenPayload;
  } catch {
    return null;
  }
  const now = Math.floor(Date.now() / 1000);
  if (typeof body.exp !== "number" || body.exp < now) return null;
  return body;
}
