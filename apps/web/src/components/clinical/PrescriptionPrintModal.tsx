'use client';

import React, { useEffect, useState } from 'react';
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

  const whatsappText = encodeURIComponent(
    `مرحباً ${patient.fullName}،\nهذه روشتتك الإلكترونية ورابط متابعة حالتك الطبية مع (${template.headerTitleAr}):\n${portalUrl}\nكود الدخول السريع PIN: ${patient.portalPinCode}\nمع تمنياتنا بالشفاء العاجل.`,
  );
  const cleanPhone = patient.phone.replace(/^0/, '20').replace(/\D/g, '');

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 overflow-y-auto p-4 flex flex-col items-center">
      {/* Control Toolbar (Hidden on Print) */}
      <div className="no-print w-full max-w-2xl mb-4 p-3 rounded-2xl bg-surface border border-line-strong flex flex-wrap items-center justify-between gap-2 text-ink">
        <div className="text-xs">
          <span className="font-bold">معاينة الروشتة الجاهزة للطباعة ({template.paperSize})</span>
          <span className="text-muted mx-2">
            {template.prePrintedPaperMode
              ? 'وضع الطباعة على ورق العيادة المطبوع مسبقاً'
              : 'وضع الطباعة الكاملة بالهيدر والفوتر'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`https://wa.me/${cleanPhone}?text=${whatsappText}`}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-xl bg-brand hover:bg-brand-hover text-xs font-bold flex items-center gap-1.5"
          >
            <MessageCircle className="w-4 h-4" />
            <span>إرسال للمريض عبر واتساب</span>
          </a>
          <button
            onClick={() => window.print()}
            className="px-4 py-1.5 rounded-xl bg-brand hover:bg-brand-hover text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الآن</span>
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-subtle hover:bg-line-strong cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Printable Prescription Sheet */}
      <div
        className="bg-surface text-ink shadow-2xl rounded-lg flex flex-col justify-between"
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
          {/* Branded Header (Skipped if Pre-Printed Stationery Mode is active!) */}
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
                <div className="text-xs text-muted">E-Prescription &amp; Care Plan</div>
              </div>
            </div>
          ) : null}

          {/* Patient Metadata Bar */}
          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-subtle text-xs">
            <div>
              <span className="text-muted">المريض:</span>{' '}
              <strong>{patient.fullName}</strong>
            </div>
            <div>
              <span className="text-muted">الملف:</span>{' '}
              <strong dir="ltr">{patient.fileNumber}</strong>
            </div>
            <div>
              <span className="text-muted">التاريخ:</span>{' '}
              <strong>{new Date(prescription.createdAt).toLocaleDateString('ar-EG')}</strong>
            </div>
          </div>

          {prescription.diagnosis ? (
            <div className="text-xs px-1" dir="ltr">
              <span className="font-bold text-muted">Dx: </span>
              <span className="font-semibold">{prescription.diagnosis}</span>
            </div>
          ) : null}

          {/* Rx Medications List */}
          <div className="space-y-3 pt-1">
            <div
              className="text-2xl font-serif font-bold italic"
              dir="ltr"
              style={{ color: template.accentColor }}
            >
              R/
            </div>
            <div className="space-y-2.5">
              {prescription.items.map((item, idx) => (
                <div key={idx} className="pb-2 border-b border-dashed border-line">
                  <div className="flex items-center justify-between" dir="ltr">
                    <span className="font-bold text-sm text-ink">
                      {idx + 1}. {item.tradeName}
                    </span>
                    <span className="text-xs text-muted">
                      ({item.activeIngredient}) • {item.duration}
                    </span>
                  </div>
                  <div className="text-xs text-ink-2 mt-0.5 pr-3">
                    ↳ {item.dosageTextAr} ({item.frequency})
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Requested Investigations */}
          {prescription.requestedInvestigations.length > 0 ? (
            <div className="p-2.5 rounded-lg border border-line-strong space-y-1">
              <div className="text-xs font-bold text-ink-2">
                الفحوصات والتحاليل المطلوبة للمتابعة:
              </div>
              <div className="text-xs text-ink" dir="ltr">
                {prescription.requestedInvestigations.join('  •  ')}
              </div>
            </div>
          ) : null}

          {/* General Instructions */}
          {prescription.generalInstructionsAr ? (
            <div className="text-xs text-ink leading-relaxed">
              <strong>تعليمات وإرشادات المتابعة: </strong>
              {prescription.generalInstructionsAr}
            </div>
          ) : null}
        </div>

        {/* Footer + QR Portal Access */}
        <div className="pt-4 mt-6 border-t border-line-strong flex items-end justify-between gap-3">
          <div className="space-y-1 text-xs text-ink-2">
            {template.showNextFollowup && prescription.nextFollowupDate ? (
              <div className="font-bold text-ink">
                موعد الاستشارة والمتابعة القادم: {prescription.nextFollowupDate}
              </div>
            ) : null}
            {!template.prePrintedPaperMode ? (
              <>
                <div>{template.footerAddressAr}</div>
                <div dir="ltr">Tel: {template.footerPhones}</div>
              </>
            ) : null}
            <div className="text-xs text-muted">
              امسح رمز الـ QR لفتح ملف متابعتك ورفع نتائج التحاليل وتسجيل قراءاتك المنزلية (PIN: {patient.portalPinCode})
            </div>
          </div>

          {template.showQrCode && qrDataUrl ? (
            <div className="text-center shrink-0">
              <img src={qrDataUrl} alt="Patient Portal QR" className="w-20 h-20 border rounded" />
              <span className="text-xs font-mono text-muted block mt-0.5">
                {prescription.qrToken}
              </span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
