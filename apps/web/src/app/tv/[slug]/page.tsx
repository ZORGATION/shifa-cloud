'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { io } from 'socket.io-client';
import { Button, Callout, LeafMark } from '@/components/ui';

export default function WaitingRoomTvPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [data, setData] = useState<any>(null);
  const [loadError, setLoadError] = useState('');
  const [flashCall, setFlashCall] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const announceArabicVoice = (queueNumber: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const utter = new SpeechSynthesisUtterance(`رقم الدور ${queueNumber}، تفضل بالدخول إلى غرفة الكشف`);
      utter.lang = 'ar-SA';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch {
      // قد يمنع المتصفح النطق التلقائي قبل أول تفاعل من الشاشة
    }
  };

  const fetchQueue = useCallback(async () => {
    try {
      const res = await fetch(`/api/public/clinic/${slug}`, { cache: 'no-store' });
      if (!res.ok) {
        setLoadError('تعذر العثور على شاشة انتظار هذه العيادة.');
        return;
      }
      setLoadError('');
      setData(await res.json());
    } catch {
      setLoadError('انقطع الاتصال بخادم الطابور. تتم إعادة المحاولة تلقائياً.');
    }
  }, [slug]);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    fetchQueue();
    const poll = setInterval(fetchQueue, 8000);
    const workerUrl = process.env.NEXT_PUBLIC_REALTIME_URL || 'http://localhost:4001';
    const socket = io(workerUrl, { transports: ['websocket', 'polling'], reconnectionAttempts: 3 });
    socket.on('connect', () => socket.emit('join_public_queue', slug));
    socket.on('queue_updated', () => fetchQueue());
    socket.on('queue_called', (payload: any) => {
      setFlashCall(true);
      setTimeout(() => setFlashCall(false), 4000);
      if (payload?.queueNumber) announceArabicVoice(payload.queueNumber);
      fetchQueue();
    });
    return () => {
      clearInterval(poll);
      socket.disconnect();
    };
  }, [slug, fetchQueue]);

  if (!data && loadError) {
    return (
      <main id="main-content" className="dark min-h-screen bg-bg text-ink flex items-center justify-center p-8">
        <div className="max-w-md w-full bg-surface border border-line rounded-lg p-6 space-y-4">
          <Callout tone="danger" title="شاشة الانتظار غير متصلة">
            {loadError}
          </Callout>
          <Button onClick={fetchQueue} className="w-full">
            إعادة الاتصال الآن
          </Button>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main id="main-content" className="dark min-h-screen bg-bg text-ink-2 flex items-center justify-center gap-3 text-xl">
        <LeafMark className="w-9 h-9 text-brand-ink" />
        <span>جاري تحميل شاشة انتظار المرضى...</span>
      </main>
    );
  }

  const waitingTickets = (data.liveQueue?.tickets || []).filter(
    (t: any) => t.status === 'waiting' || t.status === 'vitals_room',
  );

  return (
    <div className="dark min-h-screen bg-bg text-ink px-6 py-6 md:px-10 md:py-8 xl:px-16 xl:py-12 flex flex-col">
      <header className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-line">
        <div className="flex items-center gap-4">
          <LeafMark className="w-11 h-11 text-brand-ink shrink-0" />
          <div>
            <h1 className="font-display text-4xl md:text-5xl xl:text-6xl font-semibold leading-tight">
              {data.clinic.nameAr}
            </h1>
            <p className="text-lg md:text-xl text-muted mt-1">{data.clinic.specialtyLabelAr}</p>
          </div>
        </div>
        <div className="font-display text-4xl md:text-5xl tabular text-ink-2">
          {now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </header>

      {loadError ? (
        <div className="pt-4">
          <Callout tone="warn">{loadError}</Callout>
        </div>
      ) : null}

      <main id="main-content" className="flex-1 grid lg:grid-cols-12 gap-8 xl:gap-12 py-8">
        <section
          aria-live="polite"
          className={`lg:col-span-7 rounded-lg border p-8 flex flex-col items-center justify-center text-center transition-colors ${
            flashCall ? 'bg-brand-soft border-brand' : 'bg-surface border-line'
          }`}
        >
          <p className="text-xl md:text-2xl text-muted">رقم الدور الحالي في غرفة الكشف</p>
          <div className="font-display text-[120px] sm:text-[180px] xl:text-[250px] font-semibold leading-none tabular text-ink mt-4">
            {data.liveQueue.currentServingNumber ?? '–'}
          </div>
          <p className="text-2xl md:text-4xl font-semibold mt-6 text-ink-2">
            {data.liveQueue.currentServingMaskedName || 'بانتظار نداء الدور التالي'}
          </p>
        </section>

        <section className="lg:col-span-5 flex flex-col">
          <h2 className="text-xl md:text-2xl text-muted pb-4 border-b border-line">
            الأدوار القادمة <span className="tabular">({waitingTickets.length})</span>
          </h2>
          {waitingTickets.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-lg text-muted border-b border-line">
              لا يوجد مرضى في قائمة الانتظار حالياً.
            </div>
          ) : (
            <ol className="flex-1">
              {waitingTickets.slice(0, 6).map((t: any) => (
                <li key={t.id} className="flex items-center justify-between gap-4 py-5 border-b border-line">
                  <div className="flex items-baseline gap-5 min-w-0">
                    <span className="font-display text-5xl md:text-6xl font-semibold tabular text-brand-ink w-20 shrink-0">
                      {t.queueNumber}
                    </span>
                    <span className="text-2xl md:text-3xl font-semibold truncate">{t.maskedName}</span>
                  </div>
                  <span className="text-base md:text-xl text-muted shrink-0">
                    {t.status === 'vitals_room' ? 'غرفة التمريض' : 'في الانتظار'}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>

      <footer className="pt-6 border-t border-line flex flex-wrap items-center justify-between gap-4 text-base md:text-lg text-muted">
        <span>تابع دورك وروشتاتك من هاتفك بمسح رمز QR المطبوع على الروشتة.</span>
        <span className="font-display text-2xl text-ink-2">شفاء</span>
      </footer>
    </div>
  );
}
