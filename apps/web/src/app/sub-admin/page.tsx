'use client';

import React, { useEffect, useState } from 'react';
import { LogOut, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useAppUi } from '@/components/providers';
import { Button, Callout, Card, Wordmark } from '@/components/ui';

export default function RestrictedSubAdminPage() {
  const { theme, toggleTheme } = useAppUi();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      const res = await fetch('/api/sub-admin', { cache: 'no-store' });
      if (res.status === 403 || res.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (!res.ok) {
        setError('تعذر تحميل قائمة إيصالات الاشتراكات حالياً.');
        return;
      }
      setData(await res.json());
    } catch {
      setError('انقطع الاتصال بالخادم. تحقق من الشبكة وحاول مجدداً.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!data && error) {
    return (
      <main id="main-content" className="min-h-screen bg-bg text-ink flex items-center justify-center p-6">
        <Card className="max-w-md w-full space-y-4">
          <Callout tone="danger" title="تعذر فتح اللوحة">
            {error}
          </Callout>
          <Button onClick={load} className="w-full">
            إعادة المحاولة
          </Button>
        </Card>
      </main>
    );
  }

  if (!data) {
    return (
      <main id="main-content" className="min-h-screen bg-bg text-ink-2 flex items-center justify-center p-6">
        جاري تحميل إيصالات الاشتراكات المعلقة...
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="border-b border-line bg-surface">
        <div className="max-w-4xl mx-auto px-5 min-h-16 flex flex-wrap items-center justify-between gap-3 py-2">
          <div className="flex items-center gap-3">
            <Wordmark size="sm" />
            <span className="h-5 w-px bg-line" aria-hidden="true" />
            <div className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" className="w-5 h-5 text-brand-ink" />
              <div>
                <h1 className="font-semibold text-sm text-ink">لوحة المشرف المساعد المقيد</h1>
                <p className="text-xs text-muted">مراجعة إيصالات تجديد الاشتراكات تحت إشراف المالك السيادي</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun aria-hidden="true" className="w-4 h-4" /> : <Moon aria-hidden="true" className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الليلي'}</span>
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.href = '/login';
              }}
            >
              <LogOut aria-hidden="true" className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </Button>
          </div>
        </div>
      </header>

      <main id="main-content" className="max-w-4xl mx-auto px-5 py-8 space-y-6">
        {error ? <Callout tone="warn">{error}</Callout> : null}

        <Card className="space-y-4">
          <h2 className="font-semibold text-base text-ink">
            إيصالات الدفع بانتظار المراجعة <span className="tabular text-muted">({data.pendingPayments.length})</span>
          </h2>

          {data.pendingPayments.length === 0 ? (
            <p className="text-sm text-muted py-4">
              لا توجد إيصالات دفع معلقة حالياً. ستظهر هنا طلبات التحويل فور إرسالها من العيادات.
            </p>
          ) : (
            <div className="space-y-3">
              {data.pendingPayments.map((p: any) => (
                <div
                  key={p.id}
                  className="p-4 rounded-md bg-sunken border border-line flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="font-semibold text-ink">
                      {p.clinicName}: <span className="tabular">{p.amount}</span> {p.currency} ({p.method})
                    </div>
                    <div className="text-xs text-muted">
                      رقم المرجع: <span className="tabular font-semibold text-warn">{p.referenceNumber}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={async () => {
                        await fetch('/api/sub-admin', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ paymentId: p.id, decision: 'approved' }),
                        });
                        load();
                      }}
                    >
                      اعتماد التفعيل
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={async () => {
                        await fetch('/api/sub-admin', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ paymentId: p.id, decision: 'rejected' }),
                        });
                        load();
                      }}
                    >
                      رفض الإيصال
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
