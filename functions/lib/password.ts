const encoder = new TextEncoder();
const LEGACY_PREFIX = "pbkdf2$";
const CHAINED_PREFIX = "pbkdf2c$";
const CHUNK_ITERATIONS = 100000;
const CHAIN_ROUNDS = 6; // 6 * 100,000 = 600,000 effective iterations (CF Workers caps a single PBKDF2 call at 100,000)
export const TARGET_ITERATIONS = CHUNK_ITERATIONS * CHAIN_ROUNDS;
export const MIN_PASSWORD_LENGTH = 12;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return new Uint8Array(0);
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.substr(i * 2, 2), 16);
  }
  return out;
}

function randomSalt(): Uint8Array<ArrayBuffer> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return salt;
}

function constantTimeBytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function derivePbkdf2(input: Uint8Array, salt: Uint8Array, iterations: number): Promise<Uint8Array<ArrayBuffer>> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    input as BufferSource,
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as BufferSource,
      iterations,
    },
    keyMaterial,
    256,
  );
  return new Uint8Array(bits);
}

async function deriveChained(password: string, salt: Uint8Array, rounds: number, chunkIterations: number): Promise<Uint8Array<ArrayBuffer>> {
  let state: Uint8Array<ArrayBuffer> = new Uint8Array(encoder.encode(password));
  for (let round = 0; round < rounds; round++) {
    const roundSalt = new Uint8Array(salt.length + 1);
    roundSalt.set(salt, 0);
    roundSalt[salt.length] = round;
    state = await derivePbkdf2(state, roundSalt, chunkIterations);
  }
  return state;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomSalt();
  const hash = await deriveChained(password, salt, CHAIN_ROUNDS, CHUNK_ITERATIONS);
  return `${CHAINED_PREFIX}${TARGET_ITERATIONS}$${CHAIN_ROUNDS}$${bytesToHex(salt)}$${bytesToHex(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored || typeof stored !== "string") return false;

  if (stored.startsWith(CHAINED_PREFIX)) {
    const parts = stored.split("$");
    if (parts.length !== 5) return false;
    const totalIters = parseInt(parts[1], 10);
    const rounds = parseInt(parts[2], 10);
    const salt = hexToBytes(parts[3]);
    const expected = hexToBytes(parts[4]);
    if (!Number.isFinite(totalIters) || !Number.isFinite(rounds) || rounds < 1 || rounds > 20 || salt.length === 0 || expected.length === 0) {
      return false;
    }
    const chunkIters = Math.floor(totalIters / rounds);
    if (chunkIters < 1 || chunkIters > 1000000) return false;
    const actual = await deriveChained(password, salt, rounds, chunkIters);
    return constantTimeBytesEqual(actual, expected);
  }

  if (stored.startsWith(LEGACY_PREFIX)) {
    const parts = stored.split("$");
    if (parts.length !== 4) return false;
    const iters = parseInt(parts[1] || "100000", 10);
    if (!Number.isFinite(iters) || iters < 1 || iters > 1000000) return false;
    const salt = hexToBytes(parts[2]);
    const expected = hexToBytes(parts[3]);
    if (salt.length === 0 || expected.length === 0) return false;
    const actual = await derivePbkdf2(encoder.encode(password), salt, iters);
    return constantTimeBytesEqual(actual, expected);
  }

  return false;
}

export function needsRehash(stored: string): boolean {
  if (!stored || typeof stored !== "string") return true;
  if (stored.startsWith(CHAINED_PREFIX)) {
    const parts = stored.split("$");
    const totalIters = parseInt(parts[1] || "0", 10);
    return !Number.isFinite(totalIters) || totalIters < TARGET_ITERATIONS;
  }
  return true;
}
