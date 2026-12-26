'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import {
  Activity,
  AlertTriangle,
  BellRing,
  BrainCircuit,
  ChevronDown,
  Building2,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  ExternalLink,
  FileSpreadsheet,
  HeartPulse,
  LogOut,
  MessageCircle,
  Mic,
  Moon,
  Package,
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
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  Callout,
  LeafMark,
  SidebarItem,
  SidebarNav,
  StatusDot,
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
  with_doctor: { label: 'عند الدكتور', tone: 'brand' },
  completed: { label: 'خلص', tone: 'ok' },
  cancelled: { label: 'اتلغى', tone: 'neutral' },
  skipped: { label: 'اتخطّى', tone: 'neutral' },
  booked: { label: 'محجوز', tone: 'neutral' },
};

const TAB_TITLES: Record<WorkspaceTab, { title: string; hint: string }> = {
  queue_alerts: { title: 'الطابور', hint: 'مين مستني دلوقتي، ومين من المرضى محتاج متابعة عاجلة.' },
  cockpit: { title: 'الكشف', hint: 'ملف المريض، والملاحظات، والروشتة في شاشة واحدة.' },
  cases_trends: { title: 'المتابعة', hint: 'خطط العلاج، ومنحنيات القراءات، ونتائج التحاليل.' },
  patients: { title: 'المرضى', hint: 'سجل المرضى وأفراد العائلة، والاستيراد من Excel.' },
  print_designer: { title: 'شكل الروشتة', hint: 'اضبط الروشتة على ورق العيادة المطبوع.' },
  finance_inventory: { title: 'الحسابات', hint: 'الفواتير، والباقات، والتأمين، والمصروفات، والمخزون.' },
  settings_saas: { title: 'الإعدادات', hint: 'الفروع، وفريق العمل، والتكاملات، والاشتراك.' },
};

export default function ClinicWorkspace() {
  const { theme, toggleTheme, isOnline } = useAppUi();
  const isDark = theme === 'dark';

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('cockpit');
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string>('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [printingRx, setPrintingRx] = useState<{
    rx: PrescriptionRecord;
    patient: PatientRecord;
  } | null>(null);

  // 60-Second Cockpit State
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

  // Prescription Builder State
  const [drugQuery, setDrugQuery] = useState('');
  const [rxItems, setRxItems] = useState<PrescriptionItem[]>([]);
  const [selectedInvestigations, setSelectedInvestigations] = useState<string[]>([]);
  const [generalInstructionsAr, setGeneralInstructionsAr] = useState('');
  const [nextFollowupDate, setNextFollowupDate] = useState('');
  const [offlineDraftSavedAt, setOfflineDraftSavedAt] = useState<string | null>(null);

  // AI Copilot State
  const [aiBrief, setAiBrief] = useState<string>('');
  const [aiLoading, setAiLoading] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [dictationText, setDictationText] = useState('');
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrLabTitle, setOcrLabTitle] = useState('نتيجة تحاليل مستخرجة بالـ AI');

  // Patient Management & Excel Import State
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

  // Chat & Cases State
  const [doctorChatInput, setDoctorChatInput] = useState('');
  const [sendViaWhatsappWebhook, setSendViaWhatsappWebhook] = useState(true);

  // Financials, Inventory & Settings Forms
  const [invAmount, setInvAmount] = useState(450);
  const [invService, setInvService] = useState('كشف ومتابعة تخصصية');
  const [invMethod, setInvMethod] = useState<'cash' | 'card' | 'instapay' | 'wallet'>('cash');
  const [invInsuranceId, setInvInsuranceId] = useState('');
  const [pkgName, setPkgName] = useState('باقة متابعة شاملة (6 جلسات)');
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

  const fetchBootstrap = useCallback(async () => {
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
        // Choose smart default tab for non-clinical roles (e.g. Receptionist / Accountant)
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
      }
    } catch {
      // Offline mode graceful handling
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId, activeTab]);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  // Flush queued offline encounters automatically when internet reconnects!
  useEffect(() => {
    if (isOnline) {
      flushOfflineEncountersQueue().then((count) => {
        if (count > 0) {
          showNotice('ok', `تمت مزامنة ${count} كشوفات محفوظة أثناء انقطاع الإنترنت بنجاح!`);
          fetchBootstrap();
        }
      });
    }
  }, [isOnline, fetchBootstrap]);

  // Realtime Socket.io subscription to Render Worker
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
      showNotice('err', 'تنبيه: مريض سجّل قراءة خطرة من البيت');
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

  // Restore offline IndexedDB draft whenever selectedPatientId changes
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

  // Continuous IndexedDB auto-save while typing in Cockpit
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

  // Live Drug Safety Warnings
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
    showNotice('ok', `تم تطبيق (${proto.titleAr}) بضغطة واحدة!`);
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
        showNotice('err', json.error || 'تعذر تشغيل الذكاء الاصطناعي');
      } else {
        setAiBrief(json.summary);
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
      showNotice('err', 'اكتب أو أملِ ملاحظاتك الصوتية في خانة الإملاء السريع لتحويلها إلى SOAP.');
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
        showNotice('ok', 'تم تحويل الإملاء الصوتي إلى حقول كشف منظمة (SOAP)!');
      }
    } finally {
      setAiLoading(false);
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
        'انقطع الإنترنت — تم حفظ الكشف والروشتة في خزينة المتصفح المحلية وستُزامن تلقائياً فور عودة الاتصال!',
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
        ? `تم حفظ الكشف واستدعاء الدور رقم (${json.nextCalledTicket.queueNumber} - ${json.nextCalledTicket.patientName})`
        : 'تم حفظ الكشف والروشتة وتحديث الحلقة العلاجية بنجاح!',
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
      showNotice('ok', `تم استخراج ${json.metrics?.length || 0} مؤشرات وإضافتها لمنحنيات المتابعة!`);
      await fetchBootstrap();
    } finally {
      setAiLoading(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted">
          <LeafMark className="w-6 h-6 animate-pulse" />
          <span>بنجهّز العيادة…</span>
        </div>
      </div>
    );
  }

  const { clinic, session, plan } = data;
  const currency = clinic.currency;
  const cardCls = `rounded-lg border p-5 bg-surface border-line`;
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm bg-surface border-line-strong text-ink transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15`;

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

  return (
    <div className="min-h-screen">
      {/* SOVEREIGN ULTRA ADMIN GHOST BANNER */}
      {data.isGhostUltraAdmin ? (
        <div className="bg-warn-soft text-warn px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4" />
            <span>
              وضع السيادة الاستقصائي النشط (Ultra Admin Ghost Mode) — أنت تتحكم الآن في ({clinic.nameAr}) بصلاحيات مطلقة
            </span>
          </div>
          <button
            onClick={async () => {
              const res = await fetch('/api/auth/logout?exitGhost=1', { method: 'POST' });
              const j = await res.json();
              window.location.href = j.redirectTo || data.ultraReturnPath || '/';
            }}
            className="px-3 py-1 rounded-lg bg-sunken text-warn font-semibold cursor-pointer"
          >
            العودة لغرفة السيادة Ultra Admin
          </button>
        </div>
      ) : null}

      {/* ULTRA ADMIN GLOBAL BROADCAST ANNOUNCEMENTS */}
      {(data.announcements || []).map((ann: any) => (
        <div
          key={ann.id}
          className={`px-4 py-2 text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
            ann.level === 'warning'
              ? 'bg-rose-700 text-white'
              : ann.level === 'promo'
                ? 'bg-indigo-600 text-white'
                : 'bg-teal-700 text-white'
          }`}
        >
          <span>
            📢 تعميم إدارة المنصة ({ann.title}): {ann.message}
          </span>
        </div>
      ))}

      {/* SUBSCRIPTION GRACE / SUSPENDED BANNER */}
      {clinic.effectiveStatus === 'grace_readonly' || clinic.effectiveStatus === 'suspended' ? (
        <div className="bg-danger text-on-brand px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
          <span>
            الاشتراك حالياً في وضع ({clinic.effectiveStatus === 'grace_readonly' ? 'فترة السماح — قراءة وتصدير البيانات فقط دون فقدان أي ملف' : 'موقوف مؤقتاً'}). جدد اشتراكك لاستئناف إضافة الكشوفات.
          </span>
          <button
            onClick={() => setActiveTab('settings_saas')}
            className="px-3 py-1 rounded-lg bg-surface text-danger font-semibold cursor-pointer"
          >
            تجديد الاشتراك عبر إنستاباي / فودافون كاش
          </button>
        </div>
      ) : null}

      {/* ================= WORKSPACE SHELL: slim header + right sidebar ================= */}
      <header className="h-14 sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur flex items-center justify-between gap-4 px-4 lg:px-6">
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

        <div className="flex items-center gap-5">
          <StatusDot tone={isOnline ? 'ok' : 'warn'} pulse={!isOnline}>
            <span className="hidden sm:inline">
              {isOnline ? 'متصل' : 'بدون إنترنت — الكشف بيتحفظ على الجهاز'}
            </span>
          </StatusDot>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex items-center gap-2 h-9 ps-1 pe-2.5 rounded-md hover:bg-subtle cursor-pointer"
              aria-expanded={menuOpen}
            >
              <span className="w-7 h-7 rounded-full bg-brand-soft text-brand-ink text-xs font-semibold flex items-center justify-center">
                {String(session.name || '').replace(/^د\.\s*/, '').trim().charAt(0)}
              </span>
              <span className="hidden md:inline text-sm text-ink">{session.name}</span>
              <ChevronDown className="w-4 h-4 text-muted" />
            </button>

            {menuOpen ? (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute end-0 top-11 z-50 w-64 rounded-lg border border-line bg-surface shadow-xl py-1.5 text-sm">
                  <div className="px-3.5 py-2 border-b border-line mb-1">
                    <div className="text-ink font-medium">{session.name}</div>
                    <div className="text-xs text-muted mt-0.5">
                      {plan?.nameAr} · الذكاء الاصطناعي {clinic.aiUsedThisMonth}/
                      {clinic.aiCustomQuotaOverride ?? plan?.monthlyAiQuota}
                    </div>
                  </div>
                  <a
                    href={`/c/${clinic.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2.5 px-3.5 py-2 text-ink-2 hover:bg-subtle hover:text-ink"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>بوابة المرضى</span>
                  </a>
                  <a
                    href={`/tv/${clinic.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2.5 px-3.5 py-2 text-ink-2 hover:bg-subtle hover:text-ink"
                  >
                    <Tv className="w-4 h-4" />
                    <span>شاشة الانتظار</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      fetchBootstrap();
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-ink-2 hover:bg-subtle hover:text-ink cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>تحديث البيانات</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-ink-2 hover:bg-subtle hover:text-ink cursor-pointer"
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span>{isDark ? 'الوضع الفاتح' : 'الوضع الليلي'}</span>
                  </button>
                  <div className="border-t border-line mt-1 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/auth/logout', { method: 'POST' });
                        window.location.href = '/login';
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-danger hover:bg-danger-soft cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </header>

      <div className="flex">
        <SidebarNav className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto no-print">
          {[
            { id: 'queue_alerts', label: 'الطابور', icon: BellRing, show: true, count: unresolvedAlerts.length },
            { id: 'cockpit', label: 'الكشف', icon: Stethoscope, show: canClinical },
            { id: 'cases_trends', label: 'المتابعة', icon: Activity, show: canClinical },
            { id: 'patients', label: 'المرضى', icon: Users, show: true, count: data.patients.length },
            { id: 'print_designer', label: 'شكل الروشتة', icon: Printer, show: canClinical },
            { id: 'finance_inventory', label: 'الحسابات', icon: CreditCard, show: canFinance },
            { id: 'settings_saas', label: 'الإعدادات', icon: Settings, show: canSettings || true },
          ]
            .filter((t) => t.show)
            .map((tab) => (
              <SidebarItem
                key={tab.id}
                icon={tab.icon}
                label={tab.label}
                count={tab.count}
                active={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id as WorkspaceTab)}
              />
            ))}
        </SidebarNav>

        <div className="flex-1 min-w-0">
          {/* Page title */}
          <div className="max-w-[1320px] mx-auto px-4 lg:px-8 pt-6 pb-4">
            <h1 className="font-display text-3xl font-semibold text-ink leading-tight">
              {TAB_TITLES[activeTab].title}
            </h1>
            <p className="text-sm text-muted mt-1">{TAB_TITLES[activeTab].hint}</p>
          </div>

      <main className="max-w-[1320px] mx-auto px-4 lg:px-8 pb-16">
        {/* ================================================================
            TAB 1: EARLY WARNING ALERTS, LIVE QUEUE & NURSE VITALS TRIAGE
           ================================================================ */}
        {activeTab === 'queue_alerts' ? (
          <div className="grid lg:grid-cols-12 gap-4">
            {/* Early Warning Alerts Column */}
            <div className="lg:col-span-5 space-y-4">
              <div className={cardCls}>
                <h2 className="text-base font-semibold text-ink mb-3 flex items-center gap-2">
                  <span>تنبيهات تحتاج متابعة ({unresolvedAlerts.length})</span>
                </h2>
                <div className="space-y-5">
                  {unresolvedAlerts.length === 0 ? (
                    <p className="text-xs text-muted">لا توجد إنذارات حرجة غير مراجعة حالياً.</p>
                  ) : (
                    unresolvedAlerts.map((alt: any) => {
                      const waPhone = alt.patientPhone.replace(/^0/, '20').replace(/\D/g, '');
                      const waMsg = encodeURIComponent(
                        `مرحباً ${alt.patientName}، تذكير من (${clinic.nameAr}) بخصوص: ${alt.title}. يرجى التواصل معنا أو تأكيد موعد متابعتك عبر البوابة.`,
                      );
                      return (
                        <div
                          key={alt.id}
                          className={`ps-3.5 py-1 border-s-2 space-y-2 ${
                            alt.severity === 'critical' ? 'border-danger' : 'border-warn'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-semibold text-sm text-ink block">{alt.patientName}</span>
                              <p className={`text-sm mt-0.5 ${alt.severity === 'critical' ? 'text-danger' : 'text-warn'}`}>
                                {alt.title}
                              </p>
                              <p className="text-xs text-muted mt-1 leading-relaxed">{alt.description}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            {canClinical ? (
                              <button
                                onClick={() => {
                                  setSelectedPatientId(alt.patientId);
                                  setActiveTab('cockpit');
                                }}
                                className="font-medium text-brand-ink hover:underline underline-offset-4 cursor-pointer"
                              >
                                افتح الملف
                              </button>
                            ) : null}
                            <a
                              href={`https://wa.me/${waPhone}?text=${waMsg}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-ink-2 hover:text-ink hover:underline underline-offset-4 flex items-center gap-1"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>واتساب</span>
                            </a>
                            <button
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
                              className="text-muted hover:text-ink hover:underline underline-offset-4 cursor-pointer"
                            >
                              تمت المراجعة
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Nurse Triage Vitals Quick Station */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-3 flex items-center gap-2">
                  <span>العلامات الحيوية قبل الدخول</span>
                </h3>
                <div className="space-y-2.5">
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className={inputCls}
                  >
                    {data.patients.map((p: PatientRecord) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.fileNumber})
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      placeholder="الضغط الانقباضي (120)"
                      value={vitSys}
                      onChange={(e) => setVitSys(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      placeholder="الانبساطي (80)"
                      value={vitDia}
                      onChange={(e) => setVitDia(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      placeholder="السكر mg/dL"
                      value={vitSugar}
                      onChange={(e) => setVitSugar(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      placeholder="النبض bpm"
                      value={vitHr}
                      onChange={(e) => setVitHr(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      placeholder="الحرارة °C"
                      value={vitTemp}
                      onChange={(e) => setVitTemp(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      placeholder="الوزن كجم"
                      value={vitWeight}
                      onChange={(e) => setVitWeight(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <button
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
                            ? `⚠️ تم التسجيل ورصد علامة حرجة: ${j.redFlag.reasons.join(' | ')}`
                            : 'تم تسجيل العلامات الحيوية في ملف المريض بنجاح.',
                        );
                        fetchBootstrap();
                      }
                    }}
                    className="w-full py-2 rounded-xl bg-brand hover:bg-brand-hover text-on-brand font-semibold text-xs cursor-pointer"
                  >
                    حفظ العلامات الحيوية وإشعار الطبيب
                  </button>
                </div>
              </div>
            </div>

            {/* Live Waiting Room Queue Column */}
            <div className="lg:col-span-7 space-y-4">
              <div className={cardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <h2 className="text-base font-semibold text-ink flex items-center gap-2">
                    <span>المنتظرين الآن</span>
                  </h2>
                  <div className="flex gap-2">
                    <button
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
                        showNotice('ok', 'تم قطع تذكرة دور جديدة للمريض المحدد!');
                        fetchBootstrap();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-brand text-on-brand text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة للطابور</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {data.appointments.map((appt: any) => (
                    <div
                      key={appt.id}
                      className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                        appt.status === 'with_doctor'
                          ? 'border-brand/40 bg-brand-soft'
                          : 'bg-surface border-line'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-11 h-11 rounded-md font-semibold text-lg tabular flex items-center justify-center ${
                          appt.status === 'with_doctor' ? 'bg-brand text-on-brand' : 'bg-surface border border-line text-ink'
                        }`}>
                          {appt.queueNumber}
                        </div>
                        <div>
                          <div className="font-semibold text-sm flex items-center gap-2">
                            <span>{appt.patientName}</span>
                            <span className="text-xs font-normal text-muted">
                              {appt.visitType === 'telemedicine'
                                ? 'فيديو'
                                : appt.visitType === 'followup'
                                  ? 'متابعة'
                                  : 'كشف جديد'}
                            </span>
                          </div>
                          <div className="text-xs text-muted flex items-center mt-0.5">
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

                      <div className="flex flex-wrap items-center gap-1.5">
                        {appt.telemedicineRoomCode ? (
                          <a
                            href={`https://meet.jit.si/${appt.telemedicineRoomCode}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-lg border border-line-strong bg-surface text-ink hover:bg-subtle text-xs font-semibold flex items-center gap-1"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>بدء الفيديو</span>
                          </a>
                        ) : null}

                        <button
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
                          className="h-8 px-3 rounded-md border border-line-strong bg-surface text-ink hover:bg-subtle text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>نداء</span>
                        </button>

                        <button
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
                          className="h-8 px-2.5 rounded-md text-muted hover:text-ink hover:bg-subtle text-xs cursor-pointer"
                        >
                          إنهاء
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ================================================================
            TAB 2: 60-SECOND SINGLE-SCREEN DOCTOR CONSULTATION COCKPIT
           ================================================================ */}
        {activeTab === 'cockpit' && canClinical ? (
          <div className="space-y-4">
            {/* PATIENT HEADER — name, key facts, latest vitals at a glance */}
            <div className="bg-surface border border-line rounded-lg">
              <div className="flex flex-wrap items-end justify-between gap-6 p-5">
                <div className="min-w-0 space-y-2">
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <span>المريض</span>
                    <select
                      value={selectedPatientId}
                      onChange={(e) => setSelectedPatientId(e.target.value)}
                      className="h-8 rounded-md border border-line bg-surface px-2 text-xs text-ink-2 cursor-pointer focus:outline-none focus:border-brand"
                    >
                      {data.patients.map((p: PatientRecord) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} — {p.fileNumber}
                        </option>
                      ))}
                    </select>
                  </label>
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
                        <span className="tabular" dir="ltr">{selectedPatient.fileNumber}</span>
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
                  <div className="flex items-end gap-8">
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
                      {patientVitals[0].source === 'patient_home' ? 'من البيت' : 'في العيادة'}
                    </div>
                  </div>
                ) : null}
              </div>

              {selectedPatient &&
              (selectedPatient.allergies.length > 0 || selectedPatient.chronicDiseases.length > 0) ? (
                <div className="grid md:grid-cols-2 gap-3 px-5 pb-5">
                  {selectedPatient.allergies.length > 0 ? (
                    <Callout tone="danger" title="حساسية">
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
            {/* LEFT PANE: quick AI brief + visit history */}
            <div className="lg:col-span-3 space-y-4">
              <div className={cardCls}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-base font-semibold text-ink">ملخص الحالة</h3>
                  <button
                    type="button"
                    onClick={handleAiBrief}
                    disabled={aiLoading || !selectedPatient}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-ink hover:underline underline-offset-4 cursor-pointer disabled:opacity-50"
                  >
                    <BrainCircuit className="w-3.5 h-3.5" />
                    <span>{aiLoading ? 'بيتحلل…' : aiBrief ? 'تحديث' : 'لخّص'}</span>
                  </button>
                </div>
                {aiBrief ? (
                  <p className="text-sm text-ink-2 whitespace-pre-line leading-relaxed">{aiBrief}</p>
                ) : (
                  <p className="text-xs text-muted leading-relaxed">
                    ملخص من الزيارات والتحاليل السابقة قبل ما المريض يدخل.
                  </p>
                )}
              </div>

              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-3">
                  الزيارات السابقة <span className="text-muted font-normal tabular">({patientEncounters.length})</span>
                </h3>
                {patientEncounters.length === 0 ? (
                  <p className="text-xs text-muted">أول زيارة للمريض.</p>
                ) : (
                  <ol className="relative border-s border-line ms-1.5 space-y-4">
                    {patientEncounters.slice(0, 5).map((enc: any) => {
                      const oldRx = patientRxList.find((r: any) => r.id === enc.prescriptionId);
                      return (
                        <li key={enc.id} className="ps-4 relative">
                          <span className="absolute -start-[5px] top-1.5 w-2.5 h-2.5 rounded-full bg-surface border-2 border-line-strong" />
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
                              className="text-xs text-brand-ink hover:underline underline-offset-4 mt-1 cursor-pointer"
                            >
                              الروشتة
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>

            {/* CENTER PANE (5 cols): Voice-to-SOAP, Hybrid Clinical Notes & Dynamic Specialty Module */}
            <div className="lg:col-span-5 space-y-3">
              <div className={cardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 className="text-base font-semibold text-ink flex items-center gap-2">
                    <span>ملاحظات الكشف</span>
                  </h2>
                  {offlineDraftSavedAt ? (
                    <span className="text-xs text-muted flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-ok" />
                      مسودة محفوظة {offlineDraftSavedAt}
                    </span>
                  ) : null}
                </div>

                {/* Active Longitudinal Care Episode Binding */}
                <div className="grid md:grid-cols-2 gap-2 mb-3">
                  <div>
                    <label className="block text-xs text-muted mb-1">
                      خطة العلاج
                    </label>
                    <select
                      value={selectedEpisodeId}
                      onChange={(e) => setSelectedEpisodeId(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">زيارة عامة</option>
                      {patientEpisodes.map((ep: any) => (
                        <option key={ep.id} value={ep.id}>
                          {ep.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-muted mb-1">
                      أو ابدأ خطة جديدة
                    </label>
                    <HybridInput
                      defaultDir="rtl"
                      value={newEpisodeTitle}
                      onChange={(e) => setNewEpisodeTitle(e.target.value)}
                      placeholder="مثال: خطة ضبط السكري التراكمي 2027"
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* AI Voice-to-SOAP Bar */}
                <div className="p-3 rounded-md bg-sunken border border-line mb-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-2 flex items-center gap-1.5">
                      <Mic className={`w-3.5 h-3.5 ${isDictating ? 'text-danger animate-ping' : ''}`} />
                      <span>إملاء صوتي</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleVoiceToSoap}
                      disabled={aiLoading}
                      className="px-3 py-1 rounded-lg border border-line-strong bg-surface text-ink hover:bg-subtle text-xs font-semibold cursor-pointer"
                    >
                      {isDictating ? 'بسمعك…' : 'ابدأ الإملاء'}
                    </button>
                  </div>
                  <HybridInput
                    defaultDir="rtl"
                    value={dictationText}
                    onChange={(e) => setDictationText(e.target.value)}
                    placeholder="تحدث بالمايك أو اكتب سطراً سريعاً مثل: مريض سكر بيشتكي من صداع وزغللة والضغط 165/95..."
                    className={inputCls}
                  />
                </div>

                {/* Quick Vitals Strip */}
                <div className="grid grid-cols-4 gap-2 mb-1" dir="rtl">
                  {['الانقباضي', 'الانبساطي', 'السكر', 'الوزن'].map((l) => (
                    <span key={l} className="text-xs text-muted">{l}</span>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-2 mb-4" dir="ltr">
                  <input
                    placeholder="120" inputMode="numeric"
                    value={vitSys}
                    onChange={(e) => setVitSys(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="80" inputMode="numeric"
                    value={vitDia}
                    onChange={(e) => setVitDia(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="mg/dL" inputMode="numeric"
                    value={vitSugar}
                    onChange={(e) => setVitSugar(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="kg" inputMode="decimal"
                    value={vitWeight}
                    onChange={(e) => setVitWeight(e.target.value)}
                    className={inputCls}
                  />
                </div>

                {/* Hybrid RTL/LTR SOAP Fields */}
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs text-muted mb-1">
                      الشكوى
                    </label>
                    <HybridInput
                      defaultDir="rtl"
                      value={chiefComplaint}
                      onChange={(e) => setChiefComplaint(e.target.value)}
                      placeholder="صداع مستمر وزغللة / Epigastric pain for 3 days..."
                      className={inputCls}
                    />
                  </div>
                  <div className="grid md:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-muted mb-1">
                        الفحص
                      </label>
                      <HybridTextarea
                        rows={2}
                        defaultDir="ltr"
                        value={examFindings}
                        onChange={(e) => setExamFindings(e.target.value)}
                        placeholder="Chest clear, S1+S2 normal, soft abdomen..."
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-muted mb-1">
                        التشخيص
                      </label>
                      <HybridTextarea
                        rows={2}
                        defaultDir="ltr"
                        value={diagnosis}
                        onChange={(e) => setDiagnosis(e.target.value)}
                        placeholder="Uncontrolled Essential Hypertension (I10)"
                        className={inputCls}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-muted mb-1">
                      الخطة
                    </label>
                    <HybridInput
                      defaultDir="rtl"
                      value={planNotes}
                      onChange={(e) => setPlanNotes(e.target.value)}
                      placeholder="تعديل جرعة دواء الضغط ومراجعة قراءات المنزل بعد أسبوع..."
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* Dynamic Specialty Module + Custom Form Fields */}
                <div className="mt-4">
                  <SpecialtyModuleRenderer
                    specialty={clinic.specialty}
                    specialtyData={specialtyData}
                    onChangeSpecialtyData={setSpecialtyData}
                    customFields={clinic.customFields || []}
                    customFieldsData={customFieldsData}
                    onChangeCustomFieldsData={setCustomFieldsData}
                    patientLmpDate={selectedPatient?.lmpDate}
                    patientWeightKg={
                      vitWeight ? Number(vitWeight) : patientVitals[0]?.weightKg
                    }
                    patientHeightCm={
                      vitHeight ? Number(vitHeight) : patientVitals[0]?.heightCm
                    }
                  />
                </div>
              </div>
            </div>

            {/* RIGHT PANE (4 cols): Smart E-Prescription, Drug Safety Alerts, 1-Click Protocols & Save/Print */}
            <div className="lg:col-span-4 space-y-3">
              <div className={cardCls}>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-base font-semibold text-ink">
                    الروشتة
                  </h2>
                  <span className="text-xs text-muted">{rxItems.length} أدوية</span>
                </div>

                {/* 1-Click Protocols */}
                <div className="mb-3">
                  <label className="block text-xs text-muted mb-1">
                    بروتوكولات جاهزة
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(data.catalogs?.protocols || []).map((proto: any) => (
                      <button
                        key={proto.id}
                        type="button"
                        onClick={() => applyOneClickProtocol(proto)}
                        className="px-2.5 py-1 rounded-md border border-line-strong text-ink-2 hover:border-brand hover:text-brand-ink text-xs cursor-pointer transition-colors"
                      >
                        + {proto.titleAr}
                      </button>
                    ))}
                  </div>
                </div>

                {/* LIVE CLINICAL DRUG SAFETY WARNINGS */}
                {safetyWarnings.length > 0 ? (
                  <div className="mb-3 p-3 rounded-xl bg-danger-soft border-2 border-danger space-y-1.5">
                    <div className="font-semibold text-xs text-danger flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>تعارض دوائي ({safetyWarnings.length}):</span>
                    </div>
                    {safetyWarnings.map((w) => (
                      <p key={w.code} className="text-xs text-danger leading-relaxed">
                        • {w.messageAr}
                      </p>
                    ))}
                  </div>
                ) : null}

                {/* Instant Drug Search */}
                <div className="relative mb-2">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5" />
                      <input
                        dir="ltr"
                        value={drugQuery}
                        onChange={(e) => setDrugQuery(e.target.value)}
                        placeholder="اسم الدواء — Augmentin, Concor…"
                        className={`${inputCls} pl-8`}
                      />
                    </div>
                    {drugQuery.trim() ? (
                      <button
                        type="button"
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
                        className="px-2.5 py-2 rounded-xl bg-subtle text-ink text-xs whitespace-nowrap cursor-pointer"
                      >
                        + أضفه كما هو
                      </button>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5" dir="ltr">
                    {filteredDrugs.map((d: any) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => addDrugToRx(d)}
                        className={`px-2 py-1 rounded-lg text-xs border cursor-pointer bg-sunken border-line hover:border-brand text-ink`}
                      >
                        + {d.tradeName}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Prescribed Drugs List */}
                <div className="space-y-2 max-h-60 overflow-y-auto mb-3">
                  {rxItems.map((item, idx) => (
                    <div
                      key={`${item.tradeName}-${idx}`}
                      className={`p-2.5 rounded-xl border space-y-1.5 bg-sunken border-line`}
                    >
                      <div className="flex items-center justify-between" dir="ltr">
                        <strong className="text-xs text-brand-ink">
                          {idx + 1}. {item.tradeName}
                        </strong>
                        <button
                          type="button"
                          onClick={() =>
                            setRxItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-xs text-danger cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          value={item.dosageTextAr}
                          onChange={(e) =>
                            setRxItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, dosageTextAr: e.target.value } : x,
                              ),
                            )
                          }
                          className="col-span-2 px-2 py-1 rounded-lg bg-surface/50 border border-line-strong text-xs"
                        />
                        <input
                          value={item.duration}
                          onChange={(e) =>
                            setRxItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, duration: e.target.value } : x,
                              ),
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-surface/50 border border-line-strong text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Requested Labs / Radiology Quick Tags */}
                <div className="mb-3">
                  <label className="block text-xs text-muted mb-1">
                    تحاليل وأشعة
                  </label>
                  <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                    {(data.catalogs?.investigations || []).map((inv: string) => {
                      const active = selectedInvestigations.includes(inv);
                      return (
                        <button
                          key={inv}
                          type="button"
                          onClick={() =>
                            setSelectedInvestigations((prev) =>
                              active ? prev.filter((x) => x !== inv) : [...prev, inv],
                            )
                          }
                          className={`px-2 py-0.5 rounded text-xs border cursor-pointer ${
                            active
                              ? 'bg-warn-soft text-warn font-semibold border-warn/30'
                              : 'border-line-strong text-muted'
                          }`}
                        >
                          {inv}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div>
                    <label className="block text-xs text-muted mb-1">
                      ميعاد المتابعة
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      value={nextFollowupDate}
                      onChange={(e) => setNextFollowupDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-muted mb-1">
                      تعليمات للمريض
                    </label>
                    <input
                      value={generalInstructionsAr}
                      onChange={(e) => setGeneralInstructionsAr(e.target.value)}
                      placeholder="المشي وشرب الماء..."
                      className={inputCls}
                    />
                  </div>
                </div>

                {/* 1-CLICK FINISH ACTIONS */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleCompleteEncounter(true, true)}
                    className="w-full h-12 rounded-md bg-brand hover:bg-brand-hover text-on-brand font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>حفظ وطباعة ونداء التالي</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCompleteEncounter(false, false)}
                    className="w-full py-2.5 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink font-medium text-sm cursor-pointer"
                  >
                    حفظ بدون طباعة
                  </button>
                </div>
              </div>
            </div>
          </div>
          </div>
        ) : null}

        {/* ================================================================
            TAB 3: LONGITUDINAL CASE FOLLOW-UP, CHARTS, AI OCR & CHAT
           ================================================================ */}
        {activeTab === 'cases_trends' && canClinical ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">المريض</span>
                <select
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-surface border border-line-strong text-xs font-semibold text-ink"
                >
                  {data.patients.map((p: PatientRecord) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.fileNumber})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active Care Episodes Cards */}
            <div className="grid md:grid-cols-2 gap-4">
              {patientEpisodes.map((ep: any) => (
                <div key={ep.id} className={cardCls}>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="text-base font-semibold text-ink">{ep.title}</h3>
                    <StatusDot
                      tone={ep.riskLevel === 'critical' ? 'danger' : ep.riskLevel === 'watch' ? 'warn' : 'ok'}
                    >
                      {ep.riskLevel === 'critical' ? 'حرجة' : ep.riskLevel === 'watch' ? 'تحت الملاحظة' : 'مستقرة'}
                    </StatusDot>
                  </div>
                  <p className="text-xs text-ink-2">الهدف: {ep.targetGoal}</p>
                  {ep.summaryNotes ? (
                    <p className="text-xs text-muted mt-1">{ep.summaryNotes}</p>
                  ) : null}
                  <div className="text-xs text-muted mt-2">
                    المتابعة الجاية: {ep.nextFollowupDate || 'مش محددة'}
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive SVG Longitudinal Trend Charts */}
            <div className="grid lg:grid-cols-3 gap-4">
              <LongitudinalTrendChart
                title="منحنى ضغط الدم (عيادة + قراءات منزلية)"
                unit="mmHg (Sys/Dia)"
                dangerThreshold={160}
                points={chartsData.bpPoints}
              />
              <LongitudinalTrendChart
                title="منحنى سكر الدم عبر الزيارات والمنزل"
                unit="mg/dL"
                dangerThreshold={200}
                points={chartsData.sugarPoints}
              />
              <LongitudinalTrendChart
                title="تطور السكر التراكمي HbA1c"
                unit="HbA1c %"
                dangerThreshold={7.0}
                points={chartsData.hba1cPoints}
              />
            </div>

            {/* AI Lab OCR + Before/After Slider + Clinic-Patient Follow-up Chat */}
            <div className="grid lg:grid-cols-3 gap-4">
              {/* AI Lab OCR Extractor */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>قراءة ورقة التحاليل</span>
                </h3>
                <p className="text-xs text-muted mb-2">
                  الصق نص تقرير المختبر (أو القيم) ليقوم الذكاء الاصطناعي باستخراج المؤشرات الرقمية وإضافتها للمنحنيات تلقائياً:
                </p>
                <div className="space-y-2">
                  <input
                    value={ocrLabTitle}
                    onChange={(e) => setOcrLabTitle(e.target.value)}
                    placeholder="عنوان التحليل"
                    className={inputCls}
                  />
                  <textarea
                    rows={3}
                    dir="ltr"
                    value={ocrRawText}
                    onChange={(e) => setOcrRawText(e.target.value)}
                    placeholder="HbA1c: 6.9 % | Fasting Glucose: 122 mg/dL | Creatinine: 1.1 mg/dL | LDL: 98"
                    className={inputCls}
                  />
                  <button
                    onClick={handleAiOcrExtractAndSave}
                    disabled={aiLoading}
                    className="w-full py-2 rounded-xl bg-brand hover:bg-brand-hover text-on-brand font-semibold text-xs cursor-pointer"
                  >
                    {aiLoading ? 'جاري التحليل...' : 'استخراج الأرقام وتحديث المنحنى البياني'}
                  </button>
                </div>

                <div className="mt-3 pt-3 border-t border-line space-y-2 max-h-44 overflow-y-auto">
                  {patientLabs.map((lab: any) => (
                    <div key={lab.id} className="p-2 rounded-lg bg-sunken/60 border border-line text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>{lab.title}</span>
                        <span className="text-brand-ink">
                          {lab.reviewedByDoctor ? 'مراجع' : 'جديد من المريض'}
                        </span>
                      </div>
                      <div className="font-mono text-ink-2 mt-1" dir="ltr">
                        {lab.metrics.map((m: any) => `${m.metricName}: ${m.value}${m.unit}`).join(' | ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Before / After Visual Comparison */}
              <div className="space-y-3">
                {patientMediaPairs.length > 0 ? (
                  patientMediaPairs.map((pair: any) => (
                    <BeforeAfterComparisonCard key={pair.id} pair={pair} />
                  ))
                ) : (
                  <div className={cardCls}>
                    <p className="text-xs text-muted">
                      لا توجد صور مقارنة (قبل / بعد) مسجلة لهذا المريض بعد.
                    </p>
                  </div>
                )}
              </div>

              {/* Direct Clinic - Patient Follow-up Chat */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>رسائل المريض</span>
                </h3>
                <div className="space-y-2 max-h-52 overflow-y-auto mb-3 p-2 rounded-xl bg-sunken/50">
                  {patientMessages.length === 0 ? (
                    <p className="text-xs text-muted">لا توجد رسائل متابعة بعد.</p>
                  ) : (
                    patientMessages.map((m: any) => (
                      <div
                        key={m.id}
                        className={`p-2.5 rounded-xl text-xs ${
                          m.sender === 'patient'
                            ? 'bg-subtle text-ink'
                            : 'bg-brand-soft border border-brand/30 text-brand-ink'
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
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={doctorChatInput}
                    onChange={(e) => setDoctorChatInput(e.target.value)}
                    placeholder="اكتب توجيه المتابعة ليظهر في بوابة المريض..."
                    className={inputCls}
                  />
                  <label className="flex items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={sendViaWhatsappWebhook}
                      onChange={(e) => setSendViaWhatsappWebhook(e.target.checked)}
                    />
                    <span>إرسال تلقائي أيضاً عبر WhatsApp API الخاص بالعيادة (إن رُبط)</span>
                  </label>
                  <button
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
                      showNotice('ok', 'تم إرسال رسالة المتابعة للمريض!');
                      fetchBootstrap();
                    }}
                    className="w-full py-2 rounded-xl bg-brand hover:bg-brand-hover text-on-brand font-semibold text-xs cursor-pointer"
                  >
                    إرسال رسالة المتابعة
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ================================================================
            TAB 4: PATIENTS DIRECTORY, FAMILY PROFILES & EXCEL IMPORT/EXPORT
           ================================================================ */}
        {activeTab === 'patients' ? (
          <div className="grid lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-4">
              {/* Create Patient / Link Family Member */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-3">مريض جديد</h3>
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="الاسم الرباعي للمريض"
                      value={newPatName}
                      onChange={(e) => setNewPatName(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      placeholder="رقم الموبايل 010..."
                      value={newPatPhone}
                      onChange={(e) => setNewPatPhone(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      dir="ltr"
                      placeholder="هاتف ولي الأمر (للعائلة)"
                      value={newPatFamilyPhone}
                      onChange={(e) => setNewPatFamilyPhone(e.target.value)}
                      className={inputCls}
                    />
                    <select
                      value={newPatGender}
                      onChange={(e) => setNewPatGender(e.target.value as 'male' | 'female')}
                      className={inputCls}
                    >
                      <option value="male">ذكر</option>
                      <option value="female">أنثى</option>
                    </select>
                    <input
                      type="date"
                      dir="ltr"
                      value={newPatBirth}
                      onChange={(e) => setNewPatBirth(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <input
                    placeholder="حساسية الأدوية مفصولة بفاصلة (مثال: Penicillin, NSAID)"
                    value={newPatAllergies}
                    onChange={(e) => setNewPatAllergies(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="الأمراض المزمنة مفصولة بفاصلة (مثال: Diabetes, Hypertension)"
                    value={newPatChronic}
                    onChange={(e) => setNewPatChronic(e.target.value)}
                    className={inputCls}
                  />
                  {newPatGender === 'female' ? (
                    <div className="flex items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={newPatPregnant}
                          onChange={(e) => setNewPatPregnant(e.target.checked)}
                        />
                        <span>حامل حالياً</span>
                      </label>
                      {newPatPregnant ? (
                        <input
                          type="date"
                          dir="ltr"
                          value={newPatLmp}
                          onChange={(e) => setNewPatLmp(e.target.value)}
                          className={inputCls}
                        />
                      ) : null}
                    </div>
                  ) : null}
                  <button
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
                      showNotice('ok', `تم فتح ملف المريض (${j.patient.fileNumber}) بنجاح!`);
                      fetchBootstrap();
                    }}
                    className="w-full py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-on-brand font-semibold text-xs cursor-pointer"
                  >
                    حفظ وإنشاء الملف الطبي
                  </button>
                </div>
              </div>

              {/* Bulk Excel Import & Full Clinic Backup Export */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>استيراد ونسخ احتياطي</span>
                </h3>
                <p className="text-xs text-muted mb-2">
                  الصق صفوف CSV/Excel بالترتيب: `الاسم,الموبايل,النوع,تاريخ الميلاد,الأمراض المزمنة,الحساسية`
                </p>
                <textarea
                  rows={3}
                  value={csvImportText}
                  onChange={(e) => setCsvImportText(e.target.value)}
                  placeholder={'محمود حسن علي,01055556666,male,1982-03-15,Diabetes|Hypertension,Penicillin'}
                  className={inputCls}
                />
                <div className="grid grid-cols-1 gap-2 mt-2">
                  <button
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
                        showNotice('ok', `تم استيراد ${j.importedCount} مرضى دفعة واحدة بنجاح!`);
                        fetchBootstrap();
                      }
                    }}
                    className="py-2 rounded-md border border-line-strong bg-surface text-ink hover:bg-subtle font-medium text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>استيراد المرضى دفعة واحدة</span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="/api/clinic/patients?format=csv"
                      className="py-2 rounded-xl bg-subtle hover:bg-line-strong text-ink text-center font-semibold text-xs flex items-center justify-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تصدير شيت Excel</span>
                    </a>
                    <a
                      href="/api/clinic/patients?format=full_backup"
                      className="py-2 rounded-xl bg-brand hover:bg-brand-hover text-on-brand text-center font-semibold text-xs flex items-center justify-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>نسخة احتياطية كاملة</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Searchable Patient Directory */}
            <div className="lg:col-span-7">
              <div className={cardCls}>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-base font-semibold text-ink">كل المرضى ({data.patients.length})</h3>
                  <input
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder="ابحث بالاسم أو الموبايل أو رقم الملف..."
                    className="w-64 px-3 py-1.5 rounded-xl bg-sunken border border-line text-xs text-ink"
                  />
                </div>
                <div className="space-y-2 max-h-[540px] overflow-y-auto">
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
                        className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 bg-sunken border-line`}
                      >
                        <div>
                          <div className="font-semibold text-sm flex items-center gap-2">
                            <span>{p.fullName}</span>
                            <span className="text-xs font-mono text-brand-ink">
                              {p.fileNumber}
                            </span>
                            {p.relationToHead ? (
                              <span className="px-2 py-0.5 rounded bg-subtle text-xs text-ink-2">
                                {p.relationToHead}
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-muted">
                            هاتف: <span dir="ltr">{p.phone}</span> • كود البوابة PIN:{' '}
                            <strong className="text-warn font-mono">{p.portalPinCode}</strong>{' '}
                            • مديونية: {formatCurrency(p.outstandingBalance, currency)}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          {canClinical ? (
                            <button
                              onClick={() => {
                                setSelectedPatientId(p.id);
                                setActiveTab('cockpit');
                              }}
                              className="px-3 py-1.5 rounded-lg border border-line-strong bg-surface text-ink hover:bg-subtle text-xs font-semibold cursor-pointer"
                            >
                              بدء كشف
                            </button>
                          ) : null}
                          <button
                            onClick={async () => {
                              await fetch('/api/clinic/queue', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  action: 'ADD_APPOINTMENT',
                                  payload: { patientId: p.id, visitType: 'followup' },
                                }),
                              });
                              showNotice('ok', `تم حجز دور متابعة للمريض ${p.fullName}`);
                              fetchBootstrap();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-subtle text-ink text-xs cursor-pointer"
                          >
                            + للطابور
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ================================================================
            TAB 5: VISUAL PRESCRIPTION & PRE-PRINTED STATIONERY DESIGNER
           ================================================================ */}
        {activeTab === 'print_designer' && canClinical ? (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className={cardCls}>
              <h2 className="text-base font-semibold text-ink mb-3 flex items-center gap-2">
                <span>ورق الروشتة والهوامش</span>
              </h2>
              <div className="space-y-3 text-xs">
                <label className="flex items-center justify-between p-3 rounded-xl bg-warn-soft border border-warn/30 cursor-pointer">
                  <span className="font-semibold">
                    وضع الطباعة على ورق روشتة العيادة المطبوع مسبقاً (إخفاء الهيدر والفوتر)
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-muted mb-1">مقاس الورق</label>
                    <select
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
                      className={inputCls}
                    >
                      <option value="A5">روشتة قياسية A5 (148 × 210 مم)</option>
                      <option value="A4">تقرير كامل A4 (210 × 297 مم)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-muted mb-1">لون هوية الروشتة</label>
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
                      className="w-full h-9 rounded-xl cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[
                    { key: 'marginTopMm', label: 'هامش علوي (مم)' },
                    { key: 'marginBottomMm', label: 'هامش سفلي (مم)' },
                    { key: 'marginRightMm', label: 'هامش أيمن (مم)' },
                    { key: 'marginLeftMm', label: 'هامش أيسر (مم)' },
                  ].map((m) => (
                    <div key={m.key}>
                      <label className="block text-xs text-muted mb-1">{m.label}</label>
                      <input
                        type="number"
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
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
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
                    placeholder="اسم الطبيب بالعربية"
                    className={inputCls}
                  />
                  <input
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
                    placeholder="الدرجة العلمية والتخصص"
                    className={inputCls}
                  />
                </div>

                {data.prescriptions[0] && selectedPatient ? (
                  <button
                    onClick={() =>
                      setPrintingRx({
                        rx: data.prescriptions[0],
                        patient: selectedPatient,
                      })
                    }
                    className="w-full py-2.5 rounded-xl bg-brand text-on-brand font-semibold cursor-pointer"
                  >
                    فتح نافذة المعاينة الحية والطباعة التجريبية الآن
                  </button>
                ) : null}
              </div>
            </div>

            {/* Custom Form Builder Card */}
            <div className={cardCls}>
              <h2 className="text-base font-semibold text-ink mb-3">
                حقول إضافية في الكشف
              </h2>
              <p className="text-xs text-muted mb-3">
                أضف أي حقل إضافي خاص بتخصصك ليظهر تلقائياً داخل شاشة الكشف السريعة:
              </p>
              <div className="flex gap-2 mb-4">
                <input
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  placeholder="اسم الحقل الجديد (مثال: قياس ضغط العين IOP أو محيط الخصر)"
                  className={inputCls}
                />
                <button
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
                    showNotice('ok', 'تمت إضافة الحقل المخصص لشاشة الكشف!');
                    fetchBootstrap();
                  }}
                  className="px-4 py-2 rounded-xl bg-warn-soft text-warn font-semibold text-xs whitespace-nowrap cursor-pointer"
                >
                  + إضافة الحقل
                </button>
              </div>
              <div className="space-y-1.5">
                {(clinic.customFields || []).map((cf: any) => (
                  <div
                    key={cf.id}
                    className="p-2.5 rounded-xl bg-sunken/60 border border-line text-xs flex justify-between"
                  >
                    <span>{cf.labelAr}</span>
                    <span className="text-muted">{cf.type}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {/* ================================================================
            TAB 6: FINANCIALS, SHIFT CASHBOX, PACKAGES, INSURANCE & INVENTORY
           ================================================================ */}
        {activeTab === 'finance_inventory' && canFinance ? (
          <div className="space-y-5">
            {/* Shift Cashbox Summary */}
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
                <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                  <div className={cardCls}>
                    <span className="text-xs text-muted">صافي الوردية الحالية</span>
                    <div className="text-xl font-semibold text-ok mt-1">
                      {formatCurrency(netInBox, currency)}
                    </div>
                  </div>
                  <div className={cardCls}>
                    <span className="text-xs text-muted">تحصيل كاش</span>
                    <div className="text-lg font-semibold mt-1">
                      {formatCurrency(openShift?.cashTotal || 0, currency)}
                    </div>
                  </div>
                  <div className={cardCls}>
                    <span className="text-xs text-muted">إنستاباي (InstaPay)</span>
                    <div className="text-lg font-semibold text-brand-ink mt-1">
                      {formatCurrency(openShift?.instapayTotal || 0, currency)}
                    </div>
                  </div>
                  <div className={cardCls}>
                    <span className="text-xs text-muted">فيزا / بطاقات</span>
                    <div className="text-lg font-semibold text-info mt-1">
                      {formatCurrency(openShift?.cardTotal || 0, currency)}
                    </div>
                  </div>
                  <div className={cardCls}>
                    <span className="text-xs text-muted">مصروفات الوردية</span>
                    <div className="text-lg font-semibold text-danger mt-1">
                      {formatCurrency(openShift?.expensesTotal || 0, currency)}
                    </div>
                  </div>
                  <div className={cardCls}>
                    <button
                      onClick={async () => {
                        await fetch('/api/clinic/operations', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'CLOSE_AND_ROTATE_SHIFT',
                            payload: { openingBalance: 0 },
                          }),
                        });
                        showNotice('ok', 'تم تقفيل وتسوية الخزينة وفتح وردية جديدة!');
                        fetchBootstrap();
                      }}
                      className="w-full h-full py-2 rounded-xl bg-warn-soft text-warn font-semibold text-xs cursor-pointer"
                    >
                      تقفيل وتسوية الشيفت الآن
                    </button>
                  </div>
                </div>
              );
            })()}

            <div className="grid lg:grid-cols-3 gap-4">
              {/* Issue Invoice with Insurance Co-pay */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-3">فاتورة جديدة</h3>
                <div className="space-y-2.5">
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className={inputCls}
                  >
                    {data.patients.map((p: PatientRecord) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName}
                      </option>
                    ))}
                  </select>
                  <input
                    value={invService}
                    onChange={(e) => setInvService(e.target.value)}
                    placeholder="اسم الخدمة الطبية"
                    className={inputCls}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={invAmount}
                      onChange={(e) => setInvAmount(Number(e.target.value))}
                      placeholder="إجمالي القيمة"
                      className={inputCls}
                    />
                    <select
                      value={invMethod}
                      onChange={(e) => setInvMethod(e.target.value as any)}
                      className={inputCls}
                    >
                      <option value="cash">نقدي (Cash)</option>
                      <option value="instapay">إنستاباي (InstaPay)</option>
                      <option value="card">بطاقة بنكية (POS)</option>
                      <option value="wallet">محفظة إلكترونية</option>
                    </select>
                  </div>
                  <select
                    value={invInsuranceId}
                    onChange={(e) => setInvInsuranceId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">-- بدون تأمين (نقدي كامل) --</option>
                    {data.financials.insuranceCompanies.map((ic: any) => (
                      <option key={ic.id} value={ic.id}>
                        {ic.name} (تغطية {ic.clinicCoveragePercent}%)
                      </option>
                    ))}
                  </select>
                  <button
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
                      showNotice('ok', 'تم تحصيل الفاتورة وتحديث الخزينة ومطالبة التأمين!');
                      fetchBootstrap();
                    }}
                    className="w-full py-2.5 rounded-xl bg-brand text-on-brand font-semibold text-xs cursor-pointer"
                  >
                    تحصيل وإصدار إيصال
                  </button>
                </div>

                {/* Expenses Quick Form */}
                <div className="mt-4 pt-3 border-t border-line space-y-2">
                  <span className="text-xs font-semibold text-danger">تسجيل مصروف عيادة</span>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="بيان المصروف"
                      className={`${inputCls} col-span-2`}
                    />
                    <input
                      type="number"
                      value={expAmount}
                      onChange={(e) => setExpAmount(Number(e.target.value))}
                      placeholder="المبلغ"
                      className={inputCls}
                    />
                  </div>
                  <button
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
                    className="w-full py-1.5 rounded-xl bg-danger-soft text-danger border border-danger/30 text-xs font-semibold cursor-pointer"
                  >
                    خصم من الخزينة
                  </button>
                </div>
              </div>

              {/* Session Packages & Installments + Insurance Claims */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-3">الباقات والأقساط</h3>
                <div className="space-y-2 mb-3">
                  <input
                    value={pkgName}
                    onChange={(e) => setPkgName(e.target.value)}
                    className={inputCls}
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={pkgSessions}
                      onChange={(e) => setPkgSessions(Number(e.target.value))}
                      placeholder="عدد الجلسات"
                      className={inputCls}
                    />
                    <input
                      type="number"
                      value={pkgPrice}
                      onChange={(e) => setPkgPrice(Number(e.target.value))}
                      placeholder="الإجمالي"
                      className={inputCls}
                    />
                    <input
                      type="number"
                      value={pkgPaid}
                      onChange={(e) => setPkgPaid(Number(e.target.value))}
                      placeholder="المدفوع مقدم"
                      className={inputCls}
                    />
                  </div>
                  <button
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
                      showNotice('ok', 'تم تفعيل باقة الجلسات وجدولة المتبقي على حساب المريض!');
                      fetchBootstrap();
                    }}
                    className="w-full py-2 rounded-xl bg-brand text-on-brand font-semibold text-xs cursor-pointer"
                  >
                    + إنشاء باقة جلسات للمريض المحدد
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {data.financials.packages.map((pk: any) => (
                    <div
                      key={pk.id}
                      className="p-2.5 rounded-xl bg-sunken/60 border border-line text-xs flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold">{pk.patientName}</div>
                        <div className="text-muted">
                          {pk.packageName} • الجلسات: {pk.completedSessions}/{pk.totalSessions}
                        </div>
                      </div>
                      <button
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
                        className="px-2.5 py-1 rounded-lg border border-line-strong bg-surface text-ink hover:bg-subtle text-xs font-semibold cursor-pointer"
                      >
                        خصم جلسة
                      </button>
                    </div>
                  ))}
                </div>

                {/* Insurance Claims Summary */}
                <div className="mt-3 pt-3 border-t border-line text-xs space-y-1">
                  <div className="font-semibold text-warn">إجمالي مطالبات شركات التأمين المستحقة:</div>
                  <div className="text-lg font-semibold">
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

              {/* Medical Consumables Inventory */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-3 flex items-center gap-2">
                  <span>المخزون</span>
                </h3>
                <div className="flex gap-2 mb-3">
                  <input
                    value={stockName}
                    onChange={(e) => setStockName(e.target.value)}
                    placeholder="اسم المستلزم الطبي"
                    className={inputCls}
                  />
                  <input
                    type="number"
                    value={stockQty}
                    onChange={(e) => setStockQty(Number(e.target.value))}
                    className="w-20 px-2 py-2 rounded-xl bg-sunken border border-line text-xs"
                  />
                  <button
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
                    className="px-3 py-2 rounded-xl bg-brand text-on-brand text-xs font-semibold cursor-pointer"
                  >
                    إضافة
                  </button>
                </div>

                <div className="space-y-2">
                  {data.financials.inventory.map((item: any) => {
                    const isLow = item.quantity <= item.minThreshold;
                    return (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                          isLow
                            ? 'bg-danger-soft border-danger/30'
                            : 'bg-sunken/60 border-line'
                        }`}
                      >
                        <div>
                          <div className="font-semibold">{item.name}</div>
                          <span className={isLow ? 'text-danger font-semibold' : 'text-muted'}>
                            الرصيد: {item.quantity} {item.unit} {isLow ? '(نواقص!)' : ''}
                          </span>
                        </div>
                        <div className="flex gap-1">
                          <button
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
                            className="px-2.5 py-1 rounded bg-subtle text-ink cursor-pointer"
                          >
                            -1
                          </button>
                          <button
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
                            className="px-2.5 py-1 rounded bg-brand text-on-brand cursor-pointer"
                          >
                            +5
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ================================================================
            TAB 7: BRANCHES, STAFF RBAC, BYOK INTEGRATIONS & SAAS SUBSCRIPTION
           ================================================================ */}
        {activeTab === 'settings_saas' ? (
          <div className="grid lg:grid-cols-3 gap-4">
            {/* Multi-Branch & Staff RBAC */}
            <div className={cardCls}>
              <h3 className="text-base font-semibold text-ink mb-3 flex items-center gap-2">
                <span>الفروع وفريق العمل</span>
              </h3>
              <div className="space-y-2 mb-4">
                {data.branches.map((b: any) => (
                  <div
                    key={b.id}
                    className="p-2.5 rounded-xl bg-sunken/60 border border-line text-xs"
                  >
                    <div className="font-semibold">{b.nameAr}</div>
                    <div className="text-muted">{b.address}</div>
                  </div>
                ))}
                {canSettings ? (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <input
                      placeholder="اسم الفرع الجديد"
                      value={newBranchName}
                      onChange={(e) => setNewBranchName(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      placeholder="العنوان"
                      value={newBranchAddr}
                      onChange={(e) => setNewBranchAddr(e.target.value)}
                      className={inputCls}
                    />
                    <button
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
                          showNotice('ok', 'تمت إضافة الفرع بنجاح');
                          fetchBootstrap();
                        }
                      }}
                      className="col-span-2 py-2 rounded-xl bg-subtle text-ink text-xs font-semibold cursor-pointer"
                    >
                      + إضافة فرع جديد
                    </button>
                  </div>
                ) : null}
              </div>

              {canSettings ? (
                <div className="pt-3 border-t border-line space-y-2">
                  <span className="text-xs font-semibold">إضافة طبيب مساعد / تمريض / سكرتارية / محاسب:</span>
                  <input
                    placeholder="الاسم"
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    className={inputCls}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      dir="ltr"
                      placeholder="البريد الإلكتروني"
                      value={newStaffEmail}
                      onChange={(e) => setNewStaffEmail(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      type="password"
                      placeholder="كلمة المرور (8+)"
                      value={newStaffPass}
                      onChange={(e) => setNewStaffPass(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newStaffRole}
                      onChange={(e) => setNewStaffRole(e.target.value)}
                      className={inputCls}
                    >
                      <option value="assistant_doctor">طبيب مساعد</option>
                      <option value="nurse">تمريض (علامات حيوية)</option>
                      <option value="receptionist">سكرتارية واستقبال</option>
                      <option value="accountant">محاسب مالي</option>
                    </select>
                    <input
                      type="number"
                      placeholder="نسبة الطبيب %"
                      value={newStaffComm}
                      onChange={(e) => setNewStaffComm(Number(e.target.value))}
                      className={inputCls}
                    />
                  </div>
                  <button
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
                        showNotice('ok', 'تم إنشاء الحساب وتحديد الصلاحيات بنجاح!');
                        fetchBootstrap();
                      }
                    }}
                    className="w-full py-2 rounded-xl bg-brand text-on-brand font-semibold text-xs cursor-pointer"
                  >
                    + إضافة عضو للعيادة
                  </button>
                </div>
              ) : null}
            </div>

            {/* Clinic BYOK Cloud Integrations (0$ Mandatory Cost) */}
            <div className={cardCls}>
              <h3 className="text-base font-semibold text-ink mb-3">
                التكاملات
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-muted mb-1">
                    رابط WhatsApp Webhook API للإرسال التلقائي من رقم عيادتك
                  </label>
                  <input
                    dir="ltr"
                    value={waWebhookInput}
                    onChange={(e) => setWaWebhookInput(e.target.value)}
                    placeholder="https://api.ultramsg.com/instance.../messages/chat"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-muted mb-1">
                    مجلد Google Drive الخاص بالعيادة للأشعة كبيرة الحجم
                  </label>
                  <input
                    dir="ltr"
                    value={gdriveInput}
                    onChange={(e) => setGdriveInput(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-muted mb-1">
                    مفتاح Google Gemini API خاص بالعيادة (اختياري لفتح استخدام غير محدود)
                  </label>
                  <input
                    dir="ltr"
                    type="password"
                    value={geminiByokInput}
                    onChange={(e) => setGeminiByokInput(e.target.value)}
                    placeholder={
                      clinic.geminiByokEncrypted ? '•••••••• (مُشفّر ومحفوظ)' : 'AIzaSy...'
                    }
                    className={inputCls}
                  />
                </div>
                <button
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
                    showNotice('ok', 'تم تشفير وحفظ إعدادات الربط السحابي للعيادة!');
                    fetchBootstrap();
                  }}
                  className="w-full py-2.5 rounded-xl bg-brand text-on-brand font-semibold cursor-pointer"
                >
                  حفظ إعدادات الربط المشفرة
                </button>
              </div>
            </div>

            {/* SaaS Subscription Renewal (Instapay / Vodafone Cash) */}
            <div className={cardCls}>
              <h3 className="text-base font-semibold text-ink mb-2">
                الاشتراك
              </h3>
              <div className="p-3 rounded-xl bg-sunken/60 border border-line text-xs space-y-1 mb-3">
                <div>
                  الحالة الحالية:{' '}
                  <strong className="text-ok">{clinic.effectiveStatus}</strong>
                </div>
                <div>
                  ينتهي في: {new Date(clinic.subscriptionEndsAt).toLocaleDateString('ar-EG')}
                </div>
                <div className="text-warn pt-1">
                  حساب إنستاباي الرسمي: <strong dir="ltr">{data.globalFlags?.instapayHandle}</strong>
                </div>
                <div className="text-warn">
                  محفظة فودافون كاش:{' '}
                  <strong dir="ltr">{data.globalFlags?.vodafoneCashNumber}</strong>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <select
                  value={subMethod}
                  onChange={(e) => setSubMethod(e.target.value as any)}
                  className={inputCls}
                >
                  <option value="instapay">تحويل إنستاباي (InstaPay)</option>
                  <option value="vodafone_cash">فودافون كاش (Vodafone Cash)</option>
                </select>
                <input
                  dir="ltr"
                  value={subRefNumber}
                  onChange={(e) => setSubRefNumber(e.target.value)}
                  placeholder="رقم العملية المرجعي (Reference Number)"
                  className={inputCls}
                />
                <input
                  dir="ltr"
                  value={subPromo}
                  onChange={(e) => setSubPromo(e.target.value)}
                  placeholder="كود خصم (اختياري مثل LAUNCH50)"
                  className={inputCls}
                />
                <button
                  onClick={async () => {
                    if (!subRefNumber.trim()) {
                      showNotice('err', 'أدخل رقم عملية التحويل المرجعي');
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
                      showNotice(
                        'ok',
                        'تم إرسال إيصال الدفع لغرفة السيادة (Ultra Admin) لاعتماده وتفعيله فوراً!',
                      );
                      fetchBootstrap();
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-warn-soft text-warn font-semibold cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>إرسال إيصال التجديد للتفعيل</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
        </div>
      </div>

      {/* TOAST — floating, inverse */}
      {toast ? (
        <div className="fixed bottom-6 inset-x-0 z-50 flex justify-center pointer-events-none no-print">
          <div className="pointer-events-auto flex items-center gap-2.5 max-w-lg rounded-lg bg-ink text-bg px-4 py-3 text-sm shadow-xl">
            <span className={`w-2 h-2 rounded-full shrink-0 ${toast.type === 'ok' ? 'bg-ok' : 'bg-danger'}`} />
            <span>{toast.text}</span>
          </div>
        </div>
      ) : null}

      {/* PRINTABLE E-PRESCRIPTION MODAL */}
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
