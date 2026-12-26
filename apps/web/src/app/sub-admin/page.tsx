'use client';

import React, { useEffect, useState } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';

export default function RestrictedSubAdminPage() {
  const [data, setData] = useState<any>(null);

  const load = async () => {
    const res = await fetch('/api/sub-admin', { cache: 'no-store' });
    if (res.status === 403) {
      window.location.href = '/login';
      return;
    }
    if (res.ok) setData(await res.json());
  };

  useEffect(() => {
    load();
  }, []);

  if (!data) {
    return <div className="min-h-screen flex items-center justify-center">جاري التحميل...</div>;
  }

  return (
    <div className="min-h-screen bg-bg text-ink p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-brand-ink" />
            <div>
              <h1 className="font-bold text-lg">لوحة المشرف المساعد المقيد (Sub-Admin)</h1>
              <p className="text-xs text-muted">
                صلاحيات محدودة لمراجعة إيصالات الاشتراكات ودعم العيادات تحت رقابة Ultra Admin
              </p>
            </div>
          </div>
          <button
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            className="px-3 py-1.5 rounded-xl bg-danger-soft text-danger text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>خروج</span>
          </button>
        </header>

        <div className="p-5 rounded-2xl bg-surface border border-line space-y-3">
          <h2 className="font-bold text-sm">إيصالات الدفع بانتظار المراجعة ({data.pendingPayments.length})</h2>
          {data.pendingPayments.map((p: any) => (
            <div
              key={p.id}
              className="p-3 rounded-xl bg-sunken border border-line flex items-center justify-between text-xs"
            >
              <div>
                <strong>{p.clinicName}</strong> — {p.amount} {p.currency} ({p.method}) • مرجع:{' '}
                <span className="font-mono text-warn">{p.referenceNumber}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={async () => {
                    await fetch('/api/sub-admin', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ paymentId: p.id, decision: 'approved' }),
                    });
                    load();
                  }}
                  className="px-3 py-1 rounded-lg bg-brand text-on-brand font-bold cursor-pointer"
                >
                  اعتماد
                </button>
                <button
                  onClick={async () => {
                    await fetch('/api/sub-admin', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ paymentId: p.id, decision: 'rejected' }),
                    });
                    load();
                  }}
                  className="px-3 py-1 rounded-lg bg-danger text-on-brand font-bold cursor-pointer"
                >
                  رفض
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
