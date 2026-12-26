import { NextResponse } from 'next/server';
import { appendAuditLog, readState, verifyPassword } from '@shifa/db';
import { getRequestClientMeta, issueSessionCookie } from '@/lib/auth-server';

export async function POST(req: Request) {
  try {
    const { email, password } = (await req.json()) as {
      email: string;
      password: string;
    };
    const state = await readState();
    if (state.globalFlags.maintenanceMode) {
      return NextResponse.json(
        { error: 'المنصة في وضع الصيانة المؤقت بأمر إدارة النظام.' },
        { status: 503 },
      );
    }

    const normalizedEmail = (email || '').trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || !user.isActive || !verifyPassword(password || '', user.passwordHash)) {
      return NextResponse.json(
        { error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' },
        { status: 401 },
      );
    }

    const membership = state.memberships.find((m) => m.userId === user.id && m.isActive);
    const { ipAddress, deviceFingerprint } = await getRequestClientMeta();

    await issueSessionCookie({
      sub: user.id,
      name: user.nameAr,
      email: user.email,
      platformRole: user.platformRole,
      clinicId: membership?.clinicId,
      branchId: membership?.branchId,
      clinicRole: membership?.role,
      deviceFp: deviceFingerprint,
    });

    await appendAuditLog({
      clinicId: membership?.clinicId,
      actorId: user.id,
      actorName: user.nameAr,
      actorRole: membership?.role || user.platformRole,
      action: 'CLINIC_USER_LOGIN',
      entityType: 'user',
      entityId: user.id,
      details: `تسجيل دخول ناجح للمستخدم (${user.email}).`,
      ipAddress,
    });

    return NextResponse.json({
      ok: true,
      redirectTo: user.platformRole === 'SUB_ADMIN' ? '/sub-admin' : '/clinic',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'LOGIN_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
