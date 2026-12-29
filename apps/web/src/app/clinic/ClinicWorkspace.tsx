'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  BellRing,
  ChevronDown,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  LogOut,
  MessageCircle,
  Mic,
  Moon,
  MoreHorizontal,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Stethoscope,
  Sun,
  Tv,
  Upload,
  Users,
  Video,
  Volume2,
} from 'lucide-react';
import {
  Button,
  Callout,
  DialogModal,
  Field,
  Input,
  LeafMark,
  Select,
  SidebarItem,
  SidebarNav,
  StatusDot,
  Textarea,
  VitalReading,
  Wordmark,
} from '@/components/ui';
import {
  CLINIC_ROLE_LABELS,
  evaluatePrescriptionSafety,
  formatCurrency,
  hasClinicPermission,
  type PatientRecord,
  type PrescriptionItem,
  type PrescriptionRecord,
} from '@shifa/shared';
import { HybridInput, HybridTextarea, useAppUi } from '@/components/providers';
import {
  clearOfflineDraft,
  enqueueOfflineEncounter,
  flushOfflineEncountersQueue,
  loadOfflineDraft,
  saveOfflineDraft,
} from '@/lib/offline-drafts';
import { SpecialtyModuleRenderer } from '@/components/clinical/SpecialtyModuleRenderer';
import {
  BeforeAfterComparisonCard,
  LongitudinalTrendChart,
  extractPatientChartsData,
} from '@/components/clinical/LongitudinalCharts';
import { PrescriptionPrintModal } from '@/components/clinical/PrescriptionPrintModal';

type WorkspaceTab =
  | 'queue_alerts'
  | 'cockpit'
  | 'cases_trends'
  | 'patients'
  | 'print_designer'
  | 'finance_inventory'
  | 'settings_saas';

function ageFromBirthDate(iso?: string) {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '–';
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

const APPT_STATUS: Record<string, { label: string; tone: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' | 'info' }> = {
  waiting: { label: 'منتظر', tone: 'warn' },
  vitals_room: { label: 'عند التمريض', tone: 'info' },
  with_doctor: { label: 'عند الطبيب', tone: 'brand' },
  completed: { label: 'تم الكشف', tone: 'ok' },
  cancelled: { label: 'ملغي', tone: 'neutral' },
  skipped: { label: 'مؤجل', tone: 'neutral' },
  booked: { label: 'محجوز', tone: 'neutral' },
};

const TAB_TITLES: Record<WorkspaceTab, { title: string; hint: string; group: 'clinical' | 'ops' }> = {
  queue_alerts: {
    title: 'الطابور والتنبيهات',
    hint: 'قائمة المنتظرين الآن، والمرضى الذين يحتاجون متابعة عاجلة.',
    group: 'clinical',
  },
  cockpit: {
    title: 'غرفة الكشف',
    hint: 'ملف المريض، والملاحظات السريرية، والروشتة في شاشة واحدة.',
    group: 'clinical',
  },
  cases_trends: {
    title: 'متابعة الحالات',
    hint: 'خطط العلاج الممتدة، ومنحنيات القراءات، ونتائج التحاليل.',
    group: 'clinical',
  },
  patients: {
    title: 'سجل المرضى',
    hint: 'ملفات المرضى وأفراد العائلة، والاستيراد والنسخ الاحتياطي.',
    group: 'clinical',
  },
  print_designer: {
    title: 'تصميم الروشتة',
    hint: 'ضبط هوامش الروشتة على ورق العيادة المطبوع أو مقاسات A5 وA4.',
    group: 'ops',
  },
  finance_inventory: {
    title: 'الحسابات والمخزون',
    hint: 'وردية الخزينة، والفواتير، وباقات الجلسات، والتأمين، والمستلزمات.',
    group: 'ops',
  },
  settings_saas: {
    title: 'إعدادات العيادة',
    hint: 'الفروع، وصلاحيات الفريق، والربط السحابي، وتجديد الاشتراك.',
    group: 'ops',
  },
};

export default function ClinicWorkspace() {
  const { theme, toggleTheme, isOnline } = useAppUi();
  const isDark = theme === 'dark';

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('cockpit');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const [printingRx, setPrintingRx] = useState<{
    rx: PrescriptionRecord;
    patient: PatientRecord;
  } | null>(null);

  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string>('');
  const [newEpisodeTitle, setNewEpisodeTitle] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [hpi, setHpi] = useState('');
  const [examFindings, setExamFindings] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [planNotes, setPlanNotes] = useState('');
  const [specialtyData, setSpecialtyData] = useState<Record<string, any>>({});
  const [customFieldsData, setCustomFieldsData] = useState<Record<string, any>>({});
  const [vitSys, setVitSys] = useState('');
  const [vitDia, setVitDia] = useState('');
  const [vitSugar, setVitSugar] = useState('');
  const [vitHr, setVitHr] = useState('');
  const [vitWeight, setVitWeight] = useState('');
  const [vitHeight, setVitHeight] = useState('');
  const [vitTemp, setVitTemp] = useState('');
  const [vitSpo2, setVitSpo2] = useState('');

  const [drugQuery, setDrugQuery] = useState('');
  const [rxItems, setRxItems] = useState<PrescriptionItem[]>([]);
  const [selectedInvestigations, setSelectedInvestigations] = useState<string[]>([]);
  const [generalInstructionsAr, setGeneralInstructionsAr] = useState('');
  const [nextFollowupDate, setNextFollowupDate] = useState('');
  const [offlineDraftSavedAt, setOfflineDraftSavedAt] = useState<string | null>(null);

  const [aiBrief, setAiBrief] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [dictationText, setDictationText] = useState('');
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrLabTitle, setOcrLabTitle] = useState('تقرير تحاليل');

  const [patientSearch, setPatientSearch] = useState('');
  const [newPatName, setNewPatName] = useState('');
  const [newPatPhone, setNewPatPhone] = useState('');
  const [newPatFamilyPhone, setNewPatFamilyPhone] = useState('');
  const [newPatGender, setNewPatGender] = useState<'male' | 'female'>('male');
  const [newPatBirth, setNewPatBirth] = useState('1990-01-01');
  const [newPatAllergies, setNewPatAllergies] = useState('');
  const [newPatChronic, setNewPatChronic] = useState('');
  const [newPatPregnant, setNewPatPregnant] = useState(false);
  const [newPatLmp, setNewPatLmp] = useState('');
  const [csvImportText, setCsvImportText] = useState('');

  const [doctorChatInput, setDoctorChatInput] = useState('');
  const [sendViaWhatsappWebhook, setSendViaWhatsappWebhook] = useState(true);

  const [invAmount, setInvAmount] = useState(450);
  const [invService, setInvService] = useState('كشف ومتابعة تخصصية');
  const [invMethod, setInvMethod] = useState<'cash' | 'card' | 'instapay' | 'wallet'>('cash');
  const [invInsuranceId, setInvInsuranceId] = useState('');
  const [pkgName, setPkgName] = useState('باقة متابعة (6 جلسات)');
  const [pkgSessions, setPkgSessions] = useState(6);
  const [pkgPrice, setPkgPrice] = useState(2400);
  const [pkgPaid, setPkgPaid] = useState(1200);
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState(0);
  const [stockName, setStockName] = useState('');
  const [stockQty, setStockQty] = useState(10);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffPass, setNewStaffPass] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('assistant_doctor');
  const [newStaffComm, setNewStaffComm] = useState(30);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchAddr, setNewBranchAddr] = useState('');
  const [subRefNumber, setSubRefNumber] = useState('');
  const [subMethod, setSubMethod] = useState<'instapay' | 'vodafone_cash'>('instapay');
  const [subPromo, setSubPromo] = useState('');
  const [geminiByokInput, setGeminiByokInput] = useState('');
  const [waWebhookInput, setWaWebhookInput] = useState('');
  const [gdriveInput, setGdriveInput] = useState('');

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMenuOpen(false);
    };
    const onPointerDown = (ev: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [menuOpen]);

  const fetchBootstrap = useCallback(async () => {
    setLoadError('');
    try {
      const res = await fetch('/api/clinic/bootstrap', { cache: 'no-store' });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const json = await res.json();
      if (res.ok) {
        setData(json);
        setWaWebhookInput(json.clinic?.whatsappWebhookUrl || '');
        setGdriveInput(json.clinic?.googleDriveFolderUrl || '');
        if (!selectedPatientId && json.patients?.length > 0) {
          const activeInDoc = json.appointments?.find((a: any) => a.status === 'with_doctor');
          setSelectedPatientId(activeInDoc?.patientId || json.patients[0].id);
          if (activeInDoc) setSelectedAppointmentId(activeInDoc.id);
        }
        const canWriteClinical = hasClinicPermission(
          {
            platformRole: json.session?.platformRole,
            clinicRole: json.session?.clinicRole,
            isGhostUltraAdmin: json.isGhostUltraAdmin,
          },
          'write_clinical_records',
        );
        if (!canWriteClinical && activeTab === 'cockpit') {
          setActiveTab(
            json.session?.clinicRole === 'accountant' ? 'finance_inventory' : 'queue_alerts',
          );
        }
      } else {
        setLoadError(json.error || 'تعذر تحميل بيانات العيادة.');
      }
    } catch {
      setLoadError('انقطع الاتصال بالخادم. تأكد من الشبكة ثم أعد المحاولة.');
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, activeTab]);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    if (isOnline) {
      flushOfflineEncountersQueue().then((count) => {
        if (count > 0) {
          showNotice('ok', `تمت مزامنة ${count} كشوفات محفوظة أثناء انقطاع الإنترنت.`);
          fetchBootstrap();
        }
      });
    }
  }, [isOnline, fetchBootstrap]);

  useEffect(() => {
    const cid = data?.clinic?.id;
    if (!cid) return;
    const workerUrl = process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4001';
    const socket = io(workerUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 3,
    });
    socket.on('connect', () => {
      socket.emit('join_clinic', cid);
    });
    socket.on('queue_updated', () => fetchBootstrap());
    socket.on('red_flag_alert', () => {
      showNotice('err', 'تنبيه عاجل: مريض سجّل قراءة خطرة من المنزل.');
      fetchBootstrap();
    });
    return () => {
      socket.disconnect();
    };
  }, [data?.clinic?.id, fetchBootstrap]);

  const selectedPatient: PatientRecord | undefined = useMemo(
    () => data?.patients?.find((p: PatientRecord) => p.id === selectedPatientId),
    [data?.patients, selectedPatientId],
  );

  useEffect(() => {
    if (!selectedPatientId) return;
    setAiBrief('');
    const ep = data?.careEpisodes?.find(
      (e: any) => e.patientId === selectedPatientId && e.status === 'active',
    );
    setSelectedEpisodeId(ep?.id || '');

    loadOfflineDraft<any>(`draft:${selectedPatientId}`).then((saved) => {
      if (saved?.data) {
        setChiefComplaint(saved.data.chiefComplaint || '');
        setDiagnosis(saved.data.diagnosis || '');
        setExamFindings(saved.data.examFindings || '');
        setPlanNotes(saved.data.planNotes || '');
        setRxItems(saved.data.rxItems || []);
        setOfflineDraftSavedAt(saved.updatedAt);
      } else {
        setChiefComplaint('');
        setHpi('');
        setExamFindings('');
        setDiagnosis('');
        setPlanNotes('');
        setRxItems([]);
        setSelectedInvestigations([]);
        setGeneralInstructionsAr('');
        setOfflineDraftSavedAt(null);
      }
    });
  }, [selectedPatientId, data?.careEpisodes]);

  useEffect(() => {
    if (!selectedPatientId) return;
    if (!chiefComplaint && !diagnosis && rxItems.length === 0) return;
    const timer = setTimeout(() => {
      saveOfflineDraft(`draft:${selectedPatientId}`, {
        chiefComplaint,
        diagnosis,
        examFindings,
        planNotes,
        rxItems,
      }).then(() => setOfflineDraftSavedAt(new Date().toLocaleTimeString('ar-EG')));
    }, 500);
    return () => clearTimeout(timer);
  }, [selectedPatientId, chiefComplaint, diagnosis, examFindings, planNotes, rxItems]);

  const safetyWarnings = useMemo(() => {
    if (!selectedPatient || rxItems.length === 0) return [];
    return evaluatePrescriptionSafety({
      items: rxItems,
      patientAllergies: selectedPatient.allergies,
      chronicDiseases: selectedPatient.chronicDiseases,
      ongoingMedications: selectedPatient.ongoingMedications,
      isPregnant: selectedPatient.isPregnant,
    });
  }, [selectedPatient, rxItems]);

  const filteredDrugs = useMemo(() => {
    const all = data?.catalogs?.drugs || [];
    const q = drugQuery.trim().toLowerCase();
    if (!q) return all.slice(0, 8);
    return all
      .filter(
        (d: any) =>
          d.tradeName.toLowerCase().includes(q) ||
          d.activeIngredient.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q),
      )
      .slice(0, 10);
  }, [data?.catalogs?.drugs, drugQuery]);

  const addDrugToRx = (drug: any) => {
    setRxItems((prev) => [
      ...prev,
      {
        drugId: drug.id,
        tradeName: drug.tradeName,
        activeIngredient: drug.activeIngredient,
        form: drug.form,
        dosageTextAr: drug.defaultDosageAr,
        frequency: drug.defaultFrequency,
        duration: drug.defaultDuration,
      },
    ]);
    setDrugQuery('');
  };

  const applyOneClickProtocol = (proto: any) => {
    setDiagnosis(proto.diagnosis);
    setRxItems(proto.items);
    setSelectedInvestigations(proto.investigations);
    setGeneralInstructionsAr(proto.instructionsAr);
    const nextDate = new Date(Date.now() + proto.followupDays * 86400_000)
      .toISOString()
      .slice(0, 10);
    setNextFollowupDate(nextDate);
    showNotice('ok', `تم إدراج بروتوكول (${proto.titleAr}) في الروشتة.`);
  };

  const handleAiBrief = async () => {
    if (!selectedPatient) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/clinic/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'case_brief', patientId: selectedPatient.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice('err', json.error || 'تعذر توليد ملخص الحالة');
      } else {
        setAiBrief(json.summary);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const structureDictationWithAi = async (rawText: string) => {
    setAiLoading(true);
    try {
      const res = await fetch('/api/clinic/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'voice_to_soap', rawText }),
      });
      const json = await res.json();
      if (res.ok && json.soap) {
        setChiefComplaint(json.soap.chiefComplaint || chiefComplaint);
        setHpi(json.soap.historyOfPresentIllness || hpi);
        setExamFindings(json.soap.examinationFindings || examFindings);
        setDiagnosis(json.soap.diagnosis || diagnosis);
        setPlanNotes(json.soap.planNotes || planNotes);
        showNotice('ok', 'تم توزيع الإملاء الصوتي على حقول الكشف المنظمة.');
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleVoiceToSoap = async () => {
    const SpeechRec =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (SpeechRec && !dictationText) {
      setIsDictating(true);
      const recognition = new SpeechRec();
      recognition.lang = 'ar-EG';
      recognition.interimResults = false;
      recognition.onresult = async (ev: any) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || '';
        setDictationText(spoken);
        setIsDictating(false);
        await structureDictationWithAi(spoken);
      };
      recognition.onerror = () => setIsDictating(false);
      recognition.start();
      return;
    }

    if (dictationText.trim()) {
      await structureDictationWithAi(dictationText);
    } else {
      showNotice('err', 'اكتب أو أملِ ملاحظاتك في خانة الإملاء لتحويلها إلى حقول الكشف.');
    }
  };

  const handleCompleteEncounter = async (autoCallNext: boolean, openPrint: boolean) => {
    if (!selectedPatient) return;
    const payload = {
      patientId: selectedPatient.id,
      appointmentId: selectedAppointmentId || undefined,
      episodeId: selectedEpisodeId || undefined,
      newEpisodeTitle: newEpisodeTitle || undefined,
      chiefComplaint,
      historyOfPresentIllness: hpi,
      examinationFindings: examFindings,
      diagnosis: diagnosis || 'متابعة طبية تخصصية',
      planNotes,
      specialtyData,
      customFieldsData,
      vitals: {
        systolicBp: vitSys ? Number(vitSys) : undefined,
        diastolicBp: vitDia ? Number(vitDia) : undefined,
        bloodSugarMgDl: vitSugar ? Number(vitSugar) : undefined,
        heartRate: vitHr ? Number(vitHr) : undefined,
        weightKg: vitWeight ? Number(vitWeight) : undefined,
        heightCm: vitHeight ? Number(vitHeight) : undefined,
        temperatureC: vitTemp ? Number(vitTemp) : undefined,
        spo2Percent: vitSpo2 ? Number(vitSpo2) : undefined,
      },
      prescriptionItems: rxItems,
      requestedInvestigations: selectedInvestigations,
      generalInstructionsAr,
      nextFollowupDate: nextFollowupDate || undefined,
      safetyWarningsAcknowledged: safetyWarnings.map((w) => w.code),
      autoCallNextPatient: autoCallNext,
    };

    if (!isOnline) {
      await enqueueOfflineEncounter(payload);
      showNotice(
        'ok',
        'الاتصال مقطوع: تم حفظ الكشف والروشتة محلياً على الجهاز وستتم المزامنة تلقائياً فور عودة الإنترنت.',
      );
      if (openPrint) {
        setPrintingRx({
          patient: selectedPatient,
          rx: {
            id: `offline_${Date.now()}`,
            clinicId: data.clinic.id,
            branchId: 'main',
            patientId: selectedPatient.id,
            encounterId: 'offline',
            doctorName: data.session.name,
            diagnosis: payload.diagnosis,
            items: rxItems,
            requestedInvestigations: selectedInvestigations,
            generalInstructionsAr,
            nextFollowupDate,
            qrToken: 'OFFLINE-SYNC-PENDING',
            safetyWarningsAcknowledged: [],
            createdAt: new Date().toISOString(),
          },
        });
      }
      return;
    }

    const res = await fetch('/api/clinic/encounters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      showNotice('err', json.error || 'فشل حفظ الكشف');
      return;
    }

    await clearOfflineDraft(`draft:${selectedPatient.id}`);
    setOfflineDraftSavedAt(null);
    showNotice(
      'ok',
      json.nextCalledTicket
        ? `تم حفظ الكشف واستدعاء الدور رقم (${json.nextCalledTicket.queueNumber}: ${json.nextCalledTicket.patientName})`
        : 'تم حفظ الكشف والروشتة وتحديث خطة العلاج.',
    );

    if (openPrint) {
      setPrintingRx({
        patient: selectedPatient,
        rx: {
          id: json.prescriptionId,
          clinicId: data.clinic.id,
          branchId: 'main',
          patientId: selectedPatient.id,
          encounterId: json.encounterId,
          doctorName: data.session.name,
          diagnosis: payload.diagnosis,
          items: rxItems,
          requestedInvestigations: selectedInvestigations,
          generalInstructionsAr,
          nextFollowupDate,
          qrToken: json.qrToken,
          safetyWarningsAcknowledged: [],
          createdAt: new Date().toISOString(),
        },
      });
    }

    await fetchBootstrap();
  };

  const handleAiOcrExtractAndSave = async () => {
    if (!selectedPatient) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/clinic/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'lab_ocr',
          rawText: ocrRawText,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showNotice('err', json.error || 'فشل استخراج أرقام التحاليل');
        return;
      }

      await fetch('/api/clinic/cases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ADD_LAB_RESULT',
          payload: {
            patientId: selectedPatient.id,
            episodeId: selectedEpisodeId || undefined,
            title: ocrLabTitle,
            aiSummary: json.summaryAr,
            metrics: json.metrics,
          },
        }),
      });
      setOcrRawText('');
      showNotice('ok', `تم استخراج ${json.metrics?.length || 0} مؤشرات وإضافتها لمنحنيات المتابعة.`);
      await fetchBootstrap();
    } finally {
      setAiLoading(false);
    }
  };

  if (loading && !data) {
    return (
      <main id="main-content" className="min-h-screen flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-ink-2">
          <LeafMark className="w-6 h-6 text-brand-ink" />
          <span>جاري تجهيز مساحة عمل العيادة...</span>
        </div>
      </main>
    );
  }

  if (!data && loadError) {
    return (
      <main id="main-content" className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-lg p-6 space-y-4">
          <Callout tone="danger" title="تعذر تحميل بيانات العيادة">
            {loadError}
          </Callout>
          <Button onClick={fetchBootstrap} className="w-full">
            إعادة المحاولة
          </Button>
        </div>
      </main>
    );
  }

  const { clinic, session, plan } = data;
  const currency = clinic.currency;
  const cardCls = 'rounded-lg border p-5 bg-surface border-line';
  const inputCls =
    'w-full min-h-11 px-3 py-2 rounded-md border text-base md:text-sm bg-surface border-line-strong text-ink transition-colors focus:border-brand';

  const canClinical = hasClinicPermission(
    {
      platformRole: session.platformRole,
      clinicRole: session.clinicRole,
      isGhostUltraAdmin: data.isGhostUltraAdmin,
    },
    'write_clinical_records',
  );
  const canFinance = Boolean(data.financials);
  const canSettings = hasClinicPermission(
    {
      platformRole: session.platformRole,
      clinicRole: session.clinicRole,
      isGhostUltraAdmin: data.isGhostUltraAdmin,
    },
    'manage_clinic_settings',
  );

  const unresolvedAlerts = (data.alerts || []).filter((a: any) => !a.isResolved);
  const patientVitals = (data.vitals || []).filter((v: any) => v.patientId === selectedPatientId);
  const patientLabs = (data.labs || []).filter((l: any) => l.patientId === selectedPatientId);
  const patientEpisodes = (data.careEpisodes || []).filter(
    (e: any) => e.patientId === selectedPatientId,
  );
  const patientEncounters = (data.encounters || []).filter(
    (e: any) => e.patientId === selectedPatientId,
  );
  const patientRxList = (data.prescriptions || []).filter(
    (r: any) => r.patientId === selectedPatientId,
  );
  const patientMediaPairs = (data.mediaPairs || []).filter(
    (m: any) => m.patientId === selectedPatientId,
  );
  const patientMessages = (data.messages || []).filter(
    (m: any) => m.patientId === selectedPatientId,
  );
  const chartsData = extractPatientChartsData(patientVitals, patientLabs);

  const visibleTabs = [
    { id: 'queue_alerts' as WorkspaceTab, label: 'الطابور', icon: BellRing, show: true, count: unresolvedAlerts.length },
    { id: 'cockpit' as WorkspaceTab, label: 'الكشف', icon: Stethoscope, show: canClinical },
    { id: 'cases_trends' as WorkspaceTab, label: 'المتابعة', icon: Activity, show: canClinical },
    { id: 'patients' as WorkspaceTab, label: 'المرضى', icon: Users, show: true, count: data.patients.length },
    { id: 'print_designer' as WorkspaceTab, label: 'شكل الروشتة', icon: Printer, show: canClinical },
    { id: 'finance_inventory' as WorkspaceTab, label: 'الحسابات', icon: CreditCard, show: canFinance },
    { id: 'settings_saas' as WorkspaceTab, label: 'الإعدادات', icon: Settings, show: canSettings || true },
  ].filter((t) => t.show);

  const primaryMobileTabs = visibleTabs.slice(0, 4);
  const secondaryMobileTabs = visibleTabs.slice(4);

  return (
    <div className="min-h-screen">
      {data.isGhostUltraAdmin ? (
        <div className="bg-warn-soft border-b border-warn text-warn px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield aria-hidden="true" className="w-4 h-4" />
            <span>
              وضع الرقابة الإدارية العليا النشط: أنت تتحكم الآن في ({clinic.nameAr}) بصلاحيات المالك السيادي.
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              const res = await fetch('/api/auth/logout?exitGhost=1', { method: 'POST' });
              const j = await res.json();
              window.location.href = j.redirectTo || data.ultraReturnPath || '/';
            }}
          >
            العودة للوحة الإدارية العليا
          </Button>
        </div>
      ) : null}

      {(data.announcements || []).map((ann: any) => (
        <div
          key={ann.id}
          className={`px-4 py-2.5 text-xs font-semibold border-b flex flex-wrap items-center justify-between gap-2 ${
            ann.level === 'warning'
              ? 'bg-danger-soft text-danger border-danger'
              : ann.level === 'promo'
                ? 'bg-brand-soft text-brand-ink border-brand'
                : 'bg-info-soft text-info border-info'
          }`}
        >
          <span>
            تعميم إدارة المنصة ({ann.title}): {ann.message}
          </span>
        </div>
      ))}

      {clinic.effectiveStatus === 'grace_readonly' || clinic.effectiveStatus === 'suspended' ? (
        <div className="bg-danger-soft border-b border-danger text-danger px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <span>
            الاشتراك حالياً في وضع (
            {clinic.effectiveStatus === 'grace_readonly'
              ? 'فترة السماح: قراءة وتصدير البيانات فقط دون فقدان أي ملف'
              : 'موقوف مؤقتاً'}
            ). جدد اشتراكك لاستئناف إضافة الكشوفات.
          </span>
          <Button variant="secondary" size="sm" onClick={() => setActiveTab('settings_saas')}>
            تجديد الاشتراك عبر إنستاباي أو فودافون كاش
          </Button>
        </div>
      ) : null}

      <header className="min-h-14 sticky top-0 z-30 border-b border-line bg-surface flex items-center justify-between gap-4 px-4 lg:px-6 no-print">
        <div className="flex items-center gap-4 min-w-0">
          <Wordmark size="sm" />
          <span className="h-6 w-px bg-line" aria-hidden="true" />
          <div className="min-w-0 leading-tight">
            <div className="text-sm font-semibold text-ink truncate">{clinic.nameAr}</div>
            <div className="text-xs text-muted truncate">
              {session.platformRole === 'ULTRA_ADMIN'
                ? 'مدير المنصة'
                : CLINIC_ROLE_LABELS[session.clinicRole as keyof typeof CLINIC_ROLE_LABELS]?.ar ||
                  session.clinicRole}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <StatusDot tone={isOnline ? 'ok' : 'warn'} emphasized={!isOnline}>
            <span className="hidden sm:inline">
              {isOnline ? 'متصل' : 'بدون إنترنت (الكشف يُحفظ محلياً)'}
            </span>
          </StatusDot>

          <div ref={menuWrapRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 min-h-11 ps-1.5 pe-3 rounded-md border border-transparent hover:bg-subtle hover:border-line"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`قائمة حساب ${session.name}`}
            >
              <span className="w-7 h-7 rounded-full bg-brand-soft text-brand-ink text-xs font-semibold flex items-center justify-center">
                {String(session.name || '').replace(/^د\.\s*/, '').trim().charAt(0) || 'ش'}
              </span>
              <span className="hidden md:inline text-sm text-ink">{session.name}</span>
              <ChevronDown aria-hidden="true" className="w-4 h-4 text-muted" />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute end-0 top-12 z-50 w-64 rounded-lg border border-line-strong bg-surface shadow-xl py-1.5 text-sm"
              >
                <div className="px-3.5 py-2 border-b border-line mb-1">
                  <div className="text-ink font-medium">{session.name}</div>
                  <div className="text-xs text-muted mt-0.5">
                    {plan?.nameAr} · الذكاء الاصطناعي {clinic.aiUsedThisMonth}/
                    {clinic.aiCustomQuotaOverride ?? plan?.monthlyAiQuota}
                  </div>
                </div>
                <a
                  role="menuitem"
                  href={`/c/${clinic.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-11 flex items-center gap-2.5 px-3.5 text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  <ExternalLink aria-hidden="true" className="w-4 h-4" />
                  <span>فتح بوابة المرضى</span>
                </a>
                <a
                  role="menuitem"
                  href={`/tv/${clinic.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-11 flex items-center gap-2.5 px-3.5 text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  <Tv aria-hidden="true" className="w-4 h-4" />
                  <span>فتح شاشة الانتظار</span>
                </a>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    fetchBootstrap();
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-11 flex items-center gap-2.5 px-3.5 text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  <RefreshCw aria-hidden="true" className="w-4 h-4" />
                  <span>تحديث بيانات العيادة</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={toggleTheme}
                  className="w-full min-h-11 flex items-center gap-2.5 px-3.5 text-ink-2 hover:bg-subtle hover:text-ink"
                >
                  {isDark ? <Sun aria-hidden="true" className="w-4 h-4" /> : <Moon aria-hidden="true" className="w-4 h-4" />}
                  <span>{isDark ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الليلي'}</span>
                </button>
                <div className="border-t border-line mt-1 pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      await fetch('/api/auth/logout', { method: 'POST' });
                      window.location.href = '/login';
                    }}
                    className="w-full min-h-11 flex items-center gap-2.5 px-3.5 text-danger hover:bg-danger-soft"
                  >
                    <LogOut aria-hidden="true" className="w-4 h-4" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="flex">
        <SidebarNav label="أقسام العيادة" className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto no-print">
          <div className="px-3 pb-1 text-xs font-medium text-muted">العمل السريري</div>
          {visibleTabs
            .filter((t) => TAB_TITLES[t.id].group === 'clinical')
            .map((tab) => (
              <SidebarItem
                key={tab.id}
                icon={tab.icon}
                label={tab.label}
                count={tab.count}
                active={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
              />
            ))}
          <div className="px-3 pt-4 pb-1 text-xs font-medium text-muted border-t border-line mt-2">
            الإدارة والتشغيل
          </div>
          {visibleTabs
            .filter((t) => TAB_TITLES[t.id].group === 'ops')
            .map((tab) => (
              <SidebarItem
                key={tab.id}
                icon={tab.icon}
                label={tab.label}
                count={tab.count}
                active={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
              />
            ))}
        </SidebarNav>

        <div className="flex-1 min-w-0">
          <div className="max-w-[1320px] mx-auto px-4 lg:px-8 pt-6 pb-4">
            <h1 className="font-display text-3xl font-semibold text-ink leading-tight">
              {TAB_TITLES[activeTab].title}
            </h1>
            <p className="text-sm text-muted mt-1">{TAB_TITLES[activeTab].hint}</p>
          </div>

          <main id="main-content" className="max-w-[1320px] mx-auto px-4 lg:px-8 pb-24 md:pb-16">
            {activeTab === 'queue_alerts' ? (
              <div className="grid lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-4">
                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-3">
                      تنبيهات تحتاج متابعة ({unresolvedAlerts.length})
                    </h2>
                    <div className="space-y-4">
                      {unresolvedAlerts.length === 0 ? (
                        <p className="text-xs text-muted">
                          لا توجد إنذارات حرجة غير مراجعة حالياً. ستظهر هنا أي قراءة منزلية مرتفعة أو تأخر عن موعد المتابعة.
                        </p>
                      ) : (
                        unresolvedAlerts.map((alt: any) => {
                          const waPhone = alt.patientPhone.replace(/^0/, '20').replace(/\D/g, '');
                          const waMsg = encodeURIComponent(
                            `مرحباً ${alt.patientName}، تذكير من (${clinic.nameAr}) بخصوص: ${alt.title}. يرجى التواصل معنا أو تأكيد موعد متابعتك عبر البوابة.`,
                          );
                          return (
                            <div
                              key={alt.id}
                              className={`ps-3.5 py-2 border-s-4 rounded-e-md bg-sunken space-y-2 ${
                                alt.severity === 'critical' ? 'border-danger' : 'border-warn'
                              }`}
                            >
                              <div>
                                <span className="font-semibold text-sm text-ink block">{alt.patientName}</span>
                                <p
                                  className={`text-sm font-medium mt-0.5 ${
                                    alt.severity === 'critical' ? 'text-danger' : 'text-warn'
                                  }`}
                                >
                                  {alt.title}
                                </p>
                                <p className="text-xs text-muted mt-1 leading-relaxed">{alt.description}</p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                {canClinical ? (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    onClick={() => {
                                      setSelectedPatientId(alt.patientId);
                                      setActiveTab('cockpit');
                                    }}
                                  >
                                    فتح ملف المريض
                                  </Button>
                                ) : null}
                                <a
                                  href={`https://wa.me/${waPhone}?text=${waMsg}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="min-h-11 px-3 rounded-md border border-line-strong bg-surface text-ink hover:bg-subtle inline-flex items-center gap-1.5"
                                >
                                  <MessageCircle aria-hidden="true" className="w-3.5 h-3.5" />
                                  <span>مراسلة واتساب</span>
                                </a>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={async () => {
                                    await fetch('/api/clinic/cases', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        action: 'RESOLVE_ALERT',
                                        payload: { alertId: alt.id },
                                      }),
                                    });
                                    fetchBootstrap();
                                  }}
                                >
                                  تأشير كمراجع
                                </Button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-3">فرز العلامات الحيوية قبل الدخول</h2>
                    <div className="space-y-3">
                      <Field label="المريض">
                        <Select
                          value={selectedPatientId}
                          onChange={(e) => setSelectedPatientId(e.target.value)}
                        >
                          {data.patients.map((p: PatientRecord) => (
                            <option key={p.id} value={p.id}>
                              {p.fullName} ({p.fileNumber})
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <Field label="الضغط الانقباضي">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="mmHg"
                            value={vitSys}
                            onChange={(e) => setVitSys(e.target.value)}
                          />
                        </Field>
                        <Field label="الضغط الانبساطي">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="mmHg"
                            value={vitDia}
                            onChange={(e) => setVitDia(e.target.value)}
                          />
                        </Field>
                        <Field label="سكر الدم">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="mg/dL"
                            value={vitSugar}
                            onChange={(e) => setVitSugar(e.target.value)}
                          />
                        </Field>
                        <Field label="النبض">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="bpm"
                            value={vitHr}
                            onChange={(e) => setVitHr(e.target.value)}
                          />
                        </Field>
                        <Field label="الحرارة">
                          <Input
                            dir="ltr"
                            inputMode="decimal"
                            placeholder="°C"
                            value={vitTemp}
                            onChange={(e) => setVitTemp(e.target.value)}
                          />
                        </Field>
                        <Field label="الوزن">
                          <Input
                            dir="ltr"
                            inputMode="decimal"
                            placeholder="kg"
                            value={vitWeight}
                            onChange={(e) => setVitWeight(e.target.value)}
                          />
                        </Field>
                      </div>
                      <Button
                        onClick={async () => {
                          const res = await fetch('/api/clinic/queue', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'RECORD_TRIAGE_VITALS',
                              payload: {
                                patientId: selectedPatientId,
                                systolicBp: vitSys,
                                diastolicBp: vitDia,
                                bloodSugarMgDl: vitSugar,
                                heartRate: vitHr,
                                temperatureC: vitTemp,
                                weightKg: vitWeight,
                              },
                            }),
                          });
                          const j = await res.json();
                          if (res.ok) {
                            showNotice(
                              j.redFlag?.isRedFlag ? 'err' : 'ok',
                              j.redFlag?.isRedFlag
                                ? `تنبيه سريري حرج بعد التسجيل: ${j.redFlag.reasons.join(' | ')}`
                                : 'تم تسجيل العلامات الحيوية في ملف المريض.',
                            );
                            fetchBootstrap();
                          }
                        }}
                        className="w-full"
                      >
                        حفظ العلامات الحيوية وإشعار الطبيب
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className={cardCls}>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h2 className="text-base font-semibold text-ink">طابور المنتظرين اليوم</h2>
                      <Button
                        size="sm"
                        onClick={async () => {
                          if (!selectedPatientId) return;
                          await fetch('/api/clinic/queue', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'ADD_APPOINTMENT',
                              payload: {
                                patientId: selectedPatientId,
                                visitType: 'new_visit',
                              },
                            }),
                          });
                          showNotice('ok', 'تم قطع تذكرة دور جديدة للمريض المحدد.');
                          fetchBootstrap();
                        }}
                      >
                        <Plus aria-hidden="true" className="w-4 h-4" />
                        <span>إضافة المريض المحدد للطابور</span>
                      </Button>
                    </div>

                    {data.appointments.length === 0 ? (
                      <p className="text-xs text-muted py-4">
                        لا توجد تذاكر انتظار اليوم بعد. اختر مريضاً واضغط «إضافة المريض المحدد للطابور» لبدء النداء.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {data.appointments.map((appt: any) => (
                          <div
                            key={appt.id}
                            className={`p-3.5 rounded-md border flex flex-wrap items-center justify-between gap-3 ${
                              appt.status === 'with_doctor'
                                ? 'border-brand bg-brand-soft'
                                : 'bg-surface border-line'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-11 h-11 rounded-md font-semibold text-lg tabular flex items-center justify-center shrink-0 ${
                                  appt.status === 'with_doctor'
                                    ? 'bg-brand text-on-brand'
                                    : 'bg-sunken border border-line text-ink'
                                }`}
                              >
                                {appt.queueNumber}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-sm flex flex-wrap items-center gap-2">
                                  <span className="truncate">{appt.patientName}</span>
                                  <span className="text-xs font-normal text-muted">
                                    {appt.visitType === 'telemedicine'
                                      ? 'استشارة فيديو'
                                      : appt.visitType === 'followup'
                                        ? 'متابعة'
                                        : 'كشف جديد'}
                                  </span>
                                </div>
                                <div className="text-xs text-muted flex flex-wrap items-center mt-0.5">
                                  <StatusDot tone={APPT_STATUS[appt.status]?.tone || 'neutral'}>
                                    {APPT_STATUS[appt.status]?.label || appt.status}
                                  </StatusDot>
                                  <span className="mx-2 text-line-strong">·</span>
                                  <span>{appt.slotTime || 'بالدور'}</span>
                                  <span className="mx-2 text-line-strong">·</span>
                                  <span className="tabular">{formatCurrency(appt.feeAmount, currency)}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {appt.telemedicineRoomCode ? (
                                <a
                                  href={`https://meet.jit.si/${appt.telemedicineRoomCode}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="min-h-11 px-3 rounded-md border border-line-strong bg-surface text-ink hover:bg-subtle text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                  <Video aria-hidden="true" className="w-3.5 h-3.5" />
                                  <span>فتح الفيديو</span>
                                </a>
                              ) : null}

                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={async () => {
                                  await fetch('/api/clinic/queue', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      action: 'UPDATE_STATUS',
                                      payload: {
                                        appointmentId: appt.id,
                                        status: 'with_doctor',
                                      },
                                    }),
                                  });
                                  setSelectedPatientId(appt.patientId);
                                  setSelectedAppointmentId(appt.id);
                                  if (canClinical) setActiveTab('cockpit');
                                  fetchBootstrap();
                                }}
                              >
                                <Volume2 aria-hidden="true" className="w-3.5 h-3.5" />
                                <span>نداء المريض</span>
                              </Button>

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={async () => {
                                  await fetch('/api/clinic/queue', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      action: 'UPDATE_STATUS',
                                      payload: {
                                        appointmentId: appt.id,
                                        status: 'completed',
                                      },
                                    }),
                                  });
                                  fetchBootstrap();
                                }}
                              >
                                إنهاء الدور
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'cockpit' && canClinical ? (
              <div className="space-y-4">
                <div className="bg-surface border border-line rounded-lg">
                  <div className="flex flex-wrap items-end justify-between gap-6 p-5">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="cockpit-patient-picker" className="text-xs font-medium text-ink-2">
                          المريض الحالي:
                        </label>
                        <select
                          id="cockpit-patient-picker"
                          value={selectedPatientId}
                          onChange={(e) => setSelectedPatientId(e.target.value)}
                          className="min-h-11 rounded-md border border-line-strong bg-surface px-3 text-base md:text-xs text-ink focus:border-brand"
                        >
                          {data.patients.map((p: PatientRecord) => (
                            <option key={p.id} value={p.id}>
                              {p.fullName} ({p.fileNumber})
                            </option>
                          ))}
                        </select>
                      </div>
                      {selectedPatient ? (
                        <>
                          <h2 className="font-display text-4xl font-semibold text-ink leading-none">
                            {selectedPatient.fullName}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
                            <span>{selectedPatient.gender === 'male' ? 'ذكر' : 'أنثى'}</span>
                            <span className="text-line-strong">·</span>
                            <span>{ageFromBirthDate(selectedPatient.birthDate)} سنة</span>
                            <span className="text-line-strong">·</span>
                            <span className="tabular" dir="ltr">
                              {selectedPatient.fileNumber}
                            </span>
                            {selectedPatient.bloodGroup ? (
                              <>
                                <span className="text-line-strong">·</span>
                                <span>
                                  فصيلة <span dir="ltr">{selectedPatient.bloodGroup}</span>
                                </span>
                              </>
                            ) : null}
                            {selectedPatient.isPregnant ? (
                              <>
                                <span className="text-line-strong">·</span>
                                <StatusDot tone="info">حامل</StatusDot>
                              </>
                            ) : null}
                          </div>
                        </>
                      ) : null}
                    </div>

                    {patientVitals[0] ? (
                      <div className="flex flex-wrap items-end gap-6 md:gap-8">
                        <VitalReading
                          label="الضغط"
                          unit="mmHg"
                          value={`${patientVitals[0].systolicBp ?? '–'}/${patientVitals[0].diastolicBp ?? '–'}`}
                          tone={
                            (patientVitals[0].systolicBp ?? 0) >= 140 || (patientVitals[0].diastolicBp ?? 0) >= 90
                              ? 'danger'
                              : 'neutral'
                          }
                        />
                        <VitalReading
                          label="السكر"
                          unit="mg/dL"
                          value={patientVitals[0].bloodSugarMgDl ?? '–'}
                          tone={
                            (patientVitals[0].bloodSugarMgDl ?? 0) >= 200
                              ? 'danger'
                              : (patientVitals[0].bloodSugarMgDl ?? 0) >= 140
                                ? 'warn'
                                : 'neutral'
                          }
                        />
                        <VitalReading label="الوزن" unit="kg" value={patientVitals[0].weightKg ?? '–'} />
                        <div className="text-xs text-muted leading-relaxed pb-0.5">
                          آخر قراءة
                          <br />
                          {patientVitals[0].source === 'patient_home' ? 'من المنزل' : 'في العيادة'}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {selectedPatient &&
                  (selectedPatient.allergies.length > 0 || selectedPatient.chronicDiseases.length > 0) ? (
                    <div className="grid md:grid-cols-2 gap-3 px-5 pb-5">
                      {selectedPatient.allergies.length > 0 ? (
                        <Callout tone="danger" title="حساسية دوائية مسجلة">
                          {selectedPatient.allergies.join('، ')}
                        </Callout>
                      ) : null}
                      {selectedPatient.chronicDiseases.length > 0 ? (
                        <Callout tone="warn" title="أمراض مزمنة">
                          <span dir="auto">{selectedPatient.chronicDiseases.join(' · ')}</span>
                        </Callout>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="grid lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-3 space-y-4">
                    <div className={cardCls}>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <h3 className="text-base font-semibold text-ink">ملخص الزيارات السابقة</h3>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleAiBrief}
                          disabled={aiLoading || !selectedPatient}
                        >
                          <FileText aria-hidden="true" className="w-3.5 h-3.5" />
                          <span>{aiLoading ? 'جاري التلخيص...' : aiBrief ? 'تحديث الملخص' : 'توليد ملخص'}</span>
                        </Button>
                      </div>
                      {aiBrief ? (
                        <p className="text-sm text-ink-2 whitespace-pre-line leading-relaxed">{aiBrief}</p>
                      ) : (
                        <p className="text-xs text-muted leading-relaxed">
                          اضغط «توليد ملخص» لاستخراج أهم النقاط من الزيارات والتحاليل السابقة للمريض.
                        </p>
                      )}
                    </div>

                    <div className={cardCls}>
                      <h3 className="text-base font-semibold text-ink mb-3">
                        السجل الزمني للزيارات <span className="text-muted font-normal tabular">({patientEncounters.length})</span>
                      </h3>
                      {patientEncounters.length === 0 ? (
                        <p className="text-xs text-muted">هذه أول زيارة مسجلة للمريض في العيادة.</p>
                      ) : (
                        <ol className="relative border-s border-line ms-1.5 space-y-4">
                          {patientEncounters.slice(0, 5).map((enc: any) => {
                            const oldRx = patientRxList.find((r: any) => r.id === enc.prescriptionId);
                            return (
                              <li key={enc.id} className="ps-4 relative">
                                <span
                                  aria-hidden="true"
                                  className="absolute -start-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-surface border-2 border-line-strong"
                                />
                                <div className="text-xs text-muted tabular">
                                  {new Date(enc.createdAt).toLocaleDateString('ar-EG', {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric',
                                  })}
                                </div>
                                <div className="text-sm text-ink mt-0.5" dir="auto">
                                  {enc.diagnosis}
                                </div>
                                {oldRx && selectedPatient ? (
                                  <button
                                    type="button"
                                    onClick={() => setPrintingRx({ rx: oldRx, patient: selectedPatient })}
                                    className="min-h-11 inline-flex items-center text-xs font-medium text-brand-ink hover:underline underline-offset-4"
                                  >
                                    عرض وطباعة الروشتة
                                  </button>
                                ) : null}
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-3">
                    <div className={cardCls}>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <h2 className="text-base font-semibold text-ink">ملاحظات الكشف السريري</h2>
                        {offlineDraftSavedAt ? (
                          <StatusDot tone="ok">مسودة محفوظة {offlineDraftSavedAt}</StatusDot>
                        ) : null}
                      </div>

                      <div className="grid md:grid-cols-2 gap-3 mb-4">
                        <Field label="ربط بخطة علاج قائمة">
                          <Select
                            value={selectedEpisodeId}
                            onChange={(e) => setSelectedEpisodeId(e.target.value)}
                          >
                            <option value="">زيارة مستقلة</option>
                            {patientEpisodes.map((ep: any) => (
                              <option key={ep.id} value={ep.id}>
                                {ep.title}
                              </option>
                            ))}
                          </Select>
                        </Field>
                        <div>
                          <label htmlFor="new-episode-title" className="block text-xs font-medium text-ink-2 mb-1.5">
                            أو عنوان خطة علاج جديدة
                          </label>
                          <HybridInput
                            id="new-episode-title"
                            defaultDir="rtl"
                            value={newEpisodeTitle}
                            onChange={(e) => setNewEpisodeTitle(e.target.value)}
                            placeholder="اكتب اسم خطة المتابعة"
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="p-3 rounded-md bg-sunken border border-line mb-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="voice-soap-input" className="text-xs font-medium text-ink-2 flex items-center gap-1.5">
                            <Mic aria-hidden="true" className={`w-3.5 h-3.5 ${isDictating ? 'text-danger' : ''}`} />
                            <span>{isDictating ? 'الإملاء الصوتي قيد الاستماع...' : 'إملاء صوتي أو نصي سريع'}</span>
                          </label>
                          <Button variant="secondary" size="sm" onClick={handleVoiceToSoap} disabled={aiLoading}>
                            {isDictating ? 'إيقاف الاستماع' : 'تحويل إلى حقول الكشف'}
                          </Button>
                        </div>
                        <HybridInput
                          id="voice-soap-input"
                          defaultDir="rtl"
                          value={dictationText}
                          onChange={(e) => setDictationText(e.target.value)}
                          placeholder="تحدث بالميكروفون أو اكتب ملخص الشكوى والقياس ليتم توزيعه تلقائياً"
                          className={inputCls}
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
                        <Field label="الانقباضي">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="mmHg"
                            value={vitSys}
                            onChange={(e) => setVitSys(e.target.value)}
                          />
                        </Field>
                        <Field label="الانبساطي">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="mmHg"
                            value={vitDia}
                            onChange={(e) => setVitDia(e.target.value)}
                          />
                        </Field>
                        <Field label="السكر">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            placeholder="mg/dL"
                            value={vitSugar}
                            onChange={(e) => setVitSugar(e.target.value)}
                          />
                        </Field>
                        <Field label="الوزن">
                          <Input
                            dir="ltr"
                            inputMode="decimal"
                            placeholder="kg"
                            value={vitWeight}
                            onChange={(e) => setVitWeight(e.target.value)}
                          />
                        </Field>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <label htmlFor="soap-cc" className="block text-xs font-medium text-ink-2 mb-1.5">
                            الشكوى الرئيسية
                          </label>
                          <HybridInput
                            id="soap-cc"
                            defaultDir="rtl"
                            value={chiefComplaint}
                            onChange={(e) => setChiefComplaint(e.target.value)}
                            placeholder="وصف الشكوى بالعربية أو الإنجليزية"
                            className={inputCls}
                          />
                        </div>
                        <div className="grid md:grid-cols-2 gap-3">
                          <div>
                            <label htmlFor="soap-exam" className="block text-xs font-medium text-ink-2 mb-1.5">
                              نتائج الفحص السريري
                            </label>
                            <HybridTextarea
                              id="soap-exam"
                              rows={2}
                              defaultDir="ltr"
                              value={examFindings}
                              onChange={(e) => setExamFindings(e.target.value)}
                              placeholder="Clinical examination findings"
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label htmlFor="soap-dx" className="block text-xs font-medium text-ink-2 mb-1.5">
                              التشخيص الطبي
                            </label>
                            <HybridTextarea
                              id="soap-dx"
                              rows={2}
                              defaultDir="ltr"
                              value={diagnosis}
                              onChange={(e) => setDiagnosis(e.target.value)}
                              placeholder="Primary diagnosis / ICD-10"
                              className={inputCls}
                            />
                          </div>
                        </div>
                        <div>
                          <label htmlFor="soap-plan" className="block text-xs font-medium text-ink-2 mb-1.5">
                            خطة المتابعة السريرية
                          </label>
                          <HybridInput
                            id="soap-plan"
                            defaultDir="rtl"
                            value={planNotes}
                            onChange={(e) => setPlanNotes(e.target.value)}
                            placeholder="الخطوات العلاجية وموعد المراجعة"
                            className={inputCls}
                          />
                        </div>
                      </div>

                      <div className="mt-4">
                        <SpecialtyModuleRenderer
                          specialty={clinic.specialty}
                          specialtyData={specialtyData}
                          onChangeSpecialtyData={setSpecialtyData}
                          customFields={clinic.customFields || []}
                          customFieldsData={customFieldsData}
                          onChangeCustomFieldsData={setCustomFieldsData}
                          patientLmpDate={selectedPatient?.lmpDate}
                          patientWeightKg={vitWeight ? Number(vitWeight) : patientVitals[0]?.weightKg}
                          patientHeightCm={vitHeight ? Number(vitHeight) : patientVitals[0]?.heightCm}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-4 space-y-3">
                    <div className={cardCls}>
                      <div className="flex items-center justify-between mb-3">
                        <h2 className="text-base font-semibold text-ink">الروشتة الإلكترونية</h2>
                        <span className="text-xs text-muted tabular">{rxItems.length} أدوية</span>
                      </div>

                      <div className="mb-3">
                        <span className="block text-xs font-medium text-ink-2 mb-1.5">بروتوكولات سريعة جاهزة</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(data.catalogs?.protocols || []).map((proto: any) => (
                            <Button
                              key={proto.id}
                              variant="secondary"
                              size="sm"
                              onClick={() => applyOneClickProtocol(proto)}
                            >
                              + {proto.titleAr}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {safetyWarnings.length > 0 ? (
                        <Callout tone="danger" title={`تنبيه تداخل أو حساسية دوائية (${safetyWarnings.length})`} className="mb-3">
                          <ul className="space-y-1 text-xs mt-1">
                            {safetyWarnings.map((w) => (
                              <li key={w.code}>• {w.messageAr}</li>
                            ))}
                          </ul>
                        </Callout>
                      ) : null}

                      <div className="mb-3 space-y-2">
                        <label htmlFor="rx-drug-search" className="block text-xs font-medium text-ink-2">
                          البحث في الدليل الدوائي أو إضافة دواء
                        </label>
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search aria-hidden="true" className="w-4 h-4 text-muted absolute left-3 top-3.5" />
                            <input
                              id="rx-drug-search"
                              dir="ltr"
                              value={drugQuery}
                              onChange={(e) => setDrugQuery(e.target.value)}
                              placeholder="ابحث بالاسم التجاري أو المادة الفعالة"
                              className={`${inputCls} pl-9`}
                            />
                          </div>
                          {drugQuery.trim() ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                addDrugToRx({
                                  tradeName: drugQuery.trim(),
                                  activeIngredient: 'Custom Medication',
                                  form: 'Tab',
                                  defaultDosageAr: 'قرص بعد الأكل يومياً',
                                  defaultFrequency: 'مرة يومياً',
                                  defaultDuration: '7 أيام',
                                })
                              }
                            >
                              إضافة الاسم المكتوب
                            </Button>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-1.5" dir="ltr">
                          {filteredDrugs.map((d: any) => (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() => addDrugToRx(d)}
                              className="min-h-11 px-2.5 rounded-md text-xs border bg-sunken border-line-strong hover:border-brand text-ink"
                            >
                              + {d.tradeName}
                            </button>
                          ))}
                        </div>
                      </div>

                      {rxItems.length === 0 ? (
                        <p className="text-xs text-muted py-3 border-y border-line mb-3">
                          لم تُضف أدوية للروشتة بعد. اختر دواءً من البحث أعلاه أو طبّق بروتوكولاً جاهزاً.
                        </p>
                      ) : (
                        <div className="space-y-2.5 max-h-64 overflow-y-auto mb-3">
                          {rxItems.map((item, idx) => (
                            <div
                              key={`${item.tradeName}-${idx}`}
                              className="p-3 rounded-md border space-y-2 bg-sunken border-line"
                            >
                              <div className="flex items-center justify-between gap-2" dir="ltr">
                                <strong className="text-xs text-brand-ink">
                                  {idx + 1}. {item.tradeName}
                                </strong>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  onClick={() => setRxItems((prev) => prev.filter((_, i) => i !== idx))}
                                >
                                  حذف الدواء
                                </Button>
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                <div className="col-span-2">
                                  <label
                                    htmlFor={`rx-dose-${idx}`}
                                    className="block text-xs text-ink-2 mb-1"
                                  >
                                    الجرعة
                                  </label>
                                  <Input
                                    id={`rx-dose-${idx}`}
                                    value={item.dosageTextAr}
                                    onChange={(e) =>
                                      setRxItems((prev) =>
                                        prev.map((x, i) =>
                                          i === idx ? { ...x, dosageTextAr: e.target.value } : x,
                                        ),
                                      )
                                    }
                                  />
                                </div>
                                <div>
                                  <label
                                    htmlFor={`rx-dur-${idx}`}
                                    className="block text-xs text-ink-2 mb-1"
                                  >
                                    المدة
                                  </label>
                                  <Input
                                    id={`rx-dur-${idx}`}
                                    value={item.duration}
                                    onChange={(e) =>
                                      setRxItems((prev) =>
                                        prev.map((x, i) =>
                                          i === idx ? { ...x, duration: e.target.value } : x,
                                        ),
                                      )
                                    }
                                  />
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mb-3">
                        <span className="block text-xs font-medium text-ink-2 mb-1.5">التحاليل والأشعة المطلوبة</span>
                        <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                          {(data.catalogs?.investigations || []).map((inv: string) => {
                            const active = selectedInvestigations.includes(inv);
                            return (
                              <button
                                key={inv}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setSelectedInvestigations((prev) =>
                                    active ? prev.filter((x) => x !== inv) : [...prev, inv],
                                  )
                                }
                                className={`min-h-11 px-2.5 rounded-md text-xs border ${
                                  active
                                    ? 'bg-warn-soft text-warn font-semibold border-warn'
                                    : 'border-line-strong bg-surface text-ink-2 hover:bg-subtle'
                                }`}
                              >
                                {inv}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-2.5 mb-4">
                        <Field label="موعد المتابعة القادم">
                          <Input
                            type="date"
                            dir="ltr"
                            value={nextFollowupDate}
                            onChange={(e) => setNextFollowupDate(e.target.value)}
                          />
                        </Field>
                        <Field label="تعليمات عامة للمريض">
                          <Input
                            value={generalInstructionsAr}
                            onChange={(e) => setGeneralInstructionsAr(e.target.value)}
                            placeholder="النظام الغذائي والراحة"
                          />
                        </Field>
                      </div>

                      <div className="space-y-2">
                        <Button
                          size="lg"
                          onClick={() => handleCompleteEncounter(true, true)}
                          className="w-full"
                        >
                          <Printer aria-hidden="true" className="w-4 h-4" />
                          <span>حفظ الكشف وطباعة الروشتة ونداء التالي</span>
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => handleCompleteEncounter(false, false)}
                          className="w-full"
                        >
                          حفظ الكشف في الملف بدون طباعة
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'cases_trends' && canClinical ? (
              <div className="space-y-5">
                <div className="max-w-sm">
                  <Field label="اختر ملف المريض لعرض منحنياته وخططه">
                    <Select
                      value={selectedPatientId}
                      onChange={(e) => setSelectedPatientId(e.target.value)}
                    >
                      {data.patients.map((p: PatientRecord) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.fileNumber})
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>

                {patientEpisodes.length === 0 ? (
                  <div className={cardCls}>
                    <p className="text-xs text-muted">
                      لا توجد خطط علاج ممتدة لهذا المريض حالياً. يمكنك فتح خطة جديدة أثناء تسجيل الكشف في شاشة «غرفة الكشف».
                    </p>
                  </div>
                ) : (
                  <div className="grid md:grid-cols-2 gap-4">
                    {patientEpisodes.map((ep: any) => (
                      <div key={ep.id} className={cardCls}>
                        <div className="flex items-center justify-between mb-1">
                          <h2 className="text-base font-semibold text-ink">{ep.title}</h2>
                          <StatusDot
                            tone={ep.riskLevel === 'critical' ? 'danger' : ep.riskLevel === 'watch' ? 'warn' : 'ok'}
                          >
                            {ep.riskLevel === 'critical' ? 'حرجة' : ep.riskLevel === 'watch' ? 'تحت الملاحظة' : 'مستقرة'}
                          </StatusDot>
                        </div>
                        <p className="text-xs text-ink-2">الهدف العلاجي: {ep.targetGoal}</p>
                        {ep.summaryNotes ? <p className="text-xs text-muted mt-1">{ep.summaryNotes}</p> : null}
                        <div className="text-xs text-muted mt-2">
                          المتابعة القادمة: {ep.nextFollowupDate || 'غير محددة'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid lg:grid-cols-3 gap-4">
                  <LongitudinalTrendChart
                    title="كيف يتغير ضغط الدم بين العيادة والمنزل؟"
                    unit="mmHg (Sys/Dia)"
                    dangerThreshold={160}
                    points={chartsData.bpPoints}
                  />
                  <LongitudinalTrendChart
                    title="كيف تتطور قراءات سكر الدم عبر الزيارات؟"
                    unit="mg/dL"
                    dangerThreshold={200}
                    points={chartsData.sugarPoints}
                  />
                  <LongitudinalTrendChart
                    title="هل يقترب السكر التراكمي HbA1c من الهدف؟"
                    unit="HbA1c %"
                    dangerThreshold={7.0}
                    points={chartsData.hba1cPoints}
                  />
                </div>

                <div className="grid lg:grid-cols-3 gap-4">
                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-2">استخراج أرقام تقرير التحاليل</h2>
                    <p className="text-xs text-muted mb-3">
                      الصق نص تقرير المعمل لاستخراج المؤشرات الرقمية وإضافتها للمنحنيات تلقائياً.
                    </p>
                    <div className="space-y-3">
                      <Field label="عنوان التقرير">
                        <Input
                          value={ocrLabTitle}
                          onChange={(e) => setOcrLabTitle(e.target.value)}
                          placeholder="مثال: تحاليل متابعة دورية"
                        />
                      </Field>
                      <Field label="نص التقرير أو القيم">
                        <Textarea
                          rows={3}
                          dir="ltr"
                          value={ocrRawText}
                          onChange={(e) => setOcrRawText(e.target.value)}
                          placeholder="HbA1c: 6.9 % | Fasting Glucose: 122 mg/dL"
                        />
                      </Field>
                      <Button onClick={handleAiOcrExtractAndSave} disabled={aiLoading} className="w-full">
                        {aiLoading ? 'جاري استخراج المؤشرات...' : 'استخراج الأرقام وتحديث المنحنى'}
                      </Button>
                    </div>

                    <div className="mt-4 pt-3 border-t border-line space-y-2 max-h-44 overflow-y-auto">
                      {patientLabs.length === 0 ? (
                        <p className="text-xs text-muted">لا توجد تحاليل مسجلة لهذا المريض بعد.</p>
                      ) : (
                        patientLabs.map((lab: any) => (
                          <div key={lab.id} className="p-2.5 rounded-md bg-sunken border border-line text-xs">
                            <div className="flex justify-between font-semibold">
                              <span>{lab.title}</span>
                              <span className="text-brand-ink">
                                {lab.reviewedByDoctor ? 'مراجع' : 'مرفوع من المريض'}
                              </span>
                            </div>
                            <div className="tabular text-ink-2 mt-1" dir="ltr">
                              {lab.metrics.map((m: any) => `${m.metricName}: ${m.value}${m.unit}`).join(' | ')}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {patientMediaPairs.length > 0 ? (
                      patientMediaPairs.map((pair: any) => (
                        <BeforeAfterComparisonCard key={pair.id} pair={pair} />
                      ))
                    ) : (
                      <div className={cardCls}>
                        <h2 className="text-base font-semibold text-ink mb-1">مقارنة الصور السريرية (قبل وبعد)</h2>
                        <p className="text-xs text-muted">
                          لا توجد صور مقارنة مسجلة لهذا المريض حالياً.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-2">رسائل المتابعة مع المريض</h2>
                    <div className="space-y-2 max-h-52 overflow-y-auto mb-3 p-2.5 rounded-md bg-sunken border border-line">
                      {patientMessages.length === 0 ? (
                        <p className="text-xs text-muted">
                          لا توجد رسائل متابعة بعد. أرسل توجيهاً للمريض ليظهر في بوابته الخاصة.
                        </p>
                      ) : (
                        patientMessages.map((m: any) => (
                          <div
                            key={m.id}
                            className={`p-2.5 rounded-md text-xs ${
                              m.sender === 'patient'
                                ? 'bg-surface border border-line text-ink'
                                : 'bg-brand-soft border border-brand text-brand-ink'
                            }`}
                          >
                            <div className="text-xs text-muted mb-0.5">
                              {m.sender === 'patient' ? m.patientName : 'الطبيب / العيادة'}
                            </div>
                            <p>{m.text}</p>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="space-y-3">
                      <Field label="نص توجيه المتابعة">
                        <Textarea
                          rows={2}
                          value={doctorChatInput}
                          onChange={(e) => setDoctorChatInput(e.target.value)}
                          placeholder="اكتب التوجيه العلاجي للمريض"
                        />
                      </Field>
                      <label className="flex items-center gap-2 min-h-11 text-xs text-ink-2">
                        <input
                          type="checkbox"
                          checked={sendViaWhatsappWebhook}
                          onChange={(e) => setSendViaWhatsappWebhook(e.target.checked)}
                          className="w-4 h-4 accent-[var(--brand)]"
                        />
                        <span>إرسال نسخة عبر ربط واتساب الخاص بالعيادة (إن وُجد)</span>
                      </label>
                      <Button
                        onClick={async () => {
                          if (!doctorChatInput.trim() || !selectedPatientId) return;
                          await fetch('/api/clinic/cases', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'SEND_CLINIC_MESSAGE',
                              payload: {
                                patientId: selectedPatientId,
                                text: doctorChatInput,
                                sendViaWhatsappApi: sendViaWhatsappWebhook,
                              },
                            }),
                          });
                          setDoctorChatInput('');
                          showNotice('ok', 'تم إرسال رسالة المتابعة لملف المريض.');
                          fetchBootstrap();
                        }}
                        className="w-full"
                      >
                        إرسال التوجيه للمريض
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'patients' ? (
              <div className="grid lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-4">
                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-3">فتح ملف مريض جديد</h2>
                    <div className="space-y-3">
                      <div className="grid sm:grid-cols-2 gap-2.5">
                        <Field label="الاسم الرباعي للمريض">
                          <Input
                            value={newPatName}
                            onChange={(e) => setNewPatName(e.target.value)}
                            placeholder="اكتب الاسم الكامل"
                          />
                        </Field>
                        <Field label="رقم الموبايل">
                          <Input
                            type="tel"
                            dir="ltr"
                            inputMode="tel"
                            value={newPatPhone}
                            onChange={(e) => setNewPatPhone(e.target.value)}
                            placeholder="010xxxxxxxx"
                          />
                        </Field>
                      </div>
                      <div className="grid sm:grid-cols-3 gap-2.5">
                        <Field label="هاتف ولي الأمر (للعائلة)">
                          <Input
                            type="tel"
                            dir="ltr"
                            inputMode="tel"
                            value={newPatFamilyPhone}
                            onChange={(e) => setNewPatFamilyPhone(e.target.value)}
                            placeholder="اختياري"
                          />
                        </Field>
                        <Field label="النوع">
                          <Select
                            value={newPatGender}
                            onChange={(e) => setNewPatGender(e.target.value as 'male' | 'female')}
                          >
                            <option value="male">ذكر</option>
                            <option value="female">أنثى</option>
                          </Select>
                        </Field>
                        <Field label="تاريخ الميلاد">
                          <Input
                            type="date"
                            dir="ltr"
                            value={newPatBirth}
                            onChange={(e) => setNewPatBirth(e.target.value)}
                          />
                        </Field>
                      </div>
                      <Field label="حساسية الأدوية (مفصولة بفاصلة)">
                        <Input
                          value={newPatAllergies}
                          onChange={(e) => setNewPatAllergies(e.target.value)}
                          placeholder="Penicillin, NSAID"
                        />
                      </Field>
                      <Field label="الأمراض المزمنة (مفصولة بفاصلة)">
                        <Input
                          value={newPatChronic}
                          onChange={(e) => setNewPatChronic(e.target.value)}
                          placeholder="Diabetes, Hypertension"
                        />
                      </Field>
                      {newPatGender === 'female' ? (
                        <div className="space-y-2">
                          <label className="flex items-center gap-2 min-h-11 text-xs text-ink-2">
                            <input
                              type="checkbox"
                              checked={newPatPregnant}
                              onChange={(e) => setNewPatPregnant(e.target.checked)}
                              className="w-4 h-4 accent-[var(--brand)]"
                            />
                            <span>حامل حالياً</span>
                          </label>
                          {newPatPregnant ? (
                            <Field label="تاريخ آخر دورة شهرية">
                              <Input
                                type="date"
                                dir="ltr"
                                value={newPatLmp}
                                onChange={(e) => setNewPatLmp(e.target.value)}
                              />
                            </Field>
                          ) : null}
                        </div>
                      ) : null}
                      <Button
                        onClick={async () => {
                          const res = await fetch('/api/clinic/patients', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              patient: {
                                fullName: newPatName,
                                phone: newPatPhone,
                                familyHeadPhone: newPatFamilyPhone || newPatPhone,
                                gender: newPatGender,
                                birthDate: newPatBirth,
                                allergies: newPatAllergies
                                  .split(',')
                                  .map((x) => x.trim())
                                  .filter(Boolean),
                                chronicDiseases: newPatChronic
                                  .split(',')
                                  .map((x) => x.trim())
                                  .filter(Boolean),
                                isPregnant: newPatPregnant,
                                lmpDate: newPatLmp || undefined,
                              },
                            }),
                          });
                          const j = await res.json();
                          if (!res.ok) {
                            showNotice('err', j.error || 'فشل الحفظ');
                            return;
                          }
                          setNewPatName('');
                          setNewPatPhone('');
                          setSelectedPatientId(j.patient.id);
                          showNotice('ok', `تم إنشاء ملف المريض (${j.patient.fileNumber}).`);
                          fetchBootstrap();
                        }}
                        className="w-full"
                      >
                        حفظ وإنشاء الملف الطبي
                      </Button>
                    </div>
                  </div>

                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-2">استيراد المرضى والنسخ الاحتياطي</h2>
                    <Field
                      label="صفوف CSV أو Excel للاستيراد الجماعي"
                      hint="الترتيب: الاسم,الموبايل,male/female,تاريخ الميلاد,الأمراض المزمنة,الحساسية"
                    >
                      <Textarea
                        rows={3}
                        value={csvImportText}
                        onChange={(e) => setCsvImportText(e.target.value)}
                        placeholder="الاسم الكامل,010xxxxxxxx,male,1985-01-15,Diabetes,Penicillin"
                      />
                    </Field>
                    <div className="space-y-2 mt-3">
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          const res = await fetch('/api/clinic/patients', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'BULK_IMPORT_CSV',
                              csvText: csvImportText,
                            }),
                          });
                          const j = await res.json();
                          if (res.ok) {
                            setCsvImportText('');
                            showNotice('ok', `تم استيراد ${j.importedCount} ملفات مرضى.`);
                            fetchBootstrap();
                          }
                        }}
                        className="w-full"
                      >
                        <Upload aria-hidden="true" className="w-4 h-4" />
                        <span>استيراد صفوف المرضى</span>
                      </Button>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <a
                          href="/api/clinic/patients?format=csv"
                          className="min-h-11 px-3 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Download aria-hidden="true" className="w-3.5 h-3.5" />
                          <span>تصدير جدول Excel</span>
                        </a>
                        <a
                          href="/api/clinic/patients?format=full_backup"
                          className="min-h-11 px-3 rounded-md bg-brand hover:bg-brand-hover text-on-brand text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                          <Download aria-hidden="true" className="w-3.5 h-3.5" />
                          <span>تنزيل نسخة احتياطية كاملة</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className={cardCls}>
                    <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                      <h2 className="text-base font-semibold text-ink">
                        سجل المرضى <span className="tabular text-muted">({data.patients.length})</span>
                      </h2>
                      <div className="w-full sm:w-72">
                        <Field label="بحث في سجل المرضى">
                          <Input
                            type="search"
                            value={patientSearch}
                            onChange={(e) => setPatientSearch(e.target.value)}
                            placeholder="الاسم أو الموبايل أو رقم الملف"
                          />
                        </Field>
                      </div>
                    </div>
                    <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
                      {data.patients
                        .filter((p: PatientRecord) => {
                          const q = patientSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            p.fullName.toLowerCase().includes(q) ||
                            p.phone.includes(q) ||
                            p.fileNumber.toLowerCase().includes(q)
                          );
                        })
                        .map((p: PatientRecord) => (
                          <div
                            key={p.id}
                            className="p-3.5 rounded-md border flex flex-wrap items-center justify-between gap-3 bg-sunken border-line"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-sm flex flex-wrap items-center gap-2">
                                <span>{p.fullName}</span>
                                <span className="text-xs tabular text-brand-ink">{p.fileNumber}</span>
                                {p.relationToHead ? (
                                  <span className="px-2 py-0.5 rounded bg-subtle text-xs text-ink-2">
                                    {p.relationToHead}
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-xs text-muted mt-0.5">
                                هاتف: <span dir="ltr">{p.phone}</span> · كود البوابة:{' '}
                                <strong className="text-warn tabular">{p.portalPinCode}</strong> · رصيد مستحق:{' '}
                                {formatCurrency(p.outstandingBalance, currency)}
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {canClinical ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedPatientId(p.id);
                                    setActiveTab('cockpit');
                                  }}
                                >
                                  فتح الكشف
                                </Button>
                              ) : null}
                              <Button
                                size="sm"
                                onClick={async () => {
                                  await fetch('/api/clinic/queue', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      action: 'ADD_APPOINTMENT',
                                      payload: { patientId: p.id, visitType: 'followup' },
                                    }),
                                  });
                                  showNotice('ok', `تم حجز دور متابعة للمريض ${p.fullName}.`);
                                  fetchBootstrap();
                                }}
                              >
                                إضافة للطابور
                              </Button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'print_designer' && canClinical ? (
              <div className="grid lg:grid-cols-2 gap-6">
                <div className={cardCls}>
                  <h2 className="text-base font-semibold text-ink mb-3">إعدادات ورق الروشتة والهوامش</h2>
                  <div className="space-y-4 text-xs">
                    <label className="flex items-center justify-between gap-3 p-3.5 rounded-md bg-warn-soft border border-warn min-h-11">
                      <span className="font-semibold text-ink">
                        الطباعة على ورق العيادة المطبوع مسبقاً (إخفاء الترويسة والتذييل)
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(clinic.printTemplate.prePrintedPaperMode)}
                        onChange={async (e) => {
                          await fetch('/api/clinic/operations', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'UPDATE_PRINT_TEMPLATE',
                              payload: { prePrintedPaperMode: e.target.checked },
                            }),
                          });
                          fetchBootstrap();
                        }}
                        className="w-4 h-4 accent-[var(--warn)]"
                      />
                    </label>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="مقاس الورق">
                        <Select
                          value={clinic.printTemplate.paperSize}
                          onChange={async (e) => {
                            await fetch('/api/clinic/operations', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'UPDATE_PRINT_TEMPLATE',
                                payload: { paperSize: e.target.value },
                              }),
                            });
                            fetchBootstrap();
                          }}
                        >
                          <option value="A5">روشتة قياسية A5 (148 × 210 مم)</option>
                          <option value="A4">تقرير كامل A4 (210 × 297 مم)</option>
                        </Select>
                      </Field>
                      <Field label="لون خطوط ترويسة الروشتة">
                        <input
                          type="color"
                          value={clinic.printTemplate.accentColor}
                          onChange={async (e) => {
                            await fetch('/api/clinic/operations', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'UPDATE_PRINT_TEMPLATE',
                                payload: { accentColor: e.target.value },
                              }),
                            });
                            fetchBootstrap();
                          }}
                          className="w-full min-h-11 rounded-md border border-line-strong bg-surface p-1"
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {[
                        { key: 'marginTopMm', label: 'هامش علوي (مم)' },
                        { key: 'marginBottomMm', label: 'هامش سفلي (مم)' },
                        { key: 'marginRightMm', label: 'هامش أيمن (مم)' },
                        { key: 'marginLeftMm', label: 'هامش أيسر (مم)' },
                      ].map((m) => (
                        <Field key={m.key} label={m.label}>
                          <Input
                            type="number"
                            inputMode="numeric"
                            defaultValue={clinic.printTemplate[m.key]}
                            onBlur={async (e) => {
                              await fetch('/api/clinic/operations', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  action: 'UPDATE_PRINT_TEMPLATE',
                                  payload: { [m.key]: Number(e.target.value) },
                                }),
                              });
                              fetchBootstrap();
                            }}
                          />
                        </Field>
                      ))}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="عنوان الترويسة بالعربية">
                        <Input
                          defaultValue={clinic.printTemplate.headerTitleAr}
                          onBlur={async (e) => {
                            await fetch('/api/clinic/operations', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'UPDATE_PRINT_TEMPLATE',
                                payload: { headerTitleAr: e.target.value },
                              }),
                            });
                            fetchBootstrap();
                          }}
                        />
                      </Field>
                      <Field label="الدرجة العلمية والتخصص في الترويسة">
                        <Input
                          defaultValue={clinic.printTemplate.headerSubtitleAr}
                          onBlur={async (e) => {
                            await fetch('/api/clinic/operations', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'UPDATE_PRINT_TEMPLATE',
                                payload: { headerSubtitleAr: e.target.value },
                              }),
                            });
                            fetchBootstrap();
                          }}
                        />
                      </Field>
                    </div>

                    {data.prescriptions[0] && selectedPatient ? (
                      <Button
                        onClick={() =>
                          setPrintingRx({
                            rx: data.prescriptions[0],
                            patient: selectedPatient,
                          })
                        }
                        className="w-full"
                      >
                        معاينة وطباعة نموذج روشتة تجريبي
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className={cardCls}>
                  <h2 className="text-base font-semibold text-ink mb-2">تخصيص حقول إضافية في شاشة الكشف</h2>
                  <p className="text-xs text-muted mb-4">
                    أضف أي حقل قياس أو ملاحظة خاص بتخصصك ليظهر داخل شاشة الكشف لكل المرضى.
                  </p>
                  <div className="space-y-3 mb-4">
                    <Field label="اسم الحقل المخصص الجديد">
                      <Input
                        value={newFieldLabel}
                        onChange={(e) => setNewFieldLabel(e.target.value)}
                        placeholder="اكتب اسم الحقل المطلوب"
                      />
                    </Field>
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        if (!newFieldLabel.trim()) return;
                        await fetch('/api/clinic/operations', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'ADD_CUSTOM_FIELD',
                            payload: { labelAr: newFieldLabel, type: 'text' },
                          }),
                        });
                        setNewFieldLabel('');
                        showNotice('ok', 'تمت إضافة الحقل المخصص لشاشة الكشف.');
                        fetchBootstrap();
                      }}
                      className="w-full"
                    >
                      إضافة الحقل لشاشة الكشف
                    </Button>
                  </div>
                  {(clinic.customFields || []).length === 0 ? (
                    <p className="text-xs text-muted">لم تُضف حقول مخصصة بعد.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {(clinic.customFields || []).map((cf: any) => (
                        <div
                          key={cf.id}
                          className="p-2.5 rounded-md bg-sunken border border-line text-xs flex justify-between"
                        >
                          <span>{cf.labelAr}</span>
                          <span className="text-muted">{cf.type}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            {activeTab === 'finance_inventory' && canFinance ? (
              <div className="space-y-5">
                {(() => {
                  const openShift = data.financials.shifts.find((s: any) => s.status === 'open');
                  const netInBox = openShift
                    ? openShift.openingBalance +
                      openShift.cashTotal +
                      openShift.cardTotal +
                      openShift.instapayTotal +
                      openShift.walletTotal -
                      openShift.expensesTotal
                    : 0;
                  return (
                    <div className={`${cardCls} flex flex-wrap items-end justify-between gap-6`}>
                      <div className="space-y-1">
                        <span className="text-xs text-muted">صافي رصيد الوردية المفتوحة</span>
                        <div className="font-display text-4xl font-semibold tabular text-ok leading-none">
                          {formatCurrency(netInBox, currency)}
                        </div>
                      </div>
                      <dl className="flex flex-wrap gap-6 text-xs">
                        <div>
                          <dt className="text-muted">نقدي</dt>
                          <dd className="text-base font-semibold tabular text-ink mt-0.5">
                            {formatCurrency(openShift?.cashTotal || 0, currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">إنستاباي</dt>
                          <dd className="text-base font-semibold tabular text-brand-ink mt-0.5">
                            {formatCurrency(openShift?.instapayTotal || 0, currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">بطاقات بنكية</dt>
                          <dd className="text-base font-semibold tabular text-info mt-0.5">
                            {formatCurrency(openShift?.cardTotal || 0, currency)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">مصروفات الوردية</dt>
                          <dd className="text-base font-semibold tabular text-danger mt-0.5">
                            {formatCurrency(openShift?.expensesTotal || 0, currency)}
                          </dd>
                        </div>
                      </dl>
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          await fetch('/api/clinic/operations', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'CLOSE_AND_ROTATE_SHIFT',
                              payload: { openingBalance: 0 },
                            }),
                          });
                          showNotice('ok', 'تم إغلاق وتسوية الوردية وفتح وردية جديدة.');
                          fetchBootstrap();
                        }}
                      >
                        تقفيل وتسوية الوردية الحالية
                      </Button>
                    </div>
                  );
                })()}

                <div className="grid lg:grid-cols-3 gap-4">
                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-3">إصدار فاتورة كشف أو خدمة</h2>
                    <div className="space-y-3">
                      <Field label="المريض">
                        <Select
                          value={selectedPatientId}
                          onChange={(e) => setSelectedPatientId(e.target.value)}
                        >
                          {data.patients.map((p: PatientRecord) => (
                            <option key={p.id} value={p.id}>
                              {p.fullName}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="وصف الخدمة الطبية">
                        <Input value={invService} onChange={(e) => setInvService(e.target.value)} />
                      </Field>
                      <div className="grid grid-cols-2 gap-2.5">
                        <Field label="إجمالي المبلغ">
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={invAmount}
                            onChange={(e) => setInvAmount(Number(e.target.value))}
                          />
                        </Field>
                        <Field label="وسيلة التحصيل">
                          <Select value={invMethod} onChange={(e) => setInvMethod(e.target.value as any)}>
                            <option value="cash">نقدي</option>
                            <option value="instapay">إنستاباي</option>
                            <option value="card">بطاقة بنكية</option>
                            <option value="wallet">محفظة إلكترونية</option>
                          </Select>
                        </Field>
                      </div>
                      <Field label="شركة التأمين الطبي">
                        <Select value={invInsuranceId} onChange={(e) => setInvInsuranceId(e.target.value)}>
                          <option value="">بدون تأمين (سداد كامل)</option>
                          {data.financials.insuranceCompanies.map((ic: any) => (
                            <option key={ic.id} value={ic.id}>
                              {ic.name} (تغطية {ic.clinicCoveragePercent}%)
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Button
                        onClick={async () => {
                          await fetch('/api/clinic/operations', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'CREATE_INVOICE',
                              payload: {
                                patientId: selectedPatientId,
                                serviceTitle: invService,
                                totalAmount: invAmount,
                                paymentMethod: invMethod,
                                insuranceCompanyId: invInsuranceId || undefined,
                              },
                            }),
                          });
                          showNotice('ok', 'تم تحصيل الفاتورة وتحديث رصيد الوردية.');
                          fetchBootstrap();
                        }}
                        className="w-full"
                      >
                        تحصيل وإصدار الفاتورة
                      </Button>
                    </div>

                    <div className="mt-5 pt-4 border-t border-line space-y-3">
                      <h3 className="text-sm font-semibold text-ink">تسجيل مصروف تشغيلي</h3>
                      <div className="grid grid-cols-3 gap-2">
                        <Field label="بيان المصروف" className="col-span-2">
                          <Input
                            value={expTitle}
                            onChange={(e) => setExpTitle(e.target.value)}
                            placeholder="مستلزمات أو صيانة"
                          />
                        </Field>
                        <Field label="القيمة">
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={expAmount}
                            onChange={(e) => setExpAmount(Number(e.target.value))}
                          />
                        </Field>
                      </div>
                      <Button
                        variant="danger"
                        onClick={async () => {
                          if (!expTitle || expAmount <= 0) return;
                          await fetch('/api/clinic/operations', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'ADD_EXPENSE',
                              payload: { title: expTitle, amount: expAmount },
                            }),
                          });
                          setExpTitle('');
                          setExpAmount(0);
                          fetchBootstrap();
                        }}
                        className="w-full"
                      >
                        خصم المصروف من الخزينة
                      </Button>
                    </div>
                  </div>

                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-3">باقات الجلسات والأقساط</h2>
                    <div className="space-y-3 mb-4">
                      <Field label="اسم الباقة العلاجية">
                        <Input value={pkgName} onChange={(e) => setPkgName(e.target.value)} />
                      </Field>
                      <div className="grid grid-cols-3 gap-2">
                        <Field label="الجلسات">
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={pkgSessions}
                            onChange={(e) => setPkgSessions(Number(e.target.value))}
                          />
                        </Field>
                        <Field label="الإجمالي">
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={pkgPrice}
                            onChange={(e) => setPkgPrice(Number(e.target.value))}
                          />
                        </Field>
                        <Field label="المدفوع">
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={pkgPaid}
                            onChange={(e) => setPkgPaid(Number(e.target.value))}
                          />
                        </Field>
                      </div>
                      <Button
                        onClick={async () => {
                          await fetch('/api/clinic/operations', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'CREATE_PACKAGE',
                              payload: {
                                patientId: selectedPatientId,
                                packageName: pkgName,
                                totalSessions: pkgSessions,
                                totalPrice: pkgPrice,
                                paidAmount: pkgPaid,
                              },
                            }),
                          });
                          showNotice('ok', 'تم تفعيل باقة الجلسات للمريض المحدد.');
                          fetchBootstrap();
                        }}
                        className="w-full"
                      >
                        تفعيل باقة الجلسات للمريض
                      </Button>
                    </div>

                    {data.financials.packages.length === 0 ? (
                      <p className="text-xs text-muted">لا توجد باقات جلسات نشطة حالياً.</p>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {data.financials.packages.map((pk: any) => (
                          <div
                            key={pk.id}
                            className="p-2.5 rounded-md bg-sunken border border-line text-xs flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-semibold">{pk.patientName}</div>
                              <div className="text-muted">
                                {pk.packageName} · الجلسات: {pk.completedSessions}/{pk.totalSessions}
                              </div>
                            </div>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={async () => {
                                await fetch('/api/clinic/operations', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    action: 'CONSUME_PACKAGE_SESSION',
                                    payload: { packageId: pk.id },
                                  }),
                                });
                                fetchBootstrap();
                              }}
                            >
                              تسجيل حضور جلسة
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 pt-3 border-t border-line text-xs space-y-1">
                      <div className="font-semibold text-warn">إجمالي مطالبات التأمين المستحقة:</div>
                      <div className="text-lg font-semibold tabular">
                        {formatCurrency(
                          data.financials.invoices.reduce(
                            (sum: number, iv: any) => sum + (iv.insuranceCoveredAmount || 0),
                            0,
                          ),
                          currency,
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={cardCls}>
                    <h2 className="text-base font-semibold text-ink mb-3">مخزون المستلزمات الطبية</h2>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <Field label="اسم المستلزم" className="col-span-2">
                        <Input
                          value={stockName}
                          onChange={(e) => setStockName(e.target.value)}
                          placeholder="سرنجات، قفازات..."
                        />
                      </Field>
                      <Field label="الكمية">
                        <Input
                          type="number"
                          inputMode="numeric"
                          value={stockQty}
                          onChange={(e) => setStockQty(Number(e.target.value))}
                        />
                      </Field>
                    </div>
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        if (!stockName) return;
                        await fetch('/api/clinic/operations', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'UPSERT_INVENTORY_ITEM',
                            payload: { name: stockName, quantity: stockQty },
                          }),
                        });
                        setStockName('');
                        fetchBootstrap();
                      }}
                      className="w-full mb-4"
                    >
                      إضافة صنف للمخزون
                    </Button>

                    {data.financials.inventory.length === 0 ? (
                      <p className="text-xs text-muted">لم تُسجل أصناف مخزون بعد.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.financials.inventory.map((item: any) => {
                          const isLow = item.quantity <= item.minThreshold;
                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 rounded-md border text-xs flex items-center justify-between gap-2 ${
                                isLow ? 'bg-danger-soft border-danger' : 'bg-sunken border-line'
                              }`}
                            >
                              <div>
                                <div className="font-semibold">{item.name}</div>
                                <span className={isLow ? 'text-danger font-semibold' : 'text-muted'}>
                                  الرصيد: <span className="tabular">{item.quantity}</span> {item.unit}{' '}
                                  {isLow ? '(حد إعادة الطلب)' : ''}
                                </span>
                              </div>
                              <div className="flex gap-1.5">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  aria-label={`خصم وحدة من ${item.name}`}
                                  onClick={async () => {
                                    await fetch('/api/clinic/operations', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        action: 'UPSERT_INVENTORY_ITEM',
                                        payload: { itemId: item.id, delta: -1 },
                                      }),
                                    });
                                    fetchBootstrap();
                                  }}
                                >
                                  -1
                                </Button>
                                <Button
                                  size="sm"
                                  aria-label={`إضافة 5 وحدات إلى ${item.name}`}
                                  onClick={async () => {
                                    await fetch('/api/clinic/operations', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        action: 'UPSERT_INVENTORY_ITEM',
                                        payload: { itemId: item.id, delta: 5 },
                                      }),
                                    });
                                    fetchBootstrap();
                                  }}
                                >
                                  +5
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === 'settings_saas' ? (
              <div className="grid lg:grid-cols-3 gap-4">
                <div className={cardCls}>
                  <h2 className="text-base font-semibold text-ink mb-3">الفروع وفريق العمل</h2>
                  <div className="space-y-2 mb-4">
                    {data.branches.map((b: any) => (
                      <div key={b.id} className="p-2.5 rounded-md bg-sunken border border-line text-xs">
                        <div className="font-semibold">{b.nameAr}</div>
                        <div className="text-muted">{b.address}</div>
                      </div>
                    ))}
                    {canSettings ? (
                      <div className="space-y-2.5 pt-2">
                        <div className="grid sm:grid-cols-2 gap-2">
                          <Field label="اسم الفرع الجديد">
                            <Input
                              value={newBranchName}
                              onChange={(e) => setNewBranchName(e.target.value)}
                              placeholder="فرع المعادي"
                            />
                          </Field>
                          <Field label="عنوان الفرع">
                            <Input
                              value={newBranchAddr}
                              onChange={(e) => setNewBranchAddr(e.target.value)}
                              placeholder="اسم الشارع ورقم العقار"
                            />
                          </Field>
                        </div>
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            const res = await fetch('/api/clinic/operations', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                action: 'ADD_BRANCH',
                                payload: { nameAr: newBranchName, address: newBranchAddr },
                              }),
                            });
                            const j = await res.json();
                            if (!res.ok) showNotice('err', j.error);
                            else {
                              setNewBranchName('');
                              setNewBranchAddr('');
                              showNotice('ok', 'تمت إضافة الفرع الجديد.');
                              fetchBootstrap();
                            }
                          }}
                          className="w-full"
                        >
                          إضافة الفرع للعيادة
                        </Button>
                      </div>
                    ) : null}
                  </div>

                  {canSettings ? (
                    <div className="pt-4 border-t border-line space-y-3">
                      <h3 className="text-sm font-semibold text-ink">إضافة عضو لفريق العيادة</h3>
                      <Field label="الاسم الكامل">
                        <Input
                          value={newStaffName}
                          onChange={(e) => setNewStaffName(e.target.value)}
                          placeholder="اسم الطبيب المساعد أو الموظف"
                        />
                      </Field>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <Field label="البريد الإلكتروني">
                          <Input
                            type="email"
                            dir="ltr"
                            value={newStaffEmail}
                            onChange={(e) => setNewStaffEmail(e.target.value)}
                            placeholder="staff@example.com"
                          />
                        </Field>
                        <Field label="كلمة السر">
                          <Input
                            type="password"
                            dir="ltr"
                            value={newStaffPass}
                            onChange={(e) => setNewStaffPass(e.target.value)}
                            placeholder="8 حروف على الأقل"
                          />
                        </Field>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        <Field label="الدور الوظيفي">
                          <Select value={newStaffRole} onChange={(e) => setNewStaffRole(e.target.value)}>
                            <option value="assistant_doctor">طبيب مساعد</option>
                            <option value="nurse">تمريض (علامات حيوية)</option>
                            <option value="receptionist">سكرتارية واستقبال</option>
                            <option value="accountant">محاسب مالي</option>
                          </Select>
                        </Field>
                        <Field label="نسبة العمولة %">
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={newStaffComm}
                            onChange={(e) => setNewStaffComm(Number(e.target.value))}
                          />
                        </Field>
                      </div>
                      <Button
                        onClick={async () => {
                          const res = await fetch('/api/clinic/operations', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'ADD_STAFF_MEMBER',
                              payload: {
                                nameAr: newStaffName,
                                email: newStaffEmail,
                                password: newStaffPass,
                                role: newStaffRole,
                                commissionPercent: newStaffComm,
                              },
                            }),
                          });
                          const j = await res.json();
                          if (!res.ok) showNotice('err', j.error);
                          else {
                            setNewStaffName('');
                            setNewStaffEmail('');
                            setNewStaffPass('');
                            showNotice('ok', 'تم إنشاء حساب العضو وتفعيل صلاحياته.');
                            fetchBootstrap();
                          }
                        }}
                        className="w-full"
                      >
                        إنشاء حساب عضو الفريق
                      </Button>
                    </div>
                  ) : null}
                </div>

                <div className={cardCls}>
                  <h2 className="text-base font-semibold text-ink mb-3">التكاملات السحابية الاختيارية</h2>
                  <div className="space-y-3">
                    <Field label="رابط WhatsApp Webhook للإرسال التلقائي">
                      <Input
                        type="url"
                        dir="ltr"
                        value={waWebhookInput}
                        onChange={(e) => setWaWebhookInput(e.target.value)}
                        placeholder="https://..."
                      />
                    </Field>
                    <Field label="رابط مجلد Google Drive لملفات الأشعة">
                      <Input
                        type="url"
                        dir="ltr"
                        value={gdriveInput}
                        onChange={(e) => setGdriveInput(e.target.value)}
                        placeholder="https://drive.google.com/..."
                      />
                    </Field>
                    <Field label="مفتاح Google Gemini API خاص بالعيادة (اختياري)">
                      <Input
                        dir="ltr"
                        type="password"
                        value={geminiByokInput}
                        onChange={(e) => setGeminiByokInput(e.target.value)}
                        placeholder={clinic.geminiByokEncrypted ? 'محفوظ ومشفر' : 'AIzaSy...'}
                      />
                    </Field>
                    <Button
                      onClick={async () => {
                        await fetch('/api/clinic/operations', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'UPDATE_CLINIC_SETTINGS',
                            payload: {
                              whatsappWebhookUrl: waWebhookInput,
                              googleDriveFolderUrl: gdriveInput,
                              geminiApiKeyPlain: geminiByokInput || undefined,
                            },
                          }),
                        });
                        setGeminiByokInput('');
                        showNotice('ok', 'تم تشفير وحفظ إعدادات الربط السحابي للعيادة.');
                        fetchBootstrap();
                      }}
                      className="w-full"
                    >
                      حفظ إعدادات التكامل المشفرة
                    </Button>
                  </div>
                </div>

                <div className={cardCls}>
                  <h2 className="text-base font-semibold text-ink mb-2">حالة الاشتراك والتجديد</h2>
                  <div className="p-3 rounded-md bg-sunken border border-line text-xs space-y-1.5 mb-4">
                    <div>
                      الحالة الحالية: <strong className="text-ok">{clinic.effectiveStatus}</strong>
                    </div>
                    <div>
                      تاريخ الانتهاء:{' '}
                      <span className="tabular">
                        {new Date(clinic.subscriptionEndsAt).toLocaleDateString('ar-EG')}
                      </span>
                    </div>
                    <div className="text-warn pt-1">
                      عنوان إنستاباي الرسمي: <strong dir="ltr">{data.globalFlags?.instapayHandle}</strong>
                    </div>
                    <div className="text-warn">
                      محفظة فودافون كاش: <strong dir="ltr">{data.globalFlags?.vodafoneCashNumber}</strong>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Field label="وسيلة التحويل">
                      <Select value={subMethod} onChange={(e) => setSubMethod(e.target.value as any)}>
                        <option value="instapay">تحويل إنستاباي</option>
                        <option value="vodafone_cash">فودافون كاش</option>
                      </Select>
                    </Field>
                    <Field label="رقم العملية المرجعي للإيصال">
                      <Input
                        dir="ltr"
                        value={subRefNumber}
                        onChange={(e) => setSubRefNumber(e.target.value)}
                        placeholder="أدخل رقم المرجع من تطبيق التحويل"
                      />
                    </Field>
                    <Field label="كود الخصم الترويجي" hint="اختياري">
                      <Input
                        dir="ltr"
                        value={subPromo}
                        onChange={(e) => setSubPromo(e.target.value)}
                        placeholder="رمز الكوبون"
                      />
                    </Field>
                    <Button
                      onClick={async () => {
                        if (!subRefNumber.trim()) {
                          showNotice('err', 'أدخل رقم عملية التحويل المرجعي أولاً.');
                          return;
                        }
                        const res = await fetch('/api/clinic/operations', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'SUBMIT_SUBSCRIPTION_PAYMENT',
                            payload: {
                              planId: clinic.planId,
                              method: subMethod,
                              referenceNumber: subRefNumber,
                              promoCode: subPromo,
                            },
                          }),
                        });
                        if (res.ok) {
                          setSubRefNumber('');
                          showNotice('ok', 'تم إرسال إيصال التجديد لمراجعته وتفعيل الباقة.');
                          fetchBootstrap();
                        }
                      }}
                      className="w-full"
                    >
                      <CheckCircle2 aria-hidden="true" className="w-4 h-4" />
                      <span>إرسال إيصال التجديد للتفعيل</span>
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </main>
        </div>
      </div>

      {/* شريط تنقل سفلي مصمم خصيصاً للهاتف بدلاً من قص الشريط الجانبي */}
      <nav
        aria-label="تنقل الهاتف السريع"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line px-2 py-1.5 grid grid-cols-5 gap-1 no-print"
      >
        {primaryMobileTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveTab(t.id)}
              className={`min-h-12 rounded-md flex flex-col items-center justify-center gap-0.5 text-xs ${
                active ? 'bg-brand-soft text-brand-ink font-semibold' : 'text-ink-2'
              }`}
            >
              <Icon aria-hidden="true" className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{t.label}</span>
            </button>
          );
        })}
        {secondaryMobileTabs.length > 0 ? (
          <button
            type="button"
            aria-expanded={mobileMoreOpen}
            onClick={() => setMobileMoreOpen(true)}
            className={`min-h-12 rounded-md flex flex-col items-center justify-center gap-0.5 text-xs ${
              secondaryMobileTabs.some((t) => t.id === activeTab)
                ? 'bg-brand-soft text-brand-ink font-semibold'
                : 'text-ink-2'
            }`}
          >
            <MoreHorizontal aria-hidden="true" className="w-4 h-4" />
            <span>المزيد</span>
          </button>
        ) : null}
      </nav>

      <DialogModal
        open={mobileMoreOpen}
        title="أقسام الإدارة والتشغيل"
        onClose={() => setMobileMoreOpen(false)}
      >
        <div className="flex flex-col gap-2">
          {secondaryMobileTabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <Button
                key={t.id}
                variant={active ? 'primary' : 'secondary'}
                onClick={() => {
                  setActiveTab(t.id);
                  setMobileMoreOpen(false);
                }}
                className="w-full justify-start"
              >
                <Icon aria-hidden="true" className="w-4 h-4" />
                <span>{TAB_TITLES[t.id].title}</span>
              </Button>
            );
          })}
        </div>
      </DialogModal>

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 inset-x-0 z-50 flex justify-center pointer-events-none px-4 no-print"
        >
          <div className="pointer-events-auto flex items-center gap-2.5 max-w-lg rounded-lg bg-ink text-bg px-4 py-3 text-sm shadow-xl">
            <span
              aria-hidden="true"
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${toast.type === 'ok' ? 'bg-ok' : 'bg-danger'}`}
            />
            <span>{toast.text}</span>
          </div>
        </div>
      ) : null}

      {printingRx ? (
        <PrescriptionPrintModal
          prescription={printingRx.rx}
          patient={printingRx.patient}
          template={clinic.printTemplate}
          clinicSlug={clinic.slug}
          onClose={() => setPrintingRx(null)}
        />
      ) : null}
    </div>
  );
}
