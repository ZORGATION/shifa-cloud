import type { ClinicStaffRole, PlatformRole } from './types';

export type ClinicPermission =
  | 'view_clinical_records'
  | 'write_clinical_records'
  | 'record_vitals'
  | 'manage_queue_appointments'
  | 'manage_patients'
  | 'view_financials'
  | 'manage_cashbox_invoices'
  | 'manage_inventory'
  | 'manage_clinic_settings'
  | 'manage_staff_branches'
  | 'export_backup';

const ROLE_PERMISSIONS_MAP: Record<ClinicStaffRole, ClinicPermission[]> = {
  owner_doctor: [
    'view_clinical_records',
    'write_clinical_records',
    'record_vitals',
    'manage_queue_appointments',
    'manage_patients',
    'view_financials',
    'manage_cashbox_invoices',
    'manage_inventory',
    'manage_clinic_settings',
    'manage_staff_branches',
    'export_backup',
  ],
  assistant_doctor: [
    'view_clinical_records',
    'write_clinical_records',
    'record_vitals',
    'manage_queue_appointments',
    'manage_patients',
  ],
  nurse: ['record_vitals', 'manage_queue_appointments', 'manage_patients', 'manage_inventory'],
  receptionist: ['manage_queue_appointments', 'manage_patients', 'manage_cashbox_invoices'],
  accountant: ['view_financials', 'manage_cashbox_invoices', 'manage_inventory'],
};

export function hasClinicPermission(
  params: {
    platformRole?: PlatformRole;
    clinicRole?: ClinicStaffRole;
    isGhostUltraAdmin?: boolean;
  },
  permission: ClinicPermission,
): boolean {
  // Ultra Admin has absolute unrestricted sovereignty everywhere
  if (params.platformRole === 'ULTRA_ADMIN' || params.isGhostUltraAdmin) {
    return true;
  }
  if (!params.clinicRole) return false;
  return ROLE_PERMISSIONS_MAP[params.clinicRole]?.includes(permission) ?? false;
}

export const CLINIC_ROLE_LABELS: Record<ClinicStaffRole, { ar: string; en: string }> = {
  owner_doctor: { ar: 'الطبيب المالك (مدير العيادة)', en: 'Owner Doctor' },
  assistant_doctor: { ar: 'طبيب مساعد / أخصائي', en: 'Associate Doctor' },
  nurse: { ar: 'تمريض / علامات حيوية', en: 'Nursing & Triage' },
  receptionist: { ar: 'سكرتارية واستقبال', en: 'Reception & Front Desk' },
  accountant: { ar: 'محاسب مالي وتأمين', en: 'Accountant & Billing' },
};
