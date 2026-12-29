'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { CheckCircle2, Lock, Video } from 'lucide-react';
import { Button, Callout, Field, Input, LeafMark, Select } from '@/components/ui';
import { formatCurrency } from '@shifa/shared';

function PrivateClinicPatientPortalInner() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const slug = params.slug;
  const qrFromUrl = searchParams.get('qr') || '';

  const [publicData, setPublicData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState<'booking' | 'portal'>(qrFromUrl ? 'portal' : 'booking');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [loginPhone, setLoginPhone] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [familyRecords, setFamilyRecords] = useState<any[] | null>(null);
  const [activeMemberIdx, setActiveMemberIdx] = useState(0);

  const [bookName, setBookName] = useState('');
  const [bookPhone, setBookPhone] = useState('');
  const [bookType, setBookType] = useState<'new_visit' | 'followup' | 'telemedicine'>('new_visit');
  const [bookDate, setBookDate] = useState(new Date().toISOString().slice(0, 10));
  const [bookNotes, setBookNotes] = useState('');
  const [bookedResult, setBookedResult] = useState<any>(null);

  const [homeSys, setHomeSys] = useState('');
  const [homeDia, setHomeDia] = useState('');
  const [homeSugar, setHomeSugar] = useState('');
  const [homeWeight, setHomeWeight] = useState('');
  const [homeTemp, setHomeTemp] = useState('');
  const [homeSymptom, setHomeSymptom] = useState('');

  const [homeLabTitle, setHomeLabTitle] = useState('');
  const [homeLabNotes, setHomeLabNotes] = useState('');
  const [homeLabUrl, setHomeLabUrl] = useState('');
  const [patMessage, setPatMessage] = useState('');

  const loadClinic = useCallback(
    async (opts?: { phone?: string; pin?: string; qr?: string }) => {
      setLoadError('');
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (opts?.qr) qs.set('qr', opts.qr);
        if (opts?.phone && opts?.pin) {
          qs.set('phone', opts.phone);
          qs.set('pin', opts.pin);
        }
        const res = await fetch(`/api/public/clinic/${slug}?${qs.toString()}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          setLoadError(
            res.status === 404
              ? 'رابط العيادة غير موجود. تأكد من الرابط المطبوع على الروشتة.'
              : 'تعذر تحميل بيانات البوابة حالياً. حاول مرة أخرى.',
          );
          setLoading(false);
          return;
        }
        const json = await res.json();
        setPublicData(json);
        if (json.authenticatedFamilyPortal) {
          setFamilyRecords(json.authenticatedFamilyPortal);
          setTab('portal');
        } else if (opts?.phone && opts?.pin) {
          setNotice({ type: 'err', text: 'رقم الموبايل أو كود الملف غير مطابق لسجلات العيادة.' });
        }
      } catch {
        setLoadError('تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت ثم أعد المحاولة.');
      } finally {
        setLoading(false);
      }
    },
    [slug],
  );

  useEffect(() => {
    loadClinic({ qr: qrFromUrl || undefined });
  }, [loadClinic, qrFromUrl]);

  if (loading && !publicData) {
    return (
      <main id="main-content" className="min-h-screen flex items-center justify-center p-6 text-ink-2">
        جاري فتح بوابة العيادة...
      </main>
    );
  }

  if (loadError && !publicData) {
    return (
      <main id="main-content" className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-lg p-6 space-y-4">
          <Callout tone="danger" title="تعذر فتح البوابة">
            {loadError}
          </Callout>
          <Button onClick={() => loadClinic({ qr: qrFromUrl || undefined })} className="w-full">
            إعادة المحاولة
          </Button>
        </div>
      </main>
    );
  }

  const clinic = publicData.clinic;
  const activePortalRecord = familyRecords?.[activeMemberIdx] || null;
  const cardCls = 'rounded-lg border p-5 md:p-6 bg-surface border-line';

  return (
    <div className="min-h-screen pb-14">
      <header className="bg-surface border-b border-line">
        <div className="max-w-3xl mx-auto px-5 py-7 flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <LeafMark className="w-9 h-9 text-brand-ink" />
            <div>
              <h1 className="font-display text-2xl md:text-3xl font-semibold text-ink">{clinic.nameAr}</h1>
              <p className="text-xs md:text-sm text-muted">{clinic.specialtyLabelAr}</p>
            </div>
          </div>

          <div className="flex items-end gap-4">
            <div className="text-xs text-muted leading-relaxed text-start">
              الدور الحالي
              <br />
              {publicData.liveQueue?.waitingCount ?? 0} في الانتظار
            </div>
            <strong className="font-display text-5xl font-semibold tabular text-brand-ink leading-none">
              {publicData.liveQueue?.currentServingNumber ?? '–'}
            </strong>
          </div>
        </div>
      </header>

      <main id="main-content" className="max-w-3xl mx-auto px-5 pt-6 space-y-6">
        <div role="tablist" aria-label="أقسام بوابة المريض" className="flex gap-3 border-b border-line">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'booking'}
            onClick={() => setTab('booking')}
            className={`min-h-11 px-3 -mb-px border-b-2 text-sm inline-flex items-center transition-colors ${
              tab === 'booking'
                ? 'border-brand text-ink font-semibold'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            حجز موعد جديد
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'portal'}
            onClick={() => setTab('portal')}
            className={`min-h-11 px-3 -mb-px border-b-2 text-sm inline-flex items-center transition-colors ${
              tab === 'portal'
                ? 'border-brand text-ink font-semibold'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            ملفي الطبي والمتابعة
          </button>
        </div>

        {notice ? (
          <Callout tone={notice.type === 'ok' ? 'ok' : 'danger'}>{notice.text}</Callout>
        ) : null}

        {tab === 'booking' ? (
          <div className="grid md:grid-cols-12 gap-4">
            <div className="md:col-span-7">
              <div className={cardCls}>
                <h2 className="text-base font-semibold text-ink mb-4">بيانات الحجز</h2>
                {bookedResult ? (
                  <div className="p-5 rounded-md bg-ok-soft border border-s-4 border-ok space-y-3 text-sm text-ink">
                    <div className="font-semibold text-base text-ink flex items-center gap-2">
                      <CheckCircle2 aria-hidden="true" className="w-5 h-5 text-ok" />
                      <span>تم تأكيد الحجز. رقم دورك ({bookedResult.appointment.queueNumber})</span>
                    </div>
                    <p>
                      الكود السري لفتح ملفك الطبي:{' '}
                      <strong className="font-display text-3xl tabular text-ink ms-1">
                        {bookedResult.portalPinCode}
                      </strong>
                    </p>
                    {bookedResult.appointment.telemedicineRoomCode ? (
                      <a
                        href={`https://meet.jit.si/${bookedResult.appointment.telemedicineRoomCode}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 px-4 rounded-md bg-brand text-on-brand font-semibold mt-2"
                      >
                        <Video aria-hidden="true" className="w-4 h-4" />
                        <span>الدخول إلى غرفة استشارة الفيديو</span>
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
                        setNotice({ type: 'err', text: j.error || 'تعذر تسجيل الحجز' });
                      }
                    }}
                    className="space-y-4"
                  >
                    <Field label="اسم المريض بالكامل">
                      <Input
                        required
                        autoComplete="name"
                        value={bookName}
                        onChange={(e) => setBookName(e.target.value)}
                        placeholder="اكتب الاسم الثلاثي أو الرباعي"
                      />
                    </Field>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Field label="رقم الموبايل (واتساب)">
                        <Input
                          required
                          type="tel"
                          dir="ltr"
                          inputMode="tel"
                          autoComplete="tel"
                          value={bookPhone}
                          onChange={(e) => setBookPhone(e.target.value)}
                          placeholder="010xxxxxxxx"
                        />
                      </Field>
                      <Field label="تاريخ الموعد">
                        <Input
                          type="date"
                          dir="ltr"
                          value={bookDate}
                          onChange={(e) => setBookDate(e.target.value)}
                        />
                      </Field>
                    </div>
                    <Field label="نوع الزيارة">
                      <Select value={bookType} onChange={(e) => setBookType(e.target.value as any)}>
                        <option value="new_visit">
                          كشف جديد ({formatCurrency(clinic.consultationFee, clinic.currency)})
                        </option>
                        <option value="followup">
                          إعادة ومتابعة ({formatCurrency(clinic.followupFee, clinic.currency)})
                        </option>
                        <option value="telemedicine">استشارة فيديو من المنزل</option>
                      </Select>
                    </Field>
                    <Field label="الشكوى أو سبب الزيارة" hint="اختياري">
                      <Input
                        value={bookNotes}
                        onChange={(e) => setBookNotes(e.target.value)}
                        placeholder="اذكر العرض الرئيسي باختصار"
                      />
                    </Field>
                    <Button type="submit" className="w-full">
                      تأكيد حجز الموعد
                    </Button>
                  </form>
                )}
              </div>
            </div>

            <div className="md:col-span-5 space-y-4">
              <div className={cardCls}>
                <h2 className="text-base font-semibold text-ink mb-2">الفروع ومواعيد العمل</h2>
                {publicData.branches.length === 0 ? (
                  <p className="text-xs text-muted">لم تُضف مواعيد فروع بعد.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {publicData.branches.map((b: any) => (
                      <div key={b.id} className="py-3 border-b border-line last:border-0">
                        <div className="font-semibold text-ink">{b.nameAr}</div>
                        <div className="text-muted mt-0.5">{b.address}</div>
                        <div className="text-ink-2 mt-0.5">{b.workingHours}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {tab === 'portal' && !activePortalRecord ? (
          <div className={`${cardCls} max-w-md mx-auto space-y-4`}>
            <div className="flex items-center gap-2.5">
              <Lock aria-hidden="true" className="w-5 h-5 text-brand-ink shrink-0" />
              <div>
                <h2 className="text-base font-semibold text-ink">افتح ملفك الطبي</h2>
                <p className="text-xs text-muted">
                  أدخل رقم موبايلك والكود المطبوع على الروشتة، أو افتح الرابط مباشرة بمسح رمز QR.
                </p>
              </div>
            </div>
            <div className="space-y-3">
              <Field label="رقم الموبايل المسجل بالعيادة">
                <Input
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                />
              </Field>
              <Field label="كود الملف السري (٤ أرقام)">
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={loginPin}
                  onChange={(e) => setLoginPin(e.target.value)}
                  placeholder="0000"
                />
              </Field>
              <Button
                onClick={async () => {
                  await loadClinic({ phone: loginPhone, pin: loginPin });
                }}
                className="w-full"
              >
                فتح الملف الطبي
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setLoginPhone('01123456789');
                  setLoginPin('4821');
                  loadClinic({ phone: '01123456789', pin: '4821' });
                }}
                className="w-full"
              >
                معاينة ملف مريض تجريبي
              </Button>
            </div>
          </div>
        ) : null}

        {tab === 'portal' && activePortalRecord ? (
          <div className="space-y-4">
            {familyRecords && familyRecords.length > 1 ? (
              <div className={`${cardCls} flex flex-wrap items-center justify-between gap-2`}>
                <span className="text-xs font-medium text-ink-2">ملفات العائلة المسجلة على نفس الرقم:</span>
                <div className="flex flex-wrap gap-2">
                  {familyRecords.map((rec, idx) => (
                    <Button
                      key={rec.patient.id}
                      size="sm"
                      variant={activeMemberIdx === idx ? 'primary' : 'secondary'}
                      onClick={() => setActiveMemberIdx(idx)}
                    >
                      {rec.patient.fullName} ({rec.patient.relationToHead || 'ملف'})
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid md:grid-cols-2 gap-4">
              <div className={cardCls}>
                <h2 className="text-base font-semibold text-ink mb-2">خطة العلاج النشطة</h2>
                {activePortalRecord.careEpisodes.length === 0 ? (
                  <p className="text-xs text-muted">
                    لا توجد خطة متابعة ممتدة حالياً. ستظهر هنا أهداف العلاج وموعد الاستشارة القادم فور تسجيلها من الطبيب.
                  </p>
                ) : (
                  activePortalRecord.careEpisodes.map((ep: any) => (
                    <div
                      key={ep.id}
                      className="p-3 rounded-md bg-sunken border border-line text-xs space-y-1 mb-2"
                    >
                      <div className="font-semibold text-brand-ink">{ep.title}</div>
                      <div className="text-ink-2">الهدف العلاجي: {ep.targetGoal}</div>
                      {ep.nextFollowupDate ? (
                        <div className="text-muted">المتابعة القادمة: {ep.nextFollowupDate}</div>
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
                      className="mt-3 w-full min-h-11 rounded-md bg-brand hover:bg-brand-hover text-on-brand font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      <Video aria-hidden="true" className="w-4 h-4" />
                      <span>الدخول إلى استشارة الفيديو</span>
                    </a>
                  ))}
              </div>

              <div className={cardCls}>
                <h2 className="text-base font-semibold text-ink mb-1">تسجيل قراءة اليوم من المنزل</h2>
                <p className="text-xs text-muted mb-3">
                  تصل القراءة مباشرة لملفك لدى الطبيب، ويُرسل تنبيه فوري إذا تجاوزت الحدود الآمنة.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-3">
                  <Field label="الضغط الانقباضي">
                    <Input
                      inputMode="numeric"
                      dir="ltr"
                      placeholder="mmHg"
                      value={homeSys}
                      onChange={(e) => setHomeSys(e.target.value)}
                    />
                  </Field>
                  <Field label="الضغط الانبساطي">
                    <Input
                      inputMode="numeric"
                      dir="ltr"
                      placeholder="mmHg"
                      value={homeDia}
                      onChange={(e) => setHomeDia(e.target.value)}
                    />
                  </Field>
                  <Field label="سكر الدم">
                    <Input
                      inputMode="numeric"
                      dir="ltr"
                      placeholder="mg/dL"
                      value={homeSugar}
                      onChange={(e) => setHomeSugar(e.target.value)}
                    />
                  </Field>
                  <Field label="الوزن">
                    <Input
                      inputMode="decimal"
                      dir="ltr"
                      placeholder="kg"
                      value={homeWeight}
                      onChange={(e) => setHomeWeight(e.target.value)}
                    />
                  </Field>
                  <Field label="الحرارة">
                    <Input
                      inputMode="decimal"
                      dir="ltr"
                      placeholder="°C"
                      value={homeTemp}
                      onChange={(e) => setHomeTemp(e.target.value)}
                    />
                  </Field>
                  <Field label="أعراض مصاحبة">
                    <Input
                      placeholder="اختياري"
                      value={homeSymptom}
                      onChange={(e) => setHomeSymptom(e.target.value)}
                    />
                  </Field>
                </div>
                <Button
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
                          ? `قراءة مرتفعة (${j.redFlag.reasons.join(' | ')}). وصل تنبيه عاجل للطبيب الآن.`
                          : 'تم حفظ القراءة في منحنى متابعتك.',
                      });
                      loadClinic({
                        phone: activePortalRecord.patient.phone,
                        pin: activePortalRecord.patient.portalPinCode,
                      });
                    }
                  }}
                  className="w-full"
                >
                  حفظ وإرسال القراءة للطبيب
                </Button>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className={cardCls}>
                <h2 className="text-base font-semibold text-ink mb-3">
                  الروشتات الإلكترونية ({activePortalRecord.prescriptions.length})
                </h2>
                {activePortalRecord.prescriptions.length === 0 ? (
                  <p className="text-xs text-muted">
                    لا توجد روشتات مسجلة في ملفك بعد. ستظهر هنا كل روشتة يصدرها الطبيب مع جرعات الأدوية.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-72 overflow-y-auto">
                    {activePortalRecord.prescriptions.map((rx: any) => (
                      <div
                        key={rx.id}
                        className="p-3 rounded-md bg-sunken border border-line text-xs space-y-1.5"
                      >
                        <div className="flex justify-between text-muted">
                          <span>{rx.doctorName}</span>
                          <span className="tabular">{new Date(rx.createdAt).toLocaleDateString('ar-EG')}</span>
                        </div>
                        {rx.items.map((it: any, idx: number) => (
                          <div key={idx} className="border-b border-line pb-1">
                            <div className="font-semibold" dir="ltr">
                              {it.tradeName} ({it.duration})
                            </div>
                            <div className="text-ink-2">الجرعة: {it.dosageTextAr}</div>
                          </div>
                        ))}
                        {rx.generalInstructionsAr ? (
                          <p className="text-ink-2 text-xs">{rx.generalInstructionsAr}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className={cardCls}>
                  <h2 className="text-base font-semibold text-ink mb-3">رفع نتيجة تحليل أو أشعة</h2>
                  <div className="space-y-3">
                    <Field label="نوع التحليل أو الفحص">
                      <Input
                        value={homeLabTitle}
                        onChange={(e) => setHomeLabTitle(e.target.value)}
                        placeholder="مثال: سكر تراكمي أو صورة دم"
                      />
                    </Field>
                    <Field label="رابط ملف أو صورة التقرير" hint="اختياري">
                      <Input
                        type="url"
                        dir="ltr"
                        value={homeLabUrl}
                        onChange={(e) => setHomeLabUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </Field>
                    <Field label="الأرقام الواردة في التقرير أو ملاحظاتك">
                      <Input
                        value={homeLabNotes}
                        onChange={(e) => setHomeLabNotes(e.target.value)}
                        placeholder="اكتب القيم أو الملاحظة"
                      />
                    </Field>
                    <Button
                      variant="secondary"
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
                        setNotice({ type: 'ok', text: 'تم إرسال نتيجة التحليل لملفك لدى الطبيب.' });
                      }}
                      className="w-full"
                    >
                      إرسال التحليل للطبيب
                    </Button>
                  </div>
                </div>

                <div className={cardCls}>
                  <h2 className="text-base font-semibold text-ink mb-2">رسائل المتابعة مع الطبيب</h2>
                  {activePortalRecord.messages.length === 0 ? (
                    <p className="text-xs text-muted mb-3">
                      لا توجد رسائل سابقة. اكتب استفسارك أدناه ليظهر للطبيب في شاشة المتابعة.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto mb-3">
                      {activePortalRecord.messages.map((m: any) => (
                        <div
                          key={m.id}
                          className={`p-2.5 rounded-md text-xs ${
                            m.sender === 'patient'
                              ? 'bg-subtle text-ink ms-6'
                              : 'bg-surface text-ink border border-line me-6'
                          }`}
                        >
                          <strong>{m.sender === 'patient' ? 'أنت: ' : 'الطبيب: '}</strong>
                          {m.text}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="space-y-2">
                    <Field label="نص الرسالة">
                      <Input
                        value={patMessage}
                        onChange={(e) => setPatMessage(e.target.value)}
                        placeholder="اكتب استفسارك بخصوص الجرعة أو الأعراض"
                      />
                    </Field>
                    <Button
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
                      className="w-full"
                    >
                      إرسال الرسالة للطبيب
                    </Button>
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
        <main id="main-content" className="min-h-screen flex items-center justify-center text-ink-2">
          جاري فتح بوابة العيادة...
        </main>
      }
    >
      <PrivateClinicPatientPortalInner />
    </Suspense>
  );
}
