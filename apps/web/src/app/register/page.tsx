'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CURRENCIES, SPECIALTY_CATALOG, type CurrencyCode, type MedicalSpecialty } from '@shifa/shared';
import { Button, Callout, Field, Input, Select, Wordmark } from '@/components/ui';

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="grid md:grid-cols-12 gap-6 py-8 border-t border-line first:border-t-0 first:pt-0">
      <div className="md:col-span-4 space-y-1">
        <h2 className="font-semibold text-ink">{title}</h2>
        {hint ? <p className="text-xs text-muted leading-relaxed">{hint}</p> : null}
      </div>
      <div className="md:col-span-8 space-y-5">{children}</div>
    </section>
  );
}

export default function RegisterClinicPage() {
  const [doctorNameAr, setDoctorNameAr] = useState('');
  const [doctorNameEn, setDoctorNameEn] = useState('');
  const [clinicNameAr, setClinicNameAr] = useState('');
  const [clinicSlug, setClinicSlug] = useState('');
  const [specialty, setSpecialty] = useState<MedicalSpecialty>('internal_medicine');
  const [currency, setCurrency] = useState<CurrencyCode>('EGP');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [branchAddress, setBranchAddress] = useState('');
  const [consultationFee, setConsultationFee] = useState(400);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register-clinic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorNameAr,
          doctorNameEn,
          clinicNameAr,
          clinicSlug,
          specialty,
          currency,
          countryCode: '+20',
          phone,
          email,
          password,
          branchAddress,
          consultationFee,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'ما قدرناش نسجّل العيادة');
        setLoading(false);
        return;
      }
      window.location.href = json.redirectTo || '/clinic';
    } catch {
      setError('مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-line">
        <div className="max-w-4xl mx-auto px-5 min-h-16 flex items-center justify-between">
          <Link href="/" className="min-h-11 inline-flex items-center">
            <Wordmark size="md" />
          </Link>
          <p className="text-sm text-ink-2">
            عندك حساب؟{' '}
            <Link href="/login" className="text-brand-ink font-medium hover:underline underline-offset-4">
              دخول العيادة
            </Link>
          </p>
        </div>
      </header>

      <main id="main-content" className="max-w-4xl mx-auto px-5 py-10 md:py-16">
        <div className="max-w-xl space-y-3 mb-10">
          <h1 className="font-display text-4xl md:text-5xl font-semibold text-ink leading-tight">سجّل عيادتك</h1>
          <p className="text-ink-2">
            ١٤ يوم مجاناً بكل المميزات، من غير كارت بنكي. البيانات دي بتظهر في الروشتة وبوابة المرضى، وتقدر
            تعدّلها بعدين.
          </p>
        </div>

        {error ? (
          <Callout tone="danger" className="mb-8">
            {error}
          </Callout>
        ) : null}

        <form onSubmit={handleSubmit} className="bg-surface border border-line rounded-lg p-6 md:p-10">
          <Section title="الدكتور" hint="الاسم كما سيُطبع في ترويسة الروشتة.">
            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="اسم الطبيب بالعربية">
                <Input
                  required
                  autoComplete="name"
                  value={doctorNameAr}
                  onChange={(e) => setDoctorNameAr(e.target.value)}
                  placeholder="الاسم الثلاثي مع اللقب"
                />
              </Field>
              <Field label="اسم الطبيب بالإنجليزية" hint="اختياري للترويسة الإنجليزية">
                <Input
                  dir="ltr"
                  value={doctorNameEn}
                  onChange={(e) => setDoctorNameEn(e.target.value)}
                  placeholder="Dr. Full Name"
                />
              </Field>
            </div>
          </Section>

          <Section title="العيادة" hint="الرابط المختصر هو عنوان بوابة الحجز والمتابعة الخاصة بمرضاك.">
            <Field label="اسم العيادة أو المركز الطبي">
              <Input
                required
                value={clinicNameAr}
                onChange={(e) => setClinicNameAr(e.target.value)}
                placeholder="اكتب اسم العيادة"
              />
            </Field>
            <Field label="رابط بوابة المرضى" htmlFor="register-clinic-slug" hint="حروف إنجليزية صغيرة وأرقام وشرطة فقط">
              <div className="flex items-stretch" dir="ltr">
                <span className="inline-flex items-center px-3 rounded-s-md border border-e-0 border-line-strong bg-sunken text-sm text-muted">
                  /c/
                </span>
                <Input
                  id="register-clinic-slug"
                  required
                  dir="ltr"
                  value={clinicSlug}
                  onChange={(e) => setClinicSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                  placeholder="clinic-slug"
                  className="rounded-s-none"
                />
              </div>
            </Field>
            <div className="grid sm:grid-cols-3 gap-5">
              <Field label="التخصص الطبي">
                <Select value={specialty} onChange={(e) => setSpecialty(e.target.value as MedicalSpecialty)}>
                  {Object.values(SPECIALTY_CATALOG).map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.nameAr}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="البلد والعملة">
                <Select value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
                  {Object.entries(CURRENCIES).map(([code, meta]) => (
                    <option key={code} value={code}>
                      {meta.countryAr} ({meta.symbolAr})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="سعر الكشف الأساسي">
                <Input
                  type="number"
                  inputMode="numeric"
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(Number(e.target.value))}
                />
              </Field>
            </div>
            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="موبايل العيادة أو واتساب">
                <Input
                  required
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                />
              </Field>
              <Field label="عنوان الفرع الرئيسي">
                <Input
                  required
                  autoComplete="street-address"
                  value={branchAddress}
                  onChange={(e) => setBranchAddress(e.target.value)}
                  placeholder="المنطقة، اسم الشارع، رقم العقار"
                />
              </Field>
            </div>
          </Section>

          <Section title="بيانات الدخول" hint="ستدخل بهذه البيانات على حساب الطبيب المالك للعيادة.">
            <div className="grid sm:grid-cols-2 gap-5">
              <Field label="البريد الإلكتروني">
                <Input
                  required
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@example.com"
                />
              </Field>
              <Field label="كلمة السر" hint="٨ حروف أو أرقام على الأقل">
                <Input
                  required
                  type="password"
                  dir="ltr"
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            </div>
          </Section>

          <div className="pt-8 border-t border-line flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-muted">١٤ يوم مجاناً من غير كارت بنكي.</p>
            <Button type="submit" size="lg" disabled={loading}>
              {loading ? 'جاري تجهيز العيادة...' : 'إنشاء العيادة والدخول لشاشة الكشف'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
