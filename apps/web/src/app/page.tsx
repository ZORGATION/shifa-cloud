'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { DEFAULT_SAAS_PLANS } from '@shifa/shared';
import { ButtonLink, Wordmark } from '@/components/ui';

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

const STORIES = [
  {
    no: '١',
    kicker: 'الكشف',
    title: 'كل اللي محتاجه عن المريض في نظرة واحدة',
    body: 'أول ما المريض يدخل، اسمه وسنه وآخر قراءة ضغط وسكر قدامك بخط كبير. الحساسية والأمراض المزمنة بتظهر فوق قبل ما تكتب أي دواء، والزيارات القديمة في خط زمني جنبك.',
    points: [
      'الروشتة بتتفحص للحساسية والحمل وإنت بتكتب',
      'بروتوكولات جاهزة لأكتر الحالات المتكررة',
      'إملاء صوتي بالعربي والمصطلحات بالإنجليزي',
    ],
    image: '/screens/cockpit-patient.webp',
    alt: 'رأس ملف المريض في شاشة الكشف: الاسم والسن وآخر قراءات الضغط والسكر والوزن، وتنبيه الحساسية',
  },
  {
    no: '٢',
    kicker: 'المتابعة',
    title: 'المريض بيسجل قراءاته من البيت، وإنت بتشوف المنحنى',
    body: 'لكل عيادة بوابة خاصة بيها، من غير إعلانات لدكاترة تانيين. المريض بيسجل الضغط والسكر من موبايله، والقراءات بتترسم مع قراءات العيادة في منحنى واحد.',
    points: [
      'تنبيه فوري لو المريض سجّل قراءة خطرة',
      'ورقة التحاليل بتتقرا وتتحول لأرقام على المنحنى',
      'خطط علاج بأهداف ومواعيد متابعة',
    ],
    image: '/screens/cases-charts.webp',
    alt: 'منحنيات ضغط الدم والسكر والسكر التراكمي لمريض عبر الزيارات والقراءات المنزلية',
  },
  {
    no: '٣',
    kicker: 'الطابور والروشتة',
    title: 'الطابور ماشي لوحده، والروشتة بتتطبع على ورقك',
    body: 'الاستقبال بيضيف المريض، التمريض بيسجل العلامات الحيوية، وشاشة الانتظار بتنادي بالرقم والصوت. والروشتة بتتطبع على ورق العيادة المطبوع بهوامش مظبوطة بالملّي.',
    points: [
      'شاشة انتظار لأي تلفزيون في العيادة',
      'مقاسات A4 وA5 أو ورقك المطبوع مسبقاً',
      'رمز QR على الروشتة يفتح ملف المريض',
    ],
    image: '/screens/queue.webp',
    narrow: true,
    alt: 'قائمة المنتظرين في العيادة بأرقام الأدوار وحالة كل مريض',
  },
];

const MORE = [
  ['بيشتغل لو النت قطع', 'الكشف بيتحفظ على الجهاز ويتزامن أول ما النت يرجع.'],
  ['فروع وفريق عمل', 'صلاحيات منفصلة للدكتور والتمريض والاستقبال والحسابات.'],
  ['من Excel وإليه', 'انقل ملفات مرضاك القديمة، ونزّل نسخة كاملة من بياناتك وقت ما تحب.'],
  ['بيانات كل عيادة لوحدها', 'كل عيادة معزولة، وكل تعديل متسجل باسم اللي عمله.'],
  ['واتساب', 'تذكير بالمواعيد ونتايج المتابعة برسالة للمريض.'],
  ['كشف أونلاين', 'استشارات فيديو من نفس الشاشة في باقات المتابعة.'],
];

function planName(nameAr: string) {
  return nameAr.replace(/\s*\(.*?\)\s*/g, '').replace(/^باقة\s+/, '').trim();
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function LandingPage() {
  return (
    <div className="text-ink">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-10">
            <Wordmark size="md" />
            <nav className="hidden md:flex items-center gap-7 text-sm text-ink-2">
              <a href="#how" className="hover:text-ink">إزاي بيشتغل</a>
              <a href="#pricing" className="hover:text-ink">الأسعار</a>
              <Link href="/c/dr-karim-clinic" className="hover:text-ink">بوابة المريض</Link>
            </nav>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="text-sm text-ink-2 hover:text-ink">
              دخول
            </Link>
            <ButtonLink href="/register" size="sm">
              جرّب ١٤ يوم مجاناً
            </ButtonLink>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-5 pt-16 md:pt-24 pb-10 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <div className="lg:col-span-5 space-y-7">
          <p className="text-sm text-muted">نظام إدارة العيادة ومتابعة المرضى</p>
          <h1 className="font-display text-5xl md:text-6xl font-semibold leading-[1.15] text-ink">
            ملف المريض كامل قدامك، قبل ما يقعد على الكرسي.
          </h1>
          <p className="text-base md:text-lg text-ink-2 leading-relaxed max-w-md">
            شفاء بيجمع الطابور والكشف والروشتة ومتابعة القراءات من البيت في نظام واحد، معمول للعيادات في
            مصر. بيشتغل على الكمبيوتر والتابلت، حتى لو النت قطع.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <ButtonLink href="/register" size="lg">
              ابدأ التجربة المجانية
            </ButtonLink>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink hover:underline underline-offset-4"
            >
              <span>شوف شاشة الدكتور</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
          <p className="text-xs text-muted">من غير كارت بنكي · الدفع بإنستاباي أو فودافون كاش</p>
        </div>

        <div className="lg:col-span-7 lg:-me-16 xl:-me-28">
          <figure className="rounded-lg border border-line-strong bg-surface shadow-2xl overflow-hidden">
            <img
              src="/screens/app-cockpit.webp"
              alt="شاشة الكشف في شفاء: ملف المريض والملاحظات والروشتة في شاشة واحدة"
              width={1440}
              height={900}
              className="block w-full h-auto"
            />
          </figure>
        </div>
      </section>

      {/* Stories */}
      <section id="how" className="max-w-6xl mx-auto px-5 py-20 md:py-28 space-y-24 md:space-y-32">
        {STORIES.map((s) => (
          <article key={s.no} className="space-y-10">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-14">
              <div className="lg:col-span-6 space-y-5">
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-4xl text-brand-ink leading-none">{s.no}</span>
                  <span className="text-sm text-muted">{s.kicker}</span>
                </div>
                <h2 className="font-display text-3xl md:text-4xl font-semibold leading-snug">{s.title}</h2>
                <p className="text-ink-2 leading-relaxed max-w-xl">{s.body}</p>
              </div>
              <ul className="lg:col-span-5 lg:col-start-8 self-end border-t border-line">
                {s.points.map((pt) => (
                  <li key={pt} className="py-3 border-b border-line text-sm text-ink">
                    {pt}
                  </li>
                ))}
              </ul>
            </div>
            <figure className="rounded-lg border border-line bg-sunken p-3 md:p-8">
              <img
                src={s.image}
                alt={s.alt}
                className={`block w-full h-auto rounded-md border border-line bg-surface ${
                  'narrow' in s && s.narrow ? 'max-w-3xl mx-auto' : ''
                }`}
                loading="lazy"
              />
            </figure>
          </article>
        ))}
      </section>

      {/* More */}
      <section className="border-y border-line bg-surface">
        <div className="max-w-6xl mx-auto px-5 py-16 md:py-20 grid lg:grid-cols-12 gap-10">
          <h2 className="lg:col-span-4 font-display text-3xl font-semibold leading-snug">
            والحاجات الصغيرة اللي بتفرق في يوم العيادة
          </h2>
          <dl className="lg:col-span-8 grid sm:grid-cols-2 gap-x-10 gap-y-8">
            {MORE.map(([t, d]) => (
              <div key={t} className="space-y-1.5">
                <dt className="font-semibold text-ink">{t}</dt>
                <dd className="text-sm text-ink-2 leading-relaxed">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-6xl mx-auto px-5 py-20 md:py-28">
        <div className="max-w-xl space-y-3 mb-12">
          <h2 className="font-display text-4xl font-semibold">الأسعار</h2>
          <p className="text-ink-2">
            كل الباقات بتبدأ بـ ١٤ يوم مجاناً من غير كارت بنكي. تقدر تغيّر الباقة أو توقفها في أي وقت.
          </p>
        </div>

        <div className="grid md:grid-cols-3 border border-line rounded-lg bg-surface divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-line">
          {DEFAULT_SAAS_PLANS.map((plan) => (
            <div
              key={plan.id}
              className={`p-7 flex flex-col gap-6 ${plan.highlight ? 'relative' : ''}`}
            >
              {plan.highlight ? (
                <span className="absolute inset-x-0 -top-px h-0.5 bg-brand" aria-hidden="true" />
              ) : null}
              <div className="space-y-1">
                <h3 className="font-semibold text-ink">{planName(plan.nameAr)}</h3>
                {plan.highlight ? <p className="text-xs text-brand-ink">مناسبة لعيادات الأمراض المزمنة</p> : <p className="text-xs text-transparent select-none">.</p>}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-5xl font-semibold tabular text-ink">
                  {plan.priceMonthlyEgp.toLocaleString('ar-EG')}
                </span>
                <span className="text-sm text-muted">جنيه / شهر</span>
              </div>
              <ul className="space-y-2.5 text-sm text-ink-2 flex-1">
                <li>
                  {plan.maxDoctors === 1 ? 'دكتور واحد' : `لحد ${plan.maxDoctors.toLocaleString('ar-EG')} دكاترة`}
                  {' · '}
                  {plan.maxBranches === 1 ? 'فرع واحد' : `${plan.maxBranches.toLocaleString('ar-EG')} فروع`}
                </li>
                <li>{plan.monthlyAiQuota.toLocaleString('ar-EG')} عملية ذكاء اصطناعي في الشهر</li>
                <li>بوابة المرضى والروشتة وشاشة الانتظار</li>
                <li>{plan.telemedicineEnabled ? 'كشف فيديو وربط واتساب' : 'رسايل واتساب جاهزة'}</li>
              </ul>
              <ButtonLink
                href={`/register?plan=${plan.id}`}
                variant={plan.highlight ? 'primary' : 'secondary'}
                className="w-full"
              >
                ابدأ التجربة
              </ButtonLink>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 py-10 flex flex-wrap items-center justify-between gap-6 text-sm text-muted">
          <Wordmark size="sm" />
          <nav className="flex items-center gap-6">
            <Link href="/login" className="hover:text-ink">دخول العيادات</Link>
            <Link href="/register" className="hover:text-ink">تسجيل عيادة جديدة</Link>
            <Link href="/c/dr-karim-clinic" className="hover:text-ink">بوابة المريض</Link>
          </nav>
          <span>© {new Date().getFullYear()} شفاء</span>
        </div>
      </footer>
    </div>
  );
}
