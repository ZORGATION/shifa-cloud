'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  ClipboardList,
  CreditCard,
  Database,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  HeartPulse,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Megaphone,
  Moon,
  Pill,
  Plus,
  Power,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Tv,
  Users,
} from 'lucide-react';
import { useAppUi } from '@/components/providers';
import {
  Button,
  Callout,
  Card,
  DialogModal,
  Field,
  Input,
  Select,
  SidebarItem,
  SidebarNav,
  StatusDot,
  Wordmark,
} from '@/components/ui';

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

type AdminDialogState =
  | null
  | { kind: 'reset_password'; userId: string; userName: string; userEmail: string }
  | { kind: 'edit_patient'; patientId: string; fullName: string; phone: string; pin: string }
  | {
      kind: 'edit_plan';
      planId: string;
      nameAr: string;
      priceMonthlyEgp: number;
      maxBranches: number;
      maxDoctors: number;
      monthlyAiQuota: number;
    }
  | {
      kind: 'confirm_action';
      title: string;
      description: string;
      confirmLabel: string;
      action: string;
      payload: Record<string, unknown>;
    };

export default function VaultClient({ gateKey }: { gateKey: string }) {
  const { theme, toggleTheme } = useAppUi();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<VaultStatusResponse | null>(null);
  const [obs, setObs] = useState<any>(null);
  const [activeModule, setActiveModule] = useState<SupremeModule>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [clinicFilter, setClinicFilter] = useState<string>('ALL');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [generatedRecoveryCodes, setGeneratedRecoveryCodes] = useState<string[] | null>(null);

  const [bootToken, setBootToken] = useState('');
  const [bootUsername, setBootUsername] = useState('ultraadmin');
  const [bootEmail, setBootEmail] = useState('');
  const [bootDisplayName, setBootDisplayName] = useState('المالك السيادي للمنصة (Ultra Admin)');
  const [bootPassword, setBootPassword] = useState('');
  const [bootTotpCode, setBootTotpCode] = useState('');

  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginMfa, setLoginMfa] = useState('');

  const [stepUpModalOpen, setStepUpModalOpen] = useState(false);
  const [stepUpCode, setStepUpCode] = useState('');

  const [adminDialog, setAdminDialog] = useState<AdminDialogState>(null);
  const [dlgPass, setDlgPass] = useState('');
  const [dlgPatName, setDlgPatName] = useState('');
  const [dlgPatPhone, setDlgPatPhone] = useState('');
  const [dlgPatPin, setDlgPatPin] = useState('');
  const [dlgPlanPrice, setDlgPlanPrice] = useState(0);
  const [dlgPlanBranches, setDlgPlanBranches] = useState(1);
  const [dlgPlanDoctors, setDlgPlanDoctors] = useState(1);
  const [dlgPlanAi, setDlgPlanAi] = useState(100);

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

  const [brClinicId, setBrClinicId] = useState('');
  const [brName, setBrName] = useState('');
  const [brAddr, setBrAddr] = useState('');
  const [brPhone, setBrPhone] = useState('');

  const [nuName, setNuName] = useState('');
  const [nuEmail, setNuEmail] = useState('');
  const [nuPhone, setNuPhone] = useState('');
  const [nuPass, setNuPass] = useState('');
  const [nuType, setNuType] = useState<'CLINIC_STAFF' | 'SUB_ADMIN'>('CLINIC_STAFF');
  const [nuClinicId, setNuClinicId] = useState('');
  const [nuClinicRole, setNuClinicRole] = useState('owner_doctor');

  const [mpClinicId, setMpClinicId] = useState('');
  const [mpAmount, setMpAmount] = useState(850);
  const [mpDays, setMpDays] = useState(30);
  const [mpRef, setMpRef] = useState('');

  const [npNameAr, setNpNameAr] = useState('');
  const [npPriceEgp, setNpPriceEgp] = useState(1200);
  const [npPriceUsd, setNpPriceUsd] = useState(39);
  const [npBranches, setNpBranches] = useState(5);
  const [npDoctors] = useState(10);
  const [npAiQuota, setNpAiQuota] = useState(1000);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoDiscountInput, setPromoDiscountInput] = useState(30);

  const [drgTrade, setDrgTrade] = useState('');
  const [drgActive, setDrgActive] = useState('');
  const [drgForm, setDrgForm] = useState('Tablet');
  const [drgCat, setDrgCat] = useState('General');
  const [drgDose, setDrgDose] = useState('قرص كل 12 ساعة بعد الأكل');
  const [drgAllergy, setDrgAllergy] = useState('');
  const [drgPregUnsafe, setDrgPregUnsafe] = useState(false);
  const [drgRenalCaution, setDrgRenalCaution] = useState(false);

  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [annLevel, setAnnLevel] = useState<'info' | 'warning' | 'promo'>('info');
  const [annTargetClinic, setAnnTargetClinic] = useState('');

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
        setErrorMsg('تعذر التحقق من البوابة السيادية.');
        setLoading(false);
        return;
      }
      const data = (await res.json()) as VaultStatusResponse;
      setStatus((prev) => {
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
      setErrorMsg('تعذر الاتصال بالخادم. تحقق من الشبكة ثم أعد المحاولة.');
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
    setSuccessMsg('تم تأسيس وقفل حساب Ultra Admin السيادي بنجاح.');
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
        ? 'تم الدخول بكود طوارئ لمرة واحدة. يُنصح بتوليد أكواد طوارئ جديدة من قسم الأمان.'
        : 'تم فتح اللوحة الإدارية العليا بنجاح.',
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
      setErrorMsg(json.error || 'رمز المصادقة غير صحيح');
      return;
    }
    setStepUpCode('');
    setStepUpModalOpen(false);
    setSuccessMsg('تم تفعيل ختم التأكيد الثانوي لمدة 5 دقائق.');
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
      setErrorMsg(json.error || 'تعذر تنفيذ الأمر الإداري');
      return null;
    }
    if (json.redirectTo) {
      window.location.href = json.redirectTo;
      return json;
    }
    if (json.recoveryCodesPlain) {
      setGeneratedRecoveryCodes(json.recoveryCodesPlain);
    }
    setSuccessMsg('تم تنفيذ الأمر وحفظ التحديث في قاعدة البيانات.');
    await loadVaultState();
    return json;
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  };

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
      <main id="main-content" className="min-h-screen bg-bg text-ink flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-base text-ink-2">
          <Shield aria-hidden="true" className="w-6 h-6 text-brand-ink" />
          <span>جاري التحقق من البوابة الإدارية العليا...</span>
        </div>
      </main>
    );
  }

  if (!status && errorMsg) {
    return (
      <main id="main-content" className="min-h-screen bg-bg text-ink flex items-center justify-center p-6">
        <Card className="max-w-md w-full space-y-4">
          <Callout tone="danger" title="تعذر فتح البوابة">
            {errorMsg}
          </Callout>
          <Button onClick={loadVaultState} className="w-full">
            إعادة المحاولة
          </Button>
        </Card>
      </main>
    );
  }

  if (status && !status.isBootstrapped && status.setupProvisioning) {
    return (
      <div className="min-h-screen bg-bg text-ink py-8 px-4">
        <div className="max-w-3xl mx-auto space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4">
            <Wordmark size="md" tagline="البوابة الإدارية العليا للمالك السيادي" />
            <Button variant="secondary" size="sm" onClick={toggleTheme}>
              {isDark ? <Sun aria-hidden="true" className="w-4 h-4" /> : <Moon aria-hidden="true" className="w-4 h-4" />}
              <span>{isDark ? 'الوضع الفاتح' : 'الوضع الليلي'}</span>
            </Button>
          </header>

          <main id="main-content">
            <Card className="p-6 md:p-8 space-y-6">
              <div className="flex items-start gap-3.5 border-b border-line pb-5">
                <div className="p-3 rounded-md bg-brand-soft text-brand-ink border border-brand/30 shrink-0">
                  <ShieldCheck aria-hidden="true" className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h1 className="font-display text-3xl md:text-4xl font-semibold text-ink leading-tight">
                    التأسيس المشفر لحساب المالك السيادي (Ultra Admin)
                  </h1>
                  <p className="text-sm text-ink-2">
                    تُنفذ هذه الخطوة لمرة واحدة فقط، ثم يُقفل مسار التأسيس نهائياً وتُفتح لك اللوحة الإدارية العليا.
                  </p>
                </div>
              </div>

              {errorMsg ? <Callout tone="danger">{errorMsg}</Callout> : null}

              <form onSubmit={handleBootstrap} className="space-y-5">
                <div className="grid md:grid-cols-2 gap-4">
                  <Field
                    label="رمز التأسيس لمرة واحدة"
                    hint={status.setupProvisioning.localBootstrapToken ? 'مُعبأ تلقائياً على الخادم المحلي' : 'أدخل رمز التأسيس السري الخاص بالخادم'}
                  >
                    <Input
                      required
                      dir="ltr"
                      autoComplete="off"
                      value={bootToken}
                      onChange={(e) => setBootToken(e.target.value)}
                    />
                  </Field>
                  <Field label="اللقب الإداري للمالك">
                    <Input
                      required
                      value={bootDisplayName}
                      onChange={(e) => setBootDisplayName(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  <Field label="اسم الدخول السيادي">
                    <Input
                      required
                      dir="ltr"
                      autoComplete="username"
                      value={bootUsername}
                      onChange={(e) => setBootUsername(e.target.value)}
                    />
                  </Field>
                  <Field label="البريد الإلكتروني للمالك">
                    <Input
                      required
                      type="email"
                      dir="ltr"
                      autoComplete="email"
                      value={bootEmail}
                      onChange={(e) => setBootEmail(e.target.value)}
                      placeholder="owner@example.com"
                    />
                  </Field>
                  <Field label="كلمة المرور السيادية (10 أحرف على الأقل)">
                    <Input
                      required
                      type="password"
                      dir="ltr"
                      minLength={10}
                      autoComplete="new-password"
                      value={bootPassword}
                      onChange={(e) => setBootPassword(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="p-5 rounded-lg bg-sunken border border-line grid md:grid-cols-[200px_1fr] gap-5 items-center">
                  <div className="bg-white p-2 rounded-md border border-line mx-auto">
                    <img
                      src={status.setupProvisioning.qrDataUrl}
                      alt="رمز QR لتطبيق المصادقة الثنائية"
                      width={176}
                      height={176}
                      className="w-44 h-44 block"
                    />
                  </div>
                  <div className="space-y-3">
                    <h2 className="font-semibold text-base text-ink flex items-center gap-2">
                      <Smartphone aria-hidden="true" className="w-4 h-4 text-brand-ink" />
                      <span>تفعيل المصادقة الثنائية الإلزامية (Google أو Microsoft Authenticator)</span>
                    </h2>
                    <p className="text-xs text-ink-2 leading-relaxed">
                      امسح رمز QR بتطبيق المصادقة على هاتفك (أو انسخ المفتاح النصي أدناه)، ثم أدخل الرمز المكون من 6 أرقام لتأكيد الربط.
                    </p>
                    <div
                      className="p-2.5 rounded-md bg-surface border border-line font-mono text-xs text-ink break-all"
                      dir="ltr"
                    >
                      {status.setupProvisioning.totpSecretBase32}
                    </div>
                    <div className="max-w-xs">
                      <Field label="الرمز المكون من 6 أرقام من تطبيق المصادقة">
                        <Input
                          required
                          dir="ltr"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          pattern="\d{6}"
                          value={bootTotpCode}
                          onChange={(e) => setBootTotpCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="000000"
                          className="text-center text-lg tracking-widest tabular"
                        />
                      </Field>
                    </div>
                  </div>
                </div>

                <Button type="submit" size="lg" className="w-full">
                  تفعيل حساب Ultra Admin وفتح اللوحة الإدارية العليا
                </Button>
              </form>
            </Card>
          </main>
        </div>
      </div>
    );
  }

  if (status && !status.isAuthenticatedUltra) {
    return (
      <div className="min-h-screen bg-bg text-ink flex flex-col justify-between p-5">
        <header className="max-w-md w-full mx-auto flex items-center justify-between">
          <Wordmark size="sm" />
          <Button variant="secondary" size="sm" onClick={toggleTheme}>
            {isDark ? <Sun aria-hidden="true" className="w-4 h-4" /> : <Moon aria-hidden="true" className="w-4 h-4" />}
            <span>{isDark ? 'الوضع الفاتح' : 'الوضع الليلي'}</span>
          </Button>
        </header>

        <main id="main-content" className="w-full max-w-md mx-auto my-8">
          <Card className="p-7 space-y-5">
            <div className="flex items-center gap-3 border-b border-line pb-4">
              <div className="p-2.5 rounded-md bg-brand-soft text-brand-ink">
                <Lock aria-hidden="true" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display text-3xl font-semibold text-ink leading-none">
                  دخول الإدارة العليا (Ultra Admin)
                </h1>
                <p className="text-xs text-muted mt-1">
                  مصادقة ثنائية إلزامية · عنوان الاتصال: <span dir="ltr">{status.clientIp}</span>
                </p>
              </div>
            </div>

            {errorMsg ? <Callout tone="danger">{errorMsg}</Callout> : null}

            <form onSubmit={handleLogin} className="space-y-4">
              <Field label="البريد الإلكتروني أو اسم الدخول السيادي">
                <Input
                  required
                  dir="ltr"
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                />
              </Field>
              <Field label="كلمة المرور السيادية">
                <Input
                  required
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </Field>
              <Field label="رمز المصادقة (6 أرقام) أو كود استرداد طوارئ">
                <Input
                  required
                  dir="ltr"
                  autoComplete="one-time-code"
                  value={loginMfa}
                  onChange={(e) => setLoginMfa(e.target.value)}
                  placeholder="000000"
                  className="text-center tracking-widest tabular"
                />
              </Field>
              <Button type="submit" size="lg" className="w-full">
                فتح اللوحة الإدارية العليا
              </Button>
            </form>
          </Card>
        </main>

        <footer className="text-center text-xs text-muted">© {new Date().getFullYear()} شفاء</footer>
      </div>
    );
  }

  const stats = obs?.observatoryStats || {};
  const flags = obs?.globalFlags || {};

  const sidebarGroups: Array<{
    groupLabel: string;
    items: Array<{ id: SupremeModule; label: string; badge?: number | string; icon: any }>;
  }> = [
    {
      groupLabel: 'الرقابة والتشغيل',
      items: [
        { id: 'overview', label: 'المرصد التنفيذي', icon: Activity },
        { id: 'clinics', label: 'العيادات والفروع', badge: stats.totalClinics, icon: Building2 },
        { id: 'users', label: 'الأطباء والمستخدمون', badge: stats.totalUsers, icon: Users },
        {
          id: 'patients_cases',
          label: 'ملفات المرضى والإنذارات',
          badge: stats.unresolvedRedFlagsAcrossPlatform || stats.totalPatientsAcrossPlatform,
          icon: HeartPulse,
        },
        {
          id: 'clinical_queues',
          label: 'الطوابير والروشتات',
          badge: stats.totalPrescriptionsAcrossPlatform,
          icon: ClipboardList,
        },
      ],
    },
    {
      groupLabel: 'المالية والكتالوج',
      items: [
        {
          id: 'treasury',
          label: 'المالية والاشتراكات',
          badge: stats.pendingPaymentApprovals || undefined,
          icon: CreditCard,
        },
        { id: 'plans_promos', label: 'الباقات وأكواد الخصم', icon: Layers },
        { id: 'drugs_catalog', label: 'الدليل الدوائي المركزي', icon: Pill },
        { id: 'announcements', label: 'التعاميم للأطباء', icon: Megaphone },
      ],
    },
    {
      groupLabel: 'الأمان والبنية السحابية',
      items: [
        { id: 'ai_cloud', label: 'حوكمة الذكاء الاصطناعي', icon: FileText },
        { id: 'killswitches_db', label: 'مفاتيح الطوارئ وقاعدة البيانات', icon: Database },
        { id: 'security_audit', label: 'حصن الأمان وسجل التدقيق', icon: ShieldAlert },
      ],
    },
  ];

  const allModulesFlat = sidebarGroups.flatMap((g) => g.items);
  const currentModuleMeta = allModulesFlat.find((m) => m.id === activeModule) || allModulesFlat[0];
  const pendingApprovalsList = (obs?.subscriptionPayments || []).filter((p: any) => p.status === 'pending');
  const activeAlertsList = (obs?.alerts || []).filter((a: any) => !a.isResolved);

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      <header className="border-b border-line bg-surface sticky top-0 z-30">
        <div className="max-w-[1520px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Wordmark size="sm" />
            <span className="h-6 w-px bg-line" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-semibold text-sm md:text-base text-ink truncate">
                  اللوحة الإدارية العليا (Ultra Admin)
                </h1>
                <StatusDot tone={obs?.tidbConnected ? 'ok' : 'warn'}>
                  {obs?.tidbConnected ? 'متصل بقاعدة TiDB Cloud' : 'وضع التخزين المحلي المشفر'}
                </StatusDot>
              </div>
              <p className="text-xs text-muted truncate">
                المالك: {obs?.vaultSecurity?.email} · عنوان الاتصال: <span dir="ltr">{status?.clientIp}</span>
              </p>
            </div>
          </div>

          <div className="flex-1 max-w-md min-w-[220px]">
            <label htmlFor="ultra-omnibox" className="sr-only">
              بحث شامل في العيادات والأطباء والمرضى والروشتات
            </label>
            <div className="relative">
              <Search aria-hidden="true" className="w-4 h-4 text-muted absolute end-3 top-3.5" />
              <Input
                id="ultra-omnibox"
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="بحث شامل: عيادة، طبيب، مريض، موبايل، رمز روشتة"
                className="pe-9"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/ultra/${gateKey}/command?downloadBackup=1`}
              className="min-h-11 px-3 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download aria-hidden="true" className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">نسخة احتياطية شاملة</span>
            </a>

            <Button
              variant={obs?.stepUpActive ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setStepUpModalOpen(true)}
            >
              <KeyRound aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{obs?.stepUpActive ? 'ختم التأكيد نشط' : 'ختم التأكيد الثانوي'}</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={toggleTheme}
              aria-label={isDark ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الليلي'}
            >
              {isDark ? <Sun aria-hidden="true" className="w-4 h-4" /> : <Moon aria-hidden="true" className="w-4 h-4" />}
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={loadVaultState}
              aria-label="تحديث بيانات المنصة"
            >
              <RefreshCw aria-hidden="true" className="w-4 h-4" />
            </Button>

            <Button variant="danger" size="sm" onClick={handleLogout}>
              <LogOut aria-hidden="true" className="w-3.5 h-3.5" />
              <span>خروج</span>
            </Button>
          </div>
        </div>

        {/* شريط اختيار القسم على الهاتف بدلاً من تكديس 12 زراً فوق المحتوى */}
        <div className="md:hidden border-t border-line bg-sunken px-4 py-2 flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-ink truncate">
            القسم الحالي: {currentModuleMeta.label}
          </div>
          <Button variant="secondary" size="sm" onClick={() => setMobileNavOpen(true)}>
            أقسام اللوحة (12)
          </Button>
        </div>
      </header>

      <div className="max-w-[1520px] w-full mx-auto flex-1 flex">
        <SidebarNav
          label="أقسام التحكم السيادي"
          className="w-64 sticky top-[69px] h-[calc(100vh-69px)] overflow-y-auto"
        >
          {sidebarGroups.map((grp, gIdx) => (
            <div key={grp.groupLabel} className={gIdx > 0 ? 'pt-3 mt-2 border-t border-line space-y-1' : 'space-y-1'}>
              <div className="px-3 pb-1 text-xs font-medium text-muted">{grp.groupLabel}</div>
              {grp.items.map((item) => (
                <SidebarItem
                  key={item.id}
                  icon={item.icon}
                  label={item.label}
                  count={item.badge}
                  active={activeModule === item.id}
                  onClick={() => {
                    setActiveModule(item.id);
                    setGlobalQuery('');
                  }}
                />
              ))}
            </div>
          ))}
        </SidebarNav>

        <main id="main-content" className="flex-1 min-w-0 p-4 lg:p-7 space-y-5">
          {generatedRecoveryCodes ? (
            <Card className="border-2 border-warn bg-warn-soft space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-warn flex items-center gap-2 text-sm">
                  <AlertTriangle aria-hidden="true" className="w-5 h-5" />
                  <span>أكواد استرداد الطوارئ السيادية (احفظها الآن لأنها تُعرض لمرة واحدة فقط)</span>
                </h2>
                <Button size="sm" onClick={() => setGeneratedRecoveryCodes(null)}>
                  تم نسخ الأكواد وحفظها
                </Button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 font-mono text-xs" dir="ltr">
                {generatedRecoveryCodes.map((c) => (
                  <div
                    key={c}
                    className="p-2.5 rounded-md bg-surface border border-line-strong text-center text-ink font-semibold"
                  >
                    {c}
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          {errorMsg ? <Callout tone="danger">{errorMsg}</Callout> : null}
          {successMsg ? <Callout tone="ok">{successMsg}</Callout> : null}

          {omniboxResults ? (
            <Card className="border-2 border-brand space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-base text-ink">
                  نتائج البحث الشامل عن: «{globalQuery}»
                </h2>
                <Button variant="secondary" size="sm" onClick={() => setGlobalQuery('')}>
                  مسح البحث
                </Button>
              </div>
              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-2">
                  <div className="font-semibold text-ink">
                    العيادات المطابقة ({omniboxResults.clinics.length})
                  </div>
                  {omniboxResults.clinics.length === 0 ? (
                    <p className="text-muted">لا توجد عيادات مطابقة.</p>
                  ) : (
                    omniboxResults.clinics.map((c: any) => (
                      <div
                        key={c.id}
                        className="p-2.5 rounded-md bg-sunken border border-line flex items-center justify-between gap-2"
                      >
                        <span className="font-medium">{c.nameAr}</span>
                        <Button
                          size="sm"
                          onClick={() => sendCommand('ENTER_GHOST_MODE', { clinicId: c.id })}
                        >
                          فتح العيادة
                        </Button>
                      </div>
                    ))
                  )}
                  <div className="font-semibold text-ink pt-2">
                    الأطباء والمستخدمون ({omniboxResults.users.length})
                  </div>
                  {omniboxResults.users.length === 0 ? (
                    <p className="text-muted">لا يوجد مستخدمون مطابقون.</p>
                  ) : (
                    omniboxResults.users.map((u: any) => (
                      <div
                        key={u.id}
                        className="p-2.5 rounded-md bg-sunken border border-line flex items-center justify-between gap-2"
                      >
                        <span>
                          {u.nameAr} ({u.email})
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setGlobalQuery('');
                            setActiveModule('users');
                          }}
                        >
                          إدارة الحساب
                        </Button>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2">
                  <div className="font-semibold text-ink">
                    المرضى عبر المنصة ({omniboxResults.patients.length})
                  </div>
                  {omniboxResults.patients.length === 0 ? (
                    <p className="text-muted">لا توجد ملفات مرضى مطابقة.</p>
                  ) : (
                    omniboxResults.patients.map((pt: any) => (
                      <div
                        key={pt.id}
                        className="p-2.5 rounded-md bg-sunken border border-line flex items-center justify-between gap-2"
                      >
                        <span>
                          {pt.fullName} ({pt.fileNumber}): {pt.clinicNameAr}
                        </span>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setGlobalQuery('');
                            setActiveModule('patients_cases');
                          }}
                        >
                          فتح السجل
                        </Button>
                      </div>
                    ))
                  )}
                  <div className="font-semibold text-ink pt-2">
                    الروشتات ({omniboxResults.prescriptions.length})
                  </div>
                  {omniboxResults.prescriptions.length === 0 ? (
                    <p className="text-muted">لا توجد روشتات مطابقة.</p>
                  ) : (
                    omniboxResults.prescriptions.map((rx: any) => (
                      <div key={rx.id} className="p-2.5 rounded-md bg-sunken border border-line">
                        {rx.patientName}: {rx.diagnosis} ({rx.qrToken})
                      </div>
                    ))
                  )}
                </div>
              </div>
            </Card>
          ) : null}

          {/* القسم 1: المرصد التنفيذي المبني حول القرارات العاجلة أولاً */}
          {activeModule === 'overview' && obs ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-3xl font-semibold text-ink">المرصد التنفيذي للمنصة</h2>
                  <p className="text-sm text-muted">
                    القرارات المعلقة والإنذارات الحرجة أولاً، يليها جدول التحكم المباشر في العيادات.
                  </p>
                </div>
                <Button
                  onClick={() => {
                    setActiveModule('clinics');
                    setNewClinicOpen(true);
                  }}
                >
                  <Plus aria-hidden="true" className="w-4 h-4" />
                  <span>تأسيس عيادة جديدة</span>
                </Button>
              </div>

              {/* بؤرة القرار الأول: الطلبات المعلقة والإنذارات الطبية الحرجة */}
              <div className="grid lg:grid-cols-2 gap-4">
                <Card className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-base text-ink">
                      إيصالات اشتراكات تنتظر الاعتماد ({pendingApprovalsList.length})
                    </h3>
                    <Button variant="ghost" size="sm" onClick={() => setActiveModule('treasury')}>
                      فتح الخزينة الكاملة
                    </Button>
                  </div>
                  {pendingApprovalsList.length === 0 ? (
                    <p className="text-xs text-muted py-2">
                      لا توجد إيصالات اشتراك معلقة حالياً. كل طلبات التجديد تمت مراجعتها.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {pendingApprovalsList.slice(0, 4).map((pay: any) => (
                        <div
                          key={pay.id}
                          className="p-3 rounded-md bg-warn-soft border border-warn flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <strong className="text-ink">{pay.clinicName}</strong> ·{' '}
                            <span className="tabular">{pay.amount}</span> {pay.currency} ({pay.method})
                            <div className="text-ink-2">
                              مرجع التحويل: <span className="font-mono">{pay.referenceNumber}</span>
                            </div>
                          </div>
                          <div className="flex gap-1.5">
                            <Button
                              size="sm"
                              onClick={() =>
                                sendCommand('REVIEW_PAYMENT', {
                                  paymentId: pay.id,
                                  decision: 'approved',
                                })
                              }
                            >
                              اعتماد وتفعيل
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() =>
                                sendCommand('REVIEW_PAYMENT', {
                                  paymentId: pay.id,
                                  decision: 'rejected',
                                })
                              }
                            >
                              رفض
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-base text-ink">
                      إنذارات طبية حرجة غير مغلقة ({activeAlertsList.length})
                    </h3>
                    <Button variant="ghost" size="sm" onClick={() => setActiveModule('patients_cases')}>
                      سجل الإنذارات الكامل
                    </Button>
                  </div>
                  {activeAlertsList.length === 0 ? (
                    <p className="text-xs text-muted py-2">
                      لا توجد إنذارات طبية حرجة غير مراجعة عبر عيادات المنصة حالياً.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeAlertsList.slice(0, 4).map((alt: any) => (
                        <div
                          key={alt.id}
                          className="p-3 rounded-md bg-danger-soft border border-danger flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <strong className="text-ink">{alt.patientName}</strong>{' '}
                            <span className="text-ink-2">({alt.clinicNameAr})</span>
                            <div className="text-danger font-medium">{alt.title}</div>
                          </div>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => sendCommand('RESOLVE_ALERT_GLOBAL', { alertId: alt.id })}
                          >
                            إغلاق الإنذار
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              {/* شريط المؤشرات التنفيذية المصفوف بدلاً من 8 بطاقات متطابقة */}
              <Card>
                <dl className="grid grid-cols-2 md:grid-cols-5 gap-6">
                  <div className="space-y-1">
                    <dt className="text-xs text-muted">العيادات والفروع</dt>
                    <dd className="font-display text-4xl font-semibold tabular text-ink leading-none">
                      {stats.totalClinics}
                    </dd>
                    <div className="text-xs text-ink-2">
                      {stats.activeClinics} مفعلة · {stats.totalBranches} فروع
                    </div>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-xs text-muted">الأطباء وفريق العمل</dt>
                    <dd className="font-display text-4xl font-semibold tabular text-ink leading-none">
                      {stats.totalUsers}
                    </dd>
                    <div className="text-xs text-ink-2">{obs.subAdmins.length} مشرفين مساعدين</div>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-xs text-muted">المرضى والزيارات</dt>
                    <dd className="font-display text-4xl font-semibold tabular text-ink leading-none">
                      {stats.totalPatientsAcrossPlatform}
                    </dd>
                    <div className="text-xs text-ink-2">
                      {stats.totalEncountersAcrossPlatform} زيارة · {stats.totalEpisodesAcrossPlatform} خطة
                    </div>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-xs text-muted">إيرادات الاشتراكات المعتمدة</dt>
                    <dd className="font-display text-3xl font-semibold tabular text-brand-ink leading-none">
                      {Number(stats.approvedRevenueEgp || 0).toLocaleString('ar-EG')} ج.م
                    </dd>
                    <div className="text-xs text-ink-2">
                      تداول العيادات: {Number(stats.grossClinicsMedicalRevenue || 0).toLocaleString('ar-EG')} ج.م
                    </div>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-xs text-muted">أمان الخزينة والذكاء الاصطناعي</dt>
                    <dd className="font-display text-3xl font-semibold tabular text-ok leading-none">
                      {stats.totalAiCallsUsed} عملية
                    </dd>
                    <div className="text-xs text-ink-2">
                      {obs.vaultSecurity.remainingRecoveryCodes} أكواد طوارئ متبقية
                    </div>
                  </div>
                </dl>
              </Card>

              <div className="grid lg:grid-cols-12 gap-5">
                <Card className="lg:col-span-7 space-y-3">
                  <h3 className="font-semibold text-base text-ink">
                    الدخول المباشر للعيادات المسجلة ({obs.clinics.length})
                  </h3>
                  <div className="space-y-2.5 max-h-96 overflow-y-auto">
                    {obs.clinics.map((c: any) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold text-sm text-ink">{c.nameAr}</div>
                          <div className="text-xs text-muted mt-0.5">
                            {c.planNameAr} · المرضى: <span className="tabular">{c.patientsCount}</span> · الكشوفات:{' '}
                            <span className="tabular">{c.encountersCount}</span> · التحصيل:{' '}
                            <span className="tabular">{c.clinicRevenue}</span> {c.currency}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={`/c/${c.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`بوابة المرضى لعيادة ${c.nameAr}`}
                            className="min-w-11 min-h-11 px-2.5 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink inline-flex items-center justify-center"
                          >
                            <ExternalLink aria-hidden="true" className="w-4 h-4" />
                          </a>
                          <a
                            href={`/tv/${c.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`شاشة الانتظار لعيادة ${c.nameAr}`}
                            className="min-w-11 min-h-11 px-2.5 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink inline-flex items-center justify-center"
                          >
                            <Tv aria-hidden="true" className="w-4 h-4" />
                          </a>
                          <Button
                            size="sm"
                            onClick={() => sendCommand('ENTER_GHOST_MODE', { clinicId: c.id })}
                          >
                            دخول لشاشة العيادة
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="lg:col-span-5 space-y-3">
                  <h3 className="font-semibold text-base text-ink">أحدث الأحداث الأمنية والعمليات السيادية</h3>
                  {obs.securityEvents.length === 0 ? (
                    <p className="text-xs text-muted">لا توجد أحداث أمنية مسجلة بعد.</p>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {obs.securityEvents.slice(0, 12).map((ev: any) => (
                        <div
                          key={ev.id}
                          className="p-3 rounded-md bg-sunken border border-line text-xs flex items-start justify-between gap-2"
                        >
                          <div className="space-y-1">
                            <StatusDot
                              tone={
                                ev.severity === 'critical'
                                  ? 'danger'
                                  : ev.severity === 'warning'
                                    ? 'warn'
                                    : 'ok'
                              }
                            >
                              <span className="font-mono font-semibold text-ink">{ev.eventType}</span>
                            </StatusDot>
                            <p className="text-ink">{ev.details}</p>
                            <span className="text-muted block">
                              {ev.actor} · IP: <span dir="ltr">{ev.ipAddress}</span>
                            </span>
                          </div>
                          <span className="text-muted tabular whitespace-nowrap">
                            {new Date(ev.createdAt).toLocaleTimeString('ar-EG')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          ) : null}

          {/* القسم 2: إدارة العيادات والفروع */}
          {activeModule === 'clinics' && obs ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-3xl font-semibold text-ink">
                  إدارة العيادات والمراكز والفروع ({obs.clinics.length})
                </h2>
                <Button onClick={() => setNewClinicOpen((v) => !v)}>
                  <Plus aria-hidden="true" className="w-4 h-4" />
                  <span>{newClinicOpen ? 'إغلاق نموذج التأسيس' : 'تأسيس عيادة جديدة'}</span>
                </Button>
              </div>

              {newClinicOpen ? (
                <Card className="border-2 border-brand space-y-4">
                  <h3 className="font-semibold text-base text-ink">تأسيس وتفعيل عيادة جديدة مباشرة</h3>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <Field label="اسم العيادة بالعربية">
                      <Input value={ncName} onChange={(e) => setNcName(e.target.value)} placeholder="اسم العيادة" />
                    </Field>
                    <Field label="الرابط المختصر لبوابة المرضى">
                      <Input
                        dir="ltr"
                        value={ncSlug}
                        onChange={(e) => setNcSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                        placeholder="clinic-slug"
                      />
                    </Field>
                    <Field label="التخصص الطبي">
                      <Select value={ncSpec} onChange={(e) => setNcSpec(e.target.value)}>
                        {Object.values(obs.specialtiesCatalog || {}).map((sp: any) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.nameAr}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="حالة التفعيل">
                      <Select value={ncStatus} onChange={(e) => setNcStatus(e.target.value)}>
                        <option value="active">مفعّلة فوراً</option>
                        <option value="vip_lifetime">اشتراك مفتوح مدى الحياة</option>
                        <option value="trial">فترة تجريبية</option>
                      </Select>
                    </Field>
                    <Field label="اسم الطبيب المالك">
                      <Input value={ncDocName} onChange={(e) => setNcDocName(e.target.value)} />
                    </Field>
                    <Field label="البريد الإلكتروني للطبيب">
                      <Input type="email" dir="ltr" value={ncEmail} onChange={(e) => setNcEmail(e.target.value)} placeholder="doctor@example.com" />
                    </Field>
                    <Field label="كلمة السر (8 أحرف فأكثر)">
                      <Input type="password" dir="ltr" value={ncPass} onChange={(e) => setNcPass(e.target.value)} />
                    </Field>
                    <Field label="موبايل العيادة">
                      <Input type="tel" dir="ltr" inputMode="tel" value={ncPhone} onChange={(e) => setNcPhone(e.target.value)} />
                    </Field>
                    <Field label="باقة الاشتراك">
                      <Select value={ncPlan} onChange={(e) => setNcPlan(e.target.value)}>
                        {obs.plans.map((pl: any) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.nameAr}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="العملة">
                      <Select value={ncCurr} onChange={(e) => setNcCurr(e.target.value)}>
                        <option value="EGP">جنيه مصري (EGP)</option>
                        <option value="SAR">ريال سعودي (SAR)</option>
                        <option value="AED">درهم إماراتي (AED)</option>
                        <option value="USD">دولار أمريكي (USD)</option>
                      </Select>
                    </Field>
                    <Field label="سعر الكشف">
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={ncFee}
                        onChange={(e) => setNcFee(Number(e.target.value))}
                      />
                    </Field>
                    <Field label="عنوان الفرع الرئيسي">
                      <Input value={ncAddr} onChange={(e) => setNcAddr(e.target.value)} />
                    </Field>
                  </div>
                  <Button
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
                  >
                    إنشاء وتفعيل العيادة وحساب الطبيب
                  </Button>
                </Card>
              ) : null}

              {editingClinic ? (
                <Card className="border-2 border-brand space-y-4">
                  <div className="flex justify-between items-center gap-2">
                    <h3 className="font-semibold text-base text-ink">
                      تعديل بيانات عيادة: {editingClinic.nameAr}
                    </h3>
                    <Button variant="secondary" size="sm" onClick={() => setEditingClinic(null)}>
                      إغلاق التعديل
                    </Button>
                  </div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <Field label="اسم العيادة">
                      <Input
                        value={editingClinic.nameAr}
                        onChange={(e) => setEditingClinic({ ...editingClinic, nameAr: e.target.value })}
                      />
                    </Field>
                    <Field label="الرابط المختصر">
                      <Input
                        dir="ltr"
                        value={editingClinic.slug}
                        onChange={(e) => setEditingClinic({ ...editingClinic, slug: e.target.value })}
                      />
                    </Field>
                    <Field label="الباقة">
                      <Select
                        value={editingClinic.planId}
                        onChange={(e) => setEditingClinic({ ...editingClinic, planId: e.target.value })}
                      >
                        {obs.plans.map((pl: any) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.nameAr}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="سعر الكشف">
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={editingClinic.consultationFee}
                        onChange={(e) =>
                          setEditingClinic({ ...editingClinic, consultationFee: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <Field label="سعر الإعادة">
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={editingClinic.followupFee}
                        onChange={(e) =>
                          setEditingClinic({ ...editingClinic, followupFee: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <Field label="حصة الذكاء الاصطناعي الشهرية">
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={editingClinic.aiCustomQuotaOverride ?? editingClinic.monthlyAiQuota}
                        onChange={(e) =>
                          setEditingClinic({
                            ...editingClinic,
                            aiCustomQuotaOverride: Number(e.target.value),
                          })
                        }
                      />
                    </Field>
                    <Field label="هاتف العيادة">
                      <Input
                        type="tel"
                        dir="ltr"
                        value={editingClinic.phone}
                        onChange={(e) => setEditingClinic({ ...editingClinic, phone: e.target.value })}
                      />
                    </Field>
                    <Field label="نظام الحجز">
                      <Select
                        value={editingClinic.bookingMode}
                        onChange={(e) => setEditingClinic({ ...editingClinic, bookingMode: e.target.value })}
                      >
                        <option value="hybrid">مواعيد مع رقم دور</option>
                        <option value="slots">مواعيد محددة بالساعة</option>
                        <option value="queue">أسبقية الحضور فقط</option>
                      </Select>
                    </Field>
                  </div>
                  <Button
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
                  >
                    حفظ تعديلات العيادة
                  </Button>
                </Card>
              ) : null}

              <div className="space-y-3">
                {obs.clinics.map((c: any) => (
                  <Card key={c.id} className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h3 className="font-semibold text-base text-ink">{c.nameAr}</h3>
                          <StatusDot tone={c.effectiveStatus === 'suspended' ? 'danger' : 'ok'}>
                            {c.effectiveStatus}
                          </StatusDot>
                          <span className="text-xs font-mono text-brand-ink" dir="ltr">
                            /c/{c.slug}
                          </span>
                        </div>
                        <p className="text-xs text-muted">
                          الباقة: {c.planNameAr} · التخصص: {c.specialty} · الفروع: {c.branchesCount} · الفريق:{' '}
                          {c.staffCount} · المرضى: {c.patientsCount} · الزيارات: {c.encountersCount} · الروشتات:{' '}
                          {c.prescriptionsCount} · حصة الذكاء الاصطناعي: {c.aiUsedThisMonth}/{c.monthlyAiQuota}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => sendCommand('ENTER_GHOST_MODE', { clinicId: c.id })}
                        >
                          دخول لشاشة العيادة
                        </Button>
                        <Button variant="secondary" size="sm" onClick={() => setEditingClinic(c)}>
                          <Edit3 aria-hidden="true" className="w-3.5 h-3.5" />
                          <span>تعديل البيانات</span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', { clinicId: c.id, status: 'active', days: 30 })
                          }
                        >
                          تمديد 30 يوماً
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', { clinicId: c.id, status: 'active', days: 365 })
                          }
                        >
                          تمديد سنة
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', { clinicId: c.id, status: 'vip_lifetime' })
                          }
                        >
                          تفعيل مدى الحياة
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', { clinicId: c.id, status: 'grace_readonly' })
                          }
                        >
                          وضع قراءة فقط
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() =>
                            sendCommand('SET_CLINIC_STATUS', { clinicId: c.id, status: 'suspended' })
                          }
                        >
                          إيقاف مؤقت
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          aria-label={`حذف عيادة ${c.nameAr}`}
                          onClick={() =>
                            setAdminDialog({
                              kind: 'confirm_action',
                              title: `حذف عيادة ${c.nameAr}`,
                              description:
                                'سيتم حذف هذه العيادة وجميع سجلاتها وفروعها نهائياً بعد التحقق من ختم التأكيد الثانوي.',
                              confirmLabel: 'تأكيد حذف العيادة نهائياً',
                              action: 'DELETE_CLINIC',
                              payload: { clinicId: c.id },
                            })
                          }
                        >
                          <Trash2 aria-hidden="true" className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">
                  فروع العيادات المسجلة ({obs.branches.length})
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                  <Field label="العيادة">
                    <Select value={brClinicId} onChange={(e) => setBrClinicId(e.target.value)}>
                      {obs.clinics.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.nameAr}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="اسم الفرع الجديد">
                    <Input value={brName} onChange={(e) => setBrName(e.target.value)} placeholder="اسم الفرع" />
                  </Field>
                  <Field label="العنوان التفصيلي">
                    <Input value={brAddr} onChange={(e) => setBrAddr(e.target.value)} placeholder="العنوان" />
                  </Field>
                  <Field label="هاتف الفرع">
                    <Input type="tel" dir="ltr" value={brPhone} onChange={(e) => setBrPhone(e.target.value)} />
                  </Field>
                </div>
                <Button
                  variant="secondary"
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
                >
                  إضافة الفرع للعيادة المختارة
                </Button>

                <div className="grid md:grid-cols-2 gap-2.5">
                  {obs.branches.map((b: any) => (
                    <div
                      key={b.id}
                      className="p-3 rounded-md bg-sunken border border-line text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <strong>{b.nameAr}</strong> ({b.clinicNameAr})
                        <div className="text-muted">{b.address}</div>
                      </div>
                      {!b.isMain ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => sendCommand('DELETE_BRANCH_GLOBAL', { branchId: b.id })}
                        >
                          حذف الفرع
                        </Button>
                      ) : (
                        <span className="text-muted">فرع رئيسي</span>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* القسم 3: إدارة المستخدمين والأطباء وكلمات المرور */}
          {activeModule === 'users' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">
                إدارة الأطباء والموظفين والمشرفين المساعدين
              </h2>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">إنشاء حساب مستخدم جديد</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Field label="الاسم الكامل">
                    <Input value={nuName} onChange={(e) => setNuName(e.target.value)} />
                  </Field>
                  <Field label="البريد الإلكتروني">
                    <Input type="email" dir="ltr" value={nuEmail} onChange={(e) => setNuEmail(e.target.value)} placeholder="user@example.com" />
                  </Field>
                  <Field label="رقم الهاتف">
                    <Input type="tel" dir="ltr" value={nuPhone} onChange={(e) => setNuPhone(e.target.value)} />
                  </Field>
                  <Field label="كلمة المرور (8 أحرف فأكثر)">
                    <Input type="password" dir="ltr" value={nuPass} onChange={(e) => setNuPass(e.target.value)} />
                  </Field>
                  <Field label="نوع الحساب">
                    <Select value={nuType} onChange={(e) => setNuType(e.target.value as any)}>
                      <option value="CLINIC_STAFF">حساب داخل عيادة (طبيب أو موظف)</option>
                      <option value="SUB_ADMIN">مشرف مساعد مقيد للمنصة</option>
                    </Select>
                  </Field>
                  {nuType === 'CLINIC_STAFF' ? (
                    <>
                      <Field label="العيادة التابع لها">
                        <Select value={nuClinicId} onChange={(e) => setNuClinicId(e.target.value)}>
                          {obs.clinics.map((c: any) => (
                            <option key={c.id} value={c.id}>
                              {c.nameAr}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="الدور داخل العيادة">
                        <Select value={nuClinicRole} onChange={(e) => setNuClinicRole(e.target.value)}>
                          <option value="owner_doctor">طبيب مالك / مدير العيادة</option>
                          <option value="assistant_doctor">طبيب مساعد / أخصائي</option>
                          <option value="nurse">تمريض وعلامات حيوية</option>
                          <option value="receptionist">سكرتارية واستقبال</option>
                          <option value="accountant">محاسب مالي</option>
                        </Select>
                      </Field>
                    </>
                  ) : null}
                </div>
                <Button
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
                >
                  إنشاء الحساب وتفعيله
                </Button>
              </Card>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">
                  جميع الحسابات المسجلة ({obs.users.length})
                </h3>
                <div className="space-y-2.5">
                  {obs.users.map((u: any) => (
                    <div
                      key={u.id}
                      className="p-3.5 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm text-ink">{u.nameAr}</strong>
                          <span className="font-mono text-muted" dir="ltr">
                            {u.email}
                          </span>
                          <StatusDot tone={u.isActive ? 'ok' : 'danger'}>
                            {u.isActive ? 'نشط' : 'موقوف'}
                          </StatusDot>
                          {u.platformRole === 'SUB_ADMIN' ? (
                            <span className="px-2 py-0.5 rounded bg-info-soft border border-info text-info font-semibold">
                              مشرف مساعد
                            </span>
                          ) : null}
                        </div>
                        <div className="text-muted">
                          {u.memberships?.length
                            ? u.memberships.map((m: any) => `${m.clinicNameAr} (${m.role})`).join(' · ')
                            : 'مشرف منصة مقيد'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setDlgPass('');
                            setAdminDialog({
                              kind: 'reset_password',
                              userId: u.id,
                              userName: u.nameAr,
                              userEmail: u.email,
                            });
                          }}
                        >
                          تغيير كلمة السر
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            sendCommand('UPDATE_USER_ROLE_OR_STATUS', {
                              userId: u.id,
                              isActive: !u.isActive,
                            })
                          }
                        >
                          {u.isActive ? 'تجميد الحساب' : 'إعادة تفعيل الحساب'}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => sendCommand('NUKE_SESSIONS', { scope: `user:${u.id}` })}
                        >
                          إنهاء جلسته الحالية
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          aria-label={`حذف حساب ${u.nameAr}`}
                          onClick={() =>
                            setAdminDialog({
                              kind: 'confirm_action',
                              title: `حذف حساب ${u.nameAr}`,
                              description: 'سيتم حذف حساب المستخدم نهائياً من المنصة.',
                              confirmLabel: 'تأكيد حذف المستخدم',
                              action: 'DELETE_USER',
                              payload: { userId: u.id },
                            })
                          }
                        >
                          <Trash2 aria-hidden="true" className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* القسم 4: ملفات المرضى والإنذارات الحرجة */}
          {activeModule === 'patients_cases' && obs ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 className="font-display text-3xl font-semibold text-ink">
                  رقابة ملفات المرضى والإنذارات الطبية
                </h2>
                <div className="w-full sm:w-72">
                  <Field label="تصفية حسب العيادة">
                    <Select value={clinicFilter} onChange={(e) => setClinicFilter(e.target.value)}>
                      <option value="ALL">جميع العيادات ({obs.patients.length} مريض)</option>
                      {obs.clinics.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.nameAr}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
              </div>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">
                  الإنذارات الطبية الحرجة النشطة ({activeAlertsList.length})
                </h3>
                {obs.alerts.filter(
                  (a: any) => !a.isResolved && (clinicFilter === 'ALL' || a.clinicId === clinicFilter),
                ).length === 0 ? (
                  <p className="text-xs text-muted">لا توجد إنذارات حرجة غير مغلقة ضمن هذا النطاق.</p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {obs.alerts
                      .filter(
                        (a: any) => !a.isResolved && (clinicFilter === 'ALL' || a.clinicId === clinicFilter),
                      )
                      .map((alt: any) => (
                        <div
                          key={alt.id}
                          className="p-3 rounded-md bg-danger-soft border border-danger flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <strong className="text-ink">{alt.patientName}</strong>{' '}
                            <span className="text-ink-2">({alt.clinicNameAr})</span>
                            <div className="text-danger font-semibold">{alt.title}</div>
                            <div className="text-muted">{alt.description}</div>
                          </div>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => sendCommand('RESOLVE_ALERT_GLOBAL', { alertId: alt.id })}
                          >
                            إغلاق الإنذار
                          </Button>
                        </div>
                      ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">سجل المرضى وأكواد البوابة</h3>
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
                  {obs.patients
                    .filter((pt: any) => clinicFilter === 'ALL' || pt.clinicId === clinicFilter)
                    .map((pt: any) => (
                      <div
                        key={pt.id}
                        className="p-3.5 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <strong className="text-sm text-ink">{pt.fullName}</strong>
                            <span className="tabular text-brand-ink">{pt.fileNumber}</span>
                            <span className="px-2 py-0.5 rounded bg-subtle text-ink-2">{pt.clinicNameAr}</span>
                          </div>
                          <div className="text-muted mt-1">
                            هاتف: <span dir="ltr">{pt.phone}</span> · كود البوابة:{' '}
                            <strong className="text-warn tabular">{pt.portalPinCode}</strong> · خطط نشطة:{' '}
                            {pt.episodesCount} · زيارات: {pt.encountersCount} · حساسية:{' '}
                            <span className="text-danger">{pt.allergies.join('، ') || 'لا يوجد'}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setDlgPatName(pt.fullName);
                              setDlgPatPhone(pt.phone);
                              setDlgPatPin(pt.portalPinCode);
                              setAdminDialog({
                                kind: 'edit_patient',
                                patientId: pt.id,
                                fullName: pt.fullName,
                                phone: pt.phone,
                                pin: pt.portalPinCode,
                              });
                            }}
                          >
                            تعديل البيانات أو PIN
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => sendCommand('ENTER_GHOST_MODE', { clinicId: pt.clinicId })}
                          >
                            فتح ملفه بالعيادة
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            aria-label={`حذف ملف المريض ${pt.fullName}`}
                            onClick={() =>
                              setAdminDialog({
                                kind: 'confirm_action',
                                title: `حذف ملف المريض ${pt.fullName}`,
                                description: 'سيتم حذف ملف المريض وسجلاته المرتبطة نهائياً.',
                                confirmLabel: 'تأكيد حذف الملف',
                                action: 'DELETE_PATIENT_GLOBAL',
                                payload: { patientId: pt.id },
                              })
                            }
                          >
                            <Trash2 aria-hidden="true" className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* القسم 5: الطوابير الحية والروشتات */}
          {activeModule === 'clinical_queues' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">الطوابير الحية وسجل الروشتات</h2>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">
                  المواعيد وتذاكر الانتظار عبر العيادات ({obs.appointments.length})
                </h3>
                {obs.appointments.length === 0 ? (
                  <p className="text-xs text-muted">لا توجد مواعيد مسجلة حالياً.</p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {obs.appointments.map((ap: any) => (
                      <div
                        key={ap.id}
                        className="p-3 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="px-2 py-0.5 rounded bg-brand text-on-brand font-semibold tabular me-2">
                            #{ap.queueNumber}
                          </span>
                          <strong className="text-ink">{ap.patientName}</strong>: {ap.clinicNameAr} ({ap.date} ·{' '}
                          {ap.visitType})
                        </div>
                        <div className="w-52">
                          <label htmlFor={`appt-status-${ap.id}`} className="sr-only">
                            تغيير حالة الدور للمريض {ap.patientName}
                          </label>
                          <Select
                            id={`appt-status-${ap.id}`}
                            value={ap.status}
                            onChange={(e) =>
                              sendCommand('UPDATE_APPOINTMENT_GLOBAL', {
                                appointmentId: ap.id,
                                status: e.target.value,
                              })
                            }
                          >
                            <option value="waiting">في الانتظار</option>
                            <option value="vitals_room">غرفة التمريض</option>
                            <option value="with_doctor">مع الطبيب الآن</option>
                            <option value="completed">تم الكشف</option>
                            <option value="cancelled">ملغي</option>
                          </Select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">
                  الروشتات الإلكترونية الصادرة ({obs.prescriptions.length})
                </h3>
                {obs.prescriptions.length === 0 ? (
                  <p className="text-xs text-muted">لم تصدر روشتات بعد.</p>
                ) : (
                  <div className="space-y-2.5 max-h-96 overflow-y-auto">
                    {obs.prescriptions.map((rx: any) => (
                      <div
                        key={rx.id}
                        className="p-3.5 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="font-semibold text-ink">
                            المريض: {rx.patientName} · الطبيب: {rx.doctorName} ({rx.clinicNameAr})
                          </div>
                          <div className="text-brand-ink" dir="ltr">
                            Dx: {rx.diagnosis} | QR: {rx.qrToken}
                          </div>
                          <div className="text-muted" dir="ltr">
                            {(rx.items || []).map((i: any) => i.tradeName).join(' · ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <a
                            href={`/c/${rx.clinicSlug}?qr=${encodeURIComponent(rx.qrToken)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-11 px-3 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink inline-flex items-center font-semibold"
                          >
                            معاينة رابط QR
                          </a>
                          <Button
                            variant="danger"
                            size="sm"
                            aria-label={`حذف روشتة ${rx.patientName}`}
                            onClick={() =>
                              setAdminDialog({
                                kind: 'confirm_action',
                                title: `حذف روشتة المريض ${rx.patientName}`,
                                description: 'سيتم حذف سجل الروشتة من قاعدة البيانات.',
                                confirmLabel: 'تأكيد الحذف',
                                action: 'DELETE_ENCOUNTER_OR_RX',
                                payload: { prescriptionId: rx.id },
                              })
                            }
                          >
                            <Trash2 aria-hidden="true" className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          ) : null}

          {/* القسم 6: المالية والاشتراكات والخزائن */}
          {activeModule === 'treasury' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">المالية العليا والاشتراكات والخزائن</h2>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">تسجيل دفعة اشتراك يدوية وتفعيل العيادة فوراً</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Field label="العيادة">
                    <Select value={mpClinicId} onChange={(e) => setMpClinicId(e.target.value)}>
                      {obs.clinics.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.nameAr}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="المبلغ المحصل">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={mpAmount}
                      onChange={(e) => setMpAmount(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="مدة التفعيل بالأيام">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={mpDays}
                      onChange={(e) => setMpDays(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="رقم المرجع أو الإيصال">
                    <Input dir="ltr" value={mpRef} onChange={(e) => setMpRef(e.target.value)} />
                  </Field>
                </div>
                <Button
                  onClick={() =>
                    sendCommand('RECORD_MANUAL_SUBSCRIPTION_PAYMENT', {
                      clinicId: mpClinicId,
                      amount: mpAmount,
                      days: mpDays,
                      referenceNumber: mpRef,
                    })
                  }
                >
                  تسجيل الدفعة وتفعيل الاشتراك
                </Button>
              </Card>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">
                  طلبات وإيصالات اشتراكات المنصة ({obs.subscriptionPayments.length})
                </h3>
                {obs.subscriptionPayments.length === 0 ? (
                  <p className="text-xs text-muted">
                    لا توجد إيصالات اشتراك مسجلة بعد. ستظهر هنا طلبات التحويل فور إرسالها من العيادات.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {obs.subscriptionPayments.map((pay: any) => (
                      <div
                        key={pay.id}
                        className="p-3.5 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <strong className="text-ink">{pay.clinicName}</strong>: <span className="tabular">{pay.amount}</span>{' '}
                          {pay.currency} عبر ({pay.method}) · المرجع:{' '}
                          <span className="text-warn font-mono">{pay.referenceNumber}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusDot
                            tone={
                              pay.status === 'approved'
                                ? 'ok'
                                : pay.status === 'rejected'
                                  ? 'danger'
                                  : 'warn'
                            }
                          >
                            {pay.status === 'approved'
                              ? 'معتمد'
                              : pay.status === 'rejected'
                                ? 'مرفوض'
                                : 'بانتظار المراجعة'}
                          </StatusDot>
                          {pay.status === 'pending' ? (
                            <>
                              <Button
                                size="sm"
                                onClick={() =>
                                  sendCommand('REVIEW_PAYMENT', {
                                    paymentId: pay.id,
                                    decision: 'approved',
                                  })
                                }
                              >
                                اعتماد وتفعيل
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() =>
                                  sendCommand('REVIEW_PAYMENT', {
                                    paymentId: pay.id,
                                    decision: 'rejected',
                                  })
                                }
                              >
                                رفض الإيصال
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <div className="grid lg:grid-cols-2 gap-5">
                <Card className="space-y-3">
                  <h3 className="font-semibold text-base text-ink">
                    خزائن وورديات العيادات ({obs.shifts.length})
                  </h3>
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {obs.shifts.map((sh: any) => (
                      <div
                        key={sh.id}
                        className="p-3 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <strong>{sh.clinicNameAr}</strong> ({sh.openedByUserName})
                          <div className="text-muted">
                            نقدي: {sh.cashTotal} | إنستاباي: {sh.instapayTotal} | بطاقات: {sh.cardTotal} | مصروفات:{' '}
                            {sh.expensesTotal}
                          </div>
                        </div>
                        {sh.status === 'open' ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => sendCommand('FORCE_CLOSE_SHIFT_GLOBAL', { shiftId: sh.id })}
                          >
                            إغلاق الوردية إدارياً
                          </Button>
                        ) : (
                          <span className="text-muted">وردية مغلقة</span>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="space-y-3">
                  <h3 className="font-semibold text-base text-ink">
                    الفواتير الطبية بالعيادات ({obs.invoices.length})
                  </h3>
                  <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                    {obs.invoices.map((iv: any) => (
                      <div
                        key={iv.id}
                        className="p-3 rounded-md bg-sunken border border-line flex items-center justify-between gap-2"
                      >
                        <div>
                          <strong>{iv.patientName}</strong> ({iv.clinicNameAr})
                          <div className="text-muted">
                            {iv.serviceTitle}: المدفوع <span className="tabular">{iv.paidAmount}</span> {iv.currency} ({iv.paymentMethod})
                          </div>
                        </div>
                        <Button
                          variant="danger"
                          size="sm"
                          aria-label={`حذف فاتورة ${iv.patientName}`}
                          onClick={() =>
                            setAdminDialog({
                              kind: 'confirm_action',
                              title: `حذف فاتورة ${iv.patientName}`,
                              description: 'سيتم حذف هذه الفاتورة من سجل العيادة.',
                              confirmLabel: 'تأكيد الحذف',
                              action: 'DELETE_INVOICE_GLOBAL',
                              payload: { invoiceId: iv.id },
                            })
                          }
                        >
                          <Trash2 aria-hidden="true" className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          ) : null}

          {/* القسم 7: الباقات والحصص وأكواد الخصم */}
          {activeModule === 'plans_promos' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">باقات الاشتراك وأكواد الخصم</h2>

              <Card className="divide-y divide-line">
                {obs.plans.map((pl: any) => (
                  <div
                    key={pl.id}
                    className="py-4 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <h3 className="font-semibold text-base text-ink">{pl.nameAr}</h3>
                      <p className="text-xs text-muted">
                        الفروع: {pl.maxBranches} · الأطباء: {pl.maxDoctors} · حصة الذكاء الاصطناعي: {pl.monthlyAiQuota} شهرياً
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="text-end">
                        <span className="font-display text-3xl font-semibold tabular text-ink">
                          {pl.priceMonthlyEgp} ج.م
                        </span>
                        <span className="text-xs text-muted ms-1">({pl.priceMonthlyUsd} USD)</span>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setDlgPlanPrice(pl.priceMonthlyEgp);
                          setDlgPlanBranches(pl.maxBranches);
                          setDlgPlanDoctors(pl.maxDoctors);
                          setDlgPlanAi(pl.monthlyAiQuota);
                          setAdminDialog({
                            kind: 'edit_plan',
                            planId: pl.id,
                            nameAr: pl.nameAr,
                            priceMonthlyEgp: pl.priceMonthlyEgp,
                            maxBranches: pl.maxBranches,
                            maxDoctors: pl.maxDoctors,
                            monthlyAiQuota: pl.monthlyAiQuota,
                          });
                        }}
                      >
                        تعديل حدود وتسعير الباقة
                      </Button>
                    </div>
                  </div>
                ))}
              </Card>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">إنشاء باقة اشتراك جديدة</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <Field label="اسم الباقة">
                    <Input value={npNameAr} onChange={(e) => setNpNameAr(e.target.value)} />
                  </Field>
                  <Field label="السعر الشهري (ج.م)">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={npPriceEgp}
                      onChange={(e) => setNpPriceEgp(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="السعر الشهري (USD)">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={npPriceUsd}
                      onChange={(e) => setNpPriceUsd(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="الحد الأقصى للفروع">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={npBranches}
                      onChange={(e) => setNpBranches(Number(e.target.value))}
                    />
                  </Field>
                  <Field label="حصة الذكاء الاصطناعي">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={npAiQuota}
                      onChange={(e) => setNpAiQuota(Number(e.target.value))}
                    />
                  </Field>
                </div>
                <Button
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
                >
                  إضافة الباقة لقائمة الاشتراكات
                </Button>
              </Card>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">أكواد الخصم الترويجية</h3>
                {obs.promoCodes.length === 0 ? (
                  <p className="text-xs text-muted">لا توجد أكواد خصم نشطة حالياً.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {obs.promoCodes.map((pc: any) => (
                      <div
                        key={pc.code}
                        className="px-3 py-1.5 rounded-md bg-sunken border border-line text-xs font-mono text-ink flex items-center gap-2"
                      >
                        <span>
                          {pc.code} (-{pc.discountPercent}%)
                        </span>
                        <Button
                          variant="danger"
                          size="sm"
                          aria-label={`حذف كود الخصم ${pc.code}`}
                          onClick={() => sendCommand('DELETE_PROMO_CODE', { code: pc.code })}
                        >
                          حذف
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid sm:grid-cols-3 gap-3 max-w-lg items-end">
                  <Field label="رمز الكوبون">
                    <Input dir="ltr" value={promoCodeInput} onChange={(e) => setPromoCodeInput(e.target.value)} placeholder="PROMO30" />
                  </Field>
                  <Field label="نسبة الخصم %">
                    <Input
                      type="number"
                      inputMode="numeric"
                      value={promoDiscountInput}
                      onChange={(e) => setPromoDiscountInput(Number(e.target.value))}
                    />
                  </Field>
                  <Button
                    onClick={() => {
                      sendCommand('ADD_PROMO_CODE', {
                        code: promoCodeInput,
                        discountPercent: promoDiscountInput,
                      });
                      setPromoCodeInput('');
                    }}
                  >
                    إضافة الكوبون
                  </Button>
                </div>
              </Card>
            </div>
          ) : null}

          {/* القسم 8: الدليل الدوائي المركزي */}
          {activeModule === 'drugs_catalog' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">الدليل الدوائي المركزي للمنصة</h2>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">
                  إضافة دواء جديد للدليل الموحد (مع قواعد فحص الحساسية والحمل)
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <Field label="الاسم التجاري للدواء">
                    <Input dir="ltr" value={drgTrade} onChange={(e) => setDrgTrade(e.target.value)} placeholder="Trade Name & Strength" />
                  </Field>
                  <Field label="المادة الفعالة">
                    <Input dir="ltr" value={drgActive} onChange={(e) => setDrgActive(e.target.value)} placeholder="Active Ingredient" />
                  </Field>
                  <Field label="الشكل الدوائي">
                    <Input dir="ltr" value={drgForm} onChange={(e) => setDrgForm(e.target.value)} placeholder="Tablet / Syrup / Amp" />
                  </Field>
                  <Field label="الجرعة العربية الافتراضية">
                    <Input value={drgDose} onChange={(e) => setDrgDose(e.target.value)} />
                  </Field>
                  <Field label="مجموعة الحساسية (اختياري)">
                    <Input dir="ltr" value={drgAllergy} onChange={(e) => setDrgAllergy(e.target.value)} placeholder="penicillin / nsaid" />
                  </Field>
                  <Field label="التصنيف الدوائي">
                    <Input dir="ltr" value={drgCat} onChange={(e) => setDrgCat(e.target.value)} placeholder="Antibiotic / Cardiac" />
                  </Field>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-5 text-xs">
                    <label className="flex items-center gap-2 min-h-11">
                      <input
                        type="checkbox"
                        checked={drgPregUnsafe}
                        onChange={(e) => setDrgPregUnsafe(e.target.checked)}
                        className="w-4 h-4 accent-[var(--danger)]"
                      />
                      <span className="text-danger font-medium">ممنوع أثناء الحمل (يطلق تنبيهاً تلقائياً)</span>
                    </label>
                    <label className="flex items-center gap-2 min-h-11">
                      <input
                        type="checkbox"
                        checked={drgRenalCaution}
                        onChange={(e) => setDrgRenalCaution(e.target.checked)}
                        className="w-4 h-4 accent-[var(--warn)]"
                      />
                      <span className="text-warn font-medium">يتطلب حذر لمرضى الكلى</span>
                    </label>
                  </div>
                  <Button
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
                  >
                    نشر الدواء في الدليل المركزي
                  </Button>
                </div>
              </Card>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">
                  الأدوية المعتمدة حالياً ({obs.allDrugs.length})
                </h3>
                <div className="grid md:grid-cols-2 gap-2.5 max-h-96 overflow-y-auto text-xs">
                  {obs.allDrugs.map((d: any) => {
                    const isCustom = String(d.id).startsWith('drg_custom');
                    return (
                      <div
                        key={d.id}
                        className="p-3 rounded-md bg-sunken border border-line flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-ink" dir="ltr">
                            {d.tradeName} <span className="text-muted font-normal">({d.activeIngredient})</span>
                          </div>
                          <div className="text-ink-2 mt-0.5">{d.defaultDosageAr}</div>
                        </div>
                        {isCustom ? (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => sendCommand('DELETE_GLOBAL_DRUG', { drugId: d.id })}
                          >
                            حذف
                          </Button>
                        ) : (
                          <span className="text-muted">أساسي</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          ) : null}

          {/* القسم 9: التعاميم للأطباء */}
          {activeModule === 'announcements' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">التعاميم والإشعارات للأطباء</h2>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">بث تعميم جديد أعلى شاشات العيادات</h3>
                <div className="grid sm:grid-cols-3 gap-3">
                  <Field label="عنوان التعميم">
                    <Input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="عنوان مختصر" />
                  </Field>
                  <Field label="مستوى التنبيه">
                    <Select value={annLevel} onChange={(e) => setAnnLevel(e.target.value as any)}>
                      <option value="info">إشعار معلوماتي</option>
                      <option value="promo">تحديث أو ميزة جديدة</option>
                      <option value="warning">تنبيه تشغيلي هام</option>
                    </Select>
                  </Field>
                  <Field label="نطاق البث">
                    <Select value={annTargetClinic} onChange={(e) => setAnnTargetClinic(e.target.value)}>
                      <option value="">جميع العيادات في المنصة</option>
                      {obs.clinics.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          عيادة محددة: {c.nameAr}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="نص الرسالة">
                  <Input value={annMsg} onChange={(e) => setAnnMsg(e.target.value)} placeholder="اكتب نص التعميم بوضوح" />
                </Field>
                <Button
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
                >
                  نشر التعميم الآن
                </Button>
              </Card>

              <Card className="space-y-3">
                <h3 className="font-semibold text-base text-ink">
                  التعاميم المنشورة ({obs.announcements.length})
                </h3>
                {obs.announcements.length === 0 ? (
                  <p className="text-xs text-muted">
                    لا توجد تعاميم منشورة حالياً. استخدم النموذج أعلاه لإرسال إشعار فوري للأطباء.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {obs.announcements.map((a: any) => (
                      <div
                        key={a.id}
                        className="p-3 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <strong>{a.title}</strong>: {a.message}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => sendCommand('TOGGLE_ANNOUNCEMENT', { announcementId: a.id })}
                          >
                            {a.active ? 'إخفاء مؤقت' : 'إعادة إظهار'}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => sendCommand('DELETE_ANNOUNCEMENT', { announcementId: a.id })}
                          >
                            حذف
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          ) : null}

          {/* القسم 10: حوكمة الذكاء الاصطناعي */}
          {activeModule === 'ai_cloud' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">حوكمة الذكاء الاصطناعي والمفاتيح السحابية</h2>

              <Card className="space-y-4">
                <h3 className="font-semibold text-base text-ink">مفتاح Google Gemini المركزي للمنصة</h3>
                <p className="text-xs text-ink-2">
                  الحالة الحالية:{' '}
                  <strong className="text-ok">
                    {flags.hasPlatformGeminiKey
                      ? 'مُفعّل ومُشفّر بخوارزمية AES-256-GCM'
                      : 'يعمل بالمحرك المحلي (أضف مفتاح Gemini لتفعيل التحليل السحابي)'}
                  </strong>
                </p>
                <div className="max-w-xl space-y-3">
                  <Field label="مفتاح Google Gemini API">
                    <Input
                      dir="ltr"
                      type="password"
                      value={platformGeminiKey}
                      onChange={(e) => setPlatformGeminiKey(e.target.value)}
                      placeholder="AIzaSy..."
                    />
                  </Field>
                  <Button
                    onClick={async () => {
                      await sendCommand('SET_PLATFORM_GEMINI_KEY', { geminiKey: platformGeminiKey });
                      setPlatformGeminiKey('');
                    }}
                  >
                    تشفير وحفظ المفتاح في الخزينة
                  </Button>
                </div>
              </Card>

              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold text-base text-ink">استهلاك حصص الذكاء الاصطناعي لكل عيادة</h3>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => sendCommand('RESET_CLINIC_AI_USAGE', { clinicId: 'ALL' })}
                  >
                    تصفير عداد الشهر لكل العيادات
                  </Button>
                </div>
                <div className="space-y-2 text-xs">
                  {obs.clinics.map((c: any) => (
                    <div
                      key={c.id}
                      className="p-3 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <strong>{c.nameAr}</strong>: استهلك <span className="tabular">{c.aiUsedThisMonth}</span> من أصل{' '}
                        <span className="tabular">{c.monthlyAiQuota}</span> عملية
                        {c.geminiByokConfigured ? ' (مفتاح خاص بالعيادة مربوط)' : ''}
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => sendCommand('RESET_CLINIC_AI_USAGE', { clinicId: c.id })}
                      >
                        تصفير عداد العيادة
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ) : null}

          {/* القسم 11: مفاتيح الطوارئ وقاعدة البيانات */}
          {activeModule === 'killswitches_db' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">مفاتيح الطوارئ وفحص قاعدة البيانات</h2>

              <div className="grid lg:grid-cols-2 gap-5">
                <Card className="space-y-4">
                  <h3 className="font-semibold text-base text-ink flex items-center gap-2">
                    <Power aria-hidden="true" className="w-4 h-4 text-brand-ink" />
                    <span>مفاتيح التحكم العام في خدمات المنصة</span>
                  </h3>
                  <div className="space-y-2">
                    {[
                      { key: 'registrationsOpen', label: 'فتح باب تسجيل العيادات الجديدة' },
                      { key: 'aiCopilotGlobalEnabled', label: 'تفعيل خدمات الذكاء الاصطناعي الطبي' },
                      { key: 'patientPortalGlobalEnabled', label: 'تفعيل بوابات المرضى والحجز الإلكتروني' },
                      { key: 'telemedicineGlobalEnabled', label: 'تفعيل غرف الفيديو والاستشارات عن بعد' },
                      { key: 'maintenanceMode', label: 'وضع الصيانة الشامل (إيقاف مؤقت للزوار)' },
                    ].map((item) => (
                      <label
                        key={item.key}
                        className="flex items-center justify-between gap-3 p-3 rounded-md bg-sunken border border-line min-h-11 text-xs"
                      >
                        <span className="font-medium text-ink">{item.label}</span>
                        <input
                          type="checkbox"
                          checked={Boolean(flags[item.key])}
                          onChange={(e) =>
                            sendCommand('UPDATE_GLOBAL_FLAGS', { [item.key]: e.target.checked })
                          }
                          className="w-4 h-4 accent-[var(--brand)]"
                        />
                      </label>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-line space-y-3">
                    <h4 className="text-sm font-semibold text-ink">حسابات التحصيل الرسمية للاشتراكات</h4>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="اسم المنصة الرسمي">
                        <Input
                          defaultValue={flags.platformBrandNameAr}
                          onBlur={(e) =>
                            sendCommand('UPDATE_GLOBAL_FLAGS', { platformBrandNameAr: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="عنوان إنستاباي الرسمي">
                        <Input
                          dir="ltr"
                          defaultValue={flags.instapayHandle}
                          onBlur={(e) =>
                            sendCommand('UPDATE_GLOBAL_FLAGS', { instapayHandle: e.target.value })
                          }
                        />
                      </Field>
                      <Field label="رقم محفظة فودافون كاش">
                        <Input
                          dir="ltr"
                          inputMode="tel"
                          defaultValue={flags.vodafoneCashNumber}
                          onBlur={(e) =>
                            sendCommand('UPDATE_GLOBAL_FLAGS', { vodafoneCashNumber: e.target.value })
                          }
                        />
                      </Field>
                    </div>
                  </div>

                  <Button
                    variant="danger"
                    onClick={() =>
                      setAdminDialog({
                        kind: 'confirm_action',
                        title: 'إبطال جميع جلسات المنصة فوراً',
                        description:
                          'سيتم تسجيل خروج جميع المستخدمين والأطباء النشطين عبر المنصة فوراً لإعادة المصادقة.',
                        confirmLabel: 'تأكيد إبطال جميع الجلسات',
                        action: 'NUKE_SESSIONS',
                        payload: { scope: 'GLOBAL' },
                      })
                    }
                    className="w-full"
                  >
                    إبطال جميع جلسات المنصة النشطة فوراً
                  </Button>
                </Card>

                <Card className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-base text-ink flex items-center gap-2">
                      <Database aria-hidden="true" className="w-4 h-4 text-brand-ink" />
                      <span>إحصاءات جداول قاعدة البيانات الحية</span>
                    </h3>
                    <a
                      href={`/api/ultra/${gateKey}/command?downloadBackup=1`}
                      className="min-h-11 px-3 rounded-md bg-brand hover:bg-brand-hover text-on-brand text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download aria-hidden="true" className="w-3.5 h-3.5" />
                      <span>تنزيل نسخة JSON الكاملة</span>
                    </a>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2 text-xs">
                    {(obs.dbTablesStats || []).map((t: any) => (
                      <div
                        key={t.table}
                        className="p-2.5 rounded-md bg-sunken border border-line flex items-center justify-between font-mono"
                      >
                        <span className="text-ink">{t.table}</span>
                        <span className="px-2 py-0.5 rounded bg-brand-soft text-brand-ink font-semibold tabular">
                          {t.rows}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          ) : null}

          {/* القسم 12: حصن الأمان وسجل التدقيق الشامل */}
          {activeModule === 'security_audit' && obs ? (
            <div className="space-y-5">
              <h2 className="font-display text-3xl font-semibold text-ink">حصن الأمان وسجل التدقيق الشامل</h2>

              <div className="grid lg:grid-cols-2 gap-5">
                <Card className="space-y-5">
                  <h3 className="font-semibold text-base text-ink flex items-center gap-2">
                    <Lock aria-hidden="true" className="w-4 h-4 text-brand-ink" />
                    <span>إعدادات الحماية الذاتية لحساب المالك السيادي</span>
                  </h3>

                  <div className="space-y-3 pb-4 border-b border-line">
                    <h4 className="text-xs font-semibold text-ink-2">
                      تدوير كلمة المرور السيادية (يتطلب ختم التأكيد الثانوي)
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="كلمة المرور الحالية">
                        <Input
                          dir="ltr"
                          type="password"
                          value={curUltraPass}
                          onChange={(e) => setCurUltraPass(e.target.value)}
                        />
                      </Field>
                      <Field label="كلمة المرور الجديدة (10 أحرف فأكثر)">
                        <Input
                          dir="ltr"
                          type="password"
                          value={newUltraPass}
                          onChange={(e) => setNewUltraPass(e.target.value)}
                        />
                      </Field>
                    </div>
                    <Button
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
                    >
                      تحديث كلمة المرور السيادية
                    </Button>
                  </div>

                  <div className="space-y-3 pb-4 border-b border-line">
                    <Field
                      label="القائمة البيضاء لعناوين IP المسموح لها بالدخول"
                      hint="اترك الحقل فارغاً للسماح بالدخول من أي عنوان بشرط رمز المصادقة الثنائية"
                    >
                      <Input
                        dir="ltr"
                        value={ipsInput}
                        onChange={(e) => setIpsInput(e.target.value)}
                        placeholder="IP1, IP2"
                      />
                    </Field>
                    <Button
                      variant="secondary"
                      onClick={() => sendCommand('UPDATE_ALLOWED_IPS', { ipsCsv: ipsInput })}
                    >
                      حفظ قائمة عناوين IP
                    </Button>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>
                        أكواد الطوارئ الصالحة المتبقية:{' '}
                        <strong className="tabular">{obs.vaultSecurity.remainingRecoveryCodes}</strong>
                      </span>
                      <Button size="sm" onClick={() => sendCommand('REGENERATE_RECOVERY_CODES')}>
                        توليد 8 أكواد طوارئ جديدة
                      </Button>
                    </div>

                    {obs.vaultSecurity.trustedDevices.length === 0 ? (
                      <p className="text-xs text-muted">لا توجد أجهزة موثوقة محفوظة حالياً.</p>
                    ) : (
                      obs.vaultSecurity.trustedDevices.map((dev: any) => (
                        <div
                          key={dev.id}
                          className="p-3 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-ink">{dev.label}</div>
                            <div className="text-muted font-mono" dir="ltr">
                              IP: {dev.ipAddress} · FP: {dev.fingerprintHash.slice(0, 12)}
                            </div>
                          </div>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => sendCommand('REVOKE_TRUSTED_DEVICE', { deviceId: dev.id })}
                          >
                            سحب الثقة
                          </Button>
                        </div>
                      ))
                    )}
                  </div>
                </Card>

                <Card className="space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h3 className="font-semibold text-base text-ink flex items-center gap-2">
                      <Eye aria-hidden="true" className="w-4 h-4 text-brand-ink" />
                      <span>سجل التدقيق الشامل للعمليات</span>
                    </h3>
                    <div className="w-full sm:w-56">
                      <Field label="تصفية سجل التدقيق">
                        <Input
                          type="search"
                          value={auditSearch}
                          onChange={(e) => setAuditSearch(e.target.value)}
                          placeholder="ابحث بالعملية أو الفاعل"
                        />
                      </Field>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-[460px] overflow-y-auto text-xs">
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
                          className="p-3 rounded-md bg-sunken border border-line space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-brand-soft text-brand-ink font-mono">
                              {log.action}
                            </span>
                            <span className="text-muted tabular">
                              {new Date(log.createdAt).toLocaleString('ar-EG')}
                            </span>
                          </div>
                          <div className="font-semibold text-ink">
                            {log.actorName} <span className="text-muted font-normal">({log.actorRole})</span>
                          </div>
                          <p className="text-ink-2">{log.details}</p>
                        </div>
                      ))}
                  </div>
                </Card>
              </div>
            </div>
          ) : null}
        </main>
      </div>

      {/* قائمة أقسام اللوحة على الهاتف */}
      <DialogModal
        open={mobileNavOpen}
        title="أقسام اللوحة الإدارية العليا"
        onClose={() => setMobileNavOpen(false)}
      >
        <div className="space-y-3 max-h-[70vh] overflow-y-auto">
          {sidebarGroups.map((grp) => (
            <div key={grp.groupLabel} className="space-y-1.5">
              <div className="text-xs font-semibold text-muted">{grp.groupLabel}</div>
              {grp.items.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <Button
                    key={item.id}
                    variant={active ? 'primary' : 'secondary'}
                    onClick={() => {
                      setActiveModule(item.id);
                      setGlobalQuery('');
                      setMobileNavOpen(false);
                    }}
                    className="w-full justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon aria-hidden="true" className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined ? <span className="tabular text-xs">{item.badge}</span> : null}
                  </Button>
                );
              })}
            </div>
          ))}
        </div>
      </DialogModal>

      {/* نافذة ختم التأكيد الثانوي */}
      <DialogModal
        open={stepUpModalOpen}
        title="ختم التأكيد السيادي الثانوي"
        description="أدخل الرمز المكون من 6 أرقام من تطبيق المصادقة لفتح العمليات الحساسة (الحذف النهائي، قطع الجلسات، أو تدوير المفاتيح) لمدة 5 دقائق."
        onClose={() => setStepUpModalOpen(false)}
      >
        <form onSubmit={handleVerifyStepUp} className="space-y-4">
          <Field label="رمز تطبيق المصادقة (6 أرقام)">
            <Input
              required
              dir="ltr"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={stepUpCode}
              onChange={(e) => setStepUpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              className="text-center text-lg tracking-widest tabular"
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              تفعيل الختم الآن
            </Button>
            <Button variant="secondary" onClick={() => setStepUpModalOpen(false)}>
              إلغاء
            </Button>
          </div>
        </form>
      </DialogModal>

      {/* نوافذ الإجراءات المحكومة بدلاً من window.prompt و window.confirm */}
      <DialogModal
        open={adminDialog?.kind === 'reset_password'}
        title={
          adminDialog?.kind === 'reset_password'
            ? `تغيير كلمة سر ${adminDialog.userName}`
            : 'تغيير كلمة السر'
        }
        description={
          adminDialog?.kind === 'reset_password'
            ? `سيتم تحديث كلمة السر للحساب (${adminDialog.userEmail}) فوراً.`
            : undefined
        }
        onClose={() => setAdminDialog(null)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (adminDialog?.kind !== 'reset_password') return;
            await sendCommand('RESET_USER_PASSWORD', {
              userId: adminDialog.userId,
              newPassword: dlgPass,
            });
            setAdminDialog(null);
          }}
          className="space-y-4"
        >
          <Field label="كلمة المرور الجديدة (8 أحرف على الأقل)">
            <Input
              required
              type="password"
              dir="ltr"
              minLength={8}
              value={dlgPass}
              onChange={(e) => setDlgPass(e.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              حفظ كلمة السر الجديدة
            </Button>
            <Button variant="secondary" onClick={() => setAdminDialog(null)}>
              إلغاء
            </Button>
          </div>
        </form>
      </DialogModal>

      <DialogModal
        open={adminDialog?.kind === 'edit_patient'}
        title="تعديل بيانات المريض وكود البوابة"
        onClose={() => setAdminDialog(null)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (adminDialog?.kind !== 'edit_patient') return;
            await sendCommand('UPDATE_PATIENT_GLOBAL', {
              patientId: adminDialog.patientId,
              fullName: dlgPatName,
              phone: dlgPatPhone,
              portalPinCode: dlgPatPin,
            });
            setAdminDialog(null);
          }}
          className="space-y-4"
        >
          <Field label="اسم المريض">
            <Input required value={dlgPatName} onChange={(e) => setDlgPatName(e.target.value)} />
          </Field>
          <Field label="رقم الهاتف">
            <Input
              required
              type="tel"
              dir="ltr"
              inputMode="tel"
              value={dlgPatPhone}
              onChange={(e) => setDlgPatPhone(e.target.value)}
            />
          </Field>
          <Field label="كود فتح البوابة (PIN)">
            <Input
              required
              dir="ltr"
              inputMode="numeric"
              value={dlgPatPin}
              onChange={(e) => setDlgPatPin(e.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              حفظ التعديلات
            </Button>
            <Button variant="secondary" onClick={() => setAdminDialog(null)}>
              إلغاء
            </Button>
          </div>
        </form>
      </DialogModal>

      <DialogModal
        open={adminDialog?.kind === 'edit_plan'}
        title={adminDialog?.kind === 'edit_plan' ? `تعديل ${adminDialog.nameAr}` : 'تعديل الباقة'}
        onClose={() => setAdminDialog(null)}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (adminDialog?.kind !== 'edit_plan') return;
            await sendCommand('UPDATE_PLAN', {
              id: adminDialog.planId,
              priceMonthlyEgp: dlgPlanPrice,
              maxBranches: dlgPlanBranches,
              maxDoctors: dlgPlanDoctors,
              monthlyAiQuota: dlgPlanAi,
            });
            setAdminDialog(null);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="السعر الشهري (ج.م)">
              <Input
                type="number"
                inputMode="numeric"
                value={dlgPlanPrice}
                onChange={(e) => setDlgPlanPrice(Number(e.target.value))}
              />
            </Field>
            <Field label="الحد الأقصى للفروع">
              <Input
                type="number"
                inputMode="numeric"
                value={dlgPlanBranches}
                onChange={(e) => setDlgPlanBranches(Number(e.target.value))}
              />
            </Field>
            <Field label="الحد الأقصى للأطباء">
              <Input
                type="number"
                inputMode="numeric"
                value={dlgPlanDoctors}
                onChange={(e) => setDlgPlanDoctors(Number(e.target.value))}
              />
            </Field>
            <Field label="حصة الذكاء الاصطناعي شهرياً">
              <Input
                type="number"
                inputMode="numeric"
                value={dlgPlanAi}
                onChange={(e) => setDlgPlanAi(Number(e.target.value))}
              />
            </Field>
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              حفظ حدود وتسعير الباقة
            </Button>
            <Button variant="secondary" onClick={() => setAdminDialog(null)}>
              إلغاء
            </Button>
          </div>
        </form>
      </DialogModal>

      <DialogModal
        open={adminDialog?.kind === 'confirm_action'}
        title={adminDialog?.kind === 'confirm_action' ? adminDialog.title : 'تأكيد العملية'}
        description={adminDialog?.kind === 'confirm_action' ? adminDialog.description : undefined}
        onClose={() => setAdminDialog(null)}
      >
        <div className="flex gap-2 pt-2">
          <Button
            variant="danger"
            onClick={async () => {
              if (adminDialog?.kind !== 'confirm_action') return;
              const { action, payload } = adminDialog;
              setAdminDialog(null);
              await sendCommand(action, payload);
            }}
            className="flex-1"
          >
            {adminDialog?.kind === 'confirm_action' ? adminDialog.confirmLabel : 'تأكيد'}
          </Button>
          <Button variant="secondary" onClick={() => setAdminDialog(null)}>
            تراجع
          </Button>
        </div>
      </DialogModal>
    </div>
  );
}
