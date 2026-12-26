'use client';

import React from 'react';
import {
  SPECIALTY_CATALOG,
  calculatePregnancyMetrics,
  type CustomFieldDefinition,
  type MedicalSpecialty,
} from '@shifa/shared';
import { HybridInput } from '@/components/providers';

const UPPER_TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER_TEETH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const TOOTH_STATES = ['healthy', 'caries', 'endo', 'crown', 'missing', 'implant'] as const;

const TOOTH_STATE_META: Record<
  (typeof TOOTH_STATES)[number],
  { labelAr: string; bg: string }
> = {
  healthy: { labelAr: 'سليم', bg: 'bg-subtle text-ink border-line-strong' },
  caries: { labelAr: 'تسوس', bg: 'bg-danger-soft text-danger border-danger' },
  endo: { labelAr: 'علاج جذور', bg: 'bg-warn-soft text-warn border-warn/30' },
  crown: { labelAr: 'تركيبة/طربوش', bg: 'bg-info-soft text-info border-info/30' },
  missing: { labelAr: 'مخلوع', bg: 'bg-sunken text-ink-2 border-line line-through' },
  implant: { labelAr: 'زراعة', bg: 'bg-ok-soft text-ok border-ok/30' },
};

export function SpecialtyModuleRenderer(props: {
  specialty: MedicalSpecialty;
  specialtyData: Record<string, any>;
  onChangeSpecialtyData: (next: Record<string, any>) => void;
  customFields: CustomFieldDefinition[];
  customFieldsData: Record<string, any>;
  onChangeCustomFieldsData: (next: Record<string, any>) => void;
  patientLmpDate?: string;
  patientWeightKg?: number;
  patientHeightCm?: number;
}) {
  const spec = SPECIALTY_CATALOG[props.specialty] || SPECIALTY_CATALOG.general;
  const inputCls = `w-full px-3 py-2 rounded-md border text-sm bg-surface border-line-strong text-ink transition-colors focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/15`;

  const toggleTooth = (toothNum: number) => {
    const chart = (props.specialtyData.teethMap || {}) as Record<string, (typeof TOOTH_STATES)[number]>;
    const current = chart[String(toothNum)] || 'healthy';
    const nextState = TOOTH_STATES[(TOOTH_STATES.indexOf(current) + 1) % TOOTH_STATES.length];
    props.onChangeSpecialtyData({
      ...props.specialtyData,
      teethMap: {
        ...chart,
        [String(toothNum)]: nextState,
      },
    });
  };

  const lmpToUse = props.specialtyData.lmpOverride || props.patientLmpDate || '';
  const pregMetrics = lmpToUse ? calculatePregnancyMetrics(lmpToUse) : null;

  return (
    <div className="space-y-4">
      <div
        className="pt-4 border-t border-line space-y-3"
      >
        <div className="flex items-center justify-between">
          <span className="text-base font-semibold text-ink">
            فحص {spec.nameAr}
          </span>
          <span className="text-xs text-muted">{spec.nameEn}</span>
        </div>

        {spec.templateFields.map((field) => {
          if (field.type === 'dental_chart') {
            const teethMap = (props.specialtyData.teethMap || {}) as Record<
              string,
              (typeof TOOTH_STATES)[number]
            >;
            return (
              <div key={field.key} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold">{field.labelAr} (اضغط على السن لتغيير حالته)</span>
                  <div className="flex flex-wrap gap-1">
                    {TOOTH_STATES.map((st) => (
                      <span
                        key={st}
                        className={`px-2 py-0.5 rounded text-xs border ${TOOTH_STATE_META[st].bg}`}
                      >
                        {TOOTH_STATE_META[st].labelAr}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto space-y-1.5 py-1" dir="ltr">
                  <div className="grid grid-cols-16 gap-1 min-w-[540px]">
                    {UPPER_TEETH.map((t) => {
                      const st = teethMap[String(t)] || 'healthy';
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTooth(t)}
                          className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${TOOTH_STATE_META[st].bg}`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-16 gap-1 min-w-[540px]">
                    {LOWER_TEETH.map((t) => {
                      const st = teethMap[String(t)] || 'healthy';
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTooth(t)}
                          className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${TOOTH_STATE_META[st].bg}`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          }

          if (field.type === 'pregnancy_calc') {
            return (
              <div key={field.key} className="p-3 rounded-md bg-sunken border border-line space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-2">{field.labelAr}</span>
                  <input
                    type="date"
                    dir="ltr"
                    value={lmpToUse}
                    onChange={(e) =>
                      props.onChangeSpecialtyData({
                        ...props.specialtyData,
                        lmpOverride: e.target.value,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-surface border border-line-strong text-xs text-ink"
                  />
                </div>
                {pregMetrics ? (
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-lg bg-info-soft border border-info/30">
                      <span className="text-muted block text-xs">عمر الحمل الحالي (GA)</span>
                      <strong className="text-info">
                        {pregMetrics.weeks} أسبوع و {pregMetrics.days} يوم
                      </strong>
                    </div>
                    <div className="p-2 rounded-lg bg-info-soft border border-info/30">
                      <span className="text-muted block text-xs">موعد الولادة المتوقع (EDD)</span>
                      <strong className="text-info">{pregMetrics.eddIso}</strong>
                    </div>
                    <div className="p-2 rounded-lg bg-info-soft border border-info/30">
                      <span className="text-muted block text-xs">الثلث الحملي</span>
                      <strong className="text-info">الثلث {pregMetrics.trimester}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted">حدد تاريخ آخر دورة شهرية (LMP) لحساب عمر الحمل تلقائياً.</p>
                )}
              </div>
            );
          }

          if (field.type === 'growth_chart') {
            const w = props.patientWeightKg || 0;
            const h = props.patientHeightCm || 0;
            const bmi = w > 0 && h > 0 ? (w / Math.pow(h / 100, 2)).toFixed(1) : null;
            return (
              <div key={field.key} className="p-3 rounded-xl bg-info-soft border border-info/30 text-xs">
                <div className="font-bold text-info mb-1">{field.labelAr}</div>
                <p className="text-ink-2">
                  {bmi
                    ? `مؤشر كتلة الجسم المحسوب: ${bmi} kg/m² (الوزن ${w} كجم / الطول ${h} سم — ضمن منحنى المتابعة)`
                    : 'أدخل الوزن والطول في خانة المؤشرات الحيوية لحساب مؤشر ومنحنى النمو تلقائياً.'}
                </p>
              </div>
            );
          }

          if (field.type === 'select') {
            return (
              <div key={field.key}>
                <label className="block text-xs text-muted mb-1">{field.labelAr}</label>
                <select
                  value={String(props.specialtyData[field.key] || '')}
                  onChange={(e) =>
                    props.onChangeSpecialtyData({
                      ...props.specialtyData,
                      [field.key]: e.target.value,
                    })
                  }
                  className={inputCls}
                >
                  <option value="">-- اختر --</option>
                  {(field.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            );
          }

          return (
            <div key={field.key}>
              <label className="block text-xs text-muted mb-1">{field.labelAr}</label>
              <HybridInput
                type={field.type === 'number' ? 'number' : 'text'}
                placeholder={field.placeholder || field.labelEn}
                value={String(props.specialtyData[field.key] ?? '')}
                onChange={(e) =>
                  props.onChangeSpecialtyData({
                    ...props.specialtyData,
                    [field.key]: field.type === 'number' ? Number(e.target.value) : e.target.value,
                  })
                }
                className={inputCls}
              />
            </div>
          );
        })}
      </div>

      {/* Doctor's Custom Form Builder Fields */}
      {props.customFields.length > 0 ? (
        <div
          className="pt-4 border-t border-line space-y-2.5"
        >
          <span className="text-base font-semibold text-ink block">
            حقول إضافية
          </span>
          <div className="grid md:grid-cols-2 gap-2.5">
            {props.customFields.map((cf) => (
              <div key={cf.id}>
                <label className="block text-xs text-muted mb-1">
                  {cf.labelAr} {cf.unit ? `(${cf.unit})` : ''}
                </label>
                {cf.type === 'select' ? (
                  <select
                    value={String(props.customFieldsData[cf.id] ?? '')}
                    onChange={(e) =>
                      props.onChangeCustomFieldsData({
                        ...props.customFieldsData,
                        [cf.id]: e.target.value,
                      })
                    }
                    className={inputCls}
                  >
                    <option value="">-- اختر --</option>
                    {(cf.options || []).map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : (
                  <HybridInput
                    type={cf.type === 'number' ? 'number' : 'text'}
                    value={String(props.customFieldsData[cf.id] ?? '')}
                    onChange={(e) =>
                      props.onChangeCustomFieldsData({
                        ...props.customFieldsData,
                        [cf.id]: cf.type === 'number' ? Number(e.target.value) : e.target.value,
                      })
                    }
                    className={inputCls}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
