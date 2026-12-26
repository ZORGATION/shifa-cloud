import { NextResponse } from 'next/server';
import { getStealthGateKey } from '@shifa/db';
import {
  clearSessionCookies,
  getCurrentSession,
  getRequestClientMeta,
  issueSessionCookie,
} from '@/lib/auth-server';

export async function POST(req: Request) {
  const url = new URL(req.url);
  const exitGhostOnly = url.searchParams.get('exitGhost') === '1';
  const session = await getCurrentSession();

  if (exitGhostOnly && session?.platformRole === 'ULTRA_ADMIN') {
    const { deviceFingerprint } = await getRequestClientMeta();
    await issueSessionCookie(
      {
        sub: 'SOVEREIGN_ULTRA_ADMIN',
        name: session.name.replace(' (وضع السيادة الاستقصائي)', ''),
        email: session.email,
        platformRole: 'ULTRA_ADMIN',
        deviceFp: deviceFingerprint,
      },
      60 * 60 * 6,
    );
    return NextResponse.json({
      ok: true,
      redirectTo: `/vault/${getStealthGateKey()}`,
    });
  }

  await clearSessionCookies();
  return NextResponse.json({ ok: true, redirectTo: '/login' });
}
