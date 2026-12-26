export type PlatformRole = 'ULTRA_ADMIN' | 'SUB_ADMIN' | 'USER';

export type ClinicStaffRole =
  | 'owner_doctor'
  | 'assistant_doctor'
  | 'nurse'
  | 'receptionist'
  | 'accountant';

export type SubscriptionStatus =
  | 'trial'
  | 'active'
  | 'vip_lifetime'
  | 'grace_readonly'
  | 'suspended';

export type MedicalSpecialty =
  | 'internal_medicine'
  | 'pediatrics'
  | 'obgyn'
  | 'dentistry'
  | 'orthopedics'
  | 'dermatology'
  | 'cardiology'
  | 'general';

export type CurrencyCode = 'EGP' | 'SAR' | 'AED' | 'KWD' | 'QAR' | 'JOD' | 'USD';

export type BookingMode = 'slots' | 'queue' | 'hybrid';

export type AppointmentType =
  | 'new_visit'
  | 'followup'
  | 'quick_consult'
  | 'telemedicine'
  | 'emergency';

export type QueueStatus =
  | 'booked'
  | 'waiting'
  | 'vitals_room'
  | 'with_doctor'
  | 'completed'
  | 'skipped'
  | 'cancelled';

export interface SaaSPlan {
  id: string;
  code: 'starter' | 'pro' | 'medical_center' | 'vip_custom';
  nameAr: string;
  nameEn: string;
  priceMonthlyEgp: number;
  priceMonthlyUsd: number;
  maxBranches: number;
  maxDoctors: number;
  maxStaff: number;
  monthlyAiQuota: number;
  telemedicineEnabled: boolean;
  whatsappApiEnabled: boolean;
  customPrintEnabled: boolean;
  highlight?: boolean;
}

export interface GlobalFeatureFlags {
  registrationsOpen: boolean;
  aiCopilotGlobalEnabled: boolean;
  patientPortalGlobalEnabled: boolean;
  telemedicineGlobalEnabled: boolean;
  maintenanceMode: boolean;
  platformBrandNameAr: string;
  platformBrandNameEn: string;
  instapayHandle: string;
  vodafoneCashNumber: string;
  platformGeminiKeyEncrypted?: string;
}

export interface PlatformAnnouncement {
  id: string;
  title: string;
  message: string;
  level: 'info' | 'warning' | 'promo';
  targetClinicId?: string; // empty = broadcast to all clinics
  active: boolean;
  createdAt: string;
}

export interface TrustedDevice {
  id: string;
  label: string;
  fingerprintHash: string;
  ipAddress: string;
  userAgent: string;
  approvedAt: string;
  lastSeenAt: string;
}

export interface PasskeyCredentialRecord {
  id: string;
  credentialId: string;
  publicKeyPem: string;
  label: string;
  createdAt: string;
  lastUsedAt?: string;
}

export interface UltraAdminVaultRecord {
  id: 'SOVEREIGN_ULTRA_ADMIN';
  username: string;
  email: string;
  displayName: string;
  passwordHash: string;
  totpSecretEncrypted: string;
  totpEnabled: boolean;
  recoveryCodeHashes: string[];
  trustedDevices: TrustedDevice[];
  passkeys: PasskeyCredentialRecord[];
  allowedIps: string[];
  immutableLock: true;
  bootstrappedAt: string;
  lastLoginAt?: string;
  failedAttempts: number;
  lockedUntil?: string;
}

export interface SecurityEventLog {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  eventType: string;
  actor: string;
  ipAddress: string;
  details: string;
  createdAt: string;
}

export interface CustomFieldDefinition {
  id: string;
  labelAr: string;
  labelEn: string;
  type: 'text' | 'number' | 'select' | 'boolean';
  options?: string[];
  unit?: string;
}

export interface PrintTemplateConfig {
  paperSize: 'A5' | 'A4';
  prePrintedPaperMode: boolean;
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  headerTitleAr: string;
  headerTitleEn: string;
  headerSubtitleAr: string;
  footerAddressAr: string;
  footerPhones: string;
  accentColor: string;
  showQrCode: boolean;
  showNextFollowup: boolean;
}

export interface ClinicTenant {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  specialty: MedicalSpecialty;
  countryCode: string;
  currency: CurrencyCode;
  phone: string;
  planId: string;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt: string;
  subscriptionEndsAt: string;
  graceEndsAt: string;
  bookingMode: BookingMode;
  consultationFee: number;
  followupFee: number;
  freeFollowupDays: number;
  aiUsedThisMonth: number;
  aiCustomQuotaOverride?: number;
  geminiByokEncrypted?: string;
  whatsappWebhookUrl?: string;
  whatsappApiTokenEncrypted?: string;
  googleDriveFolderUrl?: string;
  customFields: CustomFieldDefinition[];
  printTemplate: PrintTemplateConfig;
  createdAt: string;
}

export interface ClinicBranch {
  id: string;
  clinicId: string;
  nameAr: string;
  nameEn: string;
  address: string;
  phone: string;
  workingHours: string;
  isMain: boolean;
}

export interface PlatformUser {
  id: string;
  email: string;
  phone: string;
  nameAr: string;
  nameEn: string;
  passwordHash: string;
  platformRole: 'SUB_ADMIN' | 'USER';
  subAdminPermissions?: string[];
  isActive: boolean;
  createdAt: string;
}

export interface ClinicMembership {
  id: string;
  clinicId: string;
  userId: string;
  branchId: string;
  role: ClinicStaffRole;
  titleAr: string;
  commissionPercent: number;
  isActive: boolean;
}

export interface PatientRecord {
  id: string;
  clinicId: string;
  fileNumber: string;
  fullName: string;
  phone: string;
  familyHeadPhone?: string;
  relationToHead?: string;
  gender: 'male' | 'female';
  birthDate: string;
  bloodGroup?: string;
  nationalId?: string;
  address?: string;
  insuranceCompanyId?: string;
  insuranceMemberNumber?: string;
  portalPinCode: string;
  allergies: string[];
  chronicDiseases: string[];
  surgeriesHistory: string[];
  ongoingMedications: string[];
  isPregnant?: boolean;
  lmpDate?: string;
  notes?: string;
  outstandingBalance: number;
  createdAt: string;
}

export interface CareEpisode {
  id: string;
  clinicId: string;
  patientId: string;
  title: string;
  category: string;
  status: 'active' | 'resolved' | 'on_hold';
  targetGoal: string;
  startedAt: string;
  nextFollowupDate?: string;
  riskLevel: 'normal' | 'watch' | 'critical';
  summaryNotes?: string;
}

export interface VitalsReading {
  id: string;
  clinicId: string;
  patientId: string;
  encounterId?: string;
  source: 'clinic_nurse' | 'doctor' | 'patient_home';
  systolicBp?: number;
  diastolicBp?: number;
  bloodSugarMgDl?: number;
  sugarType?: 'fasting' | 'postprandial' | 'random';
  heartRate?: number;
  temperatureC?: number;
  spo2Percent?: number;
  weightKg?: number;
  heightCm?: number;
  painScore?: number;
  symptomNote?: string;
  isRedFlag: boolean;
  redFlagReasons: string[];
  recordedAt: string;
}

export interface LabMetricPoint {
  metricName: string;
  value: number;
  unit: string;
  refRange?: string;
  isAbnormal: boolean;
}

export interface LabResultRecord {
  id: string;
  clinicId: string;
  patientId: string;
  episodeId?: string;
  title: string;
  category: 'lab' | 'radiology' | 'pathology';
  uploadedBy: 'clinic' | 'patient_home';
  fileUrl?: string;
  storageProvider: 'cloudinary' | 'google_drive' | 'inline_preview';
  aiSummary?: string;
  metrics: LabMetricPoint[];
  reviewedByDoctor: boolean;
  recordedAt: string;
}

export interface ClinicalMediaPair {
  id: string;
  clinicId: string;
  patientId: string;
  episodeId?: string;
  title: string;
  bodyArea: string;
  beforeLabel: string;
  beforeImageUrl: string;
  beforeDate: string;
  afterLabel: string;
  afterImageUrl: string;
  afterDate: string;
  doctorComment?: string;
}

export interface PrescriptionItem {
  drugId?: string;
  tradeName: string;
  activeIngredient: string;
  form: string;
  dosageTextAr: string;
  frequency: string;
  duration: string;
  notesAr?: string;
}

export interface PrescriptionRecord {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  encounterId: string;
  doctorName: string;
  diagnosis: string;
  items: PrescriptionItem[];
  requestedInvestigations: string[];
  generalInstructionsAr: string;
  nextFollowupDate?: string;
  qrToken: string;
  safetyWarningsAcknowledged: string[];
  createdAt: string;
}

export interface EncounterRecord {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  episodeId?: string;
  appointmentId?: string;
  doctorId: string;
  doctorName: string;
  visitType: AppointmentType;
  chiefComplaint: string;
  historyOfPresentIllness: string;
  examinationFindings: string;
  diagnosis: string;
  icd10Code?: string;
  planNotes: string;
  specialtyData: Record<string, unknown>;
  customFieldsData: Record<string, string | number | boolean>;
  nextFollowupDate?: string;
  prescriptionId?: string;
  createdAt: string;
}

export interface AppointmentQueueItem {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  doctorId: string;
  doctorName: string;
  date: string;
  slotTime?: string;
  queueNumber: number;
  visitType: AppointmentType;
  status: QueueStatus;
  bookedVia: 'reception' | 'patient_portal' | 'doctor_followup';
  telemedicineRoomCode?: string;
  feeAmount: number;
  isPaid: boolean;
  notes?: string;
  createdAt: string;
}

export interface FollowupAlert {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  type: 'red_flag_vitals' | 'missed_followup' | 'unreviewed_lab' | 'patient_message';
  severity: 'warning' | 'critical';
  title: string;
  description: string;
  isResolved: boolean;
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  patientName: string;
  doctorId?: string;
  serviceTitle: string;
  totalAmount: number;
  insuranceCoveredAmount: number;
  discountAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentMethod: 'cash' | 'card' | 'instapay' | 'wallet';
  insuranceCompanyId?: string;
  shiftId?: string;
  createdAt: string;
}

export interface TreatmentPackageRecord {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  packageName: string;
  totalSessions: number;
  completedSessions: number;
  totalPrice: number;
  paidAmount: number;
  nextInstallmentDate?: string;
  status: 'active' | 'completed';
  createdAt: string;
}

export interface CashboxShift {
  id: string;
  clinicId: string;
  branchId: string;
  openedByUserName: string;
  openedAt: string;
  closedAt?: string;
  openingBalance: number;
  cashTotal: number;
  cardTotal: number;
  instapayTotal: number;
  walletTotal: number;
  expensesTotal: number;
  status: 'open' | 'closed';
}

export interface ClinicExpense {
  id: string;
  clinicId: string;
  branchId: string;
  category: 'rent' | 'salaries' | 'medical_supplies' | 'utilities' | 'marketing' | 'other';
  title: string;
  amount: number;
  spentAt: string;
}

export interface InsuranceCompany {
  id: string;
  clinicId: string;
  name: string;
  contractCode: string;
  clinicCoveragePercent: number;
  patientCopayPercent: number;
  active: boolean;
}

export interface InventoryItem {
  id: string;
  clinicId: string;
  branchId: string;
  name: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  costPerUnit: number;
  updatedAt: string;
}

export interface SubscriptionPaymentRequest {
  id: string;
  clinicId: string;
  clinicName: string;
  planId: string;
  amount: number;
  currency: CurrencyCode;
  method: 'instapay' | 'vodafone_cash' | 'paymob_card' | 'stripe_card';
  referenceNumber: string;
  receiptUrl?: string;
  promoCode?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt?: string;
}

export interface ClinicPatientMessage {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  sender: 'patient' | 'doctor' | 'reception';
  text: string;
  attachmentUrl?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  clinicId?: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  ipAddress?: string;
  isGhostImpersonation?: boolean;
  createdAt: string;
}
