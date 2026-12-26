import {
  boolean,
  double,
  index,
  int,
  json,
  mysqlTable,
  text,
  varchar,
} from 'drizzle-orm/mysql-core';

// ============================================================================
// 1. SOVEREIGN ULTRA ADMIN VAULT & PLATFORM SECURITY (IMMUTABLE TIER)
// ============================================================================
export const ultraAdminVaultTable = mysqlTable('ultra_admin_vault', {
  id: varchar('id', { length: 64 }).primaryKey(), // Always 'SOVEREIGN_ULTRA_ADMIN'
  username: varchar('username', { length: 120 }).notNull(),
  email: varchar('email', { length: 190 }).notNull(),
  displayName: varchar('display_name', { length: 190 }).notNull(),
  passwordHash: text('password_hash').notNull(),
  totpSecretEncrypted: text('totp_secret_encrypted').notNull(),
  totpEnabled: boolean('totp_enabled').notNull().default(true),
  recoveryCodeHashes: json('recovery_code_hashes').$type<string[]>().notNull(),
  trustedDevices: json('trusted_devices').notNull(),
  passkeys: json('passkeys').notNull(),
  allowedIps: json('allowed_ips').$type<string[]>().notNull(),
  immutableLock: boolean('immutable_lock').notNull().default(true),
  bootstrappedAt: varchar('bootstrapped_at', { length: 40 }).notNull(),
  lastLoginAt: varchar('last_login_at', { length: 40 }),
  failedAttempts: int('failed_attempts').notNull().default(0),
  lockedUntil: varchar('locked_until', { length: 40 }),
});

export const platformSecurityEventsTable = mysqlTable(
  'platform_security_events',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    severity: varchar('severity', { length: 24 }).notNull(),
    eventType: varchar('event_type', { length: 80 }).notNull(),
    actor: varchar('actor', { length: 190 }).notNull(),
    ipAddress: varchar('ip_address', { length: 64 }).notNull(),
    details: text('details').notNull(),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_sec_created').on(t.createdAt)],
);

export const globalSettingsTable = mysqlTable('global_settings', {
  id: varchar('id', { length: 64 }).primaryKey(),
  flagsJson: json('flags_json').notNull(),
  updatedAt: varchar('updated_at', { length: 40 }).notNull(),
});

// ============================================================================
// 2. SAAS PLANS, TENANT CLINICS & SUBSCRIPTION PAYMENTS
// ============================================================================
export const plansTable = mysqlTable('plans', {
  id: varchar('id', { length: 64 }).primaryKey(),
  code: varchar('code', { length: 40 }).notNull(),
  nameAr: varchar('name_ar', { length: 190 }).notNull(),
  nameEn: varchar('name_en', { length: 190 }).notNull(),
  priceMonthlyEgp: double('price_monthly_egp').notNull(),
  priceMonthlyUsd: double('price_monthly_usd').notNull(),
  maxBranches: int('max_branches').notNull(),
  maxDoctors: int('max_doctors').notNull(),
  maxStaff: int('max_staff').notNull(),
  monthlyAiQuota: int('monthly_ai_quota').notNull(),
  telemedicineEnabled: boolean('telemedicine_enabled').notNull().default(true),
  whatsappApiEnabled: boolean('whatsapp_api_enabled').notNull().default(true),
  customPrintEnabled: boolean('custom_print_enabled').notNull().default(true),
});

export const clinicsTable = mysqlTable(
  'clinics',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    slug: varchar('slug', { length: 120 }).notNull(),
    nameAr: varchar('name_ar', { length: 190 }).notNull(),
    nameEn: varchar('name_en', { length: 190 }).notNull(),
    specialty: varchar('specialty', { length: 64 }).notNull(),
    countryCode: varchar('country_code', { length: 12 }).notNull(),
    currency: varchar('currency', { length: 12 }).notNull(),
    phone: varchar('phone', { length: 40 }).notNull(),
    planId: varchar('plan_id', { length: 64 }).notNull(),
    subscriptionStatus: varchar('subscription_status', { length: 32 }).notNull(),
    trialEndsAt: varchar('trial_ends_at', { length: 40 }).notNull(),
    subscriptionEndsAt: varchar('subscription_ends_at', { length: 40 }).notNull(),
    graceEndsAt: varchar('grace_ends_at', { length: 40 }).notNull(),
    bookingMode: varchar('booking_mode', { length: 24 }).notNull(),
    consultationFee: double('consultation_fee').notNull(),
    followupFee: double('followup_fee').notNull(),
    freeFollowupDays: int('free_followup_days').notNull(),
    aiUsedThisMonth: int('ai_used_this_month').notNull().default(0),
    configJson: json('config_json').notNull(),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_clinic_slug').on(t.slug)],
);

export const subscriptionPaymentsTable = mysqlTable(
  'subscription_payments',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    clinicName: varchar('clinic_name', { length: 190 }).notNull(),
    planId: varchar('plan_id', { length: 64 }).notNull(),
    amount: double('amount').notNull(),
    currency: varchar('currency', { length: 12 }).notNull(),
    method: varchar('method', { length: 40 }).notNull(),
    referenceNumber: varchar('reference_number', { length: 120 }).notNull(),
    receiptUrl: text('receipt_url'),
    promoCode: varchar('promo_code', { length: 64 }),
    status: varchar('status', { length: 24 }).notNull(),
    submittedAt: varchar('submitted_at', { length: 40 }).notNull(),
    reviewedAt: varchar('reviewed_at', { length: 40 }),
  },
  (t) => [index('idx_subpay_clinic').on(t.clinicId)],
);

// ============================================================================
// 3. IDENTITY, BRANCHES, RBAC MEMBERSHIPS & AUDIT LOGS
// ============================================================================
export const branchesTable = mysqlTable(
  'branches',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    nameAr: varchar('name_ar', { length: 190 }).notNull(),
    nameEn: varchar('name_en', { length: 190 }).notNull(),
    address: text('address').notNull(),
    phone: varchar('phone', { length: 40 }).notNull(),
    workingHours: varchar('working_hours', { length: 190 }).notNull(),
    isMain: boolean('is_main').notNull().default(false),
  },
  (t) => [index('idx_branch_clinic').on(t.clinicId)],
);

export const usersTable = mysqlTable(
  'users',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    email: varchar('email', { length: 190 }).notNull(),
    phone: varchar('phone', { length: 40 }).notNull(),
    nameAr: varchar('name_ar', { length: 190 }).notNull(),
    nameEn: varchar('name_en', { length: 190 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    platformRole: varchar('platform_role', { length: 24 }).notNull().default('USER'),
    subAdminPermissions: json('sub_admin_permissions').$type<string[]>(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_user_email').on(t.email)],
);

export const clinicMembershipsTable = mysqlTable(
  'clinic_memberships',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    userId: varchar('user_id', { length: 64 }).notNull(),
    branchId: varchar('branch_id', { length: 64 }).notNull(),
    role: varchar('role', { length: 40 }).notNull(),
    titleAr: varchar('title_ar', { length: 190 }).notNull(),
    commissionPercent: double('commission_percent').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
  },
  (t) => [index('idx_member_clinic').on(t.clinicId), index('idx_member_user').on(t.userId)],
);

export const auditLogsTable = mysqlTable(
  'audit_logs',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }),
    actorId: varchar('actor_id', { length: 64 }).notNull(),
    actorName: varchar('actor_name', { length: 190 }).notNull(),
    actorRole: varchar('actor_role', { length: 64 }).notNull(),
    action: varchar('action', { length: 120 }).notNull(),
    entityType: varchar('entity_type', { length: 64 }).notNull(),
    entityId: varchar('entity_id', { length: 64 }),
    details: text('details').notNull(),
    ipAddress: varchar('ip_address', { length: 64 }),
    isGhostImpersonation: boolean('is_ghost_impersonation').default(false),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_audit_clinic').on(t.clinicId), index('idx_audit_created').on(t.createdAt)],
);

// ============================================================================
// 4. CLINICAL EMR, LONGITUDINAL CASE FOLLOW-UP, PRESCRIPTIONS & QUEUE
// ============================================================================
export const patientsTable = mysqlTable(
  'patients',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    fileNumber: varchar('file_number', { length: 40 }).notNull(),
    fullName: varchar('full_name', { length: 190 }).notNull(),
    phone: varchar('phone', { length: 40 }).notNull(),
    familyHeadPhone: varchar('family_head_phone', { length: 40 }),
    gender: varchar('gender', { length: 16 }).notNull(),
    birthDate: varchar('birth_date', { length: 24 }).notNull(),
    portalPinCode: varchar('portal_pin_code', { length: 24 }).notNull(),
    medicalJson: json('medical_json').notNull(),
    outstandingBalance: double('outstanding_balance').notNull().default(0),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_patient_clinic').on(t.clinicId), index('idx_patient_phone').on(t.phone)],
);

export const careEpisodesTable = mysqlTable(
  'care_episodes',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    title: varchar('title', { length: 190 }).notNull(),
    category: varchar('category', { length: 80 }).notNull(),
    status: varchar('status', { length: 24 }).notNull(),
    targetGoal: text('target_goal').notNull(),
    startedAt: varchar('started_at', { length: 40 }).notNull(),
    nextFollowupDate: varchar('next_followup_date', { length: 24 }),
    riskLevel: varchar('risk_level', { length: 24 }).notNull(),
    summaryNotes: text('summary_notes'),
  },
  (t) => [index('idx_episode_clinic_pat').on(t.clinicId, t.patientId)],
);

export const encountersTable = mysqlTable(
  'encounters',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    branchId: varchar('branch_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    episodeId: varchar('episode_id', { length: 64 }),
    doctorId: varchar('doctor_id', { length: 64 }).notNull(),
    diagnosis: text('diagnosis').notNull(),
    payloadJson: json('payload_json').notNull(),
    nextFollowupDate: varchar('next_followup_date', { length: 24 }),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_enc_clinic_pat').on(t.clinicId, t.patientId)],
);

export const vitalsLogsTable = mysqlTable(
  'vitals_logs',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    source: varchar('source', { length: 32 }).notNull(),
    isRedFlag: boolean('is_red_flag').notNull().default(false),
    payloadJson: json('payload_json').notNull(),
    recordedAt: varchar('recorded_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_vitals_clinic_pat').on(t.clinicId, t.patientId)],
);

export const labResultsTable = mysqlTable(
  'lab_results',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    title: varchar('title', { length: 190 }).notNull(),
    category: varchar('category', { length: 32 }).notNull(),
    reviewedByDoctor: boolean('reviewed_by_doctor').notNull().default(false),
    payloadJson: json('payload_json').notNull(),
    recordedAt: varchar('recorded_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_labs_clinic_pat').on(t.clinicId, t.patientId)],
);

export const prescriptionsTable = mysqlTable(
  'prescriptions',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    encounterId: varchar('encounter_id', { length: 64 }).notNull(),
    qrToken: varchar('qr_token', { length: 80 }).notNull(),
    payloadJson: json('payload_json').notNull(),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_rx_clinic').on(t.clinicId), index('idx_rx_qr').on(t.qrToken)],
);

export const appointmentsTable = mysqlTable(
  'appointments',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    branchId: varchar('branch_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    date: varchar('date', { length: 24 }).notNull(),
    queueNumber: int('queue_number').notNull(),
    status: varchar('status', { length: 24 }).notNull(),
    payloadJson: json('payload_json').notNull(),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_appt_clinic_date').on(t.clinicId, t.date)],
);

export const followupAlertsTable = mysqlTable(
  'followup_alerts',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    type: varchar('type', { length: 40 }).notNull(),
    severity: varchar('severity', { length: 24 }).notNull(),
    isResolved: boolean('is_resolved').notNull().default(false),
    payloadJson: json('payload_json').notNull(),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_alert_clinic').on(t.clinicId)],
);

// ============================================================================
// 5. FINANCIALS, PACKAGES, INSURANCE, INVENTORY & STATE SNAPSHOTS
// ============================================================================
export const invoicesTable = mysqlTable(
  'invoices',
  {
    id: varchar('id', { length: 64 }).primaryKey(),
    clinicId: varchar('clinic_id', { length: 64 }).notNull(),
    branchId: varchar('branch_id', { length: 64 }).notNull(),
    patientId: varchar('patient_id', { length: 64 }).notNull(),
    totalAmount: double('total_amount').notNull(),
    paidAmount: double('paid_amount').notNull(),
    payloadJson: json('payload_json').notNull(),
    createdAt: varchar('created_at', { length: 40 }).notNull(),
  },
  (t) => [index('idx_inv_clinic').on(t.clinicId)],
);

export const kvSnapshotsTable = mysqlTable('kv_snapshots', {
  snapshotKey: varchar('snapshot_key', { length: 120 }).primaryKey(),
  payloadJson: json('payload_json').notNull(),
  updatedAt: varchar('updated_at', { length: 40 }).notNull(),
});
