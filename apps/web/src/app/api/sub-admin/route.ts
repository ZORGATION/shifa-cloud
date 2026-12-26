import { NextResponse } from 'next/server';
import { computeEffectiveClinicStatus, readState, writeState } from '@shifa/db';
import { getCurrentSession } from '@/lib/auth-server';

export async function GET() {
  const session = await getCurrentSession();
  if (
    !session ||
    (session.platformRole !== 'SUB_ADMIN' && session.platformRole !== 'ULTRA_ADMIN')
  ) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const state = await readState();
  return NextResponse.json({
    session,
    clinics: state.clinics.map((c) => ({
      id: c.id,
      nameAr: c.nameAr,
      slug: c.slug,
      phone: c.phone,
      effectiveStatus: computeEffectiveClinicStatus(c),
    })),
    pendingPayments: state.subscriptionPayments.filter((p) => p.status === 'pending'),
  });
}

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (
    !session ||
    (session.platformRole !== 'SUB_ADMIN' && session.platformRole !== 'ULTRA_ADMIN')
  ) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  const { paymentId, decision } = (await req.json()) as {
    paymentId: string;
    decision: 'approved' | 'rejected';
  };
  await writeState((s) => {
    const pay = s.subscriptionPayments.find((x) => x.id === paymentId);
    if (!pay) return;
    pay.status = decision;
    pay.reviewedAt = new Date().toISOString();
    if (decision === 'approved') {
      const clinic = s.clinics.find((c) => c.id === pay.clinicId);
      if (clinic) {
        clinic.subscriptionStatus = 'active';
        const now = Date.now();
        clinic.subscriptionEndsAt = new Date(now + 30 * 86400_000).toISOString();
        clinic.graceEndsAt = new Date(now + 44 * 86400_000).toISOString();
      }
    }
  });
  return NextResponse.json({ ok: true });
}
