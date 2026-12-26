import { NextResponse } from 'next/server';
import {
  appendAuditLog,
  computeEffectiveClinicStatus,
  encryptVaultSecret,
  generateRecoveryCodes,
  hashPassword,
  isTiDBConfigured,
  logSecurityEvent,
  readState,
  uid,
  verifyPassword,
  verifyStealthGateKey,
  writeState,
} from '@shifa/db';
import {
  DRUGS_CATALOG,
  SPECIALTY_CATALOG,
  type ClinicStaffRole,
  type CurrencyCode,
  type MedicalSpecialty,
  type QueueStatus,
} from '@shifa/shared';
import {
  getRequestClientMeta,
  hasValidUltraStepUp,
  issueSessionCookie,
  requireUltraAdminSession,
} from '@/lib/auth-server';

export async function GET(
  req: Request,
  context: { params: Promise<{ gateKey: string }> },
) {
  const { gateKey } = await context.params;
  if (!verifyStealthGateKey(gateKey)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }

  try {
    const session = await requireUltraAdminSession();
    const stepUpActive = await hasValidUltraStepUp();
    const state = await readState();
    const url = new URL(req.url);

    // 1-Click Master Platform Raw Backup Download (excluding Ultra Admin raw secrets)
    if (url.searchParams.get('downloadBackup') === '1') {
      const safeExport = {
        ...state,
        exportedBy: session.email,
        exportedAt: new Date().toISOString(),
        ultraAdmin: state.ultraAdmin
          ? {
              id: state.ultraAdmin.id,
              email: state.ultraAdmin.email,
              bootstrappedAt: state.ultraAdmin.bootstrappedAt,
            }
          : null,
      };
      return new NextResponse(JSON.stringify(safeExport, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="shifa-cloud-master-platform-backup-${new Date().toISOString().slice(0, 10)}.json"`,
        },
      });
    }

    const clinicsMap = new Map(state.clinics.map((c) => [c.id, c]));

    const clinicsWithMetrics = state.clinics.map((c) => {
      const plan = state.plans.find((p) => p.id === c.planId);
      const patientsCount = state.patients.filter((p) => p.clinicId === c.id).length;
      const encountersCount = state.encounters.filter((e) => e.clinicId === c.id).length;
      const prescriptionsCount = state.prescriptions.filter((r) => r.clinicId === c.id).length;
      const branchesCount = state.branches.filter((b) => b.clinicId === c.id).length;
      const staffCount = state.memberships.filter((m) => m.clinicId === c.id).length;
      const clinicRevenue = state.invoices
        .filter((iv) => iv.clinicId === c.id)
        .reduce((s, iv) => s + (iv.paidAmount || 0), 0);
      const unresolvedAlertsCount = state.alerts.filter(
        (a) => a.clinicId === c.id && !a.isResolved,
      ).length;
      return {
        ...c,
        geminiByokConfigured: Boolean(c.geminiByokEncrypted),
        whatsappConfigured: Boolean(c.whatsappWebhookUrl),
        effectiveStatus: computeEffectiveClinicStatus(c),
        planNameAr: plan?.nameAr || c.planId,
        monthlyAiQuota: c.aiCustomQuotaOverride ?? plan?.monthlyAiQuota ?? 100,
        patientsCount,
        encountersCount,
        prescriptionsCount,
        branchesCount,
        staffCount,
        clinicRevenue,
        unresolvedAlertsCount,
      };
    });

    const allUsersEnriched = state.users.map(({ passwordHash: _pw, ...u }) => {
      const userMemberships = state.memberships
        .filter((m) => m.userId === u.id)
        .map((m) => ({
          ...m,
          clinicNameAr: clinicsMap.get(m.clinicId)?.nameAr || m.clinicId,
          branchNameAr:
            state.branches.find((b) => b.id === m.branchId)?.nameAr || 'الفرع الرئيسي',
        }));
      return {
        ...u,
        memberships: userMemberships,
      };
    });

    const allPatientsEnriched = state.patients.map((pt) => ({
      ...pt,
      clinicNameAr: clinicsMap.get(pt.clinicId)?.nameAr || pt.clinicId,
      clinicSlug: clinicsMap.get(pt.clinicId)?.slug || '',
      episodesCount: state.careEpisodes.filter((e) => e.patientId === pt.id).length,
      encountersCount: state.encounters.filter((e) => e.patientId === pt.id).length,
      prescriptionsCount: state.prescriptions.filter((r) => r.patientId === pt.id).length,
      unresolvedAlertsCount: state.alerts.filter(
        (a) => a.patientId === pt.id && !a.isResolved,
      ).length,
    }));

    const allAppointmentsEnriched = state.appointments.map((ap) => ({
      ...ap,
      clinicNameAr: clinicsMap.get(ap.clinicId)?.nameAr || ap.clinicId,
      clinicSlug: clinicsMap.get(ap.clinicId)?.slug || '',
    }));

    const allEncountersEnriched = state.encounters.map((enc) => {
      const pat = state.patients.find((p) => p.id === enc.patientId);
      return {
        ...enc,
        clinicNameAr: clinicsMap.get(enc.clinicId)?.nameAr || enc.clinicId,
        patientName: pat?.fullName || enc.patientId,
        patientFileNumber: pat?.fileNumber || '',
      };
    });

    const allPrescriptionsEnriched = state.prescriptions.map((rx) => {
      const pat = state.patients.find((p) => p.id === rx.patientId);
      return {
        ...rx,
        clinicNameAr: clinicsMap.get(rx.clinicId)?.nameAr || rx.clinicId,
        clinicSlug: clinicsMap.get(rx.clinicId)?.slug || '',
        patientName: pat?.fullName || rx.patientId,
      };
    });

    const allAlertsEnriched = state.alerts.map((alt) => ({
      ...alt,
      clinicNameAr: clinicsMap.get(alt.clinicId)?.nameAr || alt.clinicId,
    }));

    const allInvoicesEnriched = state.invoices.map((inv) => ({
      ...inv,
      clinicNameAr: clinicsMap.get(inv.clinicId)?.nameAr || inv.clinicId,
      currency: clinicsMap.get(inv.clinicId)?.currency || 'EGP',
    }));

    const allShiftsEnriched = state.shifts.map((sh) => ({
      ...sh,
      clinicNameAr: clinicsMap.get(sh.clinicId)?.nameAr || sh.clinicId,
      currency: clinicsMap.get(sh.clinicId)?.currency || 'EGP',
    }));

    const allBranchesEnriched = state.branches.map((br) => ({
      ...br,
      clinicNameAr: clinicsMap.get(br.clinicId)?.nameAr || br.clinicId,
    }));

    const approvedRevenueEgp = state.subscriptionPayments
      .filter((p) => p.status === 'approved')
      .reduce((acc, p) => acc + (p.currency === 'EGP' ? p.amount : p.amount * 50), 0);

    const grossClinicsMedicalRevenue = state.invoices.reduce(
      (acc, iv) => acc + (iv.paidAmount || 0),
      0,
    );

    const totalAiCallsUsed = state.clinics.reduce(
      (acc, c) => acc + (c.aiUsedThisMonth || 0),
      0,
    );

    const subAdmins = allUsersEnriched.filter((u) => u.platformRole === 'SUB_ADMIN');

    return NextResponse.json({
      session,
      stepUpActive,
      tidbConnected: isTiDBConfigured(),
      globalFlags: {
        ...state.globalFlags,
        platformGeminiKeyEncrypted: undefined,
        hasPlatformGeminiKey: Boolean(
          state.globalFlags.platformGeminiKeyEncrypted || process.env.GEMINI_API_KEY,
        ),
      },
      announcements: state.announcements || [],
      plans: state.plans,
      promoCodes: state.promoCodes,
      clinics: clinicsWithMetrics,
      branches: allBranchesEnriched,
      users: allUsersEnriched,
      subAdmins,
      patients: allPatientsEnriched,
      appointments: allAppointmentsEnriched,
      careEpisodes: state.careEpisodes,
      encounters: allEncountersEnriched,
      prescriptions: allPrescriptionsEnriched,
      alerts: allAlertsEnriched,
      invoices: allInvoicesEnriched,
      shifts: allShiftsEnriched,
      subscriptionPayments: state.subscriptionPayments,
      customDrugs: state.customDrugs || [],
      builtInDrugsCount: DRUGS_CATALOG.length,
      allDrugs: [...(state.customDrugs || []), ...DRUGS_CATALOG],
      specialtiesCatalog: SPECIALTY_CATALOG,
      securityEvents: state.securityEvents.slice(0, 120),
      auditLogs: state.auditLogs.slice(0, 150),
      dbTablesStats: [
        { table: 'ultra_admin_vault', rows: state.ultraAdmin ? 1 : 0 },
        { table: 'clinics', rows: state.clinics.length },
        { table: 'branches', rows: state.branches.length },
        { table: 'users', rows: state.users.length },
        { table: 'clinic_memberships', rows: state.memberships.length },
        { table: 'patients', rows: state.patients.length },
        { table: 'care_episodes', rows: state.careEpisodes.length },
        { table: 'encounters', rows: state.encounters.length },
        { table: 'prescriptions', rows: state.prescriptions.length },
        { table: 'vitals_logs', rows: state.vitals.length },
        { table: 'lab_results', rows: state.labs.length },
        { table: 'appointments', rows: state.appointments.length },
        { table: 'followup_alerts', rows: state.alerts.length },
        { table: 'invoices', rows: state.invoices.length },
        { table: 'cashbox_shifts', rows: state.shifts.length },
        { table: 'subscription_payments', rows: state.subscriptionPayments.length },
        { table: 'platform_security_events', rows: state.securityEvents.length },
        { table: 'audit_logs', rows: state.auditLogs.length },
      ],
      vaultSecurity: {
        username: state.ultraAdmin?.username,
        email: state.ultraAdmin?.email,
        displayName: state.ultraAdmin?.displayName,
        trustedDevices: state.ultraAdmin?.trustedDevices ?? [],
        allowedIps: state.ultraAdmin?.allowedIps ?? [],
        remainingRecoveryCodes: state.ultraAdmin?.recoveryCodeHashes.length ?? 0,
        bootstrappedAt: state.ultraAdmin?.bootstrappedAt,
        lastLoginAt: state.ultraAdmin?.lastLoginAt,
      },
      observatoryStats: {
        totalClinics: state.clinics.length,
        activeClinics: clinicsWithMetrics.filter(
          (c) => c.effectiveStatus === 'active' || c.effectiveStatus === 'vip_lifetime',
        ).length,
        trialClinics: clinicsWithMetrics.filter((c) => c.effectiveStatus === 'trial').length,
        suspendedOrGraceClinics: clinicsWithMetrics.filter(
          (c) => c.effectiveStatus === 'suspended' || c.effectiveStatus === 'grace_readonly',
        ).length,
        totalUsers: state.users.length,
        totalBranches: state.branches.length,
        totalPatientsAcrossPlatform: state.patients.length,
        totalEpisodesAcrossPlatform: state.careEpisodes.length,
        totalEncountersAcrossPlatform: state.encounters.length,
        totalPrescriptionsAcrossPlatform: state.prescriptions.length,
        unresolvedRedFlagsAcrossPlatform: state.alerts.filter((a) => !a.isResolved).length,
        pendingPaymentApprovals: state.subscriptionPayments.filter((p) => p.status === 'pending').length,
        approvedRevenueEgp,
        grossClinicsMedicalRevenue,
        totalAiCallsUsed,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNAUTHORIZED';
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ gateKey: string }> },
) {
  const { gateKey } = await context.params;
  if (!verifyStealthGateKey(gateKey)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  }

  try {
    const session = await requireUltraAdminSession();
    const stepUpActive = await hasValidUltraStepUp();
    const { ipAddress, deviceFingerprint } = await getRequestClientMeta();
    const body = (await req.json()) as {
      action: string;
      payload?: Record<string, any>;
    };
    const p = body.payload || {};

    const requireStepUp = () => {
      if (!stepUpActive) {
        throw new Error(
          'STEP_UP_MFA_REQUIRED: يتطلب هذا الإجراء الحساس تفعيل ختم Step-Up MFA (رمز 6 أرقام من تطبيق المصادقة).',
        );
      }
    };

    switch (body.action) {
      // ======================================================================
      // 1. FULL CLINICS & BRANCHES CONTROL
      // ======================================================================
      case 'CREATE_CLINIC_DIRECT': {
        const nameAr = String(p.clinicNameAr || '').trim();
        const doctorNameAr = String(p.doctorNameAr || '').trim();
        const email = String(p.email || '').trim().toLowerCase();
        const password = String(p.password || '');
        const slug = String(p.slug || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '-');
        if (!nameAr || !doctorNameAr || !email || password.length < 8 || !slug) {
          throw new Error('يرجى استكمال اسم العيادة والطبيب والبريد والرابط وكلمة مرور (8+ أحرف).');
        }

        const now = new Date();
        const in365 = new Date(now.getTime() + 365 * 86400_000).toISOString();
        const clinicId = uid('clinic');
        const branchId = uid('branch');
        const userId = uid('usr');

        await writeState((s) => {
          if (s.clinics.some((c) => c.slug === slug)) throw new Error('الرابط المختصر مستخدم بالفعل.');
          if (s.users.some((u) => u.email.toLowerCase() === email)) {
            throw new Error('البريد الإلكتروني مسجل بالفعل.');
          }
          s.clinics.unshift({
            id: clinicId,
            slug,
            nameAr,
            nameEn: String(p.clinicNameEn || nameAr),
            specialty: (p.specialty || 'internal_medicine') as MedicalSpecialty,
            countryCode: '+20',
            currency: (p.currency || 'EGP') as CurrencyCode,
            phone: String(p.phone || '01000000000'),
            planId: String(p.planId || 'plan_pro'),
            subscriptionStatus: (p.subscriptionStatus || 'active') as any,
            trialEndsAt: in365,
            subscriptionEndsAt: in365,
            graceEndsAt: in365,
            bookingMode: 'hybrid',
            consultationFee: Number(p.consultationFee || 450),
            followupFee: Number(p.followupFee || 150),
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
              headerTitleAr: doctorNameAr,
              headerTitleEn: doctorNameAr,
              headerSubtitleAr: nameAr,
              footerAddressAr: String(p.address || 'الفرع الرئيسي'),
              footerPhones: String(p.phone || ''),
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
            address: String(p.address || 'الفرع الرئيسي'),
            phone: String(p.phone || ''),
            workingHours: 'يومياً 5 م - 10 م',
            isMain: true,
          });

          s.users.unshift({
            id: userId,
            email,
            phone: String(p.phone || ''),
            nameAr: doctorNameAr,
            nameEn: doctorNameAr,
            passwordHash: hashPassword(password),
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
            titleAr: 'الطبيب المالك ومدير العيادة',
            commissionPercent: 100,
            isActive: true,
          });
        });

        await appendAuditLog({
          clinicId,
          actorId: session.sub,
          actorName: session.name,
          actorRole: 'ULTRA_ADMIN',
          action: 'SOVEREIGN_CREATE_CLINIC',
          entityType: 'clinic',
          entityId: clinicId,
          details: `إنشاء عيادة جديدة مباشرة من لوحة Ultra Admin (${nameAr}).`,
          ipAddress,
        });
        return NextResponse.json({ ok: true, clinicId });
      }

      case 'UPDATE_CLINIC_DETAILS': {
        const clinicId = String(p.clinicId || '');
        await writeState((s) => {
          const c = s.clinics.find((x) => x.id === clinicId);
          if (!c) throw new Error('CLINIC_NOT_FOUND');
          if (p.nameAr) c.nameAr = String(p.nameAr).trim();
          if (p.slug) c.slug = String(p.slug).trim().toLowerCase();
          if (p.specialty) c.specialty = p.specialty as MedicalSpecialty;
          if (p.currency) c.currency = p.currency as CurrencyCode;
          if (p.phone) c.phone = String(p.phone).trim();
          if (p.planId) c.planId = String(p.planId);
          if (p.bookingMode) c.bookingMode = p.bookingMode;
          if (p.consultationFee !== undefined) c.consultationFee = Number(p.consultationFee);
          if (p.followupFee !== undefined) c.followupFee = Number(p.followupFee);
          if (p.aiCustomQuotaOverride !== undefined) {
            c.aiCustomQuotaOverride =
              p.aiCustomQuotaOverride === '' || p.aiCustomQuotaOverride === null
                ? undefined
                : Number(p.aiCustomQuotaOverride);
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'SET_CLINIC_STATUS': {
        const clinicId = String(p.clinicId || '');
        const status = String(p.status || 'active') as
          | 'active'
          | 'vip_lifetime'
          | 'trial'
          | 'grace_readonly'
          | 'suspended';
        const days = Number(p.days || 30);
        const now = Date.now();
        await writeState((s) => {
          const c = s.clinics.find((x) => x.id === clinicId);
          if (!c) throw new Error('CLINIC_NOT_FOUND');
          c.subscriptionStatus = status;
          if (status === 'active') {
            c.subscriptionEndsAt = new Date(now + days * 86400_000).toISOString();
            c.graceEndsAt = new Date(now + (days + 14) * 86400_000).toISOString();
          } else if (status === 'trial') {
            c.trialEndsAt = new Date(now + days * 86400_000).toISOString();
            c.graceEndsAt = new Date(now + (days + 7) * 86400_000).toISOString();
          }
          if (typeof p.planId === 'string' && p.planId) c.planId = p.planId;
        });
        await appendAuditLog({
          clinicId,
          actorId: session.sub,
          actorName: session.name,
          actorRole: 'ULTRA_ADMIN',
          action: `SOVEREIGN_SET_STATUS_${status.toUpperCase()}`,
          entityType: 'clinic',
          entityId: clinicId,
          details: `تحديث حالة العيادة إلى (${status}) لمدة ${days} يوماً.`,
          ipAddress,
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_CLINIC': {
        requireStepUp();
        const clinicId = String(p.clinicId || '');
        let deletedName = '';
        await writeState((s) => {
          const target = s.clinics.find((c) => c.id === clinicId);
          if (!target) throw new Error('CLINIC_NOT_FOUND');
          deletedName = target.nameAr;
          s.clinics = s.clinics.filter((c) => c.id !== clinicId);
          s.branches = s.branches.filter((b) => b.clinicId !== clinicId);
          s.memberships = s.memberships.filter((m) => m.clinicId !== clinicId);
          s.patients = s.patients.filter((pt) => pt.clinicId !== clinicId);
          s.careEpisodes = s.careEpisodes.filter((ep) => ep.clinicId !== clinicId);
          s.encounters = s.encounters.filter((en) => en.clinicId !== clinicId);
          s.prescriptions = s.prescriptions.filter((rx) => rx.clinicId !== clinicId);
          s.appointments = s.appointments.filter((ap) => ap.clinicId !== clinicId);
          s.invoices = s.invoices.filter((iv) => iv.clinicId !== clinicId);
          s.alerts = s.alerts.filter((al) => al.clinicId !== clinicId);
        });
        await logSecurityEvent(
          'warning',
          'CLINIC_DELETED_BY_ULTRA',
          session.email,
          ipAddress,
          `حذف العيادة (${deletedName}) بالكامل من المنصة.`,
        );
        return NextResponse.json({ ok: true });
      }

      case 'ENTER_GHOST_MODE': {
        const clinicId = String(p.clinicId || '');
        const state = await readState();
        const clinic = state.clinics.find((c) => c.id === clinicId);
        if (!clinic) throw new Error('CLINIC_NOT_FOUND');
        const mainBranch = state.branches.find((b) => b.clinicId === clinicId);

        await issueSessionCookie(
          {
            sub: 'SOVEREIGN_ULTRA_ADMIN',
            name: `${session.name} (وضع السيادة الاستقصائي)`,
            email: session.email,
            platformRole: 'ULTRA_ADMIN',
            clinicId: clinic.id,
            branchId: mainBranch?.id,
            clinicRole: 'owner_doctor',
            ghostClinicId: clinic.id,
            deviceFp: deviceFingerprint,
          },
          60 * 60 * 4,
        );
        await logSecurityEvent(
          'info',
          'GHOST_MODE_ACTIVATED',
          session.email,
          ipAddress,
          `دخول Ultra Admin بصلاحية مطلقة إلى عيادة: ${clinic.nameAr}`,
        );
        return NextResponse.json({ ok: true, redirectTo: '/clinic' });
      }

      case 'UPSERT_BRANCH_GLOBAL': {
        await writeState((s) => {
          if (p.branchId) {
            const br = s.branches.find((b) => b.id === p.branchId);
            if (br) {
              if (p.nameAr) br.nameAr = p.nameAr;
              if (p.address) br.address = p.address;
              if (p.phone) br.phone = p.phone;
              if (p.workingHours) br.workingHours = p.workingHours;
              return;
            }
          }
          s.branches.push({
            id: uid('branch'),
            clinicId: String(p.clinicId),
            nameAr: String(p.nameAr || 'فرع جديد'),
            nameEn: String(p.nameAr || 'Branch'),
            address: String(p.address || ''),
            phone: String(p.phone || ''),
            workingHours: String(p.workingHours || 'يومياً 5 م - 10 م'),
            isMain: false,
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_BRANCH_GLOBAL': {
        await writeState((s) => {
          s.branches = s.branches.filter((b) => b.id !== p.branchId);
        });
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 2. ALL USERS, DOCTORS, STAFF & PASSWORD RESET CONTROL
      // ======================================================================
      case 'CREATE_PLATFORM_OR_CLINIC_USER': {
        const email = String(p.email || '').trim().toLowerCase();
        const password = String(p.password || '');
        const nameAr = String(p.nameAr || '').trim();
        if (!email || password.length < 8 || !nameAr) {
          throw new Error('الاسم والبريد وكلمة مرور (8+ أحرف) مطلوبة.');
        }
        await writeState((s) => {
          if (s.users.some((u) => u.email.toLowerCase() === email)) {
            throw new Error('البريد مستخدم بالفعل.');
          }
          const userId = uid('usr');
          const isSubAdmin = p.platformRole === 'SUB_ADMIN';
          s.users.unshift({
            id: userId,
            email,
            phone: String(p.phone || ''),
            nameAr,
            nameEn: nameAr,
            passwordHash: hashPassword(password),
            platformRole: isSubAdmin ? 'SUB_ADMIN' : 'USER',
            subAdminPermissions: isSubAdmin ? ['review_payments', 'support_clinics'] : undefined,
            isActive: true,
            createdAt: new Date().toISOString(),
          });

          if (!isSubAdmin && p.clinicId) {
            const branch =
              s.branches.find((b) => b.clinicId === p.clinicId) ||
              ({ id: 'main' } as { id: string });
            s.memberships.push({
              id: uid('mem'),
              clinicId: String(p.clinicId),
              userId,
              branchId: String(p.branchId || branch.id),
              role: (p.clinicRole || 'assistant_doctor') as ClinicStaffRole,
              titleAr: String(p.titleAr || 'عضو طاقم طبي'),
              commissionPercent: Number(p.commissionPercent || 0),
              isActive: true,
            });
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'RESET_USER_PASSWORD': {
        const userId = String(p.userId || '');
        const newPassword = String(p.newPassword || '');
        if (newPassword.length < 8) throw new Error('كلمة المرور الجديدة 8 أحرف على الأقل.');
        let targetEmail = '';
        await writeState((s) => {
          const u = s.users.find((x) => x.id === userId);
          if (!u) throw new Error('USER_NOT_FOUND');
          targetEmail = u.email;
          u.passwordHash = hashPassword(newPassword);
          s.sessionRevocations[`user:${userId}`] = Date.now();
        });
        await logSecurityEvent(
          'warning',
          'FORCE_USER_PASSWORD_RESET',
          session.email,
          ipAddress,
          `إعادة تعيين كلمة مرور المستخدم (${targetEmail}) وطرد جلساته القديمة.`,
        );
        return NextResponse.json({ ok: true });
      }

      case 'UPDATE_USER_ROLE_OR_STATUS': {
        const userId = String(p.userId || '');
        await writeState((s) => {
          const u = s.users.find((x) => x.id === userId);
          if (!u) throw new Error('USER_NOT_FOUND');
          if (typeof p.isActive === 'boolean') {
            u.isActive = p.isActive;
            if (!p.isActive) s.sessionRevocations[`user:${userId}`] = Date.now();
          }
          if (p.nameAr) u.nameAr = String(p.nameAr);
          if (p.phone) u.phone = String(p.phone);
          if (p.clinicRole && p.membershipId) {
            const mem = s.memberships.find((m) => m.id === p.membershipId);
            if (mem) mem.role = p.clinicRole as ClinicStaffRole;
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_USER': {
        requireStepUp();
        const userId = String(p.userId || '');
        await writeState((s) => {
          s.users = s.users.filter((u) => u.id !== userId);
          s.memberships = s.memberships.filter((m) => m.userId !== userId);
          s.sessionRevocations[`user:${userId}`] = Date.now();
        });
        return NextResponse.json({ ok: true });
      }

      case 'CREATE_SUB_ADMIN': {
        const email = String(p.email || '').trim().toLowerCase();
        const nameAr = String(p.nameAr || '').trim();
        const password = String(p.password || '');
        if (!email || password.length < 8) throw new Error('بيانات المشرف المساعد غير مكتملة.');
        await writeState((s) => {
          if (s.users.some((u) => u.email.toLowerCase() === email)) {
            throw new Error('EMAIL_ALREADY_EXISTS');
          }
          s.users.push({
            id: uid('subadm'),
            email,
            phone: String(p.phone || ''),
            nameAr: nameAr || email,
            nameEn: nameAr || email,
            passwordHash: hashPassword(password),
            platformRole: 'SUB_ADMIN',
            subAdminPermissions: ['review_payments', 'support_clinics'],
            isActive: true,
            createdAt: new Date().toISOString(),
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'TOGGLE_SUB_ADMIN': {
        const userId = String(p.userId || '');
        await writeState((s) => {
          const u = s.users.find((x) => x.id === userId && x.platformRole === 'SUB_ADMIN');
          if (u) u.isActive = !u.isActive;
        });
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 3. GLOBAL PATIENTS, QUEUES, ENCOUNTERS, PRESCRIPTIONS & ALERTS CONTROL
      // ======================================================================
      case 'UPDATE_PATIENT_GLOBAL': {
        const patientId = String(p.patientId || '');
        await writeState((s) => {
          const pt = s.patients.find((x) => x.id === patientId);
          if (!pt) throw new Error('PATIENT_NOT_FOUND');
          if (p.fullName) pt.fullName = String(p.fullName);
          if (p.phone) pt.phone = String(p.phone);
          if (p.portalPinCode) pt.portalPinCode = String(p.portalPinCode);
          if (p.outstandingBalance !== undefined) {
            pt.outstandingBalance = Number(p.outstandingBalance);
          }
          if (typeof p.allergiesCsv === 'string') {
            pt.allergies = p.allergiesCsv
              .split(',')
              .map((x: string) => x.trim())
              .filter(Boolean);
          }
          if (typeof p.chronicCsv === 'string') {
            pt.chronicDiseases = p.chronicCsv
              .split(',')
              .map((x: string) => x.trim())
              .filter(Boolean);
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_PATIENT_GLOBAL': {
        requireStepUp();
        const patientId = String(p.patientId || '');
        await writeState((s) => {
          s.patients = s.patients.filter((pt) => pt.id !== patientId);
          s.careEpisodes = s.careEpisodes.filter((e) => e.patientId !== patientId);
          s.encounters = s.encounters.filter((e) => e.patientId !== patientId);
          s.prescriptions = s.prescriptions.filter((r) => r.patientId !== patientId);
          s.appointments = s.appointments.filter((a) => a.patientId !== patientId);
          s.alerts = s.alerts.filter((a) => a.patientId !== patientId);
        });
        return NextResponse.json({ ok: true });
      }

      case 'UPDATE_APPOINTMENT_GLOBAL': {
        const appointmentId = String(p.appointmentId || '');
        await writeState((s) => {
          const ap = s.appointments.find((a) => a.id === appointmentId);
          if (!ap) throw new Error('APPOINTMENT_NOT_FOUND');
          if (p.status) ap.status = p.status as QueueStatus;
          if (typeof p.isPaid === 'boolean') ap.isPaid = p.isPaid;
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_ENCOUNTER_OR_RX': {
        requireStepUp();
        await writeState((s) => {
          if (p.encounterId) {
            s.encounters = s.encounters.filter((e) => e.id !== p.encounterId);
          }
          if (p.prescriptionId) {
            s.prescriptions = s.prescriptions.filter((r) => r.id !== p.prescriptionId);
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'RESOLVE_ALERT_GLOBAL': {
        await writeState((s) => {
          const alt = s.alerts.find((a) => a.id === p.alertId);
          if (alt) alt.isResolved = true;
        });
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 4. MASTER TREASURY: SAAS SUBSCRIPTIONS & CLINIC FINANCIALS
      // ======================================================================
      case 'REVIEW_PAYMENT': {
        const paymentId = String(p.paymentId || '');
        const decision = String(p.decision || 'approved') as 'approved' | 'rejected';
        await writeState((s) => {
          const pay = s.subscriptionPayments.find((x) => x.id === paymentId);
          if (!pay) throw new Error('PAYMENT_NOT_FOUND');
          pay.status = decision;
          pay.reviewedAt = new Date().toISOString();
          if (decision === 'approved') {
            const clinic = s.clinics.find((c) => c.id === pay.clinicId);
            if (clinic) {
              clinic.planId = pay.planId;
              clinic.subscriptionStatus = 'active';
              const now = Date.now();
              clinic.subscriptionEndsAt = new Date(now + 30 * 86400_000).toISOString();
              clinic.graceEndsAt = new Date(now + 44 * 86400_000).toISOString();
            }
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'RECORD_MANUAL_SUBSCRIPTION_PAYMENT': {
        const clinicId = String(p.clinicId || '');
        const days = Number(p.days || 30);
        await writeState((s) => {
          const clinic = s.clinics.find((c) => c.id === clinicId);
          if (!clinic) throw new Error('CLINIC_NOT_FOUND');
          const planId = String(p.planId || clinic.planId);
          s.subscriptionPayments.unshift({
            id: uid('subpay'),
            clinicId: clinic.id,
            clinicName: clinic.nameAr,
            planId,
            amount: Number(p.amount || 850),
            currency: (p.currency || 'EGP') as CurrencyCode,
            method: (p.method || 'instapay') as any,
            referenceNumber: String(p.referenceNumber || `MANUAL-${Date.now()}`),
            status: 'approved',
            submittedAt: new Date().toISOString(),
            reviewedAt: new Date().toISOString(),
          });
          clinic.planId = planId;
          clinic.subscriptionStatus = 'active';
          const now = Date.now();
          clinic.subscriptionEndsAt = new Date(now + days * 86400_000).toISOString();
          clinic.graceEndsAt = new Date(now + (days + 14) * 86400_000).toISOString();
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_INVOICE_GLOBAL': {
        requireStepUp();
        await writeState((s) => {
          s.invoices = s.invoices.filter((iv) => iv.id !== p.invoiceId);
        });
        return NextResponse.json({ ok: true });
      }

      case 'FORCE_CLOSE_SHIFT_GLOBAL': {
        await writeState((s) => {
          const sh = s.shifts.find((x) => x.id === p.shiftId);
          if (sh) {
            sh.status = 'closed';
            sh.closedAt = new Date().toISOString();
          }
        });
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 5. PLANS, QUOTAS & PROMO CODES
      // ======================================================================
      case 'UPDATE_PLAN': {
        const planId = String(p.id || '');
        await writeState((s) => {
          const idx = s.plans.findIndex((pl) => pl.id === planId);
          if (idx >= 0) {
            s.plans[idx] = { ...s.plans[idx], ...(p as any) };
          } else {
            s.plans.push({
              id: uid('plan'),
              code: 'vip_custom',
              nameAr: String(p.nameAr || 'باقة مخصصة'),
              nameEn: String(p.nameEn || 'Custom Plan'),
              priceMonthlyEgp: Number(p.priceMonthlyEgp || 1200),
              priceMonthlyUsd: Number(p.priceMonthlyUsd || 39),
              maxBranches: Number(p.maxBranches || 5),
              maxDoctors: Number(p.maxDoctors || 10),
              maxStaff: Number(p.maxStaff || 25),
              monthlyAiQuota: Number(p.monthlyAiQuota || 1000),
              telemedicineEnabled: true,
              whatsappApiEnabled: true,
              customPrintEnabled: true,
            });
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_PROMO_CODE': {
        const code = String(p.code || '').trim().toUpperCase();
        const discountPercent = Math.min(100, Math.max(1, Number(p.discountPercent || 20)));
        if (!code) throw new Error('INVALID_CODE');
        await writeState((s) => {
          s.promoCodes = s.promoCodes.filter((c) => c.code !== code);
          s.promoCodes.push({ code, discountPercent, active: true });
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_PROMO_CODE': {
        await writeState((s) => {
          s.promoCodes = s.promoCodes.filter((c) => c.code !== p.code);
        });
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 6. GLOBAL DRUG CATALOG & CLINICAL PROTOCOLS MANAGER
      // ======================================================================
      case 'ADD_GLOBAL_DRUG': {
        const tradeName = String(p.tradeName || '').trim();
        const activeIngredient = String(p.activeIngredient || '').trim();
        if (!tradeName || !activeIngredient) throw new Error('اسم الدواء والمادة الفعالة مطلوبان.');
        await writeState((s) => {
          if (!s.customDrugs) s.customDrugs = [];
          s.customDrugs.unshift({
            id: uid('drg_custom'),
            tradeName,
            activeIngredient,
            form: String(p.form || 'Tablet'),
            category: String(p.category || 'General'),
            allergyGroup: p.allergyGroup ? String(p.allergyGroup).toLowerCase() : undefined,
            pregnancyUnsafe: Boolean(p.pregnancyUnsafe),
            renalCaution: Boolean(p.renalCaution),
            interactionTags: [],
            interactsWithTags: [],
            defaultDosageAr: String(p.defaultDosageAr || 'قرص يومياً بعد الأكل'),
            defaultFrequency: String(p.defaultFrequency || 'مرة يومياً'),
            defaultDuration: String(p.defaultDuration || '7 أيام'),
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_GLOBAL_DRUG': {
        await writeState((s) => {
          s.customDrugs = (s.customDrugs || []).filter((d) => d.id !== p.drugId);
        });
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 7. GLOBAL BROADCASTS & ANNOUNCEMENTS TO CLINICS
      // ======================================================================
      case 'CREATE_ANNOUNCEMENT': {
        const title = String(p.title || '').trim();
        const message = String(p.message || '').trim();
        if (!title || !message) throw new Error('عنوان ونص التعميم مطلوبان.');
        await writeState((s) => {
          if (!s.announcements) s.announcements = [];
          s.announcements.unshift({
            id: uid('ann'),
            title,
            message,
            level: (p.level || 'info') as 'info' | 'warning' | 'promo',
            targetClinicId: p.targetClinicId ? String(p.targetClinicId) : undefined,
            active: true,
            createdAt: new Date().toISOString(),
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'TOGGLE_ANNOUNCEMENT': {
        await writeState((s) => {
          const ann = (s.announcements || []).find((a) => a.id === p.announcementId);
          if (ann) ann.active = !ann.active;
        });
        return NextResponse.json({ ok: true });
      }

      case 'DELETE_ANNOUNCEMENT': {
        await writeState((s) => {
          s.announcements = (s.announcements || []).filter((a) => a.id !== p.announcementId);
        });
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 8. AI GOVERNANCE, GLOBAL FLAGS, KILL-SWITCHES & SESSION NUKE
      // ======================================================================
      case 'RESET_CLINIC_AI_USAGE': {
        await writeState((s) => {
          if (p.clinicId === 'ALL') {
            s.clinics.forEach((c) => {
              c.aiUsedThisMonth = 0;
            });
          } else {
            const c = s.clinics.find((x) => x.id === p.clinicId);
            if (c) c.aiUsedThisMonth = 0;
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'SET_PLATFORM_GEMINI_KEY': {
        requireStepUp();
        const rawKey = String(p.geminiKey || '').trim();
        await writeState((s) => {
          s.globalFlags.platformGeminiKeyEncrypted = rawKey
            ? encryptVaultSecret(rawKey)
            : undefined;
        });
        await logSecurityEvent(
          'info',
          'PLATFORM_GEMINI_KEY_UPDATED',
          session.email,
          ipAddress,
          'تحديث مفتاح Gemini AI المركزي المشفر للمنصة.',
        );
        return NextResponse.json({ ok: true });
      }

      case 'UPDATE_GLOBAL_FLAGS': {
        await writeState((s) => {
          const { platformGeminiKeyEncrypted: _ignore, ...safePatch } = p;
          s.globalFlags = {
            ...s.globalFlags,
            ...safePatch,
          };
        });
        await logSecurityEvent(
          'info',
          'GLOBAL_FLAGS_UPDATED',
          session.email,
          ipAddress,
          'تحديث الإعدادات العامة ومفاتيح الطوارئ للمنصة.',
        );
        return NextResponse.json({ ok: true });
      }

      case 'NUKE_SESSIONS': {
        requireStepUp();
        const scope = String(p.scope || 'GLOBAL');
        await writeState((s) => {
          s.sessionRevocations[scope] = Date.now();
        });
        await logSecurityEvent(
          'critical',
          'SESSION_NUKE_EXECUTED',
          session.email,
          ipAddress,
          `قطع وإبطال جميع الجلسات النشطة فوراً للنطاق: ${scope}`,
        );
        return NextResponse.json({ ok: true });
      }

      // ======================================================================
      // 9. ULTRA ADMIN SECURITY VAULT SELF-CARE
      // ======================================================================
      case 'CHANGE_ULTRA_PASSWORD': {
        requireStepUp();
        const currentPassword = String(p.currentPassword || '');
        const newPassword = String(p.newPassword || '');
        if (newPassword.length < 10) {
          throw new Error('كلمة المرور السيادية الجديدة يجب ألا تقل عن 10 أحرف.');
        }
        await writeState((s) => {
          if (!s.ultraAdmin) throw new Error('NOT_BOOTSTRAPPED');
          if (!verifyPassword(currentPassword, s.ultraAdmin.passwordHash)) {
            throw new Error('كلمة المرور الحالية غير صحيحة.');
          }
          s.ultraAdmin.passwordHash = hashPassword(newPassword);
        });
        await logSecurityEvent(
          'warning',
          'ULTRA_PASSWORD_ROTATED',
          session.email,
          ipAddress,
          'تم تدوير وتحديث كلمة المرور الرئيسية لحساب Ultra Admin بنجاح.',
        );
        return NextResponse.json({ ok: true });
      }

      case 'REGENERATE_RECOVERY_CODES': {
        requireStepUp();
        const { plainCodes, codeHashes } = generateRecoveryCodes(8);
        await writeState((s) => {
          if (s.ultraAdmin) {
            s.ultraAdmin.recoveryCodeHashes = codeHashes;
          }
        });
        await logSecurityEvent(
          'warning',
          'RECOVERY_CODES_ROTATED',
          session.email,
          ipAddress,
          'تم تدوير وتوليد 8 أكواد استرداد طوارئ مشفرة جديدة.',
        );
        return NextResponse.json({ ok: true, recoveryCodesPlain: plainCodes });
      }

      case 'UPDATE_ALLOWED_IPS': {
        requireStepUp();
        const ips = String(p.ipsCsv || '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
        await writeState((s) => {
          if (s.ultraAdmin) {
            s.ultraAdmin.allowedIps = ips;
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'REVOKE_TRUSTED_DEVICE': {
        requireStepUp();
        const deviceId = String(p.deviceId || '');
        await writeState((s) => {
          if (s.ultraAdmin) {
            s.ultraAdmin.trustedDevices = s.ultraAdmin.trustedDevices.filter(
              (d) => d.id !== deviceId,
            );
          }
        });
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: 'UNKNOWN_COMMAND' }, { status: 400 });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'COMMAND_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
