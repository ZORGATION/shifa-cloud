'use client';

import React, { useState } from 'react';
import type { ClinicalMediaPair, LabResultRecord, VitalsReading } from '@shifa/shared';

export function LongitudinalTrendChart(props: {
  title: string;
  unit: string;
  dangerThreshold?: number;
  points: Array<{
    dateLabel: string;
    value: number;
    secondaryValue?: number;
    sourceLabel: string;
    isDanger?: boolean;
  }>;
}) {
  const ordered = [...props.points].reverse();
  if (ordered.length === 0) {
    return (
      <div
        className={`p-4 rounded-2xl border text-xs text-muted bg-surface border-line`}
      >
        لا توجد نقاط قراءات كافية لرسم منحنى ({props.title}) بعد.
      </div>
    );
  }

  const width = 520;
  const height = 180;
  const padX = 36;
  const padY = 26;

  const allValues = ordered.flatMap((p) =>
    p.secondaryValue !== undefined ? [p.value, p.secondaryValue] : [p.value],
  );
  if (props.dangerThreshold) allValues.push(props.dangerThreshold);
  const minVal = Math.min(...allValues) * 0.88;
  const maxVal = Math.max(...allValues) * 1.08 || 100;
  const span = Math.max(1, maxVal - minVal);

  const toX = (i: number) =>
    ordered.length === 1
      ? width / 2
      : padX + (i / (ordered.length - 1)) * (width - padX * 2);
  const toY = (val: number) => height - padY - ((val - minVal) / span) * (height - padY * 2);

  const primaryPath = ordered
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(pt.value).toFixed(1)}`)
    .join(' ');

  const secondaryPath = ordered.every((p) => p.secondaryValue !== undefined)
    ? ordered
        .map(
          (pt, idx) =>
            `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(pt.secondaryValue!).toFixed(1)}`,
        )
        .join(' ')
    : null;

  return (
    <div className="p-5 rounded-lg border space-y-3 bg-surface border-line">
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="font-semibold text-sm text-ink">{props.title}</h4>
        <span className="text-xs text-muted tabular" dir="ltr">{props.unit}</span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
        {props.dangerThreshold !== undefined ? (
          <line
            x1={padX}
            x2={width - padX}
            y1={toY(props.dangerThreshold)}
            y2={toY(props.dangerThreshold)}
            stroke="var(--danger)"
            strokeDasharray="5 4"
            strokeWidth={1.2}
          />
        ) : null}

        <path d={primaryPath} fill="none" stroke="var(--brand)" strokeWidth={2} />
        {secondaryPath ? (
          <path d={secondaryPath} fill="none" stroke="var(--info)" strokeWidth={2} strokeDasharray="3 3" />
        ) : null}

        {ordered.map((pt, idx) => {
          const cx = toX(idx);
          const cy = toY(pt.value);
          return (
            <g key={`${pt.dateLabel}-${idx}`}>
              <circle
                cx={cx}
                cy={cy}
                r={pt.isDanger ? 6 : 4.5}
                fill={pt.isDanger ? 'var(--danger)' : 'var(--brand)'}
              />
              <text
                x={cx}
                y={cy - 9}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill={pt.isDanger ? 'var(--danger)' : 'var(--ink)'}
              >
                {pt.secondaryValue ? `${pt.value}/${pt.secondaryValue}` : pt.value}
              </text>
              <text
                x={cx}
                y={height - 6}
                textAnchor="middle"
                fontSize="9"
                fill="var(--muted)"
              >
                {pt.dateLabel}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function BeforeAfterComparisonCard({
  pair,
}: {
  pair: ClinicalMediaPair;
}) {
  const [sliderPos, setSliderPos] = useState(50);

  return (
    <div className="p-5 rounded-lg border space-y-3 bg-surface border-line">
      <div className="space-y-0.5">
        <h4 className="font-semibold text-sm text-ink">{pair.title}</h4>
        <span className="text-xs text-muted">{pair.bodyArea}</span>
      </div>

      {/* LTR on purpose: "before" is always on the left, and the range input isn't mirrored */}
      <div dir="ltr" className="space-y-2">
        <div className="relative w-full h-60 rounded-md overflow-hidden border border-line select-none bg-sunken">
          <img
            src={pair.afterImageUrl}
            alt={pair.afterLabel}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${sliderPos}%` }}>
            <img
              src={pair.beforeImageUrl}
              alt={pair.beforeLabel}
              className="absolute inset-y-0 left-0 h-full max-w-none object-cover"
              style={{ width: `${10000 / sliderPos}%` }}
            />
          </div>
          <div
            className="absolute inset-y-0 w-0.5 bg-surface shadow-[0_0_0_1px_rgb(0_0_0/0.15)]"
            style={{ left: `${sliderPos}%` }}
            aria-hidden="true"
          />
          <span className="absolute bottom-2 left-2 max-w-[45%] rounded bg-ink/75 px-2 py-1 text-xs leading-tight text-bg" dir="rtl">
            <span className="block truncate">{pair.beforeLabel}</span>
            <span className="block opacity-75 tabular">{pair.beforeDate}</span>
          </span>
          <span className="absolute bottom-2 right-2 max-w-[45%] rounded bg-ink/75 px-2 py-1 text-xs leading-tight text-bg text-right" dir="rtl">
            <span className="block truncate">{pair.afterLabel}</span>
            <span className="block opacity-75 tabular">{pair.afterDate}</span>
          </span>
        </div>

        <input
          type="range"
          min={5}
          max={95}
          value={sliderPos}
          onChange={(e) => setSliderPos(Number(e.target.value))}
          aria-label="مقارنة قبل وبعد"
          className="w-full accent-[var(--brand)] cursor-pointer"
        />
      </div>

      {pair.doctorComment ? <p className="text-sm text-ink-2 leading-relaxed">{pair.doctorComment}</p> : null}
    </div>
  );
}

export function extractPatientChartsData(vitals: VitalsReading[], labs: LabResultRecord[]) {
  const bpPoints = vitals
    .filter((v) => v.systolicBp !== undefined)
    .map((v) => ({
      dateLabel: new Date(v.recordedAt).toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
      }),
      value: v.systolicBp!,
      secondaryValue: v.diastolicBp,
      sourceLabel: v.source === 'patient_home' ? 'منزلي' : 'عيادة',
      isDanger: v.isRedFlag,
    }));

  const sugarPoints = vitals
    .filter((v) => v.bloodSugarMgDl !== undefined)
    .map((v) => ({
      dateLabel: new Date(v.recordedAt).toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
      }),
      value: v.bloodSugarMgDl!,
      sourceLabel: v.source === 'patient_home' ? 'منزلي' : 'عيادة',
      isDanger: (v.bloodSugarMgDl ?? 0) >= 240 || (v.bloodSugarMgDl ?? 100) < 70,
    }));

  const hba1cPoints: Array<{
    dateLabel: string;
    value: number;
    sourceLabel: string;
    isDanger?: boolean;
  }> = [];

  for (const lab of labs) {
    for (const m of lab.metrics) {
      if (m.metricName.toLowerCase().includes('hba1c')) {
        hba1cPoints.push({
          dateLabel: new Date(lab.recordedAt).toLocaleDateString('ar-EG', {
            month: 'short',
            day: 'numeric',
          }),
          value: m.value,
          sourceLabel: lab.uploadedBy === 'patient_home' ? 'مرفوع من المريض' : 'مختبر',
          isDanger: m.value >= 7.5,
        });
      }
    }
  }

  return { bpPoints, sugarPoints, hba1cPoints };
}
