import type { MedicalSpecialty, PrescriptionItem, SaaSPlan } from './types';

export const DEFAULT_SAAS_PLANS: SaaSPlan[] = [
  {
    id: 'plan_starter',
    code: 'starter',
    nameAr: 'باقة العيادة الفردية (Starter)',
    nameEn: 'Solo Clinic Starter',
    priceMonthlyEgp: 450,
    priceMonthlyUsd: 15,
    maxBranches: 1,
    maxDoctors: 1,
    maxStaff: 3,
    monthlyAiQuota: 80,
    telemedicineEnabled: false,
    whatsappApiEnabled: false,
    customPrintEnabled: true,
  },
  {
    id: 'plan_pro',
    code: 'pro',
    nameAr: 'باقة المتابعة الذكية (Pro AI)',
    nameEn: 'Smart Follow-up Pro AI',
    priceMonthlyEgp: 850,
    priceMonthlyUsd: 29,
    maxBranches: 3,
    maxDoctors: 4,
    maxStaff: 10,
    monthlyAiQuota: 500,
    telemedicineEnabled: true,
    whatsappApiEnabled: true,
    customPrintEnabled: true,
    highlight: true,
  },
  {
    id: 'plan_center',
    code: 'medical_center',
    nameAr: 'باقة المراكز الطبية متعددة التخصصات',
    nameEn: 'Polyclinic & Medical Center',
    priceMonthlyEgp: 1850,
    priceMonthlyUsd: 59,
    maxBranches: 15,
    maxDoctors: 30,
    maxStaff: 100,
    monthlyAiQuota: 2500,
    telemedicineEnabled: true,
    whatsappApiEnabled: true,
    customPrintEnabled: true,
  },
];

export interface SpecialtyConfig {
  id: MedicalSpecialty;
  nameAr: string;
  nameEn: string;
  icon: string;
  quickMetrics: string[];
  templateFields: Array<{
    key: string;
    labelAr: string;
    labelEn: string;
    type: 'text' | 'number' | 'select' | 'dental_chart' | 'pregnancy_calc' | 'growth_chart';
    options?: string[];
    placeholder?: string;
  }>;
}

export const SPECIALTY_CATALOG: Record<MedicalSpecialty, SpecialtyConfig> = {
  internal_medicine: {
    id: 'internal_medicine',
    nameAr: 'باطنة عامة وسكر وغدد',
    nameEn: 'Internal Medicine & Endocrinology',
    icon: 'Stethoscope',
    quickMetrics: ['HbA1c %', 'Fasting Glucose', 'Creatinine', 'eGFR', 'LDL Cholesterol', 'TSH'],
    templateFields: [
      {
        key: 'chronicControlStatus',
        labelAr: 'مستوى انضباط المرض المزمن',
        labelEn: 'Chronic Control Status',
        type: 'select',
        options: ['منضبط تماماً (Controlled)', 'انضباط جزئي (Suboptimal)', 'غير منضبط / يحتاج تعديل جرعات (Uncontrolled)'],
      },
      {
        key: 'diabeticFootCheck',
        labelAr: 'فحص القدم والأعصاب الطرفية',
        labelEn: 'Peripheral Neuropathy & Foot Exam',
        type: 'text',
        placeholder: 'Intact pulses, monofilament normal...',
      },
      {
        key: 'targetHba1c',
        labelAr: 'الهدف العلاجي لـ HbA1c (%)',
        labelEn: 'Target HbA1c (%)',
        type: 'number',
        placeholder: '6.5',
      },
    ],
  },
  pediatrics: {
    id: 'pediatrics',
    nameAr: 'طب الأطفال وحديثي الولادة',
    nameEn: 'Pediatrics & Neonatology',
    icon: 'Baby',
    quickMetrics: ['Weight (kg)', 'Height (cm)', 'Head Circumference (cm)', 'Hemoglobin', 'Bilirubin'],
    templateFields: [
      {
        key: 'growthChart',
        labelAr: 'تقييم منحنيات النمو (الوزن والطول ومحيط الرأس)',
        labelEn: 'WHO Growth Percentiles Tracker',
        type: 'growth_chart',
      },
      {
        key: 'headCircumferenceCm',
        labelAr: 'محيط الرأس (سم)',
        labelEn: 'Head Circumference (cm)',
        type: 'number',
        placeholder: '46',
      },
      {
        key: 'vaccinationStatus',
        labelAr: 'حالة التطعيمات الأساسية والإضافية',
        labelEn: 'Vaccination Status',
        type: 'select',
        options: ['مكتملة حسب العمر (Up-to-date)', 'متأخر عن جرعة (Delayed)', 'تم إعطاء تطعيم اليوم'],
      },
      {
        key: 'feedingType',
        labelAr: 'نمط التغذية',
        labelEn: 'Feeding Pattern',
        type: 'select',
        options: ['رضاعة طبيعية', 'لبن صناعي', 'مختلط', 'تغذية تكميلية / أكل عادي'],
      },
    ],
  },
  obgyn: {
    id: 'obgyn',
    nameAr: 'النساء والتوليد ومتابعة الحمل',
    nameEn: 'Obstetrics & Gynecology',
    icon: 'HeartPulse',
    quickMetrics: ['Gestational Week', 'Fetal Heart Rate (bpm)', 'Fetal Weight (g)', 'Hemoglobin', 'Fasting Sugar'],
    templateFields: [
      {
        key: 'pregnancyCalc',
        labelAr: 'حاسبة عمر الحمل وموعد الولادة المتوقع (LMP -> GA & EDD)',
        labelEn: 'Gestational Age & EDD Calculator',
        type: 'pregnancy_calc',
      },
      {
        key: 'gravidaPara',
        labelAr: 'معادلة الحمل والولادة (G / P / A)',
        labelEn: 'Gravida / Para / Abortion',
        type: 'text',
        placeholder: 'G3 P2 +0',
      },
      {
        key: 'ultrasoundFindings',
        labelAr: 'نتائج السونار ونبض الجنين والمشيمة',
        labelEn: 'OB Ultrasound (FHR, Placenta, AFI, EFW)',
        type: 'text',
        placeholder: 'Single viable fetus, FHR 146 bpm, Anterior placenta, AFI adequate...',
      },
      {
        key: 'pregnancyRisk',
        labelAr: 'تصنيف خطورة الحمل',
        labelEn: 'Pregnancy Risk Level',
        type: 'select',
        options: ['حمل طبيعي منخفض الخطورة', 'متابعة دقيقة (ضغط / سكر حمل)', 'حمل عالي الخطورة (High-Risk)'],
      },
    ],
  },
  dentistry: {
    id: 'dentistry',
    nameAr: 'طب وجراحة وتجميل الأسنان',
    nameEn: 'Dentistry & Oral Surgery',
    icon: 'Smile',
    quickMetrics: ['Treated Teeth Count', 'Pocket Depth (mm)', 'Pain VAS'],
    templateFields: [
      {
        key: 'dentalOdontogram',
        labelAr: 'مخطط الأسنان التفاعلي (32 سن - FDI Odontogram)',
        labelEn: 'Interactive 32-Tooth FDI Odontogram',
        type: 'dental_chart',
      },
      {
        key: 'procedurePerformed',
        labelAr: 'الإجراء السني المنفذ بالجلسة',
        labelEn: 'Dental Procedure Performed',
        type: 'select',
        options: [
          'كشف وتخطيط علاجي',
          'حشو تجميلي (Composite Restoration)',
          'علاج جذور (Root Canal / Endo)',
          'خلع عادي / جراحي (Extraction)',
          'تركيبات ثابتة / زيركون (Crown/Bridge)',
          'زراعة أسنان (Implant Stage)',
          'تنظيف جير وتلميع (Scaling & Polishing)',
        ],
      },
    ],
  },
  orthopedics: {
    id: 'orthopedics',
    nameAr: 'جراحة العظام والمفاصل والتأهيل',
    nameEn: 'Orthopedics & Rehabilitation',
    icon: 'Activity',
    quickMetrics: ['ROM Degrees', 'Pain Score (0-10)', 'Vitamin D', 'Uric Acid', 'ESR'],
    templateFields: [
      {
        key: 'affectedJoint',
        labelAr: 'المفصل / الفقرات المصابة والجهة',
        labelEn: 'Affected Joint / Spine Region & Side',
        type: 'text',
        placeholder: 'Right Knee / L4-L5 Lumbar Spine',
      },
      {
        key: 'rangeOfMotion',
        labelAr: 'مدى الحركة والقوة العضلية (ROM & Power)',
        labelEn: 'Range of Motion & Motor Power',
        type: 'text',
        placeholder: 'Flexion 115 deg, McMurray negative, Power 5/5...',
      },
      {
        key: 'rehabPhase',
        labelAr: 'مرحلة التأهيل والعلاج الطبيعي',
        labelEn: 'Rehabilitation Phase',
        type: 'select',
        options: ['تسكين وتثبيت حاد', 'استعادة مدى الحركة', 'تقوية عضلية', 'عودة للنشاط الكامل'],
      },
    ],
  },
  dermatology: {
    id: 'dermatology',
    nameAr: 'الجلدية والتجميل والليزر',
    nameEn: 'Dermatology, Aesthetics & Laser',
    icon: 'Sparkles',
    quickMetrics: ['Session Number', 'Laser Fluence (J/cm2)', 'Ferritin', 'Zinc'],
    templateFields: [
      {
        key: 'fitzpatrickType',
        labelAr: 'درجة البشرة (Fitzpatrick Skin Type)',
        labelEn: 'Fitzpatrick Skin Type',
        type: 'select',
        options: ['Type I', 'Type II', 'Type III', 'Type IV', 'Type V', 'Type VI'],
      },
      {
        key: 'aestheticParameters',
        labelAr: 'معايير الجلسة / المعايرة (ليزر، فيلر، بوتوكس، تقشير)',
        labelEn: 'Session Device / Injection Parameters',
        type: 'text',
        placeholder: 'Alexandrite 755nm, 14 J/cm2, 18mm spot...',
      },
    ],
  },
  cardiology: {
    id: 'cardiology',
    nameAr: 'أمراض القلب والأوعية الدموية',
    nameEn: 'Cardiology & Vascular',
    icon: 'Heart',
    quickMetrics: ['Ejection Fraction (EF %)', 'Systolic BP', 'LDL', 'INR', 'Troponin'],
    templateFields: [
      {
        key: 'ecgFindings',
        labelAr: 'تقرير رسم القلب (ECG)',
        labelEn: 'ECG Findings',
        type: 'text',
        placeholder: 'Normal Sinus Rhythm, HR 74 bpm, no ST-T changes...',
      },
      {
        key: 'echoEfPercent',
        labelAr: 'كفاءة عضلة القلب بالإيكو (LVEF %)',
        labelEn: 'Echocardiography LVEF (%)',
        type: 'number',
        placeholder: '58',
      },
      {
        key: 'nyhaClass',
        labelAr: 'تصنيف المجهود (NYHA Class)',
        labelEn: 'NYHA Functional Class',
        type: 'select',
        options: ['Class I', 'Class II', 'Class III', 'Class IV'],
      },
    ],
  },
  general: {
    id: 'general',
    nameAr: 'طب الأسرة والممارس العام',
    nameEn: 'Family Medicine & General Practice',
    icon: 'ClipboardPlus',
    quickMetrics: ['Systolic BP', 'Random Sugar', 'BMI', 'Hemoglobin'],
    templateFields: [
      {
        key: 'systemReview',
        labelAr: 'مراجعة الأجهزة الحيوية (ROS)',
        labelEn: 'Review of Systems',
        type: 'text',
        placeholder: 'Chest clear, CVS S1+S2, Abdomen soft lax...',
      },
    ],
  },
};

export interface DrugCatalogItem {
  id: string;
  tradeName: string;
  activeIngredient: string;
  form: string;
  category: string;
  allergyGroup?: string;
  pregnancyUnsafe?: boolean;
  renalCaution?: boolean;
  interactionTags: string[];
  interactsWithTags: string[];
  defaultDosageAr: string;
  defaultFrequency: string;
  defaultDuration: string;
}

export const DRUGS_CATALOG: DrugCatalogItem[] = [
  {
    id: 'drg_augmentin_1g',
    tradeName: 'Augmentin 1g Tab',
    activeIngredient: 'Amoxicillin + Clavulanic Acid',
    form: 'Tablet',
    category: 'Antibiotic',
    allergyGroup: 'penicillin',
    pregnancyUnsafe: false,
    interactionTags: ['penicillin'],
    interactsWithTags: ['methotrexate', 'warfarin'],
    defaultDosageAr: 'قرص كل 12 ساعة بعد الأكل',
    defaultFrequency: 'كل 12 ساعة',
    defaultDuration: '7 أيام',
  },
  {
    id: 'drg_hibiotic_600',
    tradeName: 'Hibiotic 600mg Susp',
    activeIngredient: 'Amoxicillin + Clavulanic Acid',
    form: 'Suspension',
    category: 'Pediatric Antibiotic',
    allergyGroup: 'penicillin',
    pregnancyUnsafe: false,
    interactionTags: ['penicillin'],
    interactsWithTags: [],
    defaultDosageAr: '5 سم بالسرنجة كل 12 ساعة بعد الرضاعة/الأكل',
    defaultFrequency: 'كل 12 ساعة',
    defaultDuration: '7 أيام',
  },
  {
    id: 'drg_zithromax_500',
    tradeName: 'Zithromax 500mg Cap',
    activeIngredient: 'Azithromycin',
    form: 'Capsule',
    category: 'Antibiotic',
    allergyGroup: 'macrolide',
    pregnancyUnsafe: false,
    interactionTags: ['macrolide', 'qt_prolong'],
    interactsWithTags: ['statin', 'warfarin'],
    defaultDosageAr: 'كبسولة واحدة يومياً قبل الأكل بساعة أو بعده بساعتين',
    defaultFrequency: 'مرة يومياً',
    defaultDuration: '3 أيام',
  },
  {
    id: 'drg_tavanic_500',
    tradeName: 'Tavanic 500mg Tab',
    activeIngredient: 'Levofloxacin',
    form: 'Tablet',
    category: 'Antibiotic',
    allergyGroup: 'fluoroquinolone',
    pregnancyUnsafe: true,
    renalCaution: true,
    interactionTags: ['fluoroquinolone'],
    interactsWithTags: ['nsaid', 'warfarin', 'corticosteroid'],
    defaultDosageAr: 'قرص واحد يومياً بعيداً عن منتجات الكالسيوم والحديد',
    defaultFrequency: 'مرة يومياً',
    defaultDuration: '5 أيام',
  },
  {
    id: 'drg_panadol_advance',
    tradeName: 'Panadol Advance 500mg',
    activeIngredient: 'Paracetamol',
    form: 'Tablet',
    category: 'Analgesic / Antipyretic',
    pregnancyUnsafe: false,
    interactionTags: ['paracetamol'],
    interactsWithTags: [],
    defaultDosageAr: 'قرص إلى قرصين عند اللزوم أو كل 8 ساعات',
    defaultFrequency: 'كل 8 ساعات',
    defaultDuration: '5 أيام',
  },
  {
    id: 'drg_cataflam_50',
    tradeName: 'Cataflam 50mg Tab',
    activeIngredient: 'Diclofenac Potassium',
    form: 'Tablet',
    category: 'NSAID Analgesic',
    allergyGroup: 'nsaid',
    pregnancyUnsafe: true,
    renalCaution: true,
    interactionTags: ['nsaid'],
    interactsWithTags: ['warfarin', 'ace_inhibitor', 'corticosteroid', 'fluoroquinolone', 'aspirin'],
    defaultDosageAr: 'قرص بعد الأكل مباشرة عند الألم (بحد أقصى مرتين يومياً)',
    defaultFrequency: 'كل 12 ساعة بعد الأكل',
    defaultDuration: '5 أيام',
  },
  {
    id: 'drg_brufen_400',
    tradeName: 'Brufen 400mg Tab',
    activeIngredient: 'Ibuprofen',
    form: 'Tablet',
    category: 'NSAID Analgesic',
    allergyGroup: 'nsaid',
    pregnancyUnsafe: true,
    renalCaution: true,
    interactionTags: ['nsaid'],
    interactsWithTags: ['warfarin', 'ace_inhibitor', 'aspirin'],
    defaultDosageAr: 'قرص بعد الأكل كل 8 ساعات',
    defaultFrequency: 'كل 8 ساعات',
    defaultDuration: '5 أيام',
  },
  {
    id: 'drg_controloc_40',
    tradeName: 'Controloc 40mg Tab',
    activeIngredient: 'Pantoprazole',
    form: 'Tablet',
    category: 'PPI Gastroprotective',
    pregnancyUnsafe: false,
    interactionTags: ['ppi'],
    interactsWithTags: [],
    defaultDosageAr: 'قرص قبل الإفطار بنصف ساعة يومياً',
    defaultFrequency: 'مرة صباحاً قبل الأكل',
    defaultDuration: '14 يوماً',
  },
  {
    id: 'drg_nexium_40',
    tradeName: 'Nexium 40mg Tab',
    activeIngredient: 'Esomeprazole',
    form: 'Tablet',
    category: 'PPI Gastroprotective',
    pregnancyUnsafe: false,
    interactionTags: ['ppi'],
    interactsWithTags: ['clopidogrel'],
    defaultDosageAr: 'قرص قبل العشاء أو الإفطار بنصف ساعة',
    defaultFrequency: 'مرة يومياً',
    defaultDuration: '30 يوماً',
  },
  {
    id: 'drg_concor_5',
    tradeName: 'Concor 5mg Tab',
    activeIngredient: 'Bisoprolol',
    form: 'Tablet',
    category: 'Beta Blocker',
    pregnancyUnsafe: true,
    interactionTags: ['beta_blocker'],
    interactsWithTags: ['verapamil'],
    defaultDosageAr: 'قرص صباحاً بانتظام يومياً (لا يوقف فجأة)',
    defaultFrequency: 'مرة صباحاً',
    defaultDuration: 'علاج مستمر (شهر)',
  },
  {
    id: 'drg_exforge_5_160',
    tradeName: 'Exforge 5/160mg Tab',
    activeIngredient: 'Amlodipine + Valsartan',
    form: 'Tablet',
    category: 'Antihypertensive (ARB + CCB)',
    pregnancyUnsafe: true,
    renalCaution: true,
    interactionTags: ['ace_inhibitor', 'arb'],
    interactsWithTags: ['nsaid', 'spironolactone'],
    defaultDosageAr: 'قرص واحد يومياً في نفس الموعد',
    defaultFrequency: 'مرة يومياً',
    defaultDuration: 'علاج مستمر (شهر)',
  },
  {
    id: 'drg_glucophage_xr_1000',
    tradeName: 'Glucophage XR 1000mg',
    activeIngredient: 'Metformin HCl Extended Release',
    form: 'Tablet',
    category: 'Antidiabetic',
    pregnancyUnsafe: false,
    renalCaution: true,
    interactionTags: ['metformin'],
    interactsWithTags: [],
    defaultDosageAr: 'قرص وسط وجبة العشاء يومياً',
    defaultFrequency: 'مرة مساءً مع الأكل',
    defaultDuration: 'علاج مستمر (شهر)',
  },
  {
    id: 'drg_jardiance_10',
    tradeName: 'Jardiance 10mg Tab',
    activeIngredient: 'Empagliflozin',
    form: 'Tablet',
    category: 'SGLT2i Antidiabetic / Cardio-Renal',
    pregnancyUnsafe: true,
    renalCaution: true,
    interactionTags: ['sglt2'],
    interactsWithTags: ['diuretic'],
    defaultDosageAr: 'قرص واحد صباحاً مع شرب كمية كافية من الماء',
    defaultFrequency: 'مرة صباحاً',
    defaultDuration: 'علاج مستمر (شهر)',
  },
  {
    id: 'drg_crestor_20',
    tradeName: 'Crestor 20mg Tab',
    activeIngredient: 'Rosuvastatin',
    form: 'Tablet',
    category: 'Statin Lipid-Lowering',
    pregnancyUnsafe: true,
    interactionTags: ['statin'],
    interactsWithTags: ['macrolide'],
    defaultDosageAr: 'قرص واحد مساءً يومياً',
    defaultFrequency: 'مرة مساءً',
    defaultDuration: 'علاج مستمر (شهر)',
  },
  {
    id: 'drg_marevan_5',
    tradeName: 'Marevan 5mg Tab',
    activeIngredient: 'Warfarin Sodium',
    form: 'Tablet',
    category: 'Anticoagulant',
    pregnancyUnsafe: true,
    interactionTags: ['warfarin'],
    interactsWithTags: ['nsaid', 'aspirin', 'penicillin', 'macrolide', 'fluoroquinolone'],
    defaultDosageAr: 'قرص حسب تحليل السيولة INR في نفس الموعد مساءً',
    defaultFrequency: 'مرة مساءً حسب INR',
    defaultDuration: 'متابعة دقيقة',
  },
  {
    id: 'drg_jusprin_81',
    tradeName: 'Jusprin 81mg Tab',
    activeIngredient: 'Acetylsalicylic Acid (Aspirin)',
    form: 'Enteric Tablet',
    category: 'Antiplatelet',
    allergyGroup: 'aspirin',
    pregnancyUnsafe: false,
    interactionTags: ['aspirin'],
    interactsWithTags: ['warfarin', 'nsaid'],
    defaultDosageAr: 'قرص واحد بعد الغداء يومياً',
    defaultFrequency: 'مرة بعد الغداء',
    defaultDuration: 'علاج مستمر',
  },
  {
    id: 'drg_aldomet_250',
    tradeName: 'Aldomet 250mg Tab',
    activeIngredient: 'Methyldopa',
    form: 'Tablet',
    category: 'Pregnancy-Safe Antihypertensive',
    pregnancyUnsafe: false,
    interactionTags: ['methyldopa'],
    interactsWithTags: [],
    defaultDosageAr: 'قرص كل 8 ساعات لضبط ضغط الحمل',
    defaultFrequency: 'كل 8 ساعات',
    defaultDuration: 'علاج مستمر بالحمل',
  },
  {
    id: 'drg_feroglobin',
    tradeName: 'Feroglobin B12 Cap',
    activeIngredient: 'Iron + Folic Acid + Vitamin B12 + Zinc',
    form: 'Capsule',
    category: 'Hematinic / OBGYN Supplement',
    pregnancyUnsafe: false,
    interactionTags: ['iron'],
    interactsWithTags: ['fluoroquinolone'],
    defaultDosageAr: 'كبسولة بعد الغداء يومياً (بعيداً عن الشاي والكالسيوم بساعتين)',
    defaultFrequency: 'مرة بعد الغداء',
    defaultDuration: '30 يوماً',
  },
  {
    id: 'drg_cetal_syrup',
    tradeName: 'Cetal 250mg/5ml Susp',
    activeIngredient: 'Paracetamol Pediatric',
    form: 'Suspension',
    category: 'Pediatric Antipyretic',
    pregnancyUnsafe: false,
    interactionTags: ['paracetamol'],
    interactsWithTags: [],
    defaultDosageAr: '4 سم كل 6 ساعات عند ارتفاع الحرارة فوق 38',
    defaultFrequency: 'كل 6-8 ساعات عند اللزوم',
    defaultDuration: '5 أيام',
  },
  {
    id: 'drg_zyrtec_drops',
    tradeName: 'Zyrtec Oral Drops / Tab',
    activeIngredient: 'Cetirizine',
    form: 'Drops / Tablet',
    category: 'Antihistamine',
    pregnancyUnsafe: false,
    interactionTags: ['antihistamine'],
    interactsWithTags: [],
    defaultDosageAr: 'قرص/نقط قبل النوم مساءً',
    defaultFrequency: 'مرة مساءً',
    defaultDuration: '7 أيام',
  },
];

export interface ClinicalProtocolTemplate {
  id: string;
  titleAr: string;
  titleEn: string;
  specialty: MedicalSpecialty | 'all';
  diagnosis: string;
  items: PrescriptionItem[];
  investigations: string[];
  instructionsAr: string;
  followupDays: number;
}

export const DEFAULT_PROTOCOLS: ClinicalProtocolTemplate[] = [
  {
    id: 'proto_diabetes_htn',
    titleAr: 'بروتوكول متابعة السكري والضغط المزمن',
    titleEn: 'Type 2 Diabetes & Hypertension Control Protocol',
    specialty: 'internal_medicine',
    diagnosis: 'Type 2 Diabetes Mellitus with Essential Hypertension (E11 / I10)',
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
        dosageTextAr: 'قرص واحد يومياً في موعد ثابت',
        frequency: 'مرة يومياً',
        duration: '30 يوماً',
      },
    ],
    investigations: ['HbA1c', 'Fasting & 2h PP Blood Glucose', 'Serum Creatinine & eGFR', 'Urine Albumin/Creatinine Ratio', 'Lipid Profile'],
    instructionsAr: 'تقليل النشويات والسكريات، المشي 30 دقيقة يومياً، وتسجيل قراءة الضغط والسكر على بوابة المريض مرتين أسبوعياً.',
    followupDays: 30,
  },
  {
    id: 'proto_peds_tonsillitis',
    titleAr: 'بروتوكول التهاب اللوزتين والحلق البكتيري للأطفال',
    titleEn: 'Pediatric Acute Bacterial Tonsillitis',
    specialty: 'pediatrics',
    diagnosis: 'Acute Bacterial Pharyngotonsillitis (J03.9)',
    items: [
      {
        drugId: 'drg_hibiotic_600',
        tradeName: 'Hibiotic 600mg Susp',
        activeIngredient: 'Amoxicillin + Clavulanic Acid',
        form: 'Suspension',
        dosageTextAr: '5 سم كل 12 ساعة بعد الأكل مع رج الزجاجة جيداً',
        frequency: 'كل 12 ساعة',
        duration: '7 أيام كاملة',
      },
      {
        drugId: 'drg_cetal_syrup',
        tradeName: 'Cetal 250mg/5ml Susp',
        activeIngredient: 'Paracetamol Pediatric',
        form: 'Suspension',
        dosageTextAr: '4 سم كل 6 ساعات عند ارتفاع الحرارة',
        frequency: 'عند اللزوم',
        duration: '5 أيام',
      },
    ],
    investigations: ['CBC with Differential', 'CRP Quantitative'],
    instructionsAr: 'سوائل دافئة كثيرة، إكمال المضاد الحيوي لنهاية المدة حتى بعد التحسن، والتواصل فوراً في حال استمرار الحرارة فوق 38.5 بعد 48 ساعة.',
    followupDays: 5,
  },
  {
    id: 'proto_obgyn_antenatal',
    titleAr: 'بروتوكول متابعة الحمل الدوري والمكملات الآمنة',
    titleEn: 'Routine Antenatal Follow-up & Supplements',
    specialty: 'obgyn',
    diagnosis: 'Supervision of Normal Pregnancy - Antenatal Care (Z34)',
    items: [
      {
        drugId: 'drg_feroglobin',
        tradeName: 'Feroglobin B12 Cap',
        activeIngredient: 'Iron + Folic Acid + Vitamin B12 + Zinc',
        form: 'Capsule',
        dosageTextAr: 'كبسولة بعد الغداء يومياً',
        frequency: 'مرة يومياً',
        duration: '30 يوماً',
      },
    ],
    investigations: ['CBC', 'Complete Urine Analysis', 'Random Blood Sugar', 'Obstetric Ultrasound'],
    instructionsAr: 'تجنب أي مسكنات خارج الروشتة، قياس الضغط أسبوعياً، والحضور فوراً في حال قلة حركة الجنين أو صداع شديد أو تورم مفاجئ.',
    followupDays: 21,
  },
  {
    id: 'proto_dental_post_endo',
    titleAr: 'بروتوكول ما بعد علاج الجذور / الخلع الجراحي',
    titleEn: 'Post-Endodontic / Surgical Extraction Protocol',
    specialty: 'dentistry',
    diagnosis: 'Acute Apical Periodontitis / Post-Dental Procedure (K04.4)',
    items: [
      {
        drugId: 'drg_augmentin_1g',
        tradeName: 'Augmentin 1g Tab',
        activeIngredient: 'Amoxicillin + Clavulanic Acid',
        form: 'Tablet',
        dosageTextAr: 'قرص كل 12 ساعة بعد الأكل',
        frequency: 'كل 12 ساعة',
        duration: '5 أيام',
      },
      {
        drugId: 'drg_cataflam_50',
        tradeName: 'Cataflam 50mg Tab',
        activeIngredient: 'Diclofenac Potassium',
        form: 'Tablet',
        dosageTextAr: 'قرص بعد الأكل عند الألم',
        frequency: 'كل 12 ساعة',
        duration: '3 أيام',
      },
      {
        drugId: 'drg_controloc_40',
        tradeName: 'Controloc 40mg Tab',
        activeIngredient: 'Pantoprazole',
        form: 'Tablet',
        dosageTextAr: 'قرص قبل الإفطار لحماية المعدة',
        frequency: 'مرة صباحاً',
        duration: '5 أيام',
      },
    ],
    investigations: ['Periapical Digital X-Ray / Panorama'],
    instructionsAr: 'تجنب المضغ على الجهة المعالجة لحين وضع التركيبة النهائية للحفاظ على الضرس من الكسر.',
    followupDays: 7,
  },
];

export const INVESTIGATION_PANELS = [
  'CBC (صورة دم كاملة)',
  'HbA1c (السكر التراكمي)',
  'Fasting & 2h PP Blood Sugar',
  'Lipid Profile (دهون الدم كاملة)',
  'Serum Creatinine & eGFR (وظائف كلى)',
  'ALT & AST (إنزيمات كبد)',
  'TSH & Free T4 (الغدة الدرقية)',
  'CRP & ESR (معاملات الالتهاب)',
  'Vitamin D (25-OH) & Ferritin',
  'Complete Urine Analysis (تحليل بول كامل)',
  'INR / PT (سيولة الدم)',
  'Chest X-Ray (أشعة عادية على الصدر)',
  'Pelvi-Abdominal Ultrasound (سونار بطن وحوض)',
  'ECG & Echocardiography (رسم قلب وإيكو)',
  'Dental Panorama / CBCT (أشعة بانوراما أسنان)',
];

export interface SafetyWarning {
  severity: 'critical' | 'warning';
  code: string;
  messageAr: string;
  messageEn: string;
}

export function evaluatePrescriptionSafety(params: {
  items: PrescriptionItem[];
  patientAllergies: string[];
  chronicDiseases: string[];
  ongoingMedications: string[];
  isPregnant?: boolean;
}): SafetyWarning[] {
  const warnings: SafetyWarning[] = [];
  const normalizedAllergies = params.patientAllergies.map((a) => a.toLowerCase());
  const normalizedChronic = params.chronicDiseases.map((c) => c.toLowerCase());
  const catalogByTrade = new Map(DRUGS_CATALOG.map((d) => [d.tradeName.toLowerCase(), d]));

  const resolvedDrugs = params.items.map((item) => {
    const byId = item.drugId ? DRUGS_CATALOG.find((d) => d.id === item.drugId) : undefined;
    return byId ?? catalogByTrade.get(item.tradeName.toLowerCase());
  });

  params.items.forEach((item, idx) => {
    const catalogDrug = resolvedDrugs[idx];
    const drugText = `${item.tradeName} ${item.activeIngredient}`.toLowerCase();

    for (const allergy of normalizedAllergies) {
      if (!allergy) continue;
      const matchesGroup =
        catalogDrug?.allergyGroup &&
        (allergy.includes(catalogDrug.allergyGroup) ||
          (allergy.includes('بنسلين') && catalogDrug.allergyGroup === 'penicillin') ||
          (allergy.includes('مسكن') && catalogDrug.allergyGroup === 'nsaid'));
      const matchesName = drugText.includes(allergy);
      if (matchesGroup || matchesName) {
        warnings.push({
          severity: 'critical',
          code: `ALLERGY_${item.tradeName}`,
          messageAr: `تحذير حساسية خطير: المريض مسجل لديه حساسية (${allergy}) تتعارض مع دواء ${item.tradeName} (${item.activeIngredient})!`,
          messageEn: `CRITICAL ALLERGY: Patient allergy (${allergy}) conflicts with ${item.tradeName}!`,
        });
      }
    }

    if (params.isPregnant && catalogDrug?.pregnancyUnsafe) {
      warnings.push({
        severity: 'critical',
        code: `PREGNANCY_${item.tradeName}`,
        messageAr: `تحذير حمل: الدواء ${item.tradeName} (${item.activeIngredient}) غير آمن أثناء الحمل!`,
        messageEn: `PREGNANCY CONTRAINDICATION: ${item.tradeName} is flagged unsafe during pregnancy!`,
      });
    }

    const hasRenalDisease = normalizedChronic.some(
      (c) => c.includes('renal') || c.includes('ckd') || c.includes('كلى') || c.includes('كلوي'),
    );
    if (hasRenalDisease && catalogDrug?.renalCaution) {
      warnings.push({
        severity: 'warning',
        code: `RENAL_${item.tradeName}`,
        messageAr: `تنبيه كلى: المريض يعاني من قصور كلوي — يرجى مراجعة جرعة أو بديل ${item.tradeName}.`,
        messageEn: `RENAL CAUTION: Verify dose/contraindication of ${item.tradeName} in CKD.`,
      });
    }
  });

  // Pairwise drug-drug interactions within prescription + ongoing medications
  const activeTags = new Map<string, string>();
  params.items.forEach((item, idx) => {
    const d = resolvedDrugs[idx];
    if (d) {
      d.interactionTags.forEach((tag) => activeTags.set(tag, item.tradeName));
    }
  });
  for (const ongoing of params.ongoingMedications) {
    const ongoingLower = ongoing.toLowerCase();
    for (const cat of DRUGS_CATALOG) {
      if (
        ongoingLower.includes(cat.tradeName.toLowerCase().split(' ')[0]) ||
        ongoingLower.includes(cat.activeIngredient.toLowerCase().split(' ')[0])
      ) {
        cat.interactionTags.forEach((tag) => {
          if (!activeTags.has(tag)) activeTags.set(tag, `${ongoing} (دواء مستمر)`);
        });
      }
    }
  }

  const seenPairs = new Set<string>();
  params.items.forEach((item, idx) => {
    const d = resolvedDrugs[idx];
    if (!d) return;
    for (const badTag of d.interactsWithTags) {
      const otherDrugName = activeTags.get(badTag);
      if (otherDrugName && otherDrugName !== item.tradeName) {
        const pairKey = [item.tradeName, otherDrugName].sort().join('::');
        if (!seenPairs.has(pairKey)) {
          seenPairs.add(pairKey);
          warnings.push({
            severity: badTag === 'warfarin' ? 'critical' : 'warning',
            code: `INTERACTION_${pairKey}`,
            messageAr: `تفاعل دوائي بين (${item.tradeName}) و (${otherDrugName}) — قد يسبب مضاعفات أو نزيف/تغير فعالية.`,
            messageEn: `Drug-Drug Interaction detected between ${item.tradeName} and ${otherDrugName}.`,
          });
        }
      }
    }
  });

  return warnings;
}

export function evaluateVitalsRedFlags(v: {
  systolicBp?: number;
  diastolicBp?: number;
  bloodSugarMgDl?: number;
  heartRate?: number;
  temperatureC?: number;
  spo2Percent?: number;
  painScore?: number;
}): { isRedFlag: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (v.systolicBp !== undefined && v.systolicBp >= 180) {
    reasons.push(`ارتفاع ضغط حرج (${v.systolicBp}/${v.diastolicBp ?? '?'} mmHg)`);
  } else if (v.systolicBp !== undefined && v.systolicBp < 85) {
    reasons.push(`هبوط حاد بضغط الدم (${v.systolicBp}/${v.diastolicBp ?? '?'} mmHg)`);
  }
  if (v.diastolicBp !== undefined && v.diastolicBp >= 110 && reasons.length === 0) {
    reasons.push(`ارتفاع ضغط انبساطي خطير (${v.systolicBp ?? '?'}/${v.diastolicBp} mmHg)`);
  }
  if (v.bloodSugarMgDl !== undefined && v.bloodSugarMgDl < 70) {
    reasons.push(`هبوط خطر بسكر الدم (${v.bloodSugarMgDl} mg/dL)`);
  } else if (v.bloodSugarMgDl !== undefined && v.bloodSugarMgDl >= 260) {
    reasons.push(`ارتفاع شديد بسكر الدم (${v.bloodSugarMgDl} mg/dL)`);
  }
  if (v.spo2Percent !== undefined && v.spo2Percent < 92) {
    reasons.push(`نقص تشبع الأكسجين (${v.spo2Percent}%)`);
  }
  if (v.temperatureC !== undefined && v.temperatureC >= 39) {
    reasons.push(`حمى مرتفعة (${v.temperatureC}°C)`);
  }
  if (v.heartRate !== undefined && (v.heartRate > 125 || v.heartRate < 45)) {
    reasons.push(`اضطراب معدل النبض (${v.heartRate} bpm)`);
  }
  if (v.painScore !== undefined && v.painScore >= 8) {
    reasons.push(`ألم شديد حاد (${v.painScore}/10)`);
  }
  return { isRedFlag: reasons.length > 0, reasons };
}

export function calculatePregnancyMetrics(lmpDateIso: string, referenceDate = new Date()): {
  weeks: number;
  days: number;
  eddIso: string;
  trimester: 1 | 2 | 3;
} | null {
  const lmp = new Date(lmpDateIso);
  if (Number.isNaN(lmp.getTime())) return null;
  const diffMs = referenceDate.getTime() - lmp.getTime();
  const totalDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  const weeks = Math.floor(totalDays / 7);
  const days = totalDays % 7;
  const edd = new Date(lmp.getTime() + 280 * 24 * 60 * 60 * 1000);
  const trimester: 1 | 2 | 3 = weeks < 13 ? 1 : weeks < 27 ? 2 : 3;
  return {
    weeks,
    days,
    eddIso: edd.toISOString().slice(0, 10),
    trimester,
  };
}
