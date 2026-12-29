'use client';

import React, { useId } from 'react';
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

const TOOTH_STATE_META: Record<(typeof TOOTH_STATES)[number], { labelAr: string; bg: string }> = {
  healthy: { labelAr: 'سليم', bg: 'bg-surface text-ink border-line-strong' },
  caries: { labelAr: 'تسوس', bg: 'bg-danger-soft text-danger border-danger' },
  endo: { labelAr: 'علاج جذور', bg: 'bg-warn-soft text-warn border-warn' },
  crown: { labelAr: 'تركيبة/طربوش', bg: 'bg-info-soft text-info border-info' },
  missing: { labelAr: 'مخلوع', bg: 'bg-sunken text-ink-2 border-line-strong line-through' },
  implant: { labelAr: 'زراعة', bg: 'bg-ok-soft text-ok border-ok' },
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
  const baseId = useId();
  const spec = SPECIALTY_CATALOG[props.specialty] || SPECIALTY_CATALOG.general;
  const inputCls =
    'w-full min-h-11 px-3 py-2 rounded-md border text-base md:text-sm bg-surface border-line-strong text-ink transition-colors focus:border-brand';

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
      <div className="pt-4 border-t border-line space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-ink">فحص {spec.nameAr}</h3>
          <span className="text-xs text-muted">{spec.nameEn}</span>
        </div>

        {spec.templateFields.map((field) => {
          const fieldId = `${baseId}-${field.key}`;

          if (field.type === 'dental_chart') {
            const teethMap = (props.specialtyData.teethMap || {}) as Record<
              string,
              (typeof TOOTH_STATES)[number]
            >;
            return (
              <div key={field.key} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    {field.labelAr} (اضغط على السن لتبديل حالته، واسحب أفقياً على الهاتف)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TOOTH_STATES.map((st) => (
                      <span
                        key={st}
                        className={`px-2 py-0.5 rounded-md text-xs border ${TOOTH_STATE_META[st].bg}`}
                      >
                        {TOOTH_STATE_META[st].labelAr}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto rounded-md border border-line bg-sunken p-2 space-y-1.5" dir="ltr">
                  <div className="grid grid-cols-16 gap-1 min-w-[720px]">
                    {UPPER_TEETH.map((t) => {
                      const st = teethMap[String(t)] || 'healthy';
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTooth(t)}
                          aria-label={`سن رقم ${t}: ${TOOTH_STATE_META[st].labelAr}`}
                          className={`min-h-11 rounded-md border text-xs font-semibold tabular ${TOOTH_STATE_META[st].bg}`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-16 gap-1 min-w-[720px]">
                    {LOWER_TEETH.map((t) => {
                      const st = teethMap[String(t)] || 'healthy';
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => toggleTooth(t)}
                          aria-label={`سن رقم ${t}: ${TOOTH_STATE_META[st].labelAr}`}
                          className={`min-h-11 rounded-md border text-xs font-semibold tabular ${TOOTH_STATE_META[st].bg}`}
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
              <div key={field.key} className="p-3 rounded-md bg-sunken border border-line space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor={fieldId} className="text-xs font-semibold text-ink-2">
                    {field.labelAr}
                  </label>
                  <input
                    id={fieldId}
                    type="date"
                    dir="ltr"
                    value={lmpToUse}
                    onChange={(e) =>
                      props.onChangeSpecialtyData({
                        ...props.specialtyData,
                        lmpOverride: e.target.value,
                      })
                    }
                    className="min-h-11 px-3 rounded-md bg-surface border border-line-strong text-base md:text-xs text-ink"
                  />
                </div>
                {pregMetrics ? (
                  <div className="grid sm:grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-md bg-info-soft border border-info">
                      <span className="text-ink-2 block text-xs">عمر الحمل الحالي</span>
                      <strong className="text-info">
                        {pregMetrics.weeks} أسبوع و {pregMetrics.days} يوم
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-md bg-info-soft border border-info">
                      <span className="text-ink-2 block text-xs">موعد الولادة المتوقع</span>
                      <strong className="text-info tabular">{pregMetrics.eddIso}</strong>
                    </div>
                    <div className="p-2.5 rounded-md bg-info-soft border border-info">
                      <span className="text-ink-2 block text-xs">الثلث الحملي</span>
                      <strong className="text-info">الثلث {pregMetrics.trimester}</strong>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted">حدد تاريخ آخر دورة شهرية لحساب عمر الحمل وموعد الولادة تلقائياً.</p>
                )}
              </div>
            );
          }

          if (field.type === 'growth_chart') {
            const w = props.patientWeightKg || 0;
            const h = props.patientHeightCm || 0;
            const bmi = w > 0 && h > 0 ? (w / Math.pow(h / 100, 2)).toFixed(1) : null;
            return (
              <div key={field.key} className="p-3 rounded-md bg-info-soft border border-info text-xs">
                <div className="font-semibold text-info mb-1">{field.labelAr}</div>
                <p className="text-ink">
                  {bmi
                    ? `مؤشر كتلة الجسم المحسوب: ${bmi} kg/m² (الوزن ${w} كجم، الطول ${h} سم، ضمن منحنى المتابعة)`
                    : 'أدخل الوزن والطول في خانة المؤشرات الحيوية لحساب مؤشر ومنحنى النمو تلقائياً.'}
                </p>
              </div>
            );
          }

          if (field.type === 'select') {
            return (
              <div key={field.key}>
                <label htmlFor={fieldId} className="block text-xs font-medium text-ink-2 mb-1">
                  {field.labelAr}
                </label>
                <select
                  id={fieldId}
                  value={String(props.specialtyData[field.key] || '')}
                  onChange={(e) =>
                    props.onChangeSpecialtyData({
                      ...props.specialtyData,
                      [field.key]: e.target.value,
                    })
                  }
                  className={inputCls}
                >
                  <option value="">اختر من القائمة</option>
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
              <label htmlFor={fieldId} className="block text-xs font-medium text-ink-2 mb-1">
                {field.labelAr}
              </label>
              <HybridInput
                id={fieldId}
                type={field.type === 'number' ? 'number' : 'text'}
                inputMode={field.type === 'number' ? 'decimal' : undefined}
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

      {props.customFields.length > 0 ? (
        <div className="pt-4 border-t border-line space-y-2.5">
          <h3 className="text-base font-semibold text-ink">حقول التخصص الإضافية</h3>
          <div className="grid md:grid-cols-2 gap-2.5">
            {props.customFields.map((cf) => {
              const cfId = `${baseId}-custom-${cf.id}`;
              return (
                <div key={cf.id}>
                  <label htmlFor={cfId} className="block text-xs font-medium text-ink-2 mb-1">
                    {cf.labelAr} {cf.unit ? `(${cf.unit})` : ''}
                  </label>
                  {cf.type === 'select' ? (
                    <select
                      id={cfId}
                      value={String(props.customFieldsData[cf.id] ?? '')}
                      onChange={(e) =>
                        props.onChangeCustomFieldsData({
                          ...props.customFieldsData,
                          [cf.id]: e.target.value,
                        })
                      }
                      className={inputCls}
                    >
                      <option value="">اختر من القائمة</option>
                      {(cf.options || []).map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <HybridInput
                      id={cfId}
                      type={cf.type === 'number' ? 'number' : 'text'}
                      inputMode={cf.type === 'number' ? 'decimal' : undefined}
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
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
