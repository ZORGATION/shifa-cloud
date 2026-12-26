import {
  assertClinicWritable,
  computeEffectiveClinicStatus,
  readState,
  type SessionPayload,
} from '@shifa/db';
import {
  hasClinicPermission,
  type ClinicPermission,
  type ClinicTenant,
} from '@shifa/shared';
import { getCurrentSession } from '@/lib/auth-server';

export interface ResolvedTenantContext {
  session: SessionPayload;
  clinic: ClinicTenant;
  effectiveStatus: ClinicTenant['subscriptionStatus'];
  isUltraOverride: boolean;
  branchId: string;
}

export async function requireClinicTenant(
  requiredPermission?: ClinicPermission,
  requireWriteAccess = false,
): Promise<ResolvedTenantContext> {
  const session = await getCurrentSession();
  if (!session) {
    throw new Error('UNAUTHENTICATED');
  }

  const targetClinicId = session.ghostClinicId || session.clinicId;
  if (!targetClinicId) {
    throw new Error('NO_CLINIC_CONTEXT');
  }

  const state = await readState();
  const clinic = state.clinics.find((c) => c.id === targetClinicId);
  if (!clinic) {
    throw new Error('CLINIC_NOT_FOUND');
  }

  const isUltraOverride = session.platformRole === 'ULTRA_ADMIN';

  if (
    requiredPermission &&
    !hasClinicPermission(
      {
        platformRole: session.platformRole,
        clinicRole: session.clinicRole,
        isGhostUltraAdmin: isUltraOverride,
      },
      requiredPermission,
    )
  ) {
    throw new Error(`FORBIDDEN_PERMISSION:${requiredPermission}`);
  }

  if (requireWriteAccess) {
    assertClinicWritable(clinic, isUltraOverride);
  }

  const branch =
    state.branches.find((b) => b.id === session.branchId && b.clinicId === clinic.id) ||
    state.branches.find((b) => b.clinicId === clinic.id);

  return {
    session,
    clinic,
    effectiveStatus: computeEffectiveClinicStatus(clinic),
    isUltraOverride,
    branchId: branch?.id || 'main',
  };
}

export async function notifyRealtimeWorker(params: {
  clinicId?: string;
  clinicSlug?: string;
  event: string;
  payload: unknown;
}) {
  const workerUrl = process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4001';
  try {
    await fetch(`${workerUrl}/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(1200),
    });
  } catch {
    // Graceful non-blocking fallback if Render free worker is sleeping
  }
}
