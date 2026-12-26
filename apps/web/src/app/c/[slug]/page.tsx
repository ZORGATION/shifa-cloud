'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Lock,
  Video,
} from 'lucide-react';
import { LeafMark } from '@/components/ui';
import { formatCurrency } from '@shifa/shared';

function PrivateClinicPatientPortalInner() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = params.slug;
  const qrFromUrl = searchParams.get('qr') || '';

  const [publicData, setPublicData] = useState<any>(null);
  const [tab, setTab] = useState<'booking' | 'portal'>(qrFromUrl ? 'portal' : 'booking');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Portal Auth
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [familyRecords, setFamilyRecords] = useState<any[] | null>(null);
  const [activeMemberIdx, setActiveMemberIdx] = useState(0);

  // Booking Form
  const [bookName, setBookName] = useState('');
  const [bookPhone, setBookPhone] = useState('');
  const [bookType, setBookType] = useState<'new_visit' | 'followup' | 'telemedicine'>('new_visit');
  const [bookDate, setBookDate] = useState(new Date().toISOString().slice(0, 10));
  const [bookNotes, setBookNotes] = useState('');
  const [bookedResult, setBookedResult] = useState<any>(null);

  // Home Vitals Logger
  const [homeSys, setHomeSys] = useState('');
  const [homeDia, setHomeDia] = useState('');
  const [homeSugar, setHomeSugar] = useState('');
  const [homeWeight, setHomeWeight] = useState('');
  const [homeTemp, setHomeTemp] = useState('');
  const [homeSymptom, setHomeSymptom] = useState('');

  // Home Lab Upload & Chat
  const [homeLabTitle, setHomeLabTitle] = useState('');
  const [homeLabNotes, setHomeLabNotes] = useState('');
  const [homeLabUrl, setHomeLabUrl] = useState('');
  const [patMessage, setPatMessage] = useState('');

  const loadClinic = useCallback(
    async (opts?: { phone?: string; pin?: string; qr?: string }) => {
      const qs = new URLSearchParams();
      if (opts?.qr) qs.set('qr', opts.qr);
      if (opts?.phone && opts?.pin) {
        qs.set('phone', opts.phone);
        qs.set('pin', opts.pin);
      }
      const res = await fetch(`/api/public/clinic/${slug}?${qs.toString()}`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        setPublicData(json);
        if (json.authenticatedFamilyPortal) {
          setFamilyRecords(json.authenticatedFamilyPortal);
          setTab('portal');
        }
      }
    },
    [slug],
  );

  useEffect(() => {
    loadClinic({ qr: qrFromUrl || undefined });
  }, [loadClinic, qrFromUrl]);

  if (!publicData) {
    return (
      <div className="min-h-screen flex items-center justify-center text-brand-ink font-semibold">
        بنفتح البوابة…
      </div>
    );
  }

  const clinic = publicData.clinic;
  const activePortalRecord = familyRecords?.[activeMemberIdx] || null;
  const cardCls = `rounded-lg border p-5 md:p-6 bg-surface border-line`;
  const inputCls = `w-full h-11 px-3.5 rounded-md border text-sm bg-surface border-line-strong text-ink transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15`;

  return (
    <div className="min-h-screen pb-14">
      {/* Dedicated Private Doctor Header (Zero Competitor Ads!) */}
      <header className="bg-surface border-b border-line">
        <div className="max-w-3xl mx-auto px-5 py-8 flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <LeafMark className="w-9 h-9 text-brand-ink" />
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-semibold text-ink">{clinic.nameAr}</h1>
              <p className="text-xs md:text-sm text-muted">{clinic.specialtyLabelAr}</p>
            </div>
          </div>

          {/* Live Waiting Room Counter on Mobile */}
          <div className="flex items-end gap-4">
            <div className="text-xs text-muted leading-relaxed text-start">
              الدور دلوقتي
              <br />
              {publicData.liveQueue?.waitingCount ?? 0} منتظرين
            </div>
            <strong className="font-display text-5xl font-semibold tabular text-brand-ink leading-none">
              {publicData.liveQueue?.currentServingNumber ?? '–'}
            </strong>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-5 pt-6 space-y-6">
        {/* Switch Tabs */}
        <div className="flex gap-7 border-b border-line">
          <button
            onClick={() => setTab('booking')}
            className={`pb-3 -mb-px border-b-2 text-sm flex items-center gap-2 cursor-pointer transition-colors ${
              tab === 'booking' ? 'border-brand text-ink font-semibold' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <span>احجز ميعاد</span>
          </button>
          <button
            onClick={() => setTab('portal')}
            className={`pb-3 -mb-px border-b-2 text-sm flex items-center gap-2 cursor-pointer transition-colors ${
              tab === 'portal' ? 'border-brand text-ink font-semibold' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <span>ملفي الطبي</span>
          </button>
        </div>

        {notice ? (
          <div
            className={`px-4 py-3 rounded-md border-s-2 text-sm text-ink ${
              notice.type === 'ok' ? 'bg-ok-soft border-ok' : 'bg-danger-soft border-danger'
            }`}
          >
            {notice.text}
          </div>
        ) : null}

        {/* ================================================================
            VIEW 1: ONLINE BOOKING & LIVE QUEUE TRACKER
           ================================================================ */}
        {tab === 'booking' ? (
          <div className="grid md:grid-cols-12 gap-4">
            <div className="md:col-span-7">
              <div className={cardCls}>
                <h2 className="text-base font-semibold text-ink mb-3">ميعاد جديد</h2>
                {bookedResult ? (
                  <div className="p-5 rounded-md bg-ok-soft border-s-2 border-ok space-y-3 text-sm text-ink">
                    <div className="font-semibold text-base text-ink flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-ok" />
                      <span>اتحجزلك. رقم دورك ({bookedResult.appointment.queueNumber})</span>
                    </div>
                    <p>
                      الكود السري لملفك الطبي:{' '}
                      <strong className="font-display text-3xl tabular text-ink ms-1">
                        {bookedResult.portalPinCode}
                      </strong>
                    </p>
                    {bookedResult.appointment.telemedicineRoomCode ? (
                      <a
                        href={`https://meet.jit.si/${bookedResult.appointment.telemedicineRoomCode}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-brand text-on-brand font-semibold mt-2"
                      >
                        <Video className="w-4 h-4" />
                        <span>ادخل على مكالمة الفيديو</span>
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await fetch(`/api/public/clinic/${slug}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'BOOK_ONLINE',
                          payload: {
                            fullName: bookName,
                            phone: bookPhone,
                            visitType: bookType,
                            date: bookDate,
                            notes: bookNotes,
                          },
                        }),
                      });
                      const j = await res.json();
                      if (res.ok) {
                        setBookedResult(j);
                        loadClinic();
                      } else {
                        setNotice({ type: 'err', text: j.error || 'تعذر الحجز' });
                      }
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="block text-xs text-muted mb-1">اسم المريض</label>
                      <input
                        required
                        value={bookName}
                        onChange={(e) => setBookName(e.target.value)}
                        placeholder="الاسم الثلاثي أو الرباعي"
                        className={inputCls}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs text-muted mb-1">الموبايل (واتساب)</label>
                        <input
                          required
                          dir="ltr"
                          value={bookPhone}
                          onChange={(e) => setBookPhone(e.target.value)}
                          placeholder="010..."
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-muted mb-1">اليوم</label>
                        <input
                          type="date"
                          dir="ltr"
                          value={bookDate}
                          onChange={(e) => setBookDate(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-muted mb-1">نوع الزيارة</label>
                      <select
                        value={bookType}
                        onChange={(e) => setBookType(e.target.value as any)}
                        className={inputCls}
                      >
                        <option value="new_visit">
                          كشف ({formatCurrency(clinic.consultationFee, clinic.currency)})
                        </option>
                        <option value="followup">
                          إعادة ({formatCurrency(clinic.followupFee, clinic.currency)})
                        </option>
                        <option value="telemedicine">
                          استشارة فيديو من البيت
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-muted mb-1">سبب الزيارة (اختياري)</label>
                      <input
                        value={bookNotes}
                        onChange={(e) => setBookNotes(e.target.value)}
                        placeholder="مثلاً: صداع من ٣ أيام"
                        className={inputCls}
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-11 rounded-md bg-brand hover:bg-brand-hover text-on-brand font-semibold text-sm cursor-pointer"
                    >
                      احجز
                    </button>
                  </form>
                )}
              </div>
            </div>

            <div className="md:col-span-5 space-y-4">
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-2">الفروع والمواعيد</h3>
                <div className="space-y-2 text-xs">
                  {publicData.branches.map((b: any) => (
                    <div key={b.id} className="py-3 border-b border-line last:border-0">
                      <div className="font-semibold text-ink">{b.nameAr}</div>
                      <div className="text-muted mt-0.5">{b.address}</div>
                      <div className="text-ink-2 mt-0.5">{b.workingHours}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ================================================================
            VIEW 2: INTERACTIVE PATIENT & FAMILY FOLLOW-UP PORTAL
           ================================================================ */}
        {tab === 'portal' && !activePortalRecord ? (
          <div className={`${cardCls} max-w-md mx-auto space-y-4`}>
            <div className="flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-brand-ink" />
              <div>
                <h2 className="text-base font-semibold text-ink">افتح ملفك الطبي</h2>
                <p className="text-xs text-muted">
                  رقم موبايلك والكود المطبوع على الروشتة. أو امسح رمز QR اللي على الروشتة.
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <input
                dir="ltr"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="رقم الموبايل"
                className={inputCls}
              />
              <input
                dir="ltr"
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value)}
                placeholder="الكود (٤ أرقام)"
                className={inputCls}
              />
              <button
                onClick={async () => {
                  await loadClinic({ phone: loginPhone, pin: loginPin });
                }}
                className="w-full h-11 rounded-md bg-brand hover:bg-brand-hover text-on-brand font-semibold text-sm cursor-pointer"
              >
                افتح الملف
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginPhone('01123456789');
                  setLoginPin('4821');
                  loadClinic({ phone: '01123456789', pin: '4821' });
                }}
                className="w-full text-sm text-brand-ink hover:underline underline-offset-4 cursor-pointer"
              >
                جرّب بحساب تجريبي
              </button>
            </div>
          </div>
        ) : null}

        {tab === 'portal' && activePortalRecord ? (
          <div className="space-y-4">
            {/* Family Member Switcher (Multiple profiles under 1 phone!) */}
            {familyRecords && familyRecords.length > 1 ? (
              <div className={`${cardCls} flex flex-wrap items-center justify-between gap-2`}>
                <span className="text-xs text-muted flex items-center gap-1.5">
                  <span>ملفات العيلة على نفس الرقم</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {familyRecords.map((rec, idx) => (
                    <button
                      key={rec.patient.id}
                      onClick={() => setActiveMemberIdx(idx)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                        activeMemberIdx === idx
                          ? 'bg-brand-soft text-brand-ink border border-brand/30'
                          : 'border border-line text-ink-2 hover:bg-subtle'
                      }`}
                    >
                      {rec.patient.fullName} ({rec.patient.relationToHead || 'ملف'})
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Active Treatment Plan & Telemedicine */}
            <div className="grid md:grid-cols-2 gap-4">
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>خطة العلاج</span>
                </h3>
                {activePortalRecord.careEpisodes.length === 0 ? (
                  <p className="text-xs text-muted">مفيش خطة متابعة دلوقتي.</p>
                ) : (
                  activePortalRecord.careEpisodes.map((ep: any) => (
                    <div
                      key={ep.id}
                      className="p-3 rounded-md bg-sunken border border-line text-xs space-y-1 mb-2"
                    >
                      <div className="font-semibold text-brand-ink">{ep.title}</div>
                      <div className="text-ink-2">الهدف: {ep.targetGoal}</div>
                      {ep.nextFollowupDate ? (
                        <div className="text-muted">
                          المتابعة الجاية: {ep.nextFollowupDate}
                        </div>
                      ) : null}
                    </div>
                  ))
                )}

                {activePortalRecord.appointments
                  .filter((a: any) => a.telemedicineRoomCode)
                  .map((a: any) => (
                    <a
                      key={a.id}
                      href={`https://meet.jit.si/${a.telemedicineRoomCode}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 w-full h-11 rounded-md bg-brand hover:bg-brand-hover text-on-brand font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <Video className="w-4 h-4" />
                      <span>ادخل على مكالمة الفيديو</span>
                    </a>
                  ))}
              </div>

              {/* Log Daily Home Readings (Auto Red-Flag Engine!) */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                  <span>سجّل قراءة النهارده</span>
                </h3>
                <p className="text-xs text-muted mb-2">
                  القراءة بتوصل للدكتور على طول، ولو فيها حاجة خطرة بيجيله تنبيه.
                </p>
                <div className="grid grid-cols-3 gap-2 mb-2">
                  <input
                    placeholder="الضغط العالي" inputMode="numeric"
                    value={homeSys}
                    onChange={(e) => setHomeSys(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="الضغط الواطي" inputMode="numeric"
                    value={homeDia}
                    onChange={(e) => setHomeDia(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="السكر" inputMode="numeric"
                    value={homeSugar}
                    onChange={(e) => setHomeSugar(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="الوزن" inputMode="decimal"
                    value={homeWeight}
                    onChange={(e) => setHomeWeight(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="الحرارة" inputMode="decimal"
                    value={homeTemp}
                    onChange={(e) => setHomeTemp(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    placeholder="حاسس بإيه؟"
                    value={homeSymptom}
                    onChange={(e) => setHomeSymptom(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <button
                  onClick={async () => {
                    const res = await fetch(`/api/public/clinic/${slug}`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'LOG_HOME_VITALS',
                        payload: {
                          patientId: activePortalRecord.patient.id,
                          systolicBp: homeSys,
                          diastolicBp: homeDia,
                          bloodSugarMgDl: homeSugar,
                          weightKg: homeWeight,
                          temperatureC: homeTemp,
                          symptomNote: homeSymptom,
                        },
                      }),
                    });
                    const j = await res.json();
                    if (res.ok) {
                      setHomeSys('');
                      setHomeDia('');
                      setHomeSugar('');
                      setHomeSymptom('');
                      setNotice({
                        type: j.redFlag?.isRedFlag ? 'err' : 'ok',
                        text: j.redFlag?.isRedFlag
                          ? `القراءة دي عالية (${j.redFlag.reasons.join(' | ')}). الدكتور وصله تنبيه دلوقتي.`
                          : 'القراءة اتسجلت في ملفك.',
                      });
                      loadClinic({
                        phone: activePortalRecord.patient.phone,
                        pin: activePortalRecord.patient.portalPinCode,
                      });
                    }
                  }}
                  className="w-full h-11 rounded-md bg-brand hover:bg-brand-hover text-on-brand font-semibold text-sm cursor-pointer"
                >
                  ابعت القراءة
                </button>
              </div>
            </div>

            {/* Digital Prescriptions + Home Lab Upload + Direct Doctor Chat */}
            <div className="grid md:grid-cols-2 gap-4">
              {/* Digital Prescriptions */}
              <div className={cardCls}>
                <h3 className="text-base font-semibold text-ink mb-3 flex items-center gap-2">
                  <span>الروشتات ({activePortalRecord.prescriptions.length})</span>
                </h3>
                <div className="space-y-3 max-h-72 overflow-y-auto">
                  {activePortalRecord.prescriptions.map((rx: any) => (
                    <div
                      key={rx.id}
                      className="p-3 rounded-md bg-sunken border border-line text-xs space-y-1.5"
                    >
                      <div className="flex justify-between text-muted">
                        <span>{rx.doctorName}</span>
                        <span>{new Date(rx.createdAt).toLocaleDateString('ar-EG')}</span>
                      </div>
                      {rx.items.map((it: any, idx: number) => (
                        <div key={idx} className="border-b border-line pb-1">
                          <div className="font-semibold" dir="ltr">
                            {it.tradeName} ({it.duration})
                          </div>
                          <div className="text-ink-2">↳ {it.dosageTextAr}</div>
                        </div>
                      ))}
                      {rx.generalInstructionsAr ? (
                        <p className="text-ink-2 text-xs">{rx.generalInstructionsAr}</p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              {/* Upload Lab Results & Message Clinic */}
              <div className="space-y-4">
                <div className={cardCls}>
                  <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                    <span>ابعت تحليل أو أشعة</span>
                  </h3>
                  <div className="space-y-2">
                    <input
                      value={homeLabTitle}
                      onChange={(e) => setHomeLabTitle(e.target.value)}
                      placeholder="اسم التحليل — مثلاً: سكر تراكمي"
                      className={inputCls}
                    />
                    <input
                      dir="ltr"
                      value={homeLabUrl}
                      onChange={(e) => setHomeLabUrl(e.target.value)}
                      placeholder="رابط صورة التحليل (اختياري)"
                      className={inputCls}
                    />
                    <input
                      value={homeLabNotes}
                      onChange={(e) => setHomeLabNotes(e.target.value)}
                      placeholder="الأرقام اللي في التقرير أو أي ملاحظة"
                      className={inputCls}
                    />
                    <button
                      onClick={async () => {
                        if (!homeLabTitle.trim()) return;
                        await fetch(`/api/public/clinic/${slug}`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'UPLOAD_HOME_LAB',
                            payload: {
                              patientId: activePortalRecord.patient.id,
                              title: homeLabTitle,
                              fileUrl: homeLabUrl,
                              notes: homeLabNotes,
                            },
                          }),
                        });
                        setHomeLabTitle('');
                        setHomeLabUrl('');
                        setHomeLabNotes('');
                        setNotice({
                          type: 'ok',
                          text: 'التحليل وصل للدكتور.',
                        });
                      }}
                      className="w-full h-11 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink font-medium text-sm cursor-pointer"
                    >
                      ابعت للدكتور
                    </button>
                  </div>
                </div>

                <div className={cardCls}>
                  <h3 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
                    <span>رسايل للدكتور</span>
                  </h3>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto mb-2">
                    {activePortalRecord.messages.map((m: any) => (
                      <div
                        key={m.id}
                        className={`p-2 rounded-lg text-xs ${
                          m.sender === 'patient'
                            ? 'bg-subtle text-ink ms-8'
                            : 'bg-surface text-ink border border-line me-8'
                        }`}
                      >
                        <strong>{m.sender === 'patient' ? 'أنت: ' : 'الطبيب: '}</strong>
                        {m.text}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={patMessage}
                      onChange={(e) => setPatMessage(e.target.value)}
                      placeholder="اكتب سؤالك…"
                      className={inputCls}
                    />
                    <button
                      onClick={async () => {
                        if (!patMessage.trim()) return;
                        await fetch(`/api/public/clinic/${slug}`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'SEND_PATIENT_MESSAGE',
                            payload: {
                              patientId: activePortalRecord.patient.id,
                              text: patMessage,
                            },
                          }),
                        });
                        setPatMessage('');
                        loadClinic({
                          phone: activePortalRecord.patient.phone,
                          pin: activePortalRecord.patient.portalPinCode,
                        });
                      }}
                      className="px-4 py-2 rounded-md bg-brand text-on-brand font-semibold text-xs cursor-pointer"
                    >
                      إرسال
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}


export default function PrivateClinicPatientPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-brand-ink font-semibold">
          بنفتح البوابة…
        </div>
      }
    >
      <PrivateClinicPatientPortalInner />
    </Suspense>
  );
}
