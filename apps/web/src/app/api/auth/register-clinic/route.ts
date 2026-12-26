import { NextResponse } from 'next/server';
import { appendAuditLog, hashPassword, readState, uid, writeState } from '@shifa/db';
import type { CurrencyCode, MedicalSpecialty } from '@shifa/shared';
import { getRequestClientMeta, issueSessionCookie } from '@/lib/auth-server';

export async function POST(req: Request) {
  try {
    const state = await readState();
    if (!state.globalFlags.registrationsOpen) {
      return NextResponse.json(
        { error: 'التسجيل الجديد مغلق مؤقتاً من إدارة المنصة.' },
        { status: 403 },
      );
    }

    const body = (await req.json()) as {
      doctorNameAr: string;
      doctorNameEn?: string;
      email: string;
      phone: string;
      password: string;
      clinicNameAr: string;
      clinicSlug: string;
      specialty: MedicalSpecialty;
      currency: CurrencyCode;
      countryCode: string;
      branchAddress: string;
      consultationFee: number;
      planId?: string;
    };

    const email = (body.email || '').trim().toLowerCase();
    const rawSlug = (body.clinicSlug || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    if (!email || !body.password || body.password.length < 8 || !rawSlug || !body.clinicNameAr) {
      return NextResponse.json(
        { error: 'يرجى استكمال جميع الحقول وكلمة مرور من 8 أحرف على الأقل ورابط عيادة صالح.' },
        { status: 400 },
      );
    }

    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return NextResponse.json({ error: 'البريد الإلكتروني مسجل بالفعل.' }, { status: 409 });
    }
    if (state.clinics.some((c) => c.slug === rawSlug)) {
      return NextResponse.json(
        { error: 'رابط العيادة المختصر محجوز لطبيب آخر، اختر اسماً آخر.' },
        { status: 409 },
      );
    }

    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + 14 * 86400_000).toISOString();
    const graceEndsAt = new Date(now.getTime() + 21 * 86400_000).toISOString();

    const clinicId = uid('clinic');
    const branchId = uid('branch');
    const userId = uid('usr');

    await writeState((s) => {
      s.clinics.push({
        id: clinicId,
        slug: rawSlug,
        nameAr: body.clinicNameAr.trim(),
        nameEn: body.doctorNameEn?.trim() || body.clinicNameAr.trim(),
        specialty: body.specialty || 'general',
        countryCode: body.countryCode || '+20',
        currency: body.currency || 'EGP',
        phone: body.phone.trim(),
        planId: body.planId || 'plan_pro',
        subscriptionStatus: 'trial',
        trialEndsAt,
        subscriptionEndsAt: trialEndsAt,
        graceEndsAt,
        bookingMode: 'hybrid',
        consultationFee: Number(body.consultationFee || 400),
        followupFee: Math.round(Number(body.consultationFee || 400) * 0.35),
        freeFollowupDays: 14,
        aiUsedThisMonth: 0,
        customFields: [],
        printTemplate: {
          paperSize: 'A5',
          prePrintedPaperMode: false,
          marginTopMm: 14,
          marginBottomMm: 14,
          marginLeftMm: 12,
          marginRightMm: 12,
          headerTitleAr: body.doctorNameAr.trim(),
          headerTitleEn: body.doctorNameEn?.trim() || body.doctorNameAr.trim(),
          headerSubtitleAr: body.clinicNameAr.trim(),
          footerAddressAr: body.branchAddress || 'الفرع الرئيسي',
          footerPhones: body.phone.trim(),
          accentColor: '#0f766e',
          showQrCode: true,
          showNextFollowup: true,
        },
        createdAt: now.toISOString(),
      });

      s.branches.push({
        id: branchId,
        clinicId,
        nameAr: 'الفرع الرئيسي',
        nameEn: 'Main Branch',
        address: body.branchAddress || 'الفرع الرئيسي',
        phone: body.phone.trim(),
        workingHours: 'يومياً (5 م - 10 م)',
        isMain: true,
      });

      s.users.push({
        id: userId,
        email,
        phone: body.phone.trim(),
        nameAr: body.doctorNameAr.trim(),
        nameEn: body.doctorNameEn?.trim() || body.doctorNameAr.trim(),
        passwordHash: hashPassword(body.password),
        platformRole: 'USER',
        isActive: true,
        createdAt: now.toISOString(),
      });

      s.memberships.push({
        id: uid('mem'),
        clinicId,
        userId,
        branchId,
        role: 'owner_doctor',
        titleAr: 'الطبيب المؤسس ومدير العيادة',
        commissionPercent: 100,
        isActive: true,
      });

      s.shifts.push({
        id: uid('shf'),
        clinicId,
        branchId,
        openedByUserName: body.doctorNameAr.trim(),
        openedAt: now.toISOString(),
        openingBalance: 0,
        cashTotal: 0,
        cardTotal: 0,
        instapayTotal: 0,
        walletTotal: 0,
        expensesTotal: 0,
        status: 'open',
      });
    });

    const { ipAddress, deviceFingerprint } = await getRequestClientMeta();
    await issueSessionCookie({
      sub: userId,
      name: body.doctorNameAr.trim(),
      email,
      platformRole: 'USER',
      clinicId,
      branchId,
      clinicRole: 'owner_doctor',
      deviceFp: deviceFingerprint,
    });

    await appendAuditLog({
      clinicId,
      actorId: userId,
      actorName: body.doctorNameAr.trim(),
      actorRole: 'owner_doctor',
      action: 'CLINIC_REGISTERED_TRIAL',
      entityType: 'clinic',
      entityId: clinicId,
      details: `تسجيل عيادة جديدة (${body.clinicNameAr}) مع تجربة مجانية 14 يوماً.`,
      ipAddress,
    });

    return NextResponse.json({ ok: true, redirectTo: '/clinic' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'REGISTRATION_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
