'use client';

import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { MessageCircle, Printer, X } from 'lucide-react';
import type { PatientRecord, PrescriptionRecord, PrintTemplateConfig } from '@shifa/shared';

export function PrescriptionPrintModal(props: {
  prescription: PrescriptionRecord;
  patient: PatientRecord;
  template: PrintTemplateConfig;
  clinicSlug: string;
  onClose: () => void;
}) {
  const { prescription, patient, template, clinicSlug, onClose } = props;
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const modalRef = useRef<HTMLDivElement>(null);

  const portalUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/c/${clinicSlug}?qr=${encodeURIComponent(prescription.qrToken)}`
      : `/c/${clinicSlug}?qr=${prescription.qrToken}`;

  useEffect(() => {
    if (template.showQrCode) {
      QRCode.toDataURL(portalUrl, { width: 110, margin: 1 })
        .then(setQrDataUrl)
        .catch(() => {});
    }
  }, [portalUrl, template.showQrCode]);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const firstBtn = modalRef.current?.querySelector<HTMLElement>('a[href], button');
    firstBtn?.focus();

    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        onClose();
        return;
      }
      if (ev.key === 'Tab' && modalRef.current) {
        const focusables = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (ev.shiftKey && document.activeElement === first) {
          ev.preventDefault();
          last.focus();
        } else if (!ev.shiftKey && document.activeElement === last) {
          ev.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  const whatsappText = encodeURIComponent(
    `مرحباً ${patient.fullName}،\nهذه روشتتك الإلكترونية ورابط متابعة حالتك الطبية مع (${template.headerTitleAr}):\n${portalUrl}\nكود الدخول السريع PIN: ${patient.portalPinCode}\nمع تمنياتنا بالشفاء العاجل.`,
  );
  const cleanPhone = patient.phone.replace(/^0/, '20').replace(/\D/g, '');

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-label={`معاينة الروشتة الجاهزة للطباعة للمريض ${patient.fullName}`}
      className="fixed inset-0 bg-black/70 z-50 overflow-y-auto p-4 flex flex-col items-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="no-print w-full max-w-2xl mb-4 p-3 rounded-lg bg-surface border border-line-strong flex flex-wrap items-center justify-between gap-2 text-ink">
        <div className="text-xs">
          <span className="font-semibold">معاينة الروشتة ({template.paperSize})</span>
          <span className="text-muted mx-2">
            {template.prePrintedPaperMode
              ? 'طباعة على ورق العيادة المطبوع مسبقاً'
              : 'طباعة كاملة بالترويسة والتذييل'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`https://wa.me/${cleanPhone}?text=${whatsappText}`}
            target="_blank"
            rel="noreferrer"
            className="min-h-11 px-3.5 rounded-md border border-line-strong bg-surface hover:bg-subtle text-ink text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <MessageCircle aria-hidden="true" className="w-4 h-4" />
            <span>إرسال للمريض عبر واتساب</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-11 px-4 rounded-md bg-brand hover:bg-brand-hover text-on-brand text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Printer aria-hidden="true" className="w-4 h-4" />
            <span>طباعة الروشتة</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق معاينة الروشتة"
            className="min-w-11 min-h-11 rounded-md border border-line-strong bg-surface hover:bg-subtle inline-flex items-center justify-center"
          >
            <X aria-hidden="true" className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        className="bg-surface text-ink shadow-2xl rounded-lg flex flex-col justify-between max-w-full overflow-x-auto"
        style={{
          width: template.paperSize === 'A5' ? '148mm' : '210mm',
          minHeight: template.paperSize === 'A5' ? '210mm' : '297mm',
          paddingTop: `${template.marginTopMm}mm`,
          paddingBottom: `${template.marginBottomMm}mm`,
          paddingLeft: `${template.marginLeftMm}mm`,
          paddingRight: `${template.marginRightMm}mm`,
        }}
      >
        <div className="space-y-4">
          {!template.prePrintedPaperMode ? (
            <div
              className="pb-3 border-b-2 flex items-center justify-between gap-4"
              style={{ borderColor: template.accentColor }}
            >
              <div>
                <h2 className="font-bold text-xl" style={{ color: template.accentColor }}>
                  {template.headerTitleAr}
                </h2>
                <p className="text-xs text-ink-2 font-semibold">{template.headerSubtitleAr}</p>
              </div>
              <div className="text-left" dir="ltr">
                <div className="font-bold text-sm" style={{ color: template.accentColor }}>
                  {template.headerTitleEn}
                </div>
                <div className="text-xs text-muted">Prescription &amp; Care Plan</div>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-md bg-sunken border border-line text-xs">
            <div>
              <span className="text-ink-2">المريض:</span> <strong>{patient.fullName}</strong>
            </div>
            <div>
              <span className="text-ink-2">الملف:</span> <strong dir="ltr">{patient.fileNumber}</strong>
            </div>
            <div>
              <span className="text-ink-2">التاريخ:</span>{' '}
              <strong>{new Date(prescription.createdAt).toLocaleDateString('ar-EG')}</strong>
            </div>
          </div>

          {prescription.diagnosis ? (
            <div className="text-xs px-1" dir="ltr">
              <span className="font-bold text-ink-2">Dx: </span>
              <span className="font-semibold">{prescription.diagnosis}</span>
            </div>
          ) : null}

          <div className="space-y-3 pt-1">
            <div className="text-2xl font-serif font-bold italic" dir="ltr" style={{ color: template.accentColor }}>
              R/
            </div>
            <div className="space-y-2.5">
              {prescription.items.map((item, idx) => (
                <div key={idx} className="pb-2 border-b border-dashed border-line">
                  <div className="flex items-center justify-between gap-2" dir="ltr">
                    <span className="font-bold text-sm text-ink">
                      {idx + 1}. {item.tradeName}
                    </span>
                    <span className="text-xs text-muted">
                      ({item.activeIngredient}) · {item.duration}
                    </span>
                  </div>
                  <div className="text-xs text-ink-2 mt-0.5 pe-3">
                    الجرعة: {item.dosageTextAr} ({item.frequency})
                  </div>
                </div>
              ))}
            </div>
          </div>

          {prescription.requestedInvestigations.length > 0 ? (
            <div className="p-2.5 rounded-md border border-line-strong space-y-1">
              <div className="text-xs font-bold text-ink-2">الفحوصات والتحاليل المطلوبة للمتابعة:</div>
              <div className="text-xs text-ink" dir="ltr">
                {prescription.requestedInvestigations.join(' · ')}
              </div>
            </div>
          ) : null}

          {prescription.generalInstructionsAr ? (
            <div className="text-xs text-ink leading-relaxed">
              <strong>تعليمات المتابعة: </strong>
              {prescription.generalInstructionsAr}
            </div>
          ) : null}
        </div>

        <div className="pt-4 mt-6 border-t border-line-strong flex items-end justify-between gap-3">
          <div className="space-y-1 text-xs text-ink-2">
            {template.showNextFollowup && prescription.nextFollowupDate ? (
              <div className="font-bold text-ink">موعد المتابعة القادم: {prescription.nextFollowupDate}</div>
            ) : null}
            {!template.prePrintedPaperMode ? (
              <>
                <div>{template.footerAddressAr}</div>
                <div dir="ltr">Tel: {template.footerPhones}</div>
              </>
            ) : null}
            <div className="text-xs text-muted">
              امسح رمز QR لفتح ملف متابعتك ورفع نتائج التحاليل وتسجيل قراءاتك المنزلية (PIN: {patient.portalPinCode})
            </div>
          </div>

          {template.showQrCode && qrDataUrl ? (
            <div className="text-center shrink-0">
              <img
                src={qrDataUrl}
                alt="رمز QR لفتح ملف المريض"
                width={80}
                height={80}
                className="w-20 h-20 border border-line rounded-md"
              />
              <span className="text-xs tabular text-muted block mt-0.5">{prescription.qrToken}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
