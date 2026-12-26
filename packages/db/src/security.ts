import crypto from 'node:crypto';
import type { ClinicStaffRole, PlatformRole } from '@shifa/shared';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function getSessionSecret(): Buffer {
  const raw =
    process.env.SESSION_SECRET ||
    'shifa-cloud-dev-fallback-session-secret-change-in-production-64b';
  return crypto.createHash('sha256').update(raw).digest();
}

function getVaultEncryptionKey(): Buffer {
  const raw =
    process.env.VAULT_ENCRYPTION_KEY ||
    'shifa-cloud-dev-fallback-aes-256-gcm-vault-master-key-change-prod';
  return crypto.createHash('sha256').update(raw).digest();
}

// ============================================================================
// 1. MEMORY-HARD PASSWORD HASHING (Scrypt N=16384, r=8, p=1, 64-byte key)
// ============================================================================
export function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(32);
  const derived = crypto.scryptSync(plainPassword, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return `scrypt$16384$8$1$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifyPassword(plainPassword: string, storedHash: string): boolean {
  try {
    const parts = storedHash.split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const N = Number(parts[1]);
    const r = Number(parts[2]);
    const p = Number(parts[3]);
    const salt = Buffer.from(parts[4], 'hex');
    const expected = Buffer.from(parts[5], 'hex');
    const actual = crypto.scryptSync(plainPassword, salt, expected.length, { N, r, p });
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

// ============================================================================
// 2. AES-256-GCM AUTHENTICATED ENCRYPTION FOR VAULT & BYOK SECRETS
// ============================================================================
export function encryptVaultSecret(plaintext: string): string {
  const key = getVaultEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptVaultSecret(ciphertext: string): string {
  const parts = ciphertext.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('INVALID_VAULT_CIPHERTEXT');
  }
  const key = getVaultEncryptionKey();
  const iv = Buffer.from(parts[1], 'hex');
  const tag = Buffer.from(parts[2], 'hex');
  const encrypted = Buffer.from(parts[3], 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

// ============================================================================
// 3. RFC 6238 TOTP (GOOGLE / MICROSOFT AUTHENTICATOR COMPATIBLE)
// ============================================================================
export function encodeBase32(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function decodeBase32(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return encodeBase32(crypto.randomBytes(20));
}

export function buildOtpAuthUri(params: {
  secretBase32: string;
  accountLabel: string;
  issuer?: string;
}): string {
  const issuer = params.issuer || 'ShifaCloud-UltraVault';
  const label = encodeURIComponent(`${issuer}:${params.accountLabel}`);
  return `otpauth://totp/${label}?secret=${params.secretBase32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

export function computeTotpAtCounter(secretBase32: string, counter: number): string {
  const key = decodeBase32(secretBase32);
  const buf = Buffer.alloc(8);
  let tmp = counter;
  for (let i = 7; i >= 0; i--) {
    buf[i] = tmp & 0xff;
    tmp = Math.floor(tmp / 256);
  }
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, code: string, windowSteps = 2): boolean {
  const cleanCode = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;
  const currentCounter = Math.floor(Date.now() / 1000 / 30);
  for (let offset = -windowSteps; offset <= windowSteps; offset++) {
    const candidate = computeTotpAtCounter(secretBase32, currentCounter + offset);
    if (
      crypto.timingSafeEqual(Buffer.from(candidate, 'utf8'), Buffer.from(cleanCode, 'utf8'))
    ) {
      return true;
    }
  }
  return false;
}

// ============================================================================
// 4. ONE-TIME EMERGENCY RECOVERY CODES & DEVICE FINGERPRINTING
// ============================================================================
export function hashOneTimeToken(rawToken: string): string {
  const normalized = rawToken.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return crypto
    .createHmac('sha256', getVaultEncryptionKey())
    .update(`recovery:${normalized}`)
    .digest('hex');
}

export function generateRecoveryCodes(count = 8): {
  plainCodes: string[];
  codeHashes: string[];
} {
  const plainCodes: string[] = [];
  const codeHashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const chunkA = crypto.randomBytes(2).toString('hex').toUpperCase();
    const chunkB = crypto.randomBytes(2).toString('hex').toUpperCase();
    const chunkC = crypto.randomBytes(2).toString('hex').toUpperCase();
    const formatted = `${chunkA}-${chunkB}-${chunkC}`;
    plainCodes.push(formatted);
    codeHashes.push(hashOneTimeToken(formatted));
  }
  return { plainCodes, codeHashes };
}

export function computeDeviceFingerprint(userAgent: string, clientHint = ''): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(`devfp:${userAgent}|${clientHint}`)
    .digest('hex')
    .slice(0, 32);
}

// ============================================================================
// 5. SIGNED SESSION TOKENS & STEP-UP VERIFICATION TOKENS
// ============================================================================
export interface SessionPayload {
  sub: string;
  name: string;
  email: string;
  platformRole: PlatformRole;
  clinicId?: string;
  branchId?: string;
  clinicRole?: ClinicStaffRole;
  ghostClinicId?: string;
  deviceFp?: string;
  iat: number;
  exp: number;
}

export interface StepUpPayload {
  sub: 'SOVEREIGN_ULTRA_ADMIN';
  purpose: 'step_up_sovereign';
  deviceFp: string;
  exp: number;
}

function signJsonPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyJsonPayload<T extends { exp: number }>(token: string): T | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function signSessionToken(
  input: Omit<SessionPayload, 'iat' | 'exp'>,
  ttlSeconds = 60 * 60 * 8,
): string {
  const now = Date.now();
  return signJsonPayload({
    ...input,
    iat: now,
    exp: now + ttlSeconds * 1000,
  });
}

export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token) return null;
  return verifyJsonPayload<SessionPayload>(token);
}

export function signStepUpToken(deviceFp: string, ttlSeconds = 300): string {
  return signJsonPayload({
    sub: 'SOVEREIGN_ULTRA_ADMIN',
    purpose: 'step_up_sovereign',
    deviceFp,
    exp: Date.now() + ttlSeconds * 1000,
  } satisfies StepUpPayload);
}

export function verifyStepUpToken(token?: string | null, expectedDeviceFp?: string): boolean {
  if (!token) return false;
  const payload = verifyJsonPayload<StepUpPayload>(token);
  if (!payload || payload.sub !== 'SOVEREIGN_ULTRA_ADMIN' || payload.purpose !== 'step_up_sovereign') {
    return false;
  }
  if (expectedDeviceFp && payload.deviceFp !== expectedDeviceFp) {
    return false;
  }
  return true;
}

export function getStealthGateKey(): string {
  return process.env.ULTRA_ADMIN_STEALTH_KEY || 'sovereign-command-7x9k2m';
}

export function verifyStealthGateKey(candidate: string): boolean {
  const actual = getStealthGateKey();
  if (!candidate || candidate.length !== actual.length) return false;
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(actual));
}
