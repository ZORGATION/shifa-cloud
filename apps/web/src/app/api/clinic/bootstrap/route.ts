import { NextResponse } from 'next/server';
import { getStealthGateKey, readState } from '@shifa/db';
import {
  DEFAULT_PROTOCOLS,
  DRUGS_CATALOG,
  INVESTIGATION_PANELS,
  SPECIALTY_CATALOG,
  hasClinicPermission,
} from '@shifa/shared';
import { requireClinicTenant } from '@/lib/clinic-guard';

export async function GET() {
  try {
    const ctx = await requireClinicTenant();
    const state = await readState();
    const cid = ctx.clinic.id;

    const canSeeClinical = hasClinicPermission(
      {
        platformRole: ctx.session.platformRole,
        clinicRole: ctx.session.clinicRole,
        isGhostUltraAdmin: ctx.isUltraOverride,
      },
      'view_clinical_records',
    );

    const canSeeFinancials =
      hasClinicPermission(
        {
          platformRole: ctx.session.platformRole,
          clinicRole: ctx.session.clinicRole,
          isGhostUltraAdmin: ctx.isUltraOverride,
        },
        'view_financials',
      ) ||
      hasClinicPermission(
        {
          platformRole: ctx.session.platformRole,
          clinicRole: ctx.session.clinicRole,
          isGhostUltraAdmin: ctx.isUltraOverride,
        },
        'manage_cashbox_invoices',
      );

    const plan = state.plans.find((p) => p.id === ctx.clinic.planId) || state.plans[0];
    const branches = state.branches.filter((b) => b.clinicId === cid);
    const memberships = state.memberships
      .filter((m) => m.clinicId === cid)
      .map((m) => {
        const u = state.users.find((x) => x.id === m.userId);
        return {
          ...m,
          userNameAr: u?.nameAr || 'عضو طاقم',
          userEmail: u?.email || '',
          userPhone: u?.phone || '',
        };
      });

    const activeAnnouncements = (state.announcements || []).filter(
      (a) => a.active && (!a.targetClinicId || a.targetClinicId === cid),
    );

    return NextResponse.json({
      session: ctx.session,
      isGhostUltraAdmin: Boolean(ctx.session.ghostClinicId),
      ultraReturnPath: ctx.isUltraOverride ? `/vault/${getStealthGateKey()}` : null,
      globalFlags: {
        ...state.globalFlags,
        platformGeminiKeyEncrypted: state.globalFlags.platformGeminiKeyEncrypted
          ? 'CONFIGURED'
          : undefined,
      },
      announcements: activeAnnouncements,
      clinic: {
        ...ctx.clinic,
        geminiByokEncrypted: ctx.clinic.geminiByokEncrypted ? 'CONFIGURED' : undefined,
        whatsappApiTokenEncrypted: ctx.clinic.whatsappApiTokenEncrypted ? 'CONFIGURED' : undefined,
        effectiveStatus: ctx.effectiveStatus,
      },
      plan,
      allPlans: state.plans,
      branches,
      staff: memberships,
      patients: state.patients.filter((p) => p.clinicId === cid),
      appointments: state.appointments.filter((a) => a.clinicId === cid),
      vitals: state.vitals.filter((v) => v.clinicId === cid),
      alerts: state.alerts.filter((a) => a.clinicId === cid),
      messages: state.messages.filter((m) => m.clinicId === cid),
      careEpisodes: canSeeClinical ? state.careEpisodes.filter((e) => e.clinicId === cid) : [],
      encounters: canSeeClinical ? state.encounters.filter((e) => e.clinicId === cid) : [],
      labs: canSeeClinical ? state.labs.filter((l) => l.clinicId === cid) : [],
      mediaPairs: canSeeClinical ? state.mediaPairs.filter((m) => m.clinicId === cid) : [],
      prescriptions: canSeeClinical ? state.prescriptions.filter((r) => r.clinicId === cid) : [],
      financials: canSeeFinancials
        ? {
            shifts: state.shifts.filter((s) => s.clinicId === cid),
            invoices: state.invoices.filter((i) => i.clinicId === cid),
            packages: state.packages.filter((p) => p.clinicId === cid),
            expenses: state.expenses.filter((e) => e.clinicId === cid),
            insuranceCompanies: state.insuranceCompanies.filter((i) => i.clinicId === cid),
            inventory: state.inventory.filter((i) => i.clinicId === cid),
            subscriptionPayments: state.subscriptionPayments.filter((p) => p.clinicId === cid),
          }
        : null,
      catalogs: {
        specialties: SPECIALTY_CATALOG,
        drugs: [...(state.customDrugs || []), ...DRUGS_CATALOG],
        protocols: DEFAULT_PROTOCOLS,
        investigations: INVESTIGATION_PANELS,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'UNAUTHORIZED';
    const status = msg === 'UNAUTHENTICATED' ? 401 : 403;
    return NextResponse.json({ error: msg }, { status });
  }
}
