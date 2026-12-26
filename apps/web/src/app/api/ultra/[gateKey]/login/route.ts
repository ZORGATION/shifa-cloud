import { NextResponse } from 'next/server';
import {
  authenticateSovereignUltraAdmin,
  verifyStealthGateKey,
} from '@shifa/db';
import {
  getRequestClientMeta,
  issueSessionCookie,
  issueStepUpCookie,
} from '@/lib/auth-server';

export async function POST(
  req: Request,
  context: { params: Promise<{ gateKey: string }> },
) {
  const { gateKey } = await context.params;
  if (!verifyStealthGateKey(gateKey)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }

  try {
    const body = (await req.json()) as {
      identifier: string;
      password: string;
      mfaCode: string;
      deviceLabel?: string;
    };

    const { ipAddress, userAgent, deviceFingerprint } = await getRequestClientMeta();
    const { ultra, usedRecoveryCode } = await authenticateSovereignUltraAdmin({
      identifier: body.identifier,
      password: body.password,
      mfaCode: body.mfaCode,
      deviceFingerprint,
      deviceLabel: body.deviceLabel,
      ipAddress,
      userAgent,
    });

    await issueSessionCookie(
      {
        sub: 'SOVEREIGN_ULTRA_ADMIN',
        name: ultra.displayName,
        email: ultra.email,
        platformRole: 'ULTRA_ADMIN',
        deviceFp: deviceFingerprint,
      },
      60 * 60 * 6,
    );
    await issueStepUpCookie(deviceFingerprint, 300);

    return NextResponse.json({
      ok: true,
      usedRecoveryCode,
      displayName: ultra.displayName,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AUTH_FAILED';
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}
