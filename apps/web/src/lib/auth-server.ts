import { cookies, headers } from 'next/headers';
import {
  computeDeviceFingerprint,
  readState,
  signSessionToken,
  signStepUpToken,
  verifySessionToken,
  verifyStepUpToken,
  type SessionPayload,
} from '@shifa/db';

export const SESSION_COOKIE_NAME = 'shifa_session_v1';
export const STEP_UP_COOKIE_NAME = 'shifa_ultra_stepup_v1';

export async function getRequestClientMeta() {
  const h = await headers();
  const forwarded = h.get('x-forwarded-for');
  const ipAddress = forwarded ? forwarded.split(',')[0].trim() : h.get('x-real-ip') || '127.0.0.1';
  const userAgent = h.get('user-agent') || 'Unknown-Agent';
  const deviceFingerprint = computeDeviceFingerprint(userAgent);
  return { ipAddress, userAgent, deviceFingerprint };
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(raw);
  if (!payload) return null;

  // Check sovereign instant Session Nuke revocations!
  const state = await readState();
  const globalRevoke = state.sessionRevocations['GLOBAL'] || 0;
  const userRevoke = state.sessionRevocations[`user:${payload.sub}`] || 0;
  const clinicRevoke = payload.clinicId
    ? state.sessionRevocations[`clinic:${payload.clinicId}`] || 0
    : 0;
  const maxRevoke = Math.max(globalRevoke, userRevoke, clinicRevoke);

  // Ultra Admin cannot be nuked by clinic revocations; only explicit user:SOVEREIGN_ULTRA_ADMIN rotation
  if (payload.platformRole === 'ULTRA_ADMIN') {
    if (userRevoke > payload.iat) return null;
    if (payload.deviceFp) {
      const { deviceFingerprint } = await getRequestClientMeta();
      if (payload.deviceFp !== deviceFingerprint) return null;
    }
    return payload;
  }

  if (maxRevoke > payload.iat) return null;
  return payload;
}

export async function requireUltraAdminSession(): Promise<SessionPayload> {
  const session = await getCurrentSession();
  if (!session || session.platformRole !== 'ULTRA_ADMIN' || session.sub !== 'SOVEREIGN_ULTRA_ADMIN') {
    throw new Error('UNAUTHORIZED_ULTRA_ADMIN');
  }
  return session;
}

export async function hasValidUltraStepUp(): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(STEP_UP_COOKIE_NAME)?.value;
  const { deviceFingerprint } = await getRequestClientMeta();
  return verifyStepUpToken(raw, deviceFingerprint);
}

export async function issueSessionCookie(
  payload: Omit<SessionPayload, 'iat' | 'exp'>,
  ttlSeconds = 60 * 60 * 8,
) {
  const token = signSessionToken(payload, ttlSeconds);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: ttlSeconds,
  });
}

export async function issueStepUpCookie(deviceFingerprint: string, ttlSeconds = 300) {
  const token = signStepUpToken(deviceFingerprint, ttlSeconds);
  const cookieStore = await cookies();
  cookieStore.set(STEP_UP_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: ttlSeconds,
  });
}

export async function clearSessionCookies() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(STEP_UP_COOKIE_NAME);
}
