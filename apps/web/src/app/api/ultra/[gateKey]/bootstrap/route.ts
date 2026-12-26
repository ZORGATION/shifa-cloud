import { NextResponse } from 'next/server';
import {
  bootstrapSovereignUltraAdmin,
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
      bootstrapToken: string;
      username: string;
      email: string;
      displayName: string;
      password: string;
      totpSecretBase32: string;
      totpVerificationCode: string;
      deviceLabel?: string;
      allowedIps?: string[];
    };

    const { ipAddress, userAgent, deviceFingerprint } = await getRequestClientMeta();
    const { recoveryCodesPlain } = await bootstrapSovereignUltraAdmin({
      bootstrapToken: body.bootstrapToken,
      username: body.username,
      email: body.email,
      displayName: body.displayName,
      password: body.password,
      totpSecretBase32: body.totpSecretBase32,
      totpVerificationCode: body.totpVerificationCode,
      deviceFingerprint,
      deviceLabel: body.deviceLabel || 'Primary Sovereign Workstation',
      ipAddress,
      userAgent,
      allowedIps: body.allowedIps,
    });

    await issueSessionCookie(
      {
        sub: 'SOVEREIGN_ULTRA_ADMIN',
        name: body.displayName || 'Ultra Admin',
        email: body.email.trim().toLowerCase(),
        platformRole: 'ULTRA_ADMIN',
        deviceFp: deviceFingerprint,
      },
      60 * 60 * 6,
    );
    await issueStepUpCookie(deviceFingerprint, 300);

    return NextResponse.json({
      ok: true,
      recoveryCodesPlain,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'BOOTSTRAP_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
