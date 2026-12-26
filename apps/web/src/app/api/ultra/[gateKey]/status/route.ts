import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import {
  buildOtpAuthUri,
  generateTotpSecret,
  getOrCreateBootstrapToken,
  getUltraVaultPublicStatus,
  verifyStealthGateKey,
} from '@shifa/db';
import { getCurrentSession, getRequestClientMeta, hasValidUltraStepUp } from '@/lib/auth-server';

export async function GET(
  _req: Request,
  context: { params: Promise<{ gateKey: string }> },
) {
  const { gateKey } = await context.params;
  if (!verifyStealthGateKey(gateKey)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }

  const status = await getUltraVaultPublicStatus();
  const session = await getCurrentSession();
  const isAuthenticatedUltra =
    session?.platformRole === 'ULTRA_ADMIN' && session.sub === 'SOVEREIGN_ULTRA_ADMIN';
  const stepUpActive = isAuthenticatedUltra ? await hasValidUltraStepUp() : false;
  const { ipAddress } = await getRequestClientMeta();
  const isLocalhost =
    ipAddress === '127.0.0.1' || ipAddress === '::1' || ipAddress === '::ffff:127.0.0.1';

  let setupProvisioning: {
    totpSecretBase32: string;
    otpAuthUri: string;
    qrDataUrl: string;
    localBootstrapToken?: string;
  } | null = null;

  if (!status.isBootstrapped) {
    const totpSecretBase32 = generateTotpSecret();
    const otpAuthUri = buildOtpAuthUri({
      secretBase32: totpSecretBase32,
      accountLabel: 'UltraAdmin@ShifaCloud',
    });
    const qrDataUrl = await QRCode.toDataURL(otpAuthUri, {
      margin: 1,
      width: 220,
    });
    setupProvisioning = {
      totpSecretBase32,
      otpAuthUri,
      qrDataUrl,
      // On localhost dev machine only, surface the generated file token so local owner setup is seamless
      localBootstrapToken: isLocalhost ? getOrCreateBootstrapToken() : undefined,
    };
  }

  return NextResponse.json({
    ...status,
    isAuthenticatedUltra,
    stepUpActive,
    clientIp: ipAddress,
    setupProvisioning,
  });
}
