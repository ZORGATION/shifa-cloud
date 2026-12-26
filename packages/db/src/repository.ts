import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_SAAS_PLANS,
  evaluateVitalsRedFlags,
  type AppointmentQueueItem,
  type AuditLogEntry,
  type CareEpisode,
  type CashboxShift,
  type ClinicBranch,
  type ClinicExpense,
  type ClinicMembership,
  type ClinicPatientMessage,
  type ClinicTenant,
  type ClinicalMediaPair,
  type DrugCatalogItem,
  type EncounterRecord,
  type FollowupAlert,
  type GlobalFeatureFlags,
  type InsuranceCompany,
  type InventoryItem,
  type InvoiceRecord,
  type LabResultRecord,
  type MedicalSpecialty,
  type PatientRecord,
  type PlatformAnnouncement,
  type PlatformUser,
  type PrescriptionRecord,
  type SaaSPlan,
  type SecurityEventLog,
  type SubscriptionPaymentRequest,
  type TreatmentPackageRecord,
  type UltraAdminVaultRecord,
  type VitalsReading,
} from '@shifa/shared';
import {
  decryptVaultSecret,
  encryptVaultSecret,
  generateRecoveryCodes,
  hashOneTimeToken,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from './security';
import { isTiDBConfigured, loadSnapshotFromTiDB, syncSnapshotToTiDB } from './tidb';

export interface PlatformDatabaseState {
  version: number;
  ultraAdmin: UltraAdminVaultRecord | null;
  securityEvents: SecurityEventLog[];
  globalFlags: GlobalFeatureFlags;
  sessionRevocations: Record<string, number>; // key: 'GLOBAL' | `clinic:${id}` | `user:${id}` -> timestamp ms
  plans: SaaSPlan[];
  promoCodes: Array<{ code: string; discountPercent: number; active: boolean }>;
  clinics: ClinicTenant[];
  subscriptionPayments: SubscriptionPaymentRequest[];
  branches: ClinicBranch[];
  users: PlatformUser[];
  memberships: ClinicMembership[];
  patients: PatientRecord[];
  careEpisodes: CareEpisode[];
  encounters: EncounterRecord[];
  vitals: VitalsReading[];
  labs: LabResultRecord[];
  mediaPairs: ClinicalMediaPair[];
  prescriptions: PrescriptionRecord[];
  appointments: AppointmentQueueItem[];
  alerts: FollowupAlert[];
  messages: ClinicPatientMessage[];
  shifts: CashboxShift[];
  invoices: InvoiceRecord[];
  packages: TreatmentPackageRecord[];
  expenses: ClinicExpense[];
  insuranceCompanies: InsuranceCompany[];
  inventory: InventoryItem[];
  auditLogs: AuditLogEntry[];
  announcements?: PlatformAnnouncement[];
  customDrugs?: DrugCatalogItem[];
}

function resolveDataDir(): string {
  // On Vercel Serverless / AWS Lambda, /var/task is read-only; /tmp is writable
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const tmpTarget = path.join(os.tmpdir(), 'shifa-cloud-data');
    if (!fs.existsSync(tmpTarget)) {
      fs.mkdirSync(tmpTarget, { recursive: true });
    }
    return tmpTarget;
  }

  try {
    const candidates = [
      path.resolve(process.cwd(), '.data'),
      path.resolve(process.cwd(), '../../.data'),
    ];
    const rootPkg = path.resolve(process.cwd(), '../../package.json');
    const target = fs.existsSync(rootPkg) ? candidates[1] : candidates[0];
    if (!fs.existsSync(target)) {
      fs.mkdirSync(target, { recursive: true });
    }
    return target;
  } catch {
    const fallbackTmp = path.join(os.tmpdir(), 'shifa-cloud-data');
    if (!fs.existsSync(fallbackTmp)) {
      fs.mkdirSync(fallbackTmp, { recursive: true });
    }
    return fallbackTmp;
  }
}

function getVaultFilePath(): string {
  return path.join(resolveDataDir(), 'shifa-cloud-state.json');
}

function getBootstrapTokenFilePath(): string {
  return path.join(resolveDataDir(), 'ULTRA_ADMIN_BOOTSTRAP_TOKEN.txt');
}

export function getOrCreateBootstrapToken(): string {
  if (process.env.ULTRA_ADMIN_BOOTSTRAP_TOKEN && process.env.ULTRA_ADMIN_BOOTSTRAP_TOKEN.trim()) {
    return process.env.ULTRA_ADMIN_BOOTSTRAP_TOKEN.trim();
  }
  const tokenFile = getBootstrapTokenFilePath();
  if (fs.existsSync(tokenFile)) {
    return fs.readFileSync(tokenFile, 'utf8').trim();
  }
  const generated = `SHIFA-ULTRA-${crypto.randomBytes(12).toString('hex').toUpperCase()}`;
  fs.writeFileSync(tokenFile, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

function uid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function buildInitialSeedState(): PlatformDatabaseState {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const in14Days = new Date(now.getTime() + 14 * 86400_000).toISOString();
  const in30Days = new Date(now.getTime() + 30 * 86400_000).toISOString();
  const in45Days = new Date(now.getTime() + 45 * 86400_000).toISOString();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

  const demoClinicId = 'clinic_mansoury_med';
  const mainBranchId = 'branch_cairo_dokki';
  const branch2Id = 'branch_zayed';
  const demoDoctorId = 'usr_dr_karim';
  const demoReceptionId = 'usr_sara_rec';
  const demoNurseId = 'usr_mona_nurse';

  const pat1Id = 'pat_ahmed_elsayed';
  const pat2Id = 'pat_mariam_pregnancy';
  const pat3Id = 'pat_youssef_child';

  return {
    version: 1,
    ultraAdmin: null, // NEVER pre-seeded with default credentials; requires cryptographic bootstrap!
    securityEvents: [
      {
        id: uid('sec'),
        severity: 'info',
        eventType: 'VAULT_INITIALIZED',
        actor: 'SYSTEM_BOOT',
        ipAddress: '127.0.0.1',
        details: 'تم تهيئة خزينة المنصة بنجاح — بانتظار التأسيس المشفر لحساب المالك السيادي Ultra Admin.',
        createdAt: now.toISOString(),
      },
    ],
    globalFlags: {
      registrationsOpen: true,
      aiCopilotGlobalEnabled: true,
      patientPortalGlobalEnabled: true,
      telemedicineGlobalEnabled: true,
      maintenanceMode: false,
      platformBrandNameAr: 'شفاء كلاود (ShifaCloud)',
      platformBrandNameEn: 'ShifaCloud Medical OS',
      instapayHandle: 'shifacloud@instapay',
      vodafoneCashNumber: '01000000000',
    },
    sessionRevocations: {},
    plans: DEFAULT_SAAS_PLANS,
    promoCodes: [
      { code: 'LAUNCH50', discountPercent: 50, active: true },
      { code: 'DOCTOR25', discountPercent: 25, active: true },
    ],
    clinics: [
      {
        id: demoClinicId,
        slug: 'dr-karim-clinic',
        nameAr: 'عيادات د. كريم المنصوري للباطنة والسكر والقلب',
        nameEn: 'Dr. Karim El-Mansoury Internal Medicine & Diabetes Clinics',
        specialty: 'internal_medicine',
        countryCode: '+20',
        currency: 'EGP',
        phone: '01012345678',
        planId: 'plan_pro',
        subscriptionStatus: 'active',
        trialEndsAt: in14Days,
        subscriptionEndsAt: in30Days,
        graceEndsAt: in45Days,
        bookingMode: 'hybrid',
        consultationFee: 450,
        followupFee: 150,
        freeFollowupDays: 14,
        aiUsedThisMonth: 24,
        customFields: [
          {
            id: 'cf_insulin_units',
            labelAr: 'وحدات الإنسولين القاعدي اليومية',
            labelEn: 'Basal Insulin Units/day',
            type: 'number',
            unit: 'IU',
          },
          {
            id: 'cf_diet_adherence',
            labelAr: 'الالتزام بالنظام الغذائي',
            labelEn: 'Diet Adherence',
            type: 'select',
            options: ['ممتاز', 'متوسط', 'ضعيف'],
          },
        ],
        printTemplate: {
          paperSize: 'A5',
          prePrintedPaperMode: false,
          marginTopMm: 14,
          marginBottomMm: 14,
          marginLeftMm: 12,
          marginRightMm: 12,
          headerTitleAr: 'دكتور كريم المنصوري',
          headerTitleEn: 'Dr. Karim El-Mansoury, MD',
          headerSubtitleAr: 'استشاري الباطنة العامة والسكر والغدد الصماء - القصر العيني',
          footerAddressAr: 'فرع الدقي: 24 ش مصدق - فرع الشيخ زايد: توين تاورز عيادة 305',
          footerPhones: '01012345678 - 0233344455',
          accentColor: '#0f766e',
          showQrCode: true,
          showNextFollowup: true,
        },
        createdAt: daysAgo(90),
      },
    ],
    subscriptionPayments: [
      {
        id: 'subpay_demo_1',
        clinicId: demoClinicId,
        clinicName: 'عيادات د. كريم المنصوري للباطنة والسكر والقلب',
        planId: 'plan_pro',
        amount: 850,
        currency: 'EGP',
        method: 'instapay',
        referenceNumber: 'IPN-992837461',
        status: 'approved',
        submittedAt: daysAgo(15),
        reviewedAt: daysAgo(15),
      },
    ],
    branches: [
      {
        id: mainBranchId,
        clinicId: demoClinicId,
        nameAr: 'فرع الدقي الرئيسي',
        nameEn: 'Dokki Main Branch',
        address: '24 شارع مصدق - الدقي - الجيزة',
        phone: '01012345678',
        workingHours: 'السبت - الأربعاء (5 م - 10 م)',
        isMain: true,
      },
      {
        id: branch2Id,
        clinicId: demoClinicId,
        nameAr: 'فرع الشيخ زايد',
        nameEn: 'Sheikh Zayed Branch',
        address: 'توين تاورز - محور 26 يوليو - عيادة 305',
        phone: '01098765432',
        workingHours: 'الأحد والخميس (1 ظ - 6 م)',
        isMain: false,
      },
    ],
    users: [
      {
        id: demoDoctorId,
        email: 'dr.karim@shifacloud.demo',
        phone: '01012345678',
        nameAr: 'د. كريم المنصوري',
        nameEn: 'Dr. Karim El-Mansoury',
        passwordHash: hashPassword('Doctor@2026!'),
        platformRole: 'USER',
        isActive: true,
        createdAt: daysAgo(90),
      },
      {
        id: demoNurseId,
        email: 'nurse.mona@shifacloud.demo',
        phone: '01022223333',
        nameAr: 'ممرضة منى عبد الرحمن',
        nameEn: 'Nurse Mona',
        passwordHash: hashPassword('Nurse@2026!'),
        platformRole: 'USER',
        isActive: true,
        createdAt: daysAgo(85),
      },
      {
        id: demoReceptionId,
        email: 'sara.desk@shifacloud.demo',
        phone: '01044445555',
        nameAr: 'سارة محمود (الاستقبال)',
        nameEn: 'Sara Reception',
        passwordHash: hashPassword('Desk@2026!'),
        platformRole: 'USER',
        isActive: true,
        createdAt: daysAgo(85),
      },
    ],
    memberships: [
      {
        id: 'mem_1',
        clinicId: demoClinicId,
        userId: demoDoctorId,
        branchId: mainBranchId,
        role: 'owner_doctor',
        titleAr: 'استشاري الباطنة والسكر (مالك العيادة)',
        commissionPercent: 100,
        isActive: true,
      },
      {
        id: 'mem_2',
        clinicId: demoClinicId,
        userId: demoNurseId,
        branchId: mainBranchId,
        role: 'nurse',
        titleAr: 'مسؤولة العلامات الحيوية والتجهيز',
        commissionPercent: 0,
        isActive: true,
      },
      {
        id: 'mem_3',
        clinicId: demoClinicId,
        userId: demoReceptionId,
        branchId: mainBranchId,
        role: 'receptionist',
        titleAr: 'مسؤولة الحجوزات والخزينة',
        commissionPercent: 0,
        isActive: true,
      },
    ],
    patients: [
      {
        id: pat1Id,
        clinicId: demoClinicId,
        fileNumber: 'PT-1001',
        fullName: 'أحمد السيد عبد الحميد',
        phone: '01123456789',
        familyHeadPhone: '01123456789',
        relationToHead: 'رب الأسرة',
        gender: 'male',
        birthDate: '1974-05-14',
        bloodGroup: 'A+',
        address: 'المهندسين - الجيزة',
        insuranceCompanyId: 'ins_axa',
        insuranceMemberNumber: 'AXA-884120',
        portalPinCode: '4821',
        allergies: ['Penicillin (بنسلين)'],
        chronicDiseases: ['Type 2 Diabetes Mellitus', 'Hypertension', 'Stage 2 Mild CKD'],
        surgeriesHistory: ['Appendectomy (2011)'],
        ongoingMedications: ['Glucophage XR 1000mg', 'Exforge 5/160mg', 'Marevan 5mg'],
        outstandingBalance: 200,
        createdAt: daysAgo(75),
      },
      {
        id: pat3Id,
        clinicId: demoClinicId,
        fileNumber: 'PT-1002',
        fullName: 'يوسف أحمد السيد',
        phone: '01123456789',
        familyHeadPhone: '01123456789',
        relationToHead: 'ابن (ملف عائلي مرتبط)',
        gender: 'male',
        birthDate: '2021-09-10',
        bloodGroup: 'A+',
        address: 'المهندسين - الجيزة',
        portalPinCode: '4821',
        allergies: [],
        chronicDiseases: ['Mild Bronchial Asthma'],
        surgeriesHistory: [],
        ongoingMedications: [],
        outstandingBalance: 0,
        createdAt: daysAgo(40),
      },
      {
        id: pat2Id,
        clinicId: demoClinicId,
        fileNumber: 'PT-1003',
        fullName: 'مريم طارق الشافعي',
        phone: '01234567890',
        familyHeadPhone: '01234567890',
        relationToHead: 'صاحبة الملف',
        gender: 'female',
        birthDate: '1995-11-02',
        bloodGroup: 'O-',
        address: 'الشيخ زايد - الحي الرابع',
        portalPinCode: '7390',
        allergies: ['NSAID (مسكنات دكلوفيناك)'],
        chronicDiseases: ['Gestational Hypertension Follow-up'],
        surgeriesHistory: [],
        ongoingMedications: ['Aldomet 250mg', 'Feroglobin B12'],
        isPregnant: true,
        lmpDate: daysAgo(168).slice(0, 10), // ~24 weeks pregnant
        outstandingBalance: 0,
        createdAt: daysAgo(60),
      },
    ],
    careEpisodes: [
      {
        id: 'ep_diabetes_1',
        clinicId: demoClinicId,
        patientId: pat1Id,
        title: 'خطة خفض السكر التراكمي HbA1c وضبط الضغط الكلوي',
        category: 'Chronic Endocrinology & Cardio-Renal',
        status: 'active',
        targetGoal: 'الوصول بـ HbA1c تحت 6.8% وضبط الضغط أقل من 130/80 مع حماية الكلى',
        startedAt: daysAgo(75),
        nextFollowupDate: todayIso,
        riskLevel: 'critical',
        summaryNotes: 'انخفض التراكمي من 9.4% إلى 7.6%، لكن المريض سجل قراءة ضغط منزلية مرتفعة أمس 184/112.',
      },
      {
        id: 'ep_preg_2',
        clinicId: demoClinicId,
        patientId: pat2Id,
        title: 'متابعة ضغط وسكر الحمل (الثلث الثاني - الأسبوع 24)',
        category: 'Antenatal Medical Care',
        status: 'active',
        targetGoal: 'استقرار الضغط تحت 135/85 بأدوية آمنة للحمل ومنع تسمم الحمل',
        startedAt: daysAgo(60),
        nextFollowupDate: daysAgo(3).slice(0, 10), // Missed 3 days ago!
        riskLevel: 'watch',
        summaryNotes: 'تحتاج مراجعة صورة الدم وتحليل زلال البول في هذا الأسبوع.',
      },
    ],
    vitals: [
      {
        id: 'vit_1',
        clinicId: demoClinicId,
        patientId: pat1Id,
        source: 'clinic_nurse',
        systolicBp: 158,
        diastolicBp: 96,
        bloodSugarMgDl: 215,
        sugarType: 'random',
        heartRate: 84,
        weightKg: 94,
        heightCm: 176,
        spo2Percent: 98,
        isRedFlag: false,
        redFlagReasons: [],
        recordedAt: daysAgo(60),
      },
      {
        id: 'vit_2',
        clinicId: demoClinicId,
        patientId: pat1Id,
        source: 'clinic_nurse',
        systolicBp: 142,
        diastolicBp: 88,
        bloodSugarMgDl: 168,
        sugarType: 'fasting',
        heartRate: 78,
        weightKg: 91.5,
        heightCm: 176,
        spo2Percent: 98,
        isRedFlag: false,
        redFlagReasons: [],
        recordedAt: daysAgo(30),
      },
      {
        id: 'vit_3',
        clinicId: demoClinicId,
        patientId: pat1Id,
        source: 'patient_home',
        systolicBp: 184,
        diastolicBp: 112,
        bloodSugarMgDl: 268,
        sugarType: 'postprandial',
        heartRate: 94,
        weightKg: 90.8,
        symptomNote: 'صداع في مؤخرة الرأس وزغللة خفيفة بعد العشاء',
        isRedFlag: true,
        redFlagReasons: ['ارتفاع ضغط حرج (184/112 mmHg)', 'ارتفاع شديد بسكر الدم (268 mg/dL)'],
        recordedAt: daysAgo(1),
      },
    ],
    labs: [
      {
        id: 'lab_1',
        clinicId: demoClinicId,
        patientId: pat1Id,
        episodeId: 'ep_diabetes_1',
        title: 'تحاليل السكر التراكمي ووظائف الكلى (بداية الخطة)',
        category: 'lab',
        uploadedBy: 'clinic',
        storageProvider: 'inline_preview',
        reviewedByDoctor: true,
        aiSummary: 'ارتفاع ملحوظ في HbA1c عند 9.4% مع كرياتينين 1.35 mg/dL.',
        metrics: [
          { metricName: 'HbA1c', value: 9.4, unit: '%', refRange: '4.0 - 5.6', isAbnormal: true },
          { metricName: 'Creatinine', value: 1.35, unit: 'mg/dL', refRange: '0.7 - 1.2', isAbnormal: true },
          { metricName: 'LDL', value: 154, unit: 'mg/dL', refRange: '< 100', isAbnormal: true },
        ],
        recordedAt: daysAgo(70),
      },
      {
        id: 'lab_2',
        clinicId: demoClinicId,
        patientId: pat1Id,
        episodeId: 'ep_diabetes_1',
        title: 'متابعة السكر التراكمي ووظائف الكلى (بعد شهرين)',
        category: 'lab',
        uploadedBy: 'patient_home',
        storageProvider: 'cloudinary',
        reviewedByDoctor: false,
        aiSummary: 'تحسن ممتاز في HbA1c إلى 7.6% واستقرار الكرياتينين عند 1.22 mg/dL.',
        metrics: [
          { metricName: 'HbA1c', value: 7.6, unit: '%', refRange: '4.0 - 5.6', isAbnormal: true },
          { metricName: 'Creatinine', value: 1.22, unit: 'mg/dL', refRange: '0.7 - 1.2', isAbnormal: true },
          { metricName: 'LDL', value: 108, unit: 'mg/dL', refRange: '< 100', isAbnormal: true },
        ],
        recordedAt: daysAgo(2),
      },
    ],
    mediaPairs: [
      {
        id: 'mp_1',
        clinicId: demoClinicId,
        patientId: pat1Id,
        episodeId: 'ep_diabetes_1',
        title: 'متابعة التئام قرحة سطحية بالقدم السكرية',
        bodyArea: 'القدم اليمنى - Right Plantar Aspect',
        beforeLabel: 'قبل العلاج (الأسبوع 1)',
        beforeImageUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="#fef2f2"/><circle cx="240" cy="150" r="68" fill="#ef4444" opacity="0.35"/><circle cx="240" cy="150" r="34" fill="#dc2626" opacity="0.75"/><text x="240" y="265" font-family="sans-serif" font-size="16" text-anchor="middle" fill="#991b1b">Before: Erythema 3.4cm &amp; Edema</text></svg>`),
        beforeDate: daysAgo(45).slice(0, 10),
        afterLabel: 'بعد المتابعة (الأسبوع 6)',
        afterImageUrl: 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="#ecfdf5"/><circle cx="240" cy="150" r="24" fill="#10b981" opacity="0.35"/><circle cx="240" cy="150" r="8" fill="#059669" opacity="0.65"/><text x="240" y="265" font-family="sans-serif" font-size="16" text-anchor="middle" fill="#065f46">After: Clean Granulation &amp; 85% Closure</text></svg>`),
        afterDate: daysAgo(3).slice(0, 10),
        doctorComment: 'التئام ممتاز بنسبة 85% بدون علامات عدوى بكتيرية ثانوية.',
      },
    ],
    encounters: [
      {
        id: 'enc_prev_1',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        patientId: pat1Id,
        episodeId: 'ep_diabetes_1',
        doctorId: demoDoctorId,
        doctorName: 'د. كريم المنصوري',
        visitType: 'followup',
        chiefComplaint: 'متابعة السكر التراكمي والضغط مع تنميل خفيف بالأطراف',
        historyOfPresentIllness: 'ملتزم بـ Glucophage XR 1000 و Exforge، التحاليل أظهرت تحسن التراكمي.',
        examinationFindings: 'BP 142/88, Chest clear, CVS S1+S2 normal, pedal pulses intact bilaterally.',
        diagnosis: 'Type 2 Diabetes Mellitus with Essential Hypertension (Improving)',
        icd10Code: 'E11.65',
        planNotes: 'إضافة Jardiance 10mg صباحاً ومراقبة الضغط بالمنزل يومياً.',
        specialtyData: {
          chronicControlStatus: 'انضباط جزئي (Suboptimal)',
          diabeticFootCheck: 'Intact pulses, healing plantar lesion',
          targetHba1c: 6.8,
        },
        customFieldsData: {
          cf_insulin_units: 18,
          cf_diet_adherence: 'متوسط',
        },
        nextFollowupDate: todayIso,
        prescriptionId: 'rx_demo_1',
        createdAt: daysAgo(30),
      },
    ],
    prescriptions: [
      {
        id: 'rx_demo_1',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        patientId: pat1Id,
        encounterId: 'enc_prev_1',
        doctorName: 'د. كريم المنصوري',
        diagnosis: 'Type 2 Diabetes Mellitus + Essential Hypertension (E11 / I10)',
        items: [
          {
            drugId: 'drg_glucophage_xr_1000',
            tradeName: 'Glucophage XR 1000mg',
            activeIngredient: 'Metformin HCl Extended Release',
            form: 'Tablet',
            dosageTextAr: 'قرص وسط وجبة العشاء يومياً',
            frequency: 'مرة مساءً',
            duration: '30 يوماً',
          },
          {
            drugId: 'drg_jardiance_10',
            tradeName: 'Jardiance 10mg Tab',
            activeIngredient: 'Empagliflozin',
            form: 'Tablet',
            dosageTextAr: 'قرص صباحاً مع شرب الماء الكافي',
            frequency: 'مرة صباحاً',
            duration: '30 يوماً',
          },
          {
            drugId: 'drg_exforge_5_160',
            tradeName: 'Exforge 5/160mg Tab',
            activeIngredient: 'Amlodipine + Valsartan',
            form: 'Tablet',
            dosageTextAr: 'قرص واحد يومياً في نفس الموعد',
            frequency: 'مرة يومياً',
            duration: '30 يوماً',
          },
        ],
        requestedInvestigations: ['HbA1c', 'Serum Creatinine & eGFR', 'Lipid Profile'],
        generalInstructionsAr: 'تقليل النشويات، المشي 30 دقيقة يومياً، وتسجيل قراءة الضغط والسكر على بوابة المريض.',
        nextFollowupDate: todayIso,
        qrToken: 'QR-PT1001-RX9921',
        safetyWarningsAcknowledged: [],
        createdAt: daysAgo(30),
      },
    ],
    appointments: [
      {
        id: 'appt_1',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        patientId: pat1Id,
        patientName: 'أحمد السيد عبد الحميد',
        patientPhone: '01123456789',
        doctorId: demoDoctorId,
        doctorName: 'د. كريم المنصوري',
        date: todayIso,
        slotTime: '17:30',
        queueNumber: 1,
        visitType: 'followup',
        status: 'with_doctor',
        bookedVia: 'patient_portal',
        feeAmount: 150,
        isPaid: true,
        notes: 'مراجعة قراءة الضغط الحرجة وتحليل HbA1c الجديد',
        createdAt: now.toISOString(),
      },
      {
        id: 'appt_2',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        patientId: pat2Id,
        patientName: 'مريم طارق الشافعي',
        patientPhone: '01234567890',
        doctorId: demoDoctorId,
        doctorName: 'د. كريم المنصوري',
        date: todayIso,
        slotTime: '18:00',
        queueNumber: 2,
        visitType: 'telemedicine',
        status: 'waiting',
        bookedVia: 'patient_portal',
        telemedicineRoomCode: 'SHIFA-ROOM-MARIAM24',
        feeAmount: 350,
        isPaid: true,
        notes: 'متابعة ضغط الحمل أونلاين - الأسبوع 24',
        createdAt: now.toISOString(),
      },
      {
        id: 'appt_3',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        patientId: pat3Id,
        patientName: 'يوسف أحمد السيد',
        patientPhone: '01123456789',
        doctorId: demoDoctorId,
        doctorName: 'د. كريم المنصوري',
        date: todayIso,
        slotTime: '18:30',
        queueNumber: 3,
        visitType: 'new_visit',
        status: 'vitals_room',
        bookedVia: 'reception',
        feeAmount: 450,
        isPaid: false,
        notes: 'كحة ليلية ومتابعة حساسية الصدر',
        createdAt: now.toISOString(),
      },
    ],
    alerts: [
      {
        id: 'alt_1',
        clinicId: demoClinicId,
        patientId: pat1Id,
        patientName: 'أحمد السيد عبد الحميد',
        patientPhone: '01123456789',
        type: 'red_flag_vitals',
        severity: 'critical',
        title: 'إنذار قراءة منزلية خطرة: ضغط 184/112 وسكر 268',
        description: 'سجل المريض عبر البوابة قراءة ضغط 184/112 mmHg وسكر عشوائي 268 mg/dL مع صداع.',
        isResolved: false,
        createdAt: daysAgo(1),
      },
      {
        id: 'alt_2',
        clinicId: demoClinicId,
        patientId: pat2Id,
        patientName: 'مريم طارق الشافعي',
        patientPhone: '01234567890',
        type: 'missed_followup',
        severity: 'warning',
        title: 'تأخر عن موعد متابعة ضغط الحمل المحدد منذ 3 أيام',
        description: 'الحلقة العلاجية: متابعة ضغط الحمل الأسبوع 24 — يمكن إرسال تذكير واتساب بضغطة زر.',
        isResolved: false,
        createdAt: daysAgo(1),
      },
      {
        id: 'alt_3',
        clinicId: demoClinicId,
        patientId: pat1Id,
        patientName: 'أحمد السيد عبد الحميد',
        patientPhone: '01123456789',
        type: 'unreviewed_lab',
        severity: 'warning',
        title: 'تحليل جديد مرفوع من المريض بانتظار المراجعة (HbA1c 7.6%)',
        description: 'قام المريض برفع نتيجة التحاليل الدورية من المنزل وتم استخراج القيم للمنحنى البياني.',
        isResolved: false,
        createdAt: daysAgo(2),
      },
    ],
    messages: [
      {
        id: 'msg_1',
        clinicId: demoClinicId,
        patientId: pat1Id,
        patientName: 'أحمد السيد عبد الحميد',
        sender: 'patient',
        text: 'يا دكتور سجلت قراءة الضغط امبارح بالليل كانت عالية شوية ورفعت تحليل التراكمي الجديد قبل موعدي اليوم.',
        createdAt: daysAgo(1),
      },
      {
        id: 'msg_2',
        clinicId: demoClinicId,
        patientId: pat1Id,
        patientName: 'أحمد السيد عبد الحميد',
        sender: 'doctor',
        text: 'ألف سلامة يا أستاذ أحمد، وصلني التنبيه وراجعت التراكمي ممتاز، هنظبط جرعة الضغط في زيارة اليوم بإذن الله.',
        createdAt: daysAgo(1),
      },
    ],
    shifts: [
      {
        id: 'shf_today',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        openedByUserName: 'سارة محمود (الاستقبال)',
        openedAt: now.toISOString(),
        openingBalance: 1000,
        cashTotal: 1350,
        cardTotal: 900,
        instapayTotal: 1250,
        walletTotal: 350,
        expensesTotal: 400,
        status: 'open',
      },
    ],
    invoices: [
      {
        id: 'inv_1',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        patientId: pat1Id,
        patientName: 'أحمد السيد عبد الحميد',
        doctorId: demoDoctorId,
        serviceTitle: 'استشارة متابعة أمراض مزمنة + رسم قلب',
        totalAmount: 500,
        insuranceCoveredAmount: 350,
        discountAmount: 0,
        paidAmount: 150,
        remainingAmount: 0,
        paymentMethod: 'instapay',
        insuranceCompanyId: 'ins_axa',
        shiftId: 'shf_today',
        createdAt: now.toISOString(),
      },
      {
        id: 'inv_2',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        patientId: pat2Id,
        patientName: 'مريم طارق الشافعي',
        doctorId: demoDoctorId,
        serviceTitle: 'استشارة متابعة حمل أونلاين (Telemedicine)',
        totalAmount: 350,
        insuranceCoveredAmount: 0,
        discountAmount: 0,
        paidAmount: 350,
        remainingAmount: 0,
        paymentMethod: 'wallet',
        shiftId: 'shf_today',
        createdAt: now.toISOString(),
      },
    ],
    packages: [
      {
        id: 'pkg_1',
        clinicId: demoClinicId,
        patientId: pat1Id,
        patientName: 'أحمد السيد عبد الحميد',
        packageName: 'باقة المتابعة الدورية الشاملة للسكري والقلب (6 زيارات + رسم قلب)',
        totalSessions: 6,
        completedSessions: 3,
        totalPrice: 2400,
        paidAmount: 2200,
        nextInstallmentDate: in14Days.slice(0, 10),
        status: 'active',
        createdAt: daysAgo(60),
      },
    ],
    expenses: [
      {
        id: 'exp_1',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        category: 'medical_supplies',
        title: 'شرائط قياس السكر ومستلزمات تعقيم وجوانتيات',
        amount: 400,
        spentAt: todayIso,
      },
    ],
    insuranceCompanies: [
      {
        id: 'ins_axa',
        clinicId: demoClinicId,
        name: 'أكسا للتأمين الطبي (AXA Healthcare)',
        contractCode: 'AXA-EG-2026',
        clinicCoveragePercent: 80,
        patientCopayPercent: 20,
        active: true,
      },
      {
        id: 'ins_syndicate',
        clinicId: demoClinicId,
        name: 'مشروع علاج نقابة المهندسين',
        contractCode: 'ENG-SYN-77',
        clinicCoveragePercent: 70,
        patientCopayPercent: 30,
        active: true,
      },
    ],
    inventory: [
      {
        id: 'inv_item_1',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        name: 'شرائط جهاز قياس السكر (GlucoCheck Strips)',
        unit: 'علبة 50 شريط',
        quantity: 3,
        minThreshold: 5,
        costPerUnit: 320,
        updatedAt: now.toISOString(),
      },
      {
        id: 'inv_item_2',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        name: 'ورق رسم قلب حراري (ECG Thermal Roll)',
        unit: 'بكرة',
        quantity: 12,
        minThreshold: 4,
        costPerUnit: 95,
        updatedAt: now.toISOString(),
      },
      {
        id: 'inv_item_3',
        clinicId: demoClinicId,
        branchId: mainBranchId,
        name: 'سرنجات وكانيولات معقمة',
        unit: 'علبة',
        quantity: 8,
        minThreshold: 3,
        costPerUnit: 180,
        updatedAt: now.toISOString(),
      },
    ],
    auditLogs: [
      {
        id: uid('aud'),
        clinicId: demoClinicId,
        actorId: demoDoctorId,
        actorName: 'د. كريم المنصوري',
        actorRole: 'owner_doctor',
        action: 'CREATE_PRESCRIPTION',
        entityType: 'prescription',
        entityId: 'rx_demo_1',
        details: 'إصدار روشتة إلكترونية للمريض أحمد السيد مع فحص الأمان الدوائي.',
        createdAt: daysAgo(30),
      },
    ],
  };
}

let memoryState: PlatformDatabaseState | null = null;
let tidbHydrated = false;

export async function readState(): Promise<PlatformDatabaseState> {
  if (!memoryState) {
    const filePath = getVaultFilePath();
    if (fs.existsSync(filePath)) {
      try {
        memoryState = JSON.parse(fs.readFileSync(filePath, 'utf8')) as PlatformDatabaseState;
      } catch {
        memoryState = buildInitialSeedState();
      }
    } else {
      memoryState = buildInitialSeedState();
      fs.writeFileSync(filePath, JSON.stringify(memoryState, null, 2), 'utf8');
    }
  }

  // In serverless environments (Vercel), always pull fresh snapshot from TiDB when configured
  if (isTiDBConfigured() && (!tidbHydrated || Boolean(process.env.VERCEL))) {
    tidbHydrated = true;
    const remote = await loadSnapshotFromTiDB<PlatformDatabaseState>('MASTER_PLATFORM_STATE_V1');
    if (remote && remote.version) {
      memoryState = remote;
      try {
        fs.writeFileSync(getVaultFilePath(), JSON.stringify(memoryState, null, 2), 'utf8');
      } catch {
        // ignore cache write warning
      }
    } else if (memoryState) {
      await syncSnapshotToTiDB('MASTER_PLATFORM_STATE_V1', memoryState);
    }
  }

  // Ensure bootstrap token file exists whenever Ultra Admin is not yet bootstrapped
  if (!memoryState.ultraAdmin) {
    getOrCreateBootstrapToken();
  }

  return memoryState;
}

export async function writeState(mutator: (draft: PlatformDatabaseState) => void): Promise<PlatformDatabaseState> {
  const current = await readState();
  const prevUltra = current.ultraAdmin;

  mutator(current);

  // ==========================================================================
  // DATABASE-LEVEL IMMUTABLE SOVEREIGN GUARD
  // Once Ultra Admin is bootstrapped with immutableLock=true, NO code path
  // can ever delete it, remove immutableLock, or change its ID.
  // ==========================================================================
  if (prevUltra && prevUltra.immutableLock) {
    if (
      !current.ultraAdmin ||
      current.ultraAdmin.id !== 'SOVEREIGN_ULTRA_ADMIN' ||
      current.ultraAdmin.immutableLock !== true
    ) {
      current.ultraAdmin = prevUltra;
      throw new Error('SOVEREIGN_IMMUTABLE_VIOLATION: Ultra Admin account cannot be deleted or downgraded.');
    }
  }

  const filePath = getVaultFilePath();
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(current, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);

  if (isTiDBConfigured()) {
    await syncSnapshotToTiDB('MASTER_PLATFORM_STATE_V1', current);
  }
  return current;
}

export async function logSecurityEvent(
  severity: SecurityEventLog['severity'],
  eventType: string,
  actor: string,
  ipAddress: string,
  details: string,
): Promise<void> {
  await writeState((s) => {
    s.securityEvents.unshift({
      id: uid('sec'),
      severity,
      eventType,
      actor,
      ipAddress,
      details,
      createdAt: new Date().toISOString(),
    });
    if (s.securityEvents.length > 300) s.securityEvents.length = 300;
  });
}

export async function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<void> {
  await writeState((s) => {
    s.auditLogs.unshift({
      ...entry,
      id: uid('aud'),
      createdAt: new Date().toISOString(),
    });
    if (s.auditLogs.length > 500) s.auditLogs.length = 500;
  });
}

// ============================================================================
// SOVEREIGN ULTRA ADMIN OPERATIONS
// ============================================================================
export async function getUltraVaultPublicStatus() {
  const state = await readState();
  return {
    isBootstrapped: Boolean(state.ultraAdmin),
    tidbConnected: isTiDBConfigured(),
    bootstrapTokenFileHint: state.ultraAdmin ? null : '.data/ULTRA_ADMIN_BOOTSTRAP_TOKEN.txt',
    displayName: state.ultraAdmin?.displayName ?? null,
    lastLoginAt: state.ultraAdmin?.lastLoginAt ?? null,
    trustedDevicesCount: state.ultraAdmin?.trustedDevices.length ?? 0,
    remainingRecoveryCodes: state.ultraAdmin?.recoveryCodeHashes.length ?? 0,
  };
}

export async function bootstrapSovereignUltraAdmin(params: {
  bootstrapToken: string;
  username: string;
  email: string;
  displayName: string;
  password: string;
  totpSecretBase32: string;
  totpVerificationCode: string;
  deviceFingerprint: string;
  deviceLabel: string;
  ipAddress: string;
  userAgent: string;
  allowedIps?: string[];
}): Promise<{ recoveryCodesPlain: string[] }> {
  const state = await readState();
  if (state.ultraAdmin) {
    await logSecurityEvent(
      'critical',
      'ILLEGAL_REBOOTSTRAP_ATTEMPT',
      params.username || 'UNKNOWN',
      params.ipAddress,
      'محاولة مرفوضة لإعادة تأسيس حساب Ultra Admin بعد قفله السيادي.',
    );
    throw new Error('ULTRA_ADMIN_ALREADY_BOOTSTRAPPED');
  }

  const expectedToken = getOrCreateBootstrapToken();
  if (
    !params.bootstrapToken ||
    params.bootstrapToken.trim() !== expectedToken
  ) {
    await logSecurityEvent(
      'critical',
      'INVALID_BOOTSTRAP_TOKEN',
      params.username || 'UNKNOWN',
      params.ipAddress,
      'رمز التأسيس المشفر غير صحيح أثناء محاولة تهيئة Ultra Admin.',
    );
    throw new Error('INVALID_BOOTSTRAP_TOKEN');
  }

  if (params.password.length < 10) {
    throw new Error('WEAK_PASSWORD_MIN_10_CHARS');
  }

  if (!verifyTotpCode(params.totpSecretBase32, params.totpVerificationCode)) {
    throw new Error('INVALID_TOTP_VERIFICATION_CODE');
  }

  const { plainCodes, codeHashes } = generateRecoveryCodes(8);
  const nowIso = new Date().toISOString();

  await writeState((s) => {
    s.ultraAdmin = {
      id: 'SOVEREIGN_ULTRA_ADMIN',
      username: params.username.trim().toLowerCase(),
      email: params.email.trim().toLowerCase(),
      displayName: params.displayName.trim() || 'Platform Sovereign Owner',
      passwordHash: hashPassword(params.password),
      totpSecretEncrypted: encryptVaultSecret(params.totpSecretBase32),
      totpEnabled: true,
      recoveryCodeHashes: codeHashes,
      trustedDevices: [
        {
          id: uid('dev'),
          label: params.deviceLabel || 'Primary Sovereign Workstation',
          fingerprintHash: params.deviceFingerprint,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent.slice(0, 180),
          approvedAt: nowIso,
          lastSeenAt: nowIso,
        },
      ],
      passkeys: [],
      allowedIps: (params.allowedIps ?? []).filter(Boolean),
      immutableLock: true,
      bootstrappedAt: nowIso,
      lastLoginAt: nowIso,
      failedAttempts: 0,
    };
    s.securityEvents.unshift({
      id: uid('sec'),
      severity: 'info',
      eventType: 'SOVEREIGN_ULTRA_ADMIN_BOOTSTRAPPED',
      actor: params.email,
      ipAddress: params.ipAddress,
      details: 'تم تأسيس وقفل حساب Ultra Admin السيادي بنجاح مع تفعيل TOTP وأكواد الطوارئ.',
      createdAt: nowIso,
    });
  });

  // Remove plaintext bootstrap token file after one-time consumption!
  const tokenFile = getBootstrapTokenFilePath();
  if (fs.existsSync(tokenFile)) {
    try {
      fs.unlinkSync(tokenFile);
    } catch {
      // ignore
    }
  }

  return { recoveryCodesPlain: plainCodes };
}

export async function authenticateSovereignUltraAdmin(params: {
  identifier: string;
  password: string;
  mfaCode: string;
  deviceFingerprint: string;
  deviceLabel?: string;
  ipAddress: string;
  userAgent: string;
}): Promise<{ ultra: UltraAdminVaultRecord; usedRecoveryCode: boolean }> {
  const state = await readState();
  const ultra = state.ultraAdmin;
  if (!ultra) {
    throw new Error('ULTRA_ADMIN_NOT_BOOTSTRAPPED');
  }

  // Check IP allowlist if configured
  const envAllowedIps = (process.env.ULTRA_ADMIN_ALLOWED_IPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const effectiveAllowedIps = ultra.allowedIps.length > 0 ? ultra.allowedIps : envAllowedIps;
  if (effectiveAllowedIps.length > 0 && !effectiveAllowedIps.includes(params.ipAddress)) {
    await logSecurityEvent(
      'critical',
      'BLOCKED_IP_ATTEMPT',
      params.identifier,
      params.ipAddress,
      `تم حظر محاولة دخول من عنوان IP غير مدرج بالقائمة البيضاء (${params.ipAddress}).`,
    );
    throw new Error('IP_NOT_ALLOWLISTED');
  }

  // Check brute-force temporary lock
  if (ultra.lockedUntil && new Date(ultra.lockedUntil).getTime() > Date.now()) {
    await logSecurityEvent(
      'warning',
      'LOCKED_VAULT_HIT',
      params.identifier,
      params.ipAddress,
      `محاولة دخول أثناء فترة الحظر الأمني المؤقت حتى ${ultra.lockedUntil}.`,
    );
    throw new Error('VAULT_TEMPORARILY_LOCKED');
  }

  const normalizedId = params.identifier.trim().toLowerCase();
  const idMatches = normalizedId === ultra.username || normalizedId === ultra.email;
  const passwordMatches = verifyPassword(params.password, ultra.passwordHash);

  if (!idMatches || !passwordMatches) {
    await recordUltraFailedAttempt(params.identifier, params.ipAddress, 'كلمة مرور أو اسم مستخدم غير صحيح');
    throw new Error('INVALID_CREDENTIALS');
  }

  // Verify TOTP or one-time emergency recovery code
  const decryptedSecret = decryptVaultSecret(ultra.totpSecretEncrypted);
  const totpValid = verifyTotpCode(decryptedSecret, params.mfaCode);
  let usedRecoveryCode = false;
  let matchedRecoveryHash: string | null = null;

  if (!totpValid) {
    const candidateHash = hashOneTimeToken(params.mfaCode);
    if (ultra.recoveryCodeHashes.includes(candidateHash)) {
      usedRecoveryCode = true;
      matchedRecoveryHash = candidateHash;
    }
  }

  if (!totpValid && !usedRecoveryCode) {
    await recordUltraFailedAttempt(params.identifier, params.ipAddress, 'فشل التحقق الثنائي MFA / TOTP');
    throw new Error('INVALID_MFA_CODE');
  }

  const nowIso = new Date().toISOString();
  await writeState((s) => {
    if (!s.ultraAdmin) return;
    s.ultraAdmin.failedAttempts = 0;
    s.ultraAdmin.lockedUntil = undefined;
    s.ultraAdmin.lastLoginAt = nowIso;

    if (matchedRecoveryHash) {
      s.ultraAdmin.recoveryCodeHashes = s.ultraAdmin.recoveryCodeHashes.filter(
        (h) => h !== matchedRecoveryHash,
      );
    }

    const existingDevice = s.ultraAdmin.trustedDevices.find(
      (d) => d.fingerprintHash === params.deviceFingerprint,
    );
    if (existingDevice) {
      existingDevice.lastSeenAt = nowIso;
      existingDevice.ipAddress = params.ipAddress;
    } else {
      s.ultraAdmin.trustedDevices.push({
        id: uid('dev'),
        label: params.deviceLabel || 'Approved Sovereign Session Device',
        fingerprintHash: params.deviceFingerprint,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent.slice(0, 180),
        approvedAt: nowIso,
        lastSeenAt: nowIso,
      });
    }

    s.securityEvents.unshift({
      id: uid('sec'),
      severity: usedRecoveryCode ? 'warning' : 'info',
      eventType: usedRecoveryCode ? 'ULTRA_LOGIN_VIA_RECOVERY_CODE' : 'ULTRA_LOGIN_SUCCESS',
      actor: s.ultraAdmin.email,
      ipAddress: params.ipAddress,
      details: usedRecoveryCode
        ? 'تم الدخول لحساب Ultra Admin باستخدام كود استرداد طوارئ لمرة واحدة (تم إتلاف الكود المستهلك).'
        : 'دخول موثق ناجح إلى بوابة Ultra Admin عبر كلمة المرور + رمز TOTP.',
      createdAt: nowIso,
    });
  });

  const refreshed = await readState();
  return { ultra: refreshed.ultraAdmin!, usedRecoveryCode };
}

async function recordUltraFailedAttempt(actor: string, ipAddress: string, reason: string) {
  await writeState((s) => {
    if (!s.ultraAdmin) return;
    s.ultraAdmin.failedAttempts += 1;
    let lockDetail = reason;
    if (s.ultraAdmin.failedAttempts >= 5) {
      const lockMinutes = Math.min(60, 5 * Math.pow(2, s.ultraAdmin.failedAttempts - 5));
      s.ultraAdmin.lockedUntil = new Date(Date.now() + lockMinutes * 60_000).toISOString();
      lockDetail = `${reason} — تم تفعيل الحظر التصاعدي لمدة ${lockMinutes} دقيقة!`;
    }
    s.securityEvents.unshift({
      id: uid('sec'),
      severity: s.ultraAdmin.failedAttempts >= 3 ? 'critical' : 'warning',
      eventType: 'ULTRA_AUTH_FAILED',
      actor,
      ipAddress,
      details: `${lockDetail} (محاولة رقم ${s.ultraAdmin.failedAttempts})`,
      createdAt: new Date().toISOString(),
    });
  });
}

export async function verifyUltraStepUpMfa(mfaCode: string, ipAddress: string): Promise<boolean> {
  const state = await readState();
  const ultra = state.ultraAdmin;
  if (!ultra) return false;
  const secret = decryptVaultSecret(ultra.totpSecretEncrypted);
  if (verifyTotpCode(secret, mfaCode)) {
    await logSecurityEvent(
      'info',
      'STEP_UP_VERIFIED',
      ultra.email,
      ipAddress,
      'تم تأكيد الهوية الثانوي (Step-Up MFA) لتنفيذ إجراء سيادي حساس.',
    );
    return true;
  }
  const candidateHash = hashOneTimeToken(mfaCode);
  if (ultra.recoveryCodeHashes.includes(candidateHash)) {
    await writeState((s) => {
      if (!s.ultraAdmin) return;
      s.ultraAdmin.recoveryCodeHashes = s.ultraAdmin.recoveryCodeHashes.filter(
        (h) => h !== candidateHash,
      );
    });
    return true;
  }
  await logSecurityEvent(
    'warning',
    'STEP_UP_FAILED',
    ultra.email,
    ipAddress,
    'فشل رمز التأكيد الثانوي Step-Up MFA لإجراء حساس.',
  );
  return false;
}

// ============================================================================
// TENANT ISOLATION & SUBSCRIPTION ENFORCEMENT HELPERS
// ============================================================================
export function computeEffectiveClinicStatus(clinic: ClinicTenant): ClinicTenant['subscriptionStatus'] {
  if (clinic.subscriptionStatus === 'vip_lifetime' || clinic.subscriptionStatus === 'suspended') {
    return clinic.subscriptionStatus;
  }
  const now = Date.now();
  if (clinic.subscriptionStatus === 'trial') {
    const trialEnd = new Date(clinic.trialEndsAt).getTime();
    if (now <= trialEnd) return 'trial';
    const graceEnd = new Date(clinic.graceEndsAt).getTime();
    return now <= graceEnd ? 'grace_readonly' : 'suspended';
  }
  const subEnd = new Date(clinic.subscriptionEndsAt).getTime();
  if (now <= subEnd) return 'active';
  const graceEnd = new Date(clinic.graceEndsAt).getTime();
  return now <= graceEnd ? 'grace_readonly' : 'suspended';
}

export function assertClinicWritable(clinic: ClinicTenant, isUltraOverride = false): void {
  if (isUltraOverride) return;
  const status = computeEffectiveClinicStatus(clinic);
  if (status === 'grace_readonly') {
    throw new Error('CLINIC_IN_GRACE_READONLY: الاشتراك في فترة السماح (عرض وتصدير البيانات فقط) — يرجى التجديد لإضافة سجلات جديدة.');
  }
  if (status === 'suspended') {
    throw new Error('CLINIC_SUSPENDED: الحساب متوقف مؤقتاً لحين تجديد الاشتراك.');
  }
}

export { uid, evaluateVitalsRedFlags };
