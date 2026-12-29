'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { DEFAULT_SAAS_PLANS } from '@shifa/shared';
import { Button, ButtonLink, Wordmark } from '@/components/ui';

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
    width: 2304,
    height: 466,
    alt: 'رأس ملف المريض في شاشة الكشف: الاسم والسن وآخر قراءات الضغط والسكر والوزن وتنبيه الحساسية',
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
    width: 2304,
    height: 476,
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
    width: 1331,
    height: 667,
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

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  return (
    <div className="text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="max-w-6xl mx-auto px-5 min-h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Wordmark size="md" />
            <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-6 text-sm text-ink-2">
              <a href="#how" className="min-h-11 inline-flex items-center hover:text-ink">
                طريقة العمل
              </a>
              <a href="#pricing" className="min-h-11 inline-flex items-center hover:text-ink">
                الباقات والأسعار
              </a>
              <Link href="/c/dr-karim-clinic" className="min-h-11 inline-flex items-center hover:text-ink">
                بوابة المريض التجريبية
              </Link>
            </nav>
          </div>

          <div className="hidden sm:flex items-center gap-3">
            <ButtonLink href="/login" variant="ghost" size="sm">
              دخول العيادات
            </ButtonLink>
            <ButtonLink href="/register" size="sm">
              افتح حساب عيادتك ١٤ يوم مجاناً
            </ButtonLink>
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-nav"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? 'إغلاق القائمة' : 'القائمة'}
          </Button>
        </div>

        {mobileMenuOpen ? (
          <nav
            id="landing-mobile-nav"
            aria-label="قائمة الهاتف"
            className="md:hidden border-t border-line bg-surface px-5 py-3 flex flex-col gap-1 text-sm"
          >
            <a
              href="#how"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-11 flex items-center px-2 rounded-md text-ink hover:bg-subtle"
            >
              طريقة العمل
            </a>
            <a
              href="#pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-11 flex items-center px-2 rounded-md text-ink hover:bg-subtle"
            >
              الباقات والأسعار
            </a>
            <Link
              href="/c/dr-karim-clinic"
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-11 flex items-center px-2 rounded-md text-ink hover:bg-subtle"
            >
              بوابة المريض التجريبية
            </Link>
            <div className="pt-2 mt-1 border-t border-line grid grid-cols-2 gap-2 sm:hidden">
              <ButtonLink href="/login" variant="secondary" size="md">
                دخول العيادات
              </ButtonLink>
              <ButtonLink href="/register" size="md">
                سجّل عيادتك
              </ButtonLink>
            </div>
          </nav>
        ) : null}
      </header>

      <main id="main-content">
        <section className="max-w-6xl mx-auto px-5 pt-10 md:pt-20 pb-10 grid lg:grid-cols-12 gap-8 lg:gap-14 items-center">
          <div className="lg:col-span-5 space-y-6">
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-semibold leading-[1.15] text-ink">
              ملف المريض كامل قدامك، قبل ما يقعد على الكرسي.
            </h1>
            <p className="text-base md:text-lg text-ink-2 leading-relaxed max-w-md">
              شفاء بيجمع الطابور والكشف والروشتة ومتابعة القراءات من البيت في دفتر سحابي واحد للعيادات في مصر.
              بيشتغل على الكمبيوتر والتابلت والموبايل حتى لو النت قطع.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <ButtonLink href="/register" size="lg">
                سجّل عيادتك ١٤ يوم مجاناً
              </ButtonLink>
              <ButtonLink href="/login" variant="secondary" size="lg">
                جرّب شاشة الطبيب الآن
              </ButtonLink>
            </div>
            <p className="text-xs text-muted">من غير كارت بنكي · التفعيل بإنستاباي أو فودافون كاش</p>
          </div>

          <div className="lg:col-span-7">
            <figure className="rounded-lg border border-line-strong bg-surface shadow-2xl overflow-hidden">
              <img
                src="/screens/app-cockpit.webp"
                alt="شاشة الكشف في شفاء: ملف المريض والملاحظات والروشتة في شاشة واحدة"
                width={2880}
                height={1800}
                fetchPriority="high"
                className="block w-full h-auto"
              />
            </figure>
          </div>
        </section>

        <section id="how" className="max-w-6xl mx-auto px-5 py-14 md:py-24 space-y-16 md:space-y-28">
          {STORIES.map((s) => (
            <article key={s.no} className="space-y-8">
              <div className="grid lg:grid-cols-12 gap-6 lg:gap-14">
                <div className="lg:col-span-6 space-y-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-4xl text-brand-ink leading-none">{s.no}</span>
                    <span className="text-sm font-medium text-ink-2">{s.kicker}</span>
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
              <figure className="rounded-lg border border-line bg-sunken p-3 md:p-6">
                <img
                  src={s.image}
                  alt={s.alt}
                  width={s.width}
                  height={s.height}
                  className={`block w-full h-auto rounded-md border border-line bg-surface ${
                    'narrow' in s && s.narrow ? 'max-w-3xl mx-auto' : ''
                  }`}
                  loading="lazy"
                />
              </figure>
            </article>
          ))}
        </section>

        <section className="border-y border-line bg-surface">
          <div className="max-w-6xl mx-auto px-5 py-14 md:py-20 grid lg:grid-cols-12 gap-10">
            <h2 className="lg:col-span-4 font-display text-3xl font-semibold leading-snug">
              تفاصيل يوم العمل في العيادة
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

        {/* سجل الباقات بصيغة جدول قرارات مقارن بدلاً من قالب البطاقات الثلاثية */}
        <section id="pricing" className="max-w-6xl mx-auto px-5 py-14 md:py-24">
          <div className="max-w-xl space-y-2.5 mb-10">
            <h2 className="font-display text-4xl font-semibold">باقات الاشتراك الشهري</h2>
            <p className="text-ink-2">
              تبدأ أي باقة بتجربة ١٤ يوماً مجاناً بكامل الخصائص ومن غير كارت بنكي، ويمكنك الترقية أو الإيقاف في أي وقت.
            </p>
          </div>

          <div className="border border-line rounded-lg bg-surface divide-y divide-line">
            {DEFAULT_SAAS_PLANS.map((plan) => {
              const cleanTitle = planName(plan.nameAr);
              return (
                <div
                  key={plan.id}
                  className="p-5 md:p-7 grid lg:grid-cols-12 gap-5 items-center"
                >
                  <div className="lg:col-span-4 space-y-1">
                    <h3 className="text-lg font-semibold text-ink">{cleanTitle}</h3>
                    <p className="text-xs text-muted">
                      {plan.maxDoctors === 1
                        ? 'مناسبة للعيادة الفردية بفرع واحد'
                        : plan.maxBranches <= 2
                          ? 'مناسبة لعيادات المتابعة الدورية والأمراض المزمنة'
                          : 'مناسبة للمراكز متعددة التخصصات والفروع'}
                    </p>
                  </div>

                  <ul className="lg:col-span-5 grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm text-ink-2">
                    <li>
                      {plan.maxDoctors === 1
                        ? 'طبيب واحد'
                        : `حتى ${plan.maxDoctors.toLocaleString('ar-EG')} أطباء`}
                      {' · '}
                      {plan.maxBranches === 1
                        ? 'فرع واحد'
                        : `${plan.maxBranches.toLocaleString('ar-EG')} فروع`}
                    </li>
                    <li>{plan.monthlyAiQuota.toLocaleString('ar-EG')} عملية تلخيص وقراءة تحاليل شهرياً</li>
                    <li>بوابة المرضى والروشتة وشاشة الانتظار</li>
                    <li>{plan.telemedicineEnabled ? 'استشارات فيديو وربط واتساب' : 'قوالب واتساب جاهزة'}</li>
                  </ul>

                  <div className="lg:col-span-3 flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end justify-between gap-3 min-w-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-line">
                    <div className="flex items-baseline gap-1.5 shrink-0">
                      <span className="font-display text-4xl font-semibold tabular text-ink">
                        {plan.priceMonthlyEgp.toLocaleString('ar-EG')}
                      </span>
                      <span className="text-xs text-muted whitespace-nowrap">جنيه / شهر</span>
                    </div>
                    <ButtonLink
                      href={`/register?plan=${plan.id}`}
                      variant={plan.id === 'plan_pro' ? 'primary' : 'secondary'}
                      size="md"
                      className="w-full sm:w-auto lg:w-full"
                    >
                      {`ابدأ تجربة باقة ${cleanTitle}`}
                    </ButtonLink>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="max-w-6xl mx-auto px-5 py-8 flex flex-wrap items-center justify-between gap-4 text-sm text-muted">
          <Wordmark size="sm" />
          <nav aria-label="روابط التذييل" className="flex flex-wrap items-center gap-4">
            <Link href="/login" className="min-h-11 inline-flex items-center hover:text-ink">
              دخول العيادات
            </Link>
            <Link href="/register" className="min-h-11 inline-flex items-center hover:text-ink">
              تسجيل عيادة جديدة
            </Link>
            <Link href="/c/dr-karim-clinic" className="min-h-11 inline-flex items-center hover:text-ink">
              بوابة المريض التجريبية
            </Link>
          </nav>
          <span>© {new Date().getFullYear()} شفاء</span>
        </div>
      </footer>
    </div>
  );
}
