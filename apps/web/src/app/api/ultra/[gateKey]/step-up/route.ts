import { NextResponse } from 'next/server';
import { verifyStealthGateKey, verifyUltraStepUpMfa } from '@shifa/db';
import {
  getRequestClientMeta,
  issueStepUpCookie,
  requireUltraAdminSession,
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
    await requireUltraAdminSession();
    const { mfaCode } = (await req.json()) as { mfaCode: string };
    const { ipAddress, deviceFingerprint } = await getRequestClientMeta();
    const ok = await verifyUltraStepUpMfa(mfaCode, ipAddress);
    if (!ok) {
      return NextResponse.json({ error: 'INVALID_STEP_UP_CODE' }, { status: 401 });
    }
    await issueStepUpCookie(deviceFingerprint, 300);
    return NextResponse.json({ ok: true, validForSeconds: 300 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNAUTHORIZED';
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}
