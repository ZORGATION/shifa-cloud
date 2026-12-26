'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Building2,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  HeartPulse,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  Pill,
  Plus,
  Power,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  Tv,
  Users,
  Zap,
} from 'lucide-react';

interface VaultStatusResponse {
  isBootstrapped: boolean;
  isAuthenticatedUltra: boolean;
  stepUpActive: boolean;
  tidbConnected: boolean;
  clientIp: string;
  displayName: string | null;
  setupProvisioning: {
    totpSecretBase32: string;
    otpAuthUri: string;
    qrDataUrl: string;
    localBootstrapToken?: string;
  } | null;
}

type SupremeModule =
  | 'overview'
  | 'clinics'
  | 'users'
  | 'patients_cases'
  | 'clinical_queues'
  | 'treasury'
  | 'plans_promos'
  | 'drugs_catalog'
  | 'announcements'
  | 'ai_cloud'
  | 'killswitches_db'
  | 'security_audit';

export default function VaultClient({ gateKey }: { gateKey: string }) {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<VaultStatusResponse | null>(null);
  const [obs, setObs] = useState<any>(null);
  const [activeModule, setActiveModule] = useState<SupremeModule>('overview');
  const [globalQuery, setGlobalQuery] = useState('');
  const [clinicFilter, setClinicFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [generatedRecoveryCodes, setGeneratedRecoveryCodes] = useState<string[] | null>(null);

  // Bootstrap form
  const [bootToken, setBootToken] = useState('');
  const [bootUsername, setBootUsername] = useState('ultraadmin');
  const [bootEmail, setBootEmail] = useState('');
  const [bootDisplayName, setBootDisplayName] = useState('المالك السيادي للمنصة (Ultra Admin)');
  const [bootPassword, setBootPassword] = useState('');
  const [bootTotpCode, setBootTotpCode] = useState('');

  // Login form
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginMfa, setLoginMfa] = useState('');

  // Step-Up modal
  const [stepUpModalOpen, setStepUpModalOpen] = useState(false);
  const [stepUpCode, setStepUpCode] = useState('');

  // Direct Clinic Creation & Editing
  const [newClinicOpen, setNewClinicOpen] = useState(false);
  const [ncName, setNcName] = useState('');
  const [ncSlug, setNcSlug] = useState('');
  const [ncSpec, setNcSpec] = useState('internal_medicine');
  const [ncCurr, setNcCurr] = useState('EGP');
  const [ncPlan, setNcPlan] = useState('plan_pro');
  const [ncStatus, setNcStatus] = useState('active');
  const [ncDocName, setNcDocName] = useState('');
  const [ncEmail, setNcEmail] = useState('');
  const [ncPass, setNcPass] = useState('');
  const [ncPhone, setNcPhone] = useState('');
  const [ncFee, setNcFee] = useState(450);
  const [ncAddr, setNcAddr] = useState('');
  const [editingClinic, setEditingClinic] = useState<any>(null);

  // Branch creation
  const [brClinicId, setBrClinicId] = useState('');
  const [brName, setBrName] = useState('');
  const [brAddr, setBrAddr] = useState('');
  const [brPhone, setBrPhone] = useState('');

  // User creation
  const [nuName, setNuName] = useState('');
  const [nuEmail, setNuEmail] = useState('');
  const [nuPhone, setNuPhone] = useState('');
  const [nuPass, setNuPass] = useState('');
  const [nuType, setNuType] = useState<'CLINIC_STAFF' | 'SUB_ADMIN'>('CLINIC_STAFF');
  const [nuClinicId, setNuClinicId] = useState('');
  const [nuClinicRole, setNuClinicRole] = useState('owner_doctor');

  // Manual payment
  const [mpClinicId, setMpClinicId] = useState('');
  const [mpAmount, setMpAmount] = useState(850);
  const [mpDays, setMpDays] = useState(30);
  const [mpRef, setMpRef] = useState('');

  // Plans & Promos
  const [npNameAr, setNpNameAr] = useState('');
  const [npPriceEgp, setNpPriceEgp] = useState(1200);
  const [npPriceUsd, setNpPriceUsd] = useState(39);
  const [npBranches, setNpBranches] = useState(5);
  const [npDoctors, setNpDoctors] = useState(10);
  const [npAiQuota, setNpAiQuota] = useState(1000);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoDiscountInput, setPromoDiscountInput] = useState(30);

  // Global Drug Form
  const [drgTrade, setDrgTrade] = useState('');
  const [drgActive, setDrgActive] = useState('');
  const [drgForm, setDrgForm] = useState('Tablet');
  const [drgCat, setDrgCat] = useState('General');
  const [drgDose, setDrgDose] = useState('قرص كل 12 ساعة بعد الأكل');
  const [drgAllergy, setDrgAllergy] = useState('');
  const [drgPregUnsafe, setDrgPregUnsafe] = useState(false);
  const [drgRenalCaution, setDrgRenalCaution] = useState(false);

  // Announcement Form
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [annLevel, setAnnLevel] = useState<'info' | 'warning' | 'promo'>('info');
  const [annTargetClinic, setAnnTargetClinic] = useState('');

  // AI & Vault Security Forms
  const [platformGeminiKey, setPlatformGeminiKey] = useState('');
  const [ipsInput, setIpsInput] = useState('');
  const [curUltraPass, setCurUltraPass] = useState('');
  const [newUltraPass, setNewUltraPass] = useState('');
  const [auditSearch, setAuditSearch] = useState('');

  const loadVaultState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/ultra/${gateKey}/status`, { cache: 'no-store' });
      if (!res.ok) {
        setErrorMsg('تعذر التحقق من البوابة السيادية');
        setLoading(false);
        return;
      }
      const data = (await res.json()) as VaultStatusResponse;
      setStatus((prev) => {
        // Keep initial setupProvisioning stable so scanning QR doesn't change secret mid-form!
        if (prev && !prev.isBootstrapped && !data.isBootstrapped && prev.setupProvisioning) {
          return { ...data, setupProvisioning: prev.setupProvisioning };
        }
        return data;
      });
      if (data.setupProvisioning?.localBootstrapToken) {
        setBootToken((prev) => prev || data.setupProvisioning!.localBootstrapToken!);
      }

      if (data.isAuthenticatedUltra) {
        const cmdRes = await fetch(`/api/ultra/${gateKey}/command`, { cache: 'no-store' });
        if (cmdRes.ok) {
          const observatoryData = await cmdRes.json();
          setObs(observatoryData);
          setIpsInput((observatoryData.vaultSecurity?.allowedIps || []).join(', '));
          if (observatoryData.clinics?.[0]?.id) {
            setBrClinicId((prev) => prev || observatoryData.clinics[0].id);
            setNuClinicId((prev) => prev || observatoryData.clinics[0].id);
            setMpClinicId((prev) => prev || observatoryData.clinics[0].id);
          }
        }
      }
    } catch {
      setErrorMsg('تعذر الاتصال بخادم السيادة');
    } finally {
      setLoading(false);
    }
  }, [gateKey]);

  useEffect(() => {
    loadVaultState();
  }, [loadVaultState]);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!status?.setupProvisioning) return;
    const res = await fetch(`/api/ultra/${gateKey}/bootstrap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bootstrapToken: bootToken,
        username: bootUsername,
        email: bootEmail,
        displayName: bootDisplayName,
        password: bootPassword,
        totpSecretBase32: status.setupProvisioning.totpSecretBase32,
        totpVerificationCode: bootTotpCode,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || 'فشل التأسيس المشفر');
      return;
    }
    setGeneratedRecoveryCodes(json.recoveryCodesPlain);
    setSuccessMsg('تم تأسيس وقفل حساب Ultra Admin السيادي بنجاح! مرحباً بك في اللوحة الإدارية العليا.');
    await loadVaultState();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch(`/api/ultra/${gateKey}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        identifier: loginId,
        password: loginPassword,
        mfaCode: loginMfa,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || 'بيانات الدخول أو رمز المصادقة الثنائية غير صحيح');
      return;
    }
    setSuccessMsg(
      json.usedRecoveryCode
        ? 'تم الدخول بكود طوارئ لمرة واحدة — يُنصح بتدوير أكواد الطوارئ من قسم الأمان.'
        : 'تم فتح اللوحة الإدارية العليا لـ Ultra Admin بنجاح.',
    );
    await loadVaultState();
  };

  const handleVerifyStepUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch(`/api/ultra/${gateKey}/step-up`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mfaCode: stepUpCode }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(json.error || 'رمز TOTP غير صحيح');
      return;
    }
    setStepUpCode('');
    setStepUpModalOpen(false);
    setSuccessMsg('تم تفعيل ختم السيادة الثانوي (Step-Up MFA) لمدة 5 دقائق.');
    await loadVaultState();
  };

  const sendCommand = async (action: string, payload: Record<string, unknown> = {}) => {
    setErrorMsg('');
    setSuccessMsg('');
    const res = await fetch(`/api/ultra/${gateKey}/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, payload }),
    });
    const json = await res.json();
    if (!res.ok) {
      if (String(json.error || '').includes('STEP_UP_MFA_REQUIRED')) {
        setStepUpModalOpen(true);
      }
      setErrorMsg(json.error || 'تعذر تنفيذ الأمر السيادي');
      return null;
    }
    if (json.redirectTo) {
      window.location.href = json.redirectTo;
      return json;
    }
    if (json.recoveryCodesPlain) {
      setGeneratedRecoveryCodes(json.recoveryCodesPlain);
    }
    setSuccessMsg('تم تنفيذ الأمر الإداري بنجاح.');
    await loadVaultState();
    return json;
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  };

  // Global Omnibox Search across Clinics, Users, Patients & Prescriptions
  const omniboxResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || !obs) return null;
    return {
      clinics: (obs.clinics || []).filter(
        (c: any) =>
          c.nameAr.toLowerCase().includes(q) ||
          c.slug.toLowerCase().includes(q) ||
          c.phone.includes(q),
      ),
      users: (obs.users || []).filter(
        (u: any) =>
          u.nameAr.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.phone.includes(q),
      ),
      patients: (obs.patients || []).filter(
        (p: any) =>
          p.fullName.toLowerCase().includes(q) ||
          p.phone.includes(q) ||
          p.fileNumber.toLowerCase().includes(q),
      ),
      prescriptions: (obs.prescriptions || []).filter(
        (r: any) =>
          r.diagnosis.toLowerCase().includes(q) ||
          r.patientName.toLowerCase().includes(q) ||
          r.qrToken.toLowerCase().includes(q),
      ),
    };
  }, [globalQuery, obs]);

  if (loading && !status) {
    return (
      <div className="min-h-screen bg-slate-950 text-amber-400 flex items-center justify-center">
        <div className="flex items-center gap-3 text-lg font-bold">
          <Shield className="w-7 h-7 animate-pulse" />
          <span>جاري فتح حصن السيادة واللوحة الإدارية العليا Ultra Admin...</span>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // SCREEN 1: FIRST-TIME CRYPTOGRAPHIC BOOTSTRAP
  // ==========================================================================
  if (status && !status.isBootstrapped && status.setupProvisioning) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4">
        <div className="max-w-3xl mx-auto bg-slate-900 border border-amber-500/40 rounded-3xl p-6 md:p-8 shadow-2xl">
          <div className="flex items-center gap-3.5 mb-5">
            <div className="p-3.5 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-white">
                التأسيس المشفر لحساب المالك السيادي (Ultra Admin)
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                بمجرد إتمام هذه الخطوة لمرة واحدة، يُقفل الحساب سيادياً للأبد وتُفتح لك اللوحة الإدارية العليا للتحكم المطلق في كل المنصة.
              </p>
            </div>
          </div>

          {errorMsg ? (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
              {errorMsg}
            </div>
          ) : null}

          <form onSubmit={handleBootstrap} className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  رمز التأسيس لمرة واحدة (مُعبأ تلقائياً من الخادم المحلي)
                </label>
                <input
                  required
                  dir="ltr"
                  value={bootToken}
                  onChange={(e) => setBootToken(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-emerald-300 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">اللقب الإداري للمالك</label>
                <input
                  required
                  value={bootDisplayName}
                  onChange={(e) => setBootDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">اسم الدخول السيادي</label>
                <input
                  required
                  dir="ltr"
                  value={bootUsername}
                  onChange={(e) => setBootUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">البريد الإلكتروني للمالك</label>
                <input
                  required
                  type="email"
                  dir="ltr"
                  value={bootEmail}
                  onChange={(e) => setBootEmail(e.target.value)}
                  placeholder="owner@yourdomain.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  كلمة المرور السيادية (10 أحرف على الأقل)
                </label>
                <input
                  required
                  type="password"
                  dir="ltr"
                  minLength={10}
                  value={bootPassword}
                  onChange={(e) => setBootPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 grid md:grid-cols-[210px_1fr] gap-5 items-center">
              <div className="bg-white p-2 rounded-xl mx-auto">
                <img
                  src={status.setupProvisioning.qrDataUrl}
                  alt="Authenticator QR"
                  className="w-44 h-44"
                />
              </div>
              <div className="space-y-2.5">
                <h3 className="font-bold text-sm text-amber-400 flex items-center gap-2">
                  <Smartphone className="w-4 h-4" />
                  <span>تفعيل المصادقة الثنائية الإلزامية (Google / Microsoft Authenticator)</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  افتح تطبيق المصادقة على هاتفك وامسح رمز الـ QR (أو أدخل المفتاح اليدوي أدناه)، ثم اكتب الكود المكون من 6 أرقام لفتح اللوحة الإدارية العليا:
                </p>
                <div
                  className="p-2 rounded-lg bg-slate-900 border border-slate-800 font-mono text-xs text-amber-300 break-all"
                  dir="ltr"
                >
                  {status.setupProvisioning.totpSecretBase32}
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    الرمز المكون من 6 أرقام من تطبيق المصادقة
                  </label>
                  <input
                    required
                    dir="ltr"
                    maxLength={6}
                    pattern="\d{6}"
                    value={bootTotpCode}
                    onChange={(e) => setBootTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-48 px-4 py-2 rounded-xl bg-slate-900 border border-amber-500/50 text-center text-xl tracking-[0.35em] font-mono text-amber-300"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition cursor-pointer shadow-lg shadow-amber-500/20"
            >
              تفعيل حساب Ultra Admin وفتح اللوحة الإدارية العليا الشاملة
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // SCREEN 2: ZERO-TRUST LOGIN
  // ==========================================================================
  if (status && !status.isAuthenticatedUltra) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-slate-900 border border-amber-500/30 rounded-3xl p-7 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 rounded-2xl bg-amber-500/15 text-amber-400">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white">دخول الإدارة العليا — Ultra Admin</h1>
              <p className="text-xs text-slate-400">
                بوابة سيادية مشفرة بمصادقة ثنائية إلزامية • IP: {status.clientIp}
              </p>
            </div>
          </div>

          {errorMsg ? (
            <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">
              {errorMsg}
            </div>
          ) : null}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-slate-400 mb-1">البريد أو اسم المستخدم السيادي</label>
              <input
                required
                dir="ltr"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">كلمة المرور السيادية</label>
              <input
                required
                type="password"
                dir="ltr"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                كود المصادقة (6 أرقام TOTP) أو كود استرداد طوارئ
              </label>
              <input
                required
                dir="ltr"
                value={loginMfa}
                onChange={(e) => setLoginMfa(e.target.value)}
                placeholder="123456 أو XXXX-XXXX-XXXX"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-amber-500/40 text-amber-300 font-mono text-center tracking-widest"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black transition cursor-pointer"
            >
              فتح اللوحة الإدارية العليا
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // SCREEN 3: SUPREME EXECUTIVE CONTROL CENTER (12 FULL-POWER MODULES)
  // ==========================================================================
  const stats = obs?.observatoryStats || {};
  const flags = obs?.globalFlags || {};
  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 outline-none';
  const cardCls = 'p-5 rounded-2xl bg-slate-900 border border-slate-800';

  const sidebarItems: Array<{
    id: SupremeModule;
    label: string;
    badge?: number | string;
    icon: any;
  }> = [
    { id: 'overview', label: 'المرصد التنفيذي الشامل', icon: Activity },
    { id: 'clinics', label: 'العيادات والفروع', badge: stats.totalClinics, icon: Building2 },
    { id: 'users', label: 'الأطباء والمستخدمون وكلمات المرور', badge: stats.totalUsers, icon: Users },
    {
      id: 'patients_cases',
      label: 'رقابة المرضى والإنذارات الحرجة',
      badge: stats.totalPatientsAcrossPlatform,
      icon: HeartPulse,
    },
    {
      id: 'clinical_queues',
      label: 'الطوابير الحية والكشوفات والروشتات',
      badge: stats.totalPrescriptionsAcrossPlatform,
      icon: ClipboardList,
    },
    {
      id: 'treasury',
      label: 'المالية العليا والاشتراكات والخزائن',
      badge: stats.pendingPaymentApprovals ? `${stats.pendingPaymentApprovals} معلق` : undefined,
      icon: CreditCard,
    },
    { id: 'plans_promos', label: 'الباقات والحصص وأكواد الخصم', icon: Zap },
    { id: 'drugs_catalog', label: 'الدليل الدوائي المركزي للمنصة', icon: Pill },
    { id: 'announcements', label: 'التعاميم والبث الفوري للأطباء', icon: Megaphone },
    { id: 'ai_cloud', label: 'حوكمة الذكاء الاصطناعي والـ APIs', icon: BrainCircuit },
    { id: 'killswitches_db', label: 'مفاتيح الطوارئ وقاعدة البيانات', icon: Database },
    { id: 'security_audit', label: 'حصن الأمان وسجل المراقبة الشامل', icon: ShieldAlert },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* TOP SUPREME COMMAND HEADER */}
      <header className="border-b border-slate-800 bg-slate-900/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/20">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-black text-base md:text-lg text-white">
                  اللوحة الإدارية العليا الشاملة — Ultra Admin Supreme Console
                </h1>
                <span className="px-2 py-0.5 text-[10px] font-black rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  ABSOLUTE SOVEREIGNTY
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                المحرك السحابي:{' '}
                <span className="text-emerald-400 font-semibold">
                  {obs?.tidbConnected
                    ? 'TiDB Cloud Serverless (متصل سحابياً)'
                    : 'خزينة محلية مشفرة نشطة (جاهزة لمزامنة TiDB Serverless)'}
                </span>{' '}
                • المالك: {obs?.vaultSecurity?.email} • IP: {status?.clientIp}
              </p>
            </div>
          </div>

          {/* GLOBAL OMNIBOX SEARCH */}
          <div className="relative flex-1 max-w-md min-w-[240px]">
            <Search className="w-4 h-4 text-amber-400 absolute right-3 top-2.5" />
            <input
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="بحث شامل فوري: عيادة، طبيب، مريض، موبايل، كود روشتة..."
              className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-amber-500/30 text-xs text-white focus:border-amber-400 outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`/api/ultra/${gateKey}/command?downloadBackup=1`}
              className="px-3 py-1.5 rounded-xl bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/30 text-xs font-bold flex items-center gap-1.5"
              title="تحميل نسخة احتياطية كاملة لكل بيانات المنصة"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">نسخة احتياطية شاملة</span>
            </a>

            <button
              onClick={() => setStepUpModalOpen(true)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                obs?.stepUpActive
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{obs?.stepUpActive ? 'Step-Up MFA نشط' : 'ختم Step-Up'}</span>
            </button>

            <button
              onClick={loadVaultState}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="تحديث فوري"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>قفل</span>
            </button>
          </div>
        </div>
      </header>

      {/* BODY: EXECUTIVE SIDEBAR + MAIN CONTROL WORKSPACE */}
      <div className="max-w-[1600px] w-full mx-auto flex-1 grid lg:grid-cols-[270px_1fr] gap-5 p-4">
        {/* PERSISTENT EXECUTIVE SIDEBAR */}
        <aside className="space-y-1.5 lg:sticky lg:top-20 lg:self-start bg-slate-900/80 border border-slate-800 rounded-2xl p-2.5">
          <div className="px-2.5 py-1.5 text-[11px] font-bold text-slate-400">
            أقسام التحكم السيادي المطلق (12 وحدة)
          </div>
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveModule(item.id);
                  setGlobalQuery('');
                }}
                className={`w-full px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 transition cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                    : 'text-slate-300 hover:bg-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-2.5 text-right">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined ? (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      active ? 'bg-slate-950 text-amber-400' : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </aside>

        {/* MAIN EXECUTIVE CONTENT */}
        <main className="space-y-5 min-w-0">
          {/* One-Time Recovery Codes Banner */}
          {generatedRecoveryCodes ? (
            <div className="p-5 rounded-2xl bg-amber-500/10 border-2 border-amber-500 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-amber-300 flex items-center gap-2 text-sm">
                  <AlertTriangle className="w-5 h-5" />
                  <span>أكواد استرداد الطوارئ السيادية (احفظها الآن — تُعرض لمرة واحدة فقط!)</span>
                </h3>
                <button
                  onClick={() => setGeneratedRecoveryCodes(null)}
                  className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs font-black cursor-pointer"
                >
                  تم نسخها وحفظها
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 font-mono text-xs" dir="ltr">
                {generatedRecoveryCodes.map((c) => (
                  <div
                    key={c}
                    className="p-2.5 rounded-xl bg-slate-950 border border-amber-500/40 text-center text-amber-200 font-bold"
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {errorMsg ? (
            <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
              {errorMsg}
            </div>
          ) : null}
          {successMsg ? (
            <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
              {successMsg}
            </div>
          ) : null}

          {/* GLOBAL OMNIBOX INSTANT SEARCH OVERLAY */}
          {omniboxResults ? (
            <div className="p-5 rounded-2xl bg-slate-900 border-2 border-amber-500/50 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-black text-sm text-amber-400">
                  نتائج البحث الشامل في كل المنصة عن: &quot;{globalQuery}&quot;
                </h2>
                <button
                  onClick={() => setGlobalQuery('')}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  إغلاق البحث ✕
                </button>
              </div>
              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="font-bold text-teal-400">
                    العيادات المطابقة ({omniboxResults.clinics.length})
                  </div>
                  {omniboxResults.clinics.map((c: any) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                    >
                      <span>{c.nameAr}</span>
                      <button
                        onClick={() => sendCommand('ENTER_GHOST_MODE', { clinicId: c.id })}
                        className="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                      >
                        دخول العيادة
                      </button>
                    </div>
                  ))}
                  <div className="font-bold text-sky-400 pt-2">
                    الأطباء والمستخدمون ({omniboxResults.users.length})
                  </div>
                  {omniboxResults.users.map((u: any) => (
                    <div
                      key={u.id}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                    >
                      <span>
                        {u.nameAr} ({u.email})
                      </span>
                      <button
                        onClick={() => {
                          setGlobalQuery('');
                          setActiveModule('users');
                        }}
                        className="px-2 py-1 rounded bg-slate-800 text-amber-300 cursor-pointer"
                      >
                        تحكم
                      </button>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <div className="font-bold text-emerald-400">
                    المرضى عبر المنصة ({omniboxResults.patients.length})
                  </div>
                  {omniboxResults.patients.map((pt: any) => (
                    <div
                      key={pt.id}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                    >
                      <span>
                        {pt.fullName} ({pt.fileNumber}) — {pt.clinicNameAr}
                      </span>
                      <button
                        onClick={() => {
                          setGlobalQuery('');
                          setActiveModule('patients_cases');
                        }}
                        className="px-2 py-1 rounded bg-slate-800 text-emerald-300 cursor-pointer"
                      >
                        فحص
                      </button>
                    </div>
                  ))}
                  <div className="font-bold text-amber-300 pt-2">
                    الروشتات ({omniboxResults.prescriptions.length})
                  </div>
                  {omniboxResults.prescriptions.map((rx: any) => (
                    <div
                      key={rx.id}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      {rx.patientName} — {rx.diagnosis} ({rx.qrToken})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 1: EXECUTIVE GOD-VIEW OBSERVATORY
             ================================================================ */}
          {activeModule === 'overview' && obs ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">إجمالي العيادات والمراكز</span>
                  <div className="text-3xl font-black text-white mt-1">{stats.totalClinics}</div>
                  <span className="text-[11px] text-emerald-400">
                    {stats.activeClinics} نشطة/VIP • {stats.trialClinics} تجريبية • {stats.totalBranches} فروع
                  </span>
                </div>
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">الأطباء والموظفون بالمنصة</span>
                  <div className="text-3xl font-black text-sky-400 mt-1">{stats.totalUsers}</div>
                  <span className="text-[11px] text-slate-400">
                    {obs.subAdmins.length} مشرفين مساعدين تحت رقابتك
                  </span>
                </div>
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">المرضى والحلقات العلاجية</span>
                  <div className="text-3xl font-black text-teal-400 mt-1">
                    {stats.totalPatientsAcrossPlatform}
                  </div>
                  <span className="text-[11px] text-teal-300">
                    {stats.totalEpisodesAcrossPlatform} حلقة متابعة • {stats.totalEncountersAcrossPlatform} زيارة
                  </span>
                </div>
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">الإنذارات الطبية الحرجة النشطة</span>
                  <div className="text-3xl font-black text-rose-400 mt-1">
                    {stats.unresolvedRedFlagsAcrossPlatform}
                  </div>
                  <span className="text-[11px] text-rose-300">
                    قراءات منزلية خطرة أو تأخر متابعة
                  </span>
                </div>
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">إيرادات اشتراكات المنصة (SaaS)</span>
                  <div className="text-2xl font-black text-amber-400 mt-1">
                    {Number(stats.approvedRevenueEgp || 0).toLocaleString()} ج.م
                  </div>
                  <span className="text-[11px] text-amber-300">
                    {stats.pendingPaymentApprovals} إيصالات معلقة للاعتماد
                  </span>
                </div>
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">حجم التداول المالي داخل العيادات</span>
                  <div className="text-2xl font-black text-emerald-400 mt-1">
                    {Number(stats.grossClinicsMedicalRevenue || 0).toLocaleString()} ج.م
                  </div>
                  <span className="text-[11px] text-slate-400">
                    عبر {obs.invoices.length} فاتورة طبية مسجلة
                  </span>
                </div>
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">استهلاك الذكاء الاصطناعي الطبي</span>
                  <div className="text-2xl font-black text-indigo-400 mt-1">
                    {stats.totalAiCallsUsed} عملية
                  </div>
                  <span className="text-[11px] text-slate-400">
                    الحالة العامة: {flags.aiCopilotGlobalEnabled ? 'مفعل' : 'موقوف'}
                  </span>
                </div>
                <div className={cardCls}>
                  <span className="text-xs text-slate-400">التحصين السيادي للخزينة</span>
                  <div className="text-lg font-black text-emerald-400 mt-1 flex items-center gap-1.5">
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Zero-Trust MFA</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {obs.vaultSecurity.trustedDevices.length} جهاز موثوق •{' '}
                    {obs.vaultSecurity.remainingRecoveryCodes} أكواد طوارئ
                  </span>
                </div>
              </div>

              {/* Quick Sovereign Clinic Jump & Live Threat Radar */}
              <div className="grid lg:grid-cols-2 gap-5">
                <div className={cardCls}>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-teal-400" />
                      <span>الدخول والتحكم المباشر في العيادات (1-Click Ghost Control)</span>
                    </h3>
                    <button
                      onClick={() => {
                        setActiveModule('clinics');
                        setNewClinicOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-black cursor-pointer"
                    >
                      + إنشاء عيادة جديدة
                    </button>
                  </div>
                  <div className="space-y-2.5 max-h-80 overflow-y-auto">
                    {obs.clinics.map((c: any) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-xs text-white">{c.nameAr}</div>
                          <div className="text-[11px] text-slate-400">
                            {c.planNameAr} • المرضى: {c.patientsCount} • الكشوفات:{' '}
                            {c.encountersCount} • الإيراد: {c.clinicRevenue} {c.currency}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <a
                            href={`/c/${c.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg bg-slate-800 text-slate-300"
                            title="بوابة المريض"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={`/tv/${c.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 rounded-lg bg-slate-800 text-amber-300"
                            title="شاشة الانتظار"
                          >
                            <Tv className="w-3.5 h-3.5" />
                          </a>
                          <button
                            onClick={() => sendCommand('ENTER_GHOST_MODE', { clinicId: c.id })}
                            className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
                          >
                            دخول وتحكم كامل
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={cardCls}>
                  <h3 className="font-bold text-sm text-white mb-3 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    <span>رادار الأحداث الأمنية والعمليات السيادية اللحظي</span>
                  </h3>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {obs.securityEvents.slice(0, 12).map((ev: any) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs flex items-start justify-between gap-2"
                      >
                        <div>
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold mb-1 ${
                              ev.severity === 'critical'
                                ? 'bg-rose-500/20 text-rose-300'
                                : ev.severity === 'warning'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {ev.eventType}
                          </span>
                          <p className="text-slate-200">{ev.details}</p>
                          <span className="text-[11px] text-slate-500">
                            {ev.actor} • IP: {ev.ipAddress}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(ev.createdAt).toLocaleTimeString('ar-EG')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 2: FULL CLINICS & BRANCHES CONTROL
             ================================================================ */}
          {activeModule === 'clinics' && obs ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-black text-base">
                  التحكم الكامل في جميع العيادات والمراكز والفروع ({obs.clinics.length})
                </h2>
                <button
                  onClick={() => setNewClinicOpen((v) => !v)}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إنشاء وتفعيل عيادة جديدة فوراً</span>
                </button>
              </div>

              {newClinicOpen ? (
                <div className="p-5 rounded-2xl bg-slate-900 border-2 border-amber-500/40 space-y-3">
                  <h3 className="font-bold text-sm text-amber-400">
                    تأسيس عيادة جديدة مباشرة بصلاحية Ultra Admin
                  </h3>
                  <div className="grid md:grid-cols-4 gap-2.5">
                    <input
                      placeholder="اسم العيادة بالعربية"
                      value={ncName}
                      onChange={(e) => setNcName(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      placeholder="الرابط المختصر slug (مثال: alnoor-clinic)"
                      value={ncSlug}
                      onChange={(e) =>
                        setNcSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))
                      }
                      className={inputCls}
                    />
                    <select
                      value={ncSpec}
                      onChange={(e) => setNcSpec(e.target.value)}
                      className={inputCls}
                    >
                      {Object.values(obs.specialtiesCatalog || {}).map((sp: any) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.nameAr}
                        </option>
                      ))}
                    </select>
                    <select
                      value={ncStatus}
                      onChange={(e) => setNcStatus(e.target.value)}
                      className={inputCls}
                    >
                      <option value="active">مفعّلة فوراً (Active)</option>
                      <option value="vip_lifetime">اشتراك VIP مدى الحياة</option>
                      <option value="trial">فترة تجريبية</option>
                    </select>
                    <input
                      placeholder="اسم الطبيب المالك"
                      value={ncDocName}
                      onChange={(e) => setNcDocName(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      placeholder="بريد دخول الطبيب"
                      value={ncEmail}
                      onChange={(e) => setNcEmail(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      type="password"
                      placeholder="كلمة المرور للطبيب (8+)"
                      value={ncPass}
                      onChange={(e) => setNcPass(e.target.value)}
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      placeholder="موبايل العيادة"
                      value={ncPhone}
                      onChange={(e) => setNcPhone(e.target.value)}
                      className={inputCls}
                    />
                    <select
                      value={ncPlan}
                      onChange={(e) => setNcPlan(e.target.value)}
                      className={inputCls}
                    >
                      {obs.plans.map((pl: any) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.nameAr}
                        </option>
                      ))}
                    </select>
                    <select
                      value={ncCurr}
                      onChange={(e) => setNcCurr(e.target.value)}
                      className={inputCls}
                    >
                      <option value="EGP">جنيه مصري (EGP)</option>
                      <option value="SAR">ريال سعودي (SAR)</option>
                      <option value="AED">درهم إماراتي (AED)</option>
                      <option value="USD">دولار (USD)</option>
                    </select>
                    <input
                      type="number"
                      placeholder="سعر الكشف"
                      value={ncFee}
                      onChange={(e) => setNcFee(Number(e.target.value))}
                      className={inputCls}
                    />
                    <input
                      placeholder="عنوان الفرع الرئيسي"
                      value={ncAddr}
                      onChange={(e) => setNcAddr(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <button
                    onClick={async () => {
                      const ok = await sendCommand('CREATE_CLINIC_DIRECT', {
                        clinicNameAr: ncName,
                        slug: ncSlug,
                        specialty: ncSpec,
                        subscriptionStatus: ncStatus,
                        doctorNameAr: ncDocName,
                        email: ncEmail,
                        password: ncPass,
                        phone: ncPhone,
                        planId: ncPlan,
                        currency: ncCurr,
                        consultationFee: ncFee,
                        address: ncAddr,
                      });
                      if (ok) {
                        setNewClinicOpen(false);
                        setNcName('');
                        setNcSlug('');
                        setNcEmail('');
                        setNcPass('');
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                  >
                    إنشاء وتفعيل العيادة وحساب الطبيب الآن
                  </button>
                </div>
              ) : null}

              {/* Edit Clinic Modal / Inline Box */}
              {editingClinic ? (
                <div className="p-5 rounded-2xl bg-slate-900 border-2 border-teal-500 space-y-3">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-sm text-teal-300">
                      تعديل بيانات وإعدادات عيادة: {editingClinic.nameAr}
                    </h3>
                    <button
                      onClick={() => setEditingClinic(null)}
                      className="text-xs text-slate-400 cursor-pointer"
                    >
                      إغلاق ✕
                    </button>
                  </div>
                  <div className="grid md:grid-cols-4 gap-2.5">
                    <input
                      value={editingClinic.nameAr}
                      onChange={(e) =>
                        setEditingClinic({ ...editingClinic, nameAr: e.target.value })
                      }
                      placeholder="اسم العيادة"
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      value={editingClinic.slug}
                      onChange={(e) =>
                        setEditingClinic({ ...editingClinic, slug: e.target.value })
                      }
                      placeholder="الرابط المختصر"
                      className={inputCls}
                    />
                    <select
                      value={editingClinic.planId}
                      onChange={(e) =>
                        setEditingClinic({ ...editingClinic, planId: e.target.value })
                      }
                      className={inputCls}
                    >
                      {obs.plans.map((pl: any) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.nameAr}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={editingClinic.consultationFee}
                      onChange={(e) =>
                        setEditingClinic({
                          ...editingClinic,
                          consultationFee: Number(e.target.value),
                        })
                      }
                      placeholder="سعر الكشف"
                      className={inputCls}
                    />
                    <input
                      type="number"
                      value={editingClinic.followupFee}
                      onChange={(e) =>
                        setEditingClinic({
                          ...editingClinic,
                          followupFee: Number(e.target.value),
                        })
                      }
                      placeholder="سعر الاستشارة"
                      className={inputCls}
                    />
                    <input
                      type="number"
                      value={editingClinic.aiCustomQuotaOverride ?? editingClinic.monthlyAiQuota}
                      onChange={(e) =>
                        setEditingClinic({
                          ...editingClinic,
                          aiCustomQuotaOverride: Number(e.target.value),
                        })
                      }
                      placeholder="حصة الذكاء الاصطناعي المخصصة"
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      value={editingClinic.phone}
                      onChange={(e) =>
                        setEditingClinic({ ...editingClinic, phone: e.target.value })
                      }
                      placeholder="هاتف العيادة"
                      className={inputCls}
                    />
                    <select
                      value={editingClinic.bookingMode}
                      onChange={(e) =>
                        setEditingClinic({ ...editingClinic, bookingMode: e.target.value })
                      }
                      className={inputCls}
                    >
                      <option value="hybrid">حجز هجين (مواعيد + رقم دور)</option>
                      <option value="slots">مواعيد محددة بالساعة</option>
                      <option value="queue">أسبقية الحضور فقط</option>
                    </select>
                  </div>
                  <button
                    onClick={async () => {
                      await sendCommand('UPDATE_CLINIC_DETAILS', {
                        clinicId: editingClinic.id,
                        nameAr: editingClinic.nameAr,
                        slug: editingClinic.slug,
                        planId: editingClinic.planId,
                        consultationFee: editingClinic.consultationFee,
                        followupFee: editingClinic.followupFee,
                        aiCustomQuotaOverride: editingClinic.aiCustomQuotaOverride,
                        phone: editingClinic.phone,
                        bookingMode: editingClinic.bookingMode,
                      });
                      setEditingClinic(null);
                    }}
                    className="px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
                  >
                    حفظ التعديلات فوراً
                  </button>
                </div>
              ) : null}

              {/* Clinics List */}
              <div className="space-y-3">
                {obs.clinics.map((c: any) => (
                  <div
                    key={c.id}
                    className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-black text-base text-white">{c.nameAr}</h3>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-500/15 text-teal-300 border border-teal-500/30">
                            {c.effectiveStatus}
                          </span>
                          <span className="text-xs font-mono text-amber-300">/c/{c.slug}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          الباقة: {c.planNameAr} • التخصص: {c.specialty} • الفروع: {c.branchesCount} • الطاقم:{' '}
                          {c.staffCount} • المرضى: {c.patientsCount} • الزيارات: {c.encountersCount} • الروشتات:{' '}
                          {c.prescriptionsCount} • AI: {c.aiUsedThisMonth}/{c.monthlyAiQuota}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => sendCommand('ENTER_GHOST_MODE', { clinicId: c.id })}
                          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
                        >
                          دخول وتحكم مطلق (Ghost)
                        </button>
                        <button
                          onClick={() => setEditingClinic(c)}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل شامل</span>
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', {
                              clinicId: c.id,
                              status: 'active',
                              days: 30,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold cursor-pointer"
                        >
                          +30 يوم
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', {
                              clinicId: c.id,
                              status: 'active',
                              days: 365,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          +سنة
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', {
                              clinicId: c.id,
                              status: 'vip_lifetime',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black cursor-pointer"
                        >
                          VIP مدى الحياة
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', {
                              clinicId: c.id,
                              status: 'grace_readonly',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-slate-800 text-amber-300 text-xs cursor-pointer"
                        >
                          قراءة فقط
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', {
                              clinicId: c.id,
                              status: 'suspended',
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs cursor-pointer"
                        >
                          إيقاف
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`حذف عيادة (${c.nameAr}) نهائياً بكل سجلاتها؟`)) {
                              sendCommand('DELETE_CLINIC', { clinicId: c.id });
                            }
                          }}
                          className="p-2 rounded-xl bg-rose-950 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Global Branches Control */}
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-teal-400">
                  إدارة وإضافة فروع العيادات ({obs.branches.length} فرع مسجل)
                </h3>
                <div className="grid md:grid-cols-4 gap-2 mb-3">
                  <select
                    value={brClinicId}
                    onChange={(e) => setBrClinicId(e.target.value)}
                    className={inputCls}
                  >
                    {obs.clinics.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="اسم الفرع الجديد"
                    value={brName}
                    onChange={(e) => setBrName(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="العنوان التفصيلي"
                    value={brAddr}
                    onChange={(e) => setBrAddr(e.target.value)}
                    className={inputCls}
                  />
                  <div className="flex gap-2">
                    <input
                      dir="ltr"
                      placeholder="هاتف الفرع"
                      value={brPhone}
                      onChange={(e) => setBrPhone(e.target.value)}
                      className={inputCls}
                    />
                    <button
                      onClick={async () => {
                        if (!brName) return;
                        await sendCommand('UPSERT_BRANCH_GLOBAL', {
                          clinicId: brClinicId,
                          nameAr: brName,
                          address: brAddr,
                          phone: brPhone,
                        });
                        setBrName('');
                        setBrAddr('');
                      }}
                      className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      + فرع
                    </button>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-2">
                  {obs.branches.map((b: any) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs flex items-center justify-between"
                    >
                      <div>
                        <strong>{b.nameAr}</strong> —{' '}
                        <span className="text-teal-400">{b.clinicNameAr}</span>
                        <div className="text-slate-400">{b.address}</div>
                      </div>
                      {!b.isMain ? (
                        <button
                          onClick={() =>
                            sendCommand('DELETE_BRANCH_GLOBAL', { branchId: b.id })
                          }
                          className="text-rose-400 text-[11px] cursor-pointer"
                        >
                          حذف
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 3: ALL USERS, DOCTORS, STAFF & PASSWORD RESET
             ================================================================ */}
          {activeModule === 'users' && obs ? (
            <div className="space-y-5">
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-amber-400">
                  إنشاء حساب جديد (طبيب / موظف عيادة / أو مشرف مساعد للمنصة Sub-Admin)
                </h3>
                <div className="grid md:grid-cols-4 gap-2.5">
                  <input
                    placeholder="الاسم الكامل"
                    value={nuName}
                    onChange={(e) => setNuName(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    placeholder="البريد الإلكتروني"
                    value={nuEmail}
                    onChange={(e) => setNuEmail(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    placeholder="رقم الهاتف"
                    value={nuPhone}
                    onChange={(e) => setNuPhone(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    type="password"
                    placeholder="كلمة المرور (8+ أحرف)"
                    value={nuPass}
                    onChange={(e) => setNuPass(e.target.value)}
                    className={inputCls}
                  />
                  <select
                    value={nuType}
                    onChange={(e) => setNuType(e.target.value as any)}
                    className={inputCls}
                  >
                    <option value="CLINIC_STAFF">حساب داخل عيادة (طبيب / طاقم)</option>
                    <option value="SUB_ADMIN">مشرف منصة مساعد مقيد (Sub-Admin)</option>
                  </select>
                  {nuType === 'CLINIC_STAFF' ? (
                    <>
                      <select
                        value={nuClinicId}
                        onChange={(e) => setNuClinicId(e.target.value)}
                        className={inputCls}
                      >
                        {obs.clinics.map((c: any) => (
                          <option key={c.id} value={c.id}>
                            {c.nameAr}
                          </option>
                        ))}
                      </select>
                      <select
                        value={nuClinicRole}
                        onChange={(e) => setNuClinicRole(e.target.value)}
                        className={inputCls}
                      >
                        <option value="owner_doctor">طبيب مالك / مدير العيادة</option>
                        <option value="assistant_doctor">طبيب مساعد / أخصائي</option>
                        <option value="nurse">تمريض وعلامات حيوية</option>
                        <option value="receptionist">سكرتارية واستقبال</option>
                        <option value="accountant">محاسب مالي</option>
                      </select>
                    </>
                  ) : null}
                  <button
                    onClick={async () => {
                      const ok = await sendCommand('CREATE_PLATFORM_OR_CLINIC_USER', {
                        nameAr: nuName,
                        email: nuEmail,
                        phone: nuPhone,
                        password: nuPass,
                        platformRole: nuType === 'SUB_ADMIN' ? 'SUB_ADMIN' : 'USER',
                        clinicId: nuType === 'CLINIC_STAFF' ? nuClinicId : undefined,
                        clinicRole: nuClinicRole,
                      });
                      if (ok) {
                        setNuName('');
                        setNuEmail('');
                        setNuPass('');
                      }
                    }}
                    className="py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    + إنشاء الحساب الآن
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3">
                  سجل جميع المستخدمين والأطباء والمشرفين ({obs.users.length})
                </h3>
                <div className="space-y-2.5">
                  {obs.users.map((u: any) => (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <strong className="text-sm text-white">{u.nameAr}</strong>
                          <span className="font-mono text-slate-400">{u.email}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              u.isActive
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {u.isActive ? 'نشط' : 'موقوف'}
                          </span>
                          {u.platformRole === 'SUB_ADMIN' ? (
                            <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-bold">
                              SUB_ADMIN
                            </span>
                          ) : null}
                        </div>
                        <div className="text-slate-400 mt-1">
                          {u.memberships?.length
                            ? u.memberships
                                .map((m: any) => `${m.clinicNameAr} (${m.role})`)
                                .join(' • ')
                            : 'مشرف منصة عام'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => {
                            const np = prompt(
                              `أدخل كلمة المرور الجديدة للمستخدم (${u.nameAr} - ${u.email}) من 8 أحرف على الأقل:`,
                            );
                            if (np) {
                              sendCommand('RESET_USER_PASSWORD', {
                                userId: u.id,
                                newPassword: np,
                              });
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold cursor-pointer"
                        >
                          تغيير كلمة المرور فوراً
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('UPDATE_USER_ROLE_OR_STATUS', {
                              userId: u.id,
                              isActive: !u.isActive,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-200 cursor-pointer"
                        >
                          {u.isActive ? 'تجميد الحساب' : 'تفعيل الحساب'}
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('NUKE_SESSIONS', { scope: `user:${u.id}` })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                        >
                          طرد الجلسة
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`حذف المستخدم (${u.nameAr}) نهائياً؟`)) {
                              sendCommand('DELETE_USER', { userId: u.id });
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-950 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 4: MASTER PATIENTS, CASES & RED-FLAG ALERTS EXPLORER
             ================================================================ */}
          {activeModule === 'patients_cases' && obs ? (
            <div className="space-y-5">
              {/* Filter by Clinic */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-black text-base">
                  رقابة جميع ملفات المرضى والإنذارات الطبية عبر المنصة
                </h2>
                <select
                  value={clinicFilter}
                  onChange={(e) => setClinicFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                >
                  <option value="ALL">جميع العيادات ({obs.patients.length} مريض)</option>
                  {obs.clinics.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Active Red-Flag Alerts Across All Clinics */}
              <div className={cardCls}>
                <h3 className="font-bold text-sm text-rose-400 mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>
                    الإنذارات الطبية الحرجة عبر كل العيادات (
                    {obs.alerts.filter((a: any) => !a.isResolved).length} نشطة)
                  </span>
                </h3>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {obs.alerts
                    .filter(
                      (a: any) =>
                        !a.isResolved &&
                        (clinicFilter === 'ALL' || a.clinicId === clinicFilter),
                    )
                    .map((alt: any) => (
                      <div
                        key={alt.id}
                        className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">{alt.patientName}</span>{' '}
                          <span className="text-teal-300">({alt.clinicNameAr})</span>
                          <div className="text-rose-300 font-semibold">{alt.title}</div>
                          <div className="text-slate-400 text-[11px]">{alt.description}</div>
                        </div>
                        <button
                          onClick={() =>
                            sendCommand('RESOLVE_ALERT_GLOBAL', { alertId: alt.id })
                          }
                          className="px-3 py-1 rounded-lg bg-slate-800 text-emerald-300 font-bold cursor-pointer"
                        >
                          إغلاق الإنذار
                        </button>
                      </div>
                    ))}
                </div>
              </div>

              {/* Master Patients Table */}
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3">ملفات المرضى وأكواد البوابة (PIN)</h3>
                <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                  {obs.patients
                    .filter(
                      (pt: any) => clinicFilter === 'ALL' || pt.clinicId === clinicFilter,
                    )
                    .map((pt: any) => (
                      <div
                        key={pt.id}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <strong className="text-sm text-white">{pt.fullName}</strong>
                            <span className="font-mono text-teal-400">{pt.fileNumber}</span>
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300">
                              {pt.clinicNameAr}
                            </span>
                          </div>
                          <div className="text-slate-400 mt-1">
                            هاتف: <span dir="ltr">{pt.phone}</span> • كود البوابة PIN:{' '}
                            <strong className="text-amber-300 font-mono">{pt.portalPinCode}</strong>{' '}
                            • حلقات نشطة: {pt.episodesCount} • زيارات: {pt.encountersCount} • حساسية:{' '}
                            <span className="text-rose-300">
                              {pt.allergies.join('، ') || 'لا يوجد'}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => {
                              const nextPin = prompt(
                                `كود بوابة المريض الجديد (PIN) للمريض ${pt.fullName}:`,
                                pt.portalPinCode,
                              );
                              if (nextPin) {
                                sendCommand('UPDATE_PATIENT_GLOBAL', {
                                  patientId: pt.id,
                                  portalPinCode: nextPin,
                                });
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-amber-300 font-bold cursor-pointer"
                          >
                            تعديل PIN
                          </button>
                          <button
                            onClick={() => {
                              const nextPhone = prompt('تعديل رقم الهاتف:', pt.phone);
                              const nextName = prompt('تعديل اسم المريض:', pt.fullName);
                              if (nextPhone && nextName) {
                                sendCommand('UPDATE_PATIENT_GLOBAL', {
                                  patientId: pt.id,
                                  phone: nextPhone,
                                  fullName: nextName,
                                });
                              }
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-200 cursor-pointer"
                          >
                            تعديل البيانات
                          </button>
                          <button
                            onClick={() =>
                              sendCommand('ENTER_GHOST_MODE', { clinicId: pt.clinicId })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-teal-600 text-white font-bold cursor-pointer"
                          >
                            فتح ملفه بالعيادة
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`حذف ملف المريض (${pt.fullName}) نهائياً؟`)) {
                                sendCommand('DELETE_PATIENT_GLOBAL', { patientId: pt.id });
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-950 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 5: LIVE QUEUES, ENCOUNTERS & PRESCRIPTIONS CONTROL
             ================================================================ */}
          {activeModule === 'clinical_queues' && obs ? (
            <div className="space-y-5">
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-teal-400">
                  التحكم المركزي في الطوابير والمواعيد عبر كل العيادات ({obs.appointments.length})
                </h3>
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {obs.appointments.map((ap: any) => (
                    <div
                      key={ap.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="px-2 py-0.5 rounded bg-teal-600 text-white font-black ml-2">
                          #{ap.queueNumber}
                        </span>
                        <strong className="text-white">{ap.patientName}</strong> —{' '}
                        <span className="text-amber-300">{ap.clinicNameAr}</span> ({ap.date} •{' '}
                        {ap.visitType})
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={ap.status}
                          onChange={(e) =>
                            sendCommand('UPDATE_APPOINTMENT_GLOBAL', {
                              appointmentId: ap.id,
                              status: e.target.value,
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                        >
                          <option value="waiting">بالانتظار (waiting)</option>
                          <option value="vitals_room">غرفة التمريض (vitals_room)</option>
                          <option value="with_doctor">مع الطبيب الآن (with_doctor)</option>
                          <option value="completed">تم الكشف (completed)</option>
                          <option value="cancelled">ملغي (cancelled)</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-amber-400">
                  سجل جميع الروشتات الإلكترونية الصادرة عبر المنصة ({obs.prescriptions.length})
                </h3>
                <div className="space-y-2.5 max-h-96 overflow-y-auto">
                  {obs.prescriptions.map((rx: any) => (
                    <div
                      key={rx.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-white">
                          المريض: {rx.patientName} • الطبيب: {rx.doctorName} ({rx.clinicNameAr})
                        </div>
                        <div className="text-teal-300 mt-0.5" dir="ltr">
                          Dx: {rx.diagnosis} | QR: {rx.qrToken}
                        </div>
                        <div className="text-slate-400 mt-0.5" dir="ltr">
                          الأدوية: {(rx.items || []).map((i: any) => i.tradeName).join(' • ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={`/c/${rx.clinicSlug}?qr=${encodeURIComponent(rx.qrToken)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-teal-300"
                        >
                          معاينة QR
                        </a>
                        <button
                          onClick={() =>
                            sendCommand('DELETE_ENCOUNTER_OR_RX', { prescriptionId: rx.id })
                          }
                          className="p-1.5 rounded-lg bg-rose-950 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 6: MASTER TREASURY (SAAS SUBSCRIPTIONS + CLINIC CASHBOXES)
             ================================================================ */}
          {activeModule === 'treasury' && obs ? (
            <div className="space-y-5">
              {/* Manual Subscription Activation */}
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-amber-400">
                  تسجيل دفعة اشتراك يدوية وتفعيل العيادة فوراً
                </h3>
                <div className="grid md:grid-cols-5 gap-2.5">
                  <select
                    value={mpClinicId}
                    onChange={(e) => setMpClinicId(e.target.value)}
                    className={inputCls}
                  >
                    {obs.clinics.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={mpAmount}
                    onChange={(e) => setMpAmount(Number(e.target.value))}
                    placeholder="المبلغ المحصل"
                    className={inputCls}
                  />
                  <input
                    type="number"
                    value={mpDays}
                    onChange={(e) => setMpDays(Number(e.target.value))}
                    placeholder="مدة التفعيل بالأيام (30/365)"
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    value={mpRef}
                    onChange={(e) => setMpRef(e.target.value)}
                    placeholder="رقم المرجع / الإيصال"
                    className={inputCls}
                  />
                  <button
                    onClick={() =>
                      sendCommand('RECORD_MANUAL_SUBSCRIPTION_PAYMENT', {
                        clinicId: mpClinicId,
                        amount: mpAmount,
                        days: mpDays,
                        referenceNumber: mpRef,
                      })
                    }
                    className="py-2 rounded-xl bg-emerald-600 text-white font-black text-xs cursor-pointer"
                  >
                    تسجيل وتفعيل الاشتراك
                  </button>
                </div>
              </div>

              {/* SaaS Subscription Payments Queue */}
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3">
                  طلبات وإيصالات اشتراكات المنصة ({obs.subscriptionPayments.length})
                </h3>
                <div className="space-y-2">
                  {obs.subscriptionPayments.map((pay: any) => (
                    <div
                      key={pay.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <strong className="text-white">{pay.clinicName}</strong> — {pay.amount}{' '}
                        {pay.currency} عبر ({pay.method}) • المرجع:{' '}
                        <span className="text-amber-300 font-mono">{pay.referenceNumber}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded font-bold ${
                            pay.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : pay.status === 'rejected'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {pay.status}
                        </span>
                        {pay.status === 'pending' ? (
                          <>
                            <button
                              onClick={() =>
                                sendCommand('REVIEW_PAYMENT', {
                                  paymentId: pay.id,
                                  decision: 'approved',
                                })
                              }
                              className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                            >
                              اعتماد وتفعيل
                            </button>
                            <button
                              onClick={() =>
                                sendCommand('REVIEW_PAYMENT', {
                                  paymentId: pay.id,
                                  decision: 'rejected',
                                })
                              }
                              className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                            >
                              رفض
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Clinics Shifts & Medical Invoices Oversight */}
              <div className="grid lg:grid-cols-2 gap-5">
                <div className={cardCls}>
                  <h3 className="font-bold text-sm mb-3 text-teal-400">
                    رقابة خزائن وورديات العيادات ({obs.shifts.length})
                  </h3>
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {obs.shifts.map((sh: any) => (
                      <div
                        key={sh.id}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <strong>{sh.clinicNameAr}</strong> — {sh.openedByUserName}
                          <div className="text-slate-400">
                            كاش: {sh.cashTotal} | إنستاباي: {sh.instapayTotal} | فيزا:{' '}
                            {sh.cardTotal} | مصروفات: {sh.expensesTotal}
                          </div>
                        </div>
                        {sh.status === 'open' ? (
                          <button
                            onClick={() =>
                              sendCommand('FORCE_CLOSE_SHIFT_GLOBAL', { shiftId: sh.id })
                            }
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-bold cursor-pointer"
                          >
                            إغلاق الوردية إدارياً
                          </button>
                        ) : (
                          <span className="text-slate-500">مغلقة</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className={cardCls}>
                  <h3 className="font-bold text-sm mb-3 text-sky-400">
                    رقابة الفواتير الطبية بالعيادات ({obs.invoices.length})
                  </h3>
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {obs.invoices.map((iv: any) => (
                      <div
                        key={iv.id}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <strong>{iv.patientName}</strong> ({iv.clinicNameAr})
                          <div className="text-slate-400">
                            {iv.serviceTitle} — المدفوع: {iv.paidAmount} {iv.currency} (
                            {iv.paymentMethod})
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            sendCommand('DELETE_INVOICE_GLOBAL', { invoiceId: iv.id })
                          }
                          className="p-1.5 rounded bg-rose-950 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 7: SAAS PLANS, QUOTAS & PROMO ENGINE
             ================================================================ */}
          {activeModule === 'plans_promos' && obs ? (
            <div className="space-y-5">
              <div className="grid md:grid-cols-3 gap-4">
                {obs.plans.map((pl: any) => (
                  <div key={pl.id} className={cardCls}>
                    <h3 className="font-bold text-white">{pl.nameAr}</h3>
                    <div className="text-2xl font-black text-amber-400 my-2">
                      {pl.priceMonthlyEgp} ج.م{' '}
                      <span className="text-xs text-slate-400">({pl.priceMonthlyUsd} USD)</span>
                    </div>
                    <ul className="text-xs text-slate-300 space-y-1 mb-3">
                      <li>• الحد الأقصى للفروع: {pl.maxBranches}</li>
                      <li>• الحد الأقصى للأطباء: {pl.maxDoctors}</li>
                      <li>• حصة الذكاء الاصطناعي: {pl.monthlyAiQuota} شهرياً</li>
                    </ul>
                    <button
                      onClick={() => {
                        const nextPrice = prompt('السعر بالجنيه:', String(pl.priceMonthlyEgp));
                        const nextBranches = prompt('أقصى عدد فروع:', String(pl.maxBranches));
                        const nextDocs = prompt('أقصى عدد أطباء:', String(pl.maxDoctors));
                        const nextAi = prompt('حصة الـ AI شهرياً:', String(pl.monthlyAiQuota));
                        if (nextPrice && nextBranches && nextDocs && nextAi) {
                          sendCommand('UPDATE_PLAN', {
                            id: pl.id,
                            priceMonthlyEgp: Number(nextPrice),
                            maxBranches: Number(nextBranches),
                            maxDoctors: Number(nextDocs),
                            monthlyAiQuota: Number(nextAi),
                          });
                        }
                      }}
                      className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
                    >
                      تعديل حدود وتسعير الباقة
                    </button>
                  </div>
                ))}
              </div>

              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-amber-400">إنشاء باقة اشتراك جديدة</h3>
                <div className="grid md:grid-cols-6 gap-2">
                  <input
                    placeholder="اسم الباقة"
                    value={npNameAr}
                    onChange={(e) => setNpNameAr(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    placeholder="السعر ج.م"
                    value={npPriceEgp}
                    onChange={(e) => setNpPriceEgp(Number(e.target.value))}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    placeholder="السعر USD"
                    value={npPriceUsd}
                    onChange={(e) => setNpPriceUsd(Number(e.target.value))}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    placeholder="عدد الفروع"
                    value={npBranches}
                    onChange={(e) => setNpBranches(Number(e.target.value))}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    placeholder="حصة AI"
                    value={npAiQuota}
                    onChange={(e) => setNpAiQuota(Number(e.target.value))}
                    className={inputCls}
                  />
                  <button
                    onClick={() => {
                      if (!npNameAr) return;
                      sendCommand('UPDATE_PLAN', {
                        id: 'NEW',
                        nameAr: npNameAr,
                        priceMonthlyEgp: npPriceEgp,
                        priceMonthlyUsd: npPriceUsd,
                        maxBranches: npBranches,
                        maxDoctors: npDoctors,
                        monthlyAiQuota: npAiQuota,
                      });
                      setNpNameAr('');
                    }}
                    className="py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    + إضافة الباقة
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3">أكواد الخصم الترويجية</h3>
                <div className="flex flex-wrap gap-2 mb-3">
                  {obs.promoCodes.map((pc: any) => (
                    <span
                      key={pc.code}
                      className="px-3 py-1.5 rounded-xl bg-slate-950 border border-amber-500/30 text-xs font-mono text-amber-300 flex items-center gap-2"
                    >
                      <span>
                        {pc.code} (-{pc.discountPercent}%)
                      </span>
                      <button
                        onClick={() => sendCommand('DELETE_PROMO_CODE', { code: pc.code })}
                        className="text-rose-400 cursor-pointer"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2 max-w-md">
                  <input
                    dir="ltr"
                    placeholder="VIP50"
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    value={promoDiscountInput}
                    onChange={(e) => setPromoDiscountInput(Number(e.target.value))}
                    className="w-24 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  />
                  <button
                    onClick={() => {
                      sendCommand('ADD_PROMO_CODE', {
                        code: promoCodeInput,
                        discountPercent: promoDiscountInput,
                      });
                      setPromoCodeInput('');
                    }}
                    className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    + إضافة كود
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 8: MASTER GLOBAL DRUG CATALOG MANAGER
             ================================================================ */}
          {activeModule === 'drugs_catalog' && obs ? (
            <div className="space-y-5">
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-teal-400">
                  إضافة دواء جديد للدليل الدوائي المركزي للمنصة (يظهر فوراً لكل الأطباء مع فحص الأمان)
                </h3>
                <div className="grid md:grid-cols-3 gap-2.5 mb-3">
                  <input
                    dir="ltr"
                    placeholder="Trade Name (e.g. Cidophage 850mg Tab)"
                    value={drgTrade}
                    onChange={(e) => setDrgTrade(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    placeholder="Active Ingredient (e.g. Metformin)"
                    value={drgActive}
                    onChange={(e) => setDrgActive(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    placeholder="Form (Tablet / Syrup / Amp)"
                    value={drgForm}
                    onChange={(e) => setDrgForm(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="الجرعة العربية الافتراضية"
                    value={drgDose}
                    onChange={(e) => setDrgDose(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    placeholder="مجموعة الحساسية (penicillin / nsaid / فارغ)"
                    value={drgAllergy}
                    onChange={(e) => setDrgAllergy(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    dir="ltr"
                    placeholder="التصنيف الدوائي (Antibiotic / Cardiac...)"
                    value={drgCat}
                    onChange={(e) => setDrgCat(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-4 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={drgPregUnsafe}
                        onChange={(e) => setDrgPregUnsafe(e.target.checked)}
                      />
                      <span className="text-rose-300">ممنوع أثناء الحمل (تحذير تلقائي)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={drgRenalCaution}
                        onChange={(e) => setDrgRenalCaution(e.target.checked)}
                      />
                      <span className="text-amber-300">احتياط مرضى الكلى</span>
                    </label>
                  </div>
                  <button
                    onClick={async () => {
                      const ok = await sendCommand('ADD_GLOBAL_DRUG', {
                        tradeName: drgTrade,
                        activeIngredient: drgActive,
                        form: drgForm,
                        category: drgCat,
                        defaultDosageAr: drgDose,
                        allergyGroup: drgAllergy,
                        pregnancyUnsafe: drgPregUnsafe,
                        renalCaution: drgRenalCaution,
                      });
                      if (ok) {
                        setDrgTrade('');
                        setDrgActive('');
                      }
                    }}
                    className="px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
                  >
                    + نشر الدواء في الدليل المركزي
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3">
                  الأدوية المعتمدة حالياً في المنصة ({obs.allDrugs.length} دواء)
                </h3>
                <div className="grid md:grid-cols-2 gap-2 max-h-96 overflow-y-auto text-xs">
                  {obs.allDrugs.map((d: any) => {
                    const isCustom = String(d.id).startsWith('drg_custom');
                    return (
                      <div
                        key={d.id}
                        className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-bold text-white" dir="ltr">
                            {d.tradeName}{' '}
                            <span className="text-teal-400 font-normal">
                              ({d.activeIngredient})
                            </span>
                          </div>
                          <div className="text-slate-400 mt-0.5">{d.defaultDosageAr}</div>
                        </div>
                        {isCustom ? (
                          <button
                            onClick={() =>
                              sendCommand('DELETE_GLOBAL_DRUG', { drugId: d.id })
                            }
                            className="text-rose-400 text-[11px] cursor-pointer"
                          >
                            حذف
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-500">أساسي</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 9: GLOBAL BROADCASTS & SYSTEM ANNOUNCEMENTS
             ================================================================ */}
          {activeModule === 'announcements' && obs ? (
            <div className="space-y-5">
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3 text-amber-400">
                  بث تعميم أو إشعار إداري فوري أعلى شاشات الأطباء والعيادات
                </h3>
                <div className="grid md:grid-cols-3 gap-2.5 mb-3">
                  <input
                    placeholder="عنوان التعميم (مثال: تحديث جديد في قارئ التحاليل)"
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    className={inputCls}
                  />
                  <select
                    value={annLevel}
                    onChange={(e) => setAnnLevel(e.target.value as any)}
                    className={inputCls}
                  >
                    <option value="info">إشعار معلوماتي (أخضر)</option>
                    <option value="promo">عرض ترويجي / ميزة جديدة (بنفسجي)</option>
                    <option value="warning">تنبيه إداري هام (أحمر)</option>
                  </select>
                  <select
                    value={annTargetClinic}
                    onChange={(e) => setAnnTargetClinic(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">بث عام لجميع العيادات في المنصة</option>
                    {obs.clinics.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        توجيه خاص لـ: {c.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="نص الرسالة التي ستظهر أعلى شاشة الطبيب..."
                    value={annMsg}
                    onChange={(e) => setAnnMsg(e.target.value)}
                    className={inputCls}
                  />
                  <button
                    onClick={async () => {
                      const ok = await sendCommand('CREATE_ANNOUNCEMENT', {
                        title: annTitle,
                        message: annMsg,
                        level: annLevel,
                        targetClinicId: annTargetClinic || undefined,
                      });
                      if (ok) {
                        setAnnTitle('');
                        setAnnMsg('');
                      }
                    }}
                    className="px-5 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs whitespace-nowrap cursor-pointer"
                  >
                    نشر التعميم فوراً
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-3">التعاميم المنشورة ({obs.announcements.length})</h3>
                <div className="space-y-2 text-xs">
                  {obs.announcements.map((a: any) => (
                    <div
                      key={a.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <strong>{a.title}</strong>: {a.message}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            sendCommand('TOGGLE_ANNOUNCEMENT', { announcementId: a.id })
                          }
                          className="px-2.5 py-1 rounded bg-slate-800 text-amber-300 cursor-pointer"
                        >
                          {a.active ? 'إخفاء مؤقت' : 'إظهار'}
                        </button>
                        <button
                          onClick={() =>
                            sendCommand('DELETE_ANNOUNCEMENT', { announcementId: a.id })
                          }
                          className="px-2.5 py-1 rounded bg-rose-950 text-rose-400 cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 10: AI GOVERNANCE & CENTRAL CLOUD API KEYS
             ================================================================ */}
          {activeModule === 'ai_cloud' && obs ? (
            <div className="space-y-5">
              <div className={cardCls}>
                <h3 className="font-bold text-sm mb-2 text-indigo-400">
                  مفتاح Google Gemini AI المركزي المشفر للمنصة
                </h3>
                <p className="text-xs text-slate-400 mb-3">
                  الحالة الحالية:{' '}
                  <strong className="text-emerald-400">
                    {flags.hasPlatformGeminiKey
                      ? 'مُفعّل ومُشفّر بـ AES-256-GCM'
                      : 'يعمل بالمحرك السريري المحلي (أضف مفتاح Gemini المجاني لتفعيل الرؤية البصرية المتقدمة)'}
                  </strong>
                </p>
                <div className="flex gap-2 max-w-xl">
                  <input
                    dir="ltr"
                    type="password"
                    value={platformGeminiKey}
                    onChange={(e) => setPlatformGeminiKey(e.target.value)}
                    placeholder="AIzaSy... (يُشفّر داخل خزينة Ultra Admin)"
                    className={inputCls}
                  />
                  <button
                    onClick={async () => {
                      await sendCommand('SET_PLATFORM_GEMINI_KEY', {
                        geminiKey: platformGeminiKey,
                      });
                      setPlatformGeminiKey('');
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    تشفير وحفظ المفتاح
                  </button>
                </div>
              </div>

              <div className={cardCls}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm">مراقبة وتصفير حصص الذكاء الاصطناعي للعيادات</h3>
                  <button
                    onClick={() =>
                      sendCommand('RESET_CLINIC_AI_USAGE', { clinicId: 'ALL' })
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    تصفير عداد الشهر لكل العيادات
                  </button>
                </div>
                <div className="space-y-2 text-xs">
                  {obs.clinics.map((c: any) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <strong>{c.nameAr}</strong> — استهلك {c.aiUsedThisMonth} من أصل{' '}
                        {c.monthlyAiQuota} عملية
                        {c.geminiByokConfigured ? ' (يربط مفتاح BYOK خاص به)' : ''}
                      </div>
                      <button
                        onClick={() =>
                          sendCommand('RESET_CLINIC_AI_USAGE', { clinicId: c.id })
                        }
                        className="px-3 py-1 rounded-lg bg-slate-800 text-teal-300 cursor-pointer"
                      >
                        تصفير العداد
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 11: KILL-SWITCHES, RAW DB INSPECTOR & MASTER BACKUP
             ================================================================ */}
          {activeModule === 'killswitches_db' && obs ? (
            <div className="grid lg:grid-cols-2 gap-5">
              <div className={`${cardCls} space-y-3`}>
                <h3 className="font-bold text-sm text-amber-400 flex items-center gap-2">
                  <Power className="w-4 h-4" />
                  <span>مفاتيح التحكم والطوارئ الشاملة (Global Kill-Switches)</span>
                </h3>
                {[
                  { key: 'registrationsOpen', label: 'فتح باب تسجيل العيادات الجديدة' },
                  { key: 'aiCopilotGlobalEnabled', label: 'تفعيل الذكاء الاصطناعي الطبي عبر المنصة' },
                  { key: 'patientPortalGlobalEnabled', label: 'تفعيل بوابات المرضى والحجز الأونلاين' },
                  { key: 'telemedicineGlobalEnabled', label: 'تفعيل غرف الفيديو والاستشارات عن بعد' },
                  { key: 'maintenanceMode', label: 'وضع الصيانة الشامل (إغلاق مؤقت للزوار)' },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer text-xs"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(flags[item.key])}
                      onChange={(e) =>
                        sendCommand('UPDATE_GLOBAL_FLAGS', { [item.key]: e.target.checked })
                      }
                      className="w-4 h-4 accent-amber-500"
                    />
                  </label>
                ))}

                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <span className="text-xs font-bold text-slate-300">
                    هوية المنصة وحسابات التحصيل الرسمية
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      defaultValue={flags.platformBrandNameAr}
                      onBlur={(e) =>
                        sendCommand('UPDATE_GLOBAL_FLAGS', {
                          platformBrandNameAr: e.target.value,
                        })
                      }
                      placeholder="اسم المنصة بالعربية"
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      defaultValue={flags.instapayHandle}
                      onBlur={(e) =>
                        sendCommand('UPDATE_GLOBAL_FLAGS', { instapayHandle: e.target.value })
                      }
                      placeholder="InstaPay IPA"
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      defaultValue={flags.vodafoneCashNumber}
                      onBlur={(e) =>
                        sendCommand('UPDATE_GLOBAL_FLAGS', {
                          vodafoneCashNumber: e.target.value,
                        })
                      }
                      placeholder="Vodafone Cash"
                      className={inputCls}
                    />
                  </div>
                </div>

                <button
                  onClick={() => sendCommand('NUKE_SESSIONS', { scope: 'GLOBAL' })}
                  className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer mt-2"
                >
                  سلاح الطوارئ: طرد وإبطال جميع جلسات المنصة فوراً (Global Session Nuke)
                </button>
              </div>

              <div className={`${cardCls} space-y-4`}>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-teal-400 flex items-center gap-2">
                    <Database className="w-4 h-4" />
                    <span>فاحص جداول قاعدة البيانات (TiDB Schema &amp; Live Rows)</span>
                  </h3>
                  <a
                    href={`/api/ultra/${gateKey}/command?downloadBackup=1`}
                    className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل قاعدة البيانات JSON</span>
                  </a>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(obs.dbTablesStats || []).map((t: any) => (
                    <div
                      key={t.table}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between font-mono"
                    >
                      <span className="text-slate-300">{t.table}</span>
                      <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 font-bold">
                        {t.rows}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* ================================================================
              MODULE 12: ZERO-TRUST SECURITY VAULT & MASTER AUDIT TRAIL
             ================================================================ */}
          {activeModule === 'security_audit' && obs ? (
            <div className="space-y-5">
              <div className="grid lg:grid-cols-2 gap-5">
                <div className={`${cardCls} space-y-4`}>
                  <h3 className="font-bold text-sm text-emerald-400 flex items-center gap-2">
                    <Lock className="w-4 h-4" />
                    <span>إدارة مفاتيح وأمان حسابك السيادي (Ultra Admin Self-Defense)</span>
                  </h3>

                  {/* Change Sovereign Password */}
                  <div className="space-y-2 pb-3 border-b border-slate-800">
                    <span className="text-xs text-slate-400 block">
                      تدوير كلمة المرور السيادية (يتطلب ختم Step-Up MFA):
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        dir="ltr"
                        type="password"
                        placeholder="كلمة المرور الحالية"
                        value={curUltraPass}
                        onChange={(e) => setCurUltraPass(e.target.value)}
                        className={inputCls}
                      />
                      <input
                        dir="ltr"
                        type="password"
                        placeholder="الجديدة (10+ أحرف)"
                        value={newUltraPass}
                        onChange={(e) => setNewUltraPass(e.target.value)}
                        className={inputCls}
                      />
                    </div>
                    <button
                      onClick={async () => {
                        const ok = await sendCommand('CHANGE_ULTRA_PASSWORD', {
                          currentPassword: curUltraPass,
                          newPassword: newUltraPass,
                        });
                        if (ok) {
                          setCurUltraPass('');
                          setNewUltraPass('');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      تحديث كلمة المرور السيادية
                    </button>
                  </div>

                  {/* IP Allowlist */}
                  <div className="space-y-2 pb-3 border-b border-slate-800">
                    <span className="text-xs text-slate-400 block">
                      القائمة البيضاء لعناوين IP (اتركها فارغة للسماح من أي مكان بشرط TOTP):
                    </span>
                    <div className="flex gap-2">
                      <input
                        dir="ltr"
                        value={ipsInput}
                        onChange={(e) => setIpsInput(e.target.value)}
                        placeholder="197.45.x.x, 41.33.x.x"
                        className={inputCls}
                      />
                      <button
                        onClick={() =>
                          sendCommand('UPDATE_ALLOWED_IPS', { ipsCsv: ipsInput })
                        }
                        className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        حفظ الـ IP
                      </button>
                    </div>
                  </div>

                  {/* Trusted Devices & Recovery Codes */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span>
                        أكواد الطوارئ الصالحة المتبقية:{' '}
                        <strong>{obs.vaultSecurity.remainingRecoveryCodes}</strong>
                      </span>
                      <button
                        onClick={() => sendCommand('REGENERATE_RECOVERY_CODES')}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black cursor-pointer"
                      >
                        توليد 8 أكواد طوارئ جديدة
                      </button>
                    </div>
                    {obs.vaultSecurity.trustedDevices.map((dev: any) => (
                      <div
                        key={dev.id}
                        className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold">{dev.label}</div>
                          <div className="text-slate-500 font-mono text-[11px]">
                            IP: {dev.ipAddress} • FP: {dev.fingerprintHash.slice(0, 12)}
                          </div>
                        </div>
                        <button
                          onClick={() =>
                            sendCommand('REVOKE_TRUSTED_DEVICE', { deviceId: dev.id })
                          }
                          className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-300 cursor-pointer"
                        >
                          سحب الثقة
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Master Audit Trail Explorer */}
                <div className={`${cardCls} space-y-3`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Eye className="w-4 h-4 text-amber-400" />
                      <span>سجل التدقيق الشامل (Master Audit Log)</span>
                    </h3>
                    <input
                      value={auditSearch}
                      onChange={(e) => setAuditSearch(e.target.value)}
                      placeholder="فلترة السجل..."
                      className="w-44 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                    />
                  </div>
                  <div className="space-y-2 max-h-[430px] overflow-y-auto text-xs">
                    {obs.auditLogs
                      .filter((l: any) => {
                        const q = auditSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          l.action.toLowerCase().includes(q) ||
                          l.actorName.toLowerCase().includes(q) ||
                          l.details.toLowerCase().includes(q)
                        );
                      })
                      .map((log: any) => (
                        <div
                          key={log.id}
                          className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-[10px]">
                              {log.action}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {new Date(log.createdAt).toLocaleString('ar-EG')}
                            </span>
                          </div>
                          <div className="font-semibold text-white">
                            {log.actorName}{' '}
                            <span className="text-slate-400 font-normal">({log.actorRole})</span>
                          </div>
                          <p className="text-slate-300 text-[11px]">{log.details}</p>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      {/* STEP-UP MFA VERIFICATION MODAL */}
      {stepUpModalOpen ? (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border-2 border-amber-500/50 rounded-2xl p-6 space-y-4">
            <h3 className="font-black text-amber-300 flex items-center gap-2 text-sm">
              <KeyRound className="w-5 h-5" />
              <span>ختم التأكيد السيادي الثانوي (Step-Up MFA)</span>
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              أدخل الرمز المكون من 6 أرقام من تطبيق المصادقة لفتح العمليات الحساسة (الحذف النهائي، قطع الجلسات، أو تعديل المفاتيح السرية) لمدة 5 دقائق:
            </p>
            <form onSubmit={handleVerifyStepUp} className="space-y-3">
              <input
                required
                dir="ltr"
                value={stepUpCode}
                onChange={(e) => setStepUpCode(e.target.value)}
                placeholder="123456"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-amber-500/50 text-center text-lg font-mono tracking-widest text-amber-300"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer"
                >
                  تأكيد الختم
                </button>
                <button
                  type="button"
                  onClick={() => setStepUpModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
