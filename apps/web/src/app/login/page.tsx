'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Button, Callout, Field, Input, Wordmark } from '@/components/ui';

const DEMO_ACCOUNTS: Array<[string, string, string]> = [
  ['الدكتور', 'dr.karim@shifacloud.demo', 'Doctor@2026!'],
  ['التمريض', 'nurse.mona@shifacloud.demo', 'Nurse@2026!'],
  ['الاستقبال', 'sara.desk@shifacloud.demo', 'Desk@2026!'],
];

export default function ClinicLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'البريد أو كلمة السر مش صح');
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
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Form column */}
      <div className="flex flex-col px-6 sm:px-12 py-8">
        <Link href="/" className="self-start">
          <Wordmark size="md" />
        </Link>

        <div className="flex-1 flex items-center py-12">
          <div className="w-full max-w-sm mx-auto space-y-8">
            <div className="space-y-2">
              <h1 className="font-display text-4xl font-semibold text-ink">أهلاً بيك</h1>
              <p className="text-sm text-muted">ادخل بحسابك في العيادة.</p>
            </div>

            {error ? <Callout tone="danger">{error}</Callout> : null}

            <form onSubmit={handleSubmit} className="space-y-5">
              <Field label="البريد الإلكتروني">
                <Input
                  required
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="doctor@clinic.com"
                />
              </Field>
              <Field label="كلمة السر">
                <Input
                  required
                  type="password"
                  dir="ltr"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              <Button type="submit" size="lg" disabled={loading} className="w-full">
                {loading ? 'بنتأكد…' : 'دخول'}
              </Button>
            </form>

            <div className="pt-6 border-t border-line space-y-2.5">
              <p className="text-xs text-muted">جرّب بحساب تجريبي:</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {DEMO_ACCOUNTS.map(([label, demoEmail, demoPass]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setEmail(demoEmail);
                      setPassword(demoPass);
                    }}
                    className="text-brand-ink hover:underline underline-offset-4 cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-sm text-ink-2">
              عيادتك لسه مش على شفاء؟{' '}
              <Link href="/register" className="text-brand-ink font-medium hover:underline underline-offset-4">
                سجّلها في دقيقة
              </Link>
            </p>
          </div>
        </div>

        <p className="text-xs text-muted">© {new Date().getFullYear()} شفاء</p>
      </div>

      {/* Quiet brand panel */}
      <aside className="hidden lg:flex flex-col justify-center gap-10 bg-sunken border-s border-line px-14 xl:px-20">
        <p className="font-display text-4xl font-semibold leading-snug text-ink max-w-md">
          الطابور، والكشف، والروشتة، ومتابعة المريض من البيت. في مكان واحد.
        </p>
        <figure className="rounded-lg border border-line bg-surface p-2 shadow-xl max-w-xl">
          <img
            src="/screens/cockpit-patient.webp"
            alt="رأس ملف المريض في شاشة الكشف"
            className="block w-full h-auto rounded-md"
          />
        </figure>
      </aside>
    </div>
  );
}
