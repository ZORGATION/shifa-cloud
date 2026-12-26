'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { io } from 'socket.io-client';
import { LeafMark } from '@/components/ui';

export default function WaitingRoomTvPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [data, setData] = useState<any>(null);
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
      // ignore autoplay block
    }
  };

  const fetchQueue = useCallback(async () => {
    const res = await fetch(`/api/public/clinic/${slug}`, { cache: 'no-store' });
    if (res.ok) {
      setData(await res.json());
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

  if (!data) {
    return (
      <div className="dark min-h-screen bg-bg text-muted flex items-center justify-center text-2xl">
        <LeafMark className="w-10 h-10 text-brand-ink animate-pulse" />
      </div>
    );
  }

  const waitingTickets = (data.liveQueue?.tickets || []).filter(
    (t: any) => t.status === 'waiting' || t.status === 'vitals_room',
  );

  return (
    <div className="dark min-h-screen bg-bg text-ink px-10 py-8 xl:px-16 xl:py-12 flex flex-col">
      <header className="flex items-end justify-between gap-8 pb-8 border-b border-line">
        <div className="flex items-center gap-5">
          <LeafMark className="w-12 h-12 text-brand-ink" />
          <div>
            <h1 className="font-display text-5xl xl:text-6xl font-semibold leading-tight">{data.clinic.nameAr}</h1>
            <p className="text-xl text-muted mt-1">{data.clinic.specialtyLabelAr}</p>
          </div>
        </div>
        <div className="font-display text-5xl tabular text-ink-2">
          {now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
        </div>
      </header>

      <main className="flex-1 grid grid-cols-12 gap-12 py-10">
        {/* Now serving */}
        <section
          className={`col-span-7 rounded-lg border flex flex-col items-center justify-center text-center transition-colors duration-500 ${
            flashCall ? 'bg-brand-soft border-brand' : 'bg-surface border-line'
          }`}
        >
          <p className="text-2xl text-muted">الدور دلوقتي</p>
          <div className="font-display text-[200px] xl:text-[260px] font-semibold leading-none tabular text-ink mt-4">
            {data.liveQueue.currentServingNumber ?? '–'}
          </div>
          <p className="text-4xl font-semibold mt-6 text-ink-2">
            {data.liveQueue.currentServingMaskedName || 'في انتظار نداء الدكتور'}
          </p>
        </section>

        {/* Next up */}
        <section className="col-span-5 flex flex-col">
          <h2 className="text-2xl text-muted pb-4 border-b border-line">
            اللي عليهم الدور <span className="tabular">({waitingTickets.length})</span>
          </h2>
          <ol className="flex-1">
            {waitingTickets.slice(0, 6).map((t: any) => (
              <li key={t.id} className="flex items-center justify-between gap-6 py-6 border-b border-line">
                <div className="flex items-baseline gap-6">
                  <span className="font-display text-6xl font-semibold tabular text-brand-ink w-20">{t.queueNumber}</span>
                  <span className="text-3xl font-semibold">{t.maskedName}</span>
                </div>
                <span className="text-xl text-muted">{t.status === 'vitals_room' ? 'عند التمريض' : 'منتظر'}</span>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="pt-6 border-t border-line flex items-center justify-between text-lg text-muted">
        <span>تابع دورك وروشتاتك من موبايلك بمسح رمز QR اللي على الروشتة.</span>
        <span className="font-display text-2xl text-ink-2">شفاء</span>
      </footer>
    </div>
  );
}
