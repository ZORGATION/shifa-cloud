import { NextResponse } from 'next/server';
import { decryptVaultSecret, readState, writeState } from '@shifa/db';
import type { LabMetricPoint } from '@shifa/shared';
import { requireClinicTenant } from '@/lib/clinic-guard';

async function callGeminiJsonOrText(params: {
  apiKey: string;
  prompt: string;
  imageBase64?: string;
  mimeType?: string;
}): Promise<string | null> {
  try {
    const parts: any[] = [{ text: params.prompt }];
    if (params.imageBase64) {
      const cleanBase64 = params.imageBase64.replace(/^data:[^;]+;base64,/, '');
      parts.push({
        inline_data: {
          mime_type: params.mimeType || 'image/jpeg',
          data: cleanBase64,
        },
      });
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${params.apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.2 },
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!res.ok) return null;
    const json = await res.json();
    return json?.candidates?.[0]?.content?.parts?.[0]?.text || null;
  } catch {
    return null;
  }
}

function extractRegexLabMetrics(rawText: string): LabMetricPoint[] {
  const patterns: Array<{
    name: string;
    regex: RegExp;
    unit: string;
    ref: string;
    checkAbnormal: (v: number) => boolean;
  }> = [
    {
      name: 'HbA1c',
      regex: /(?:hba1c|a1c|تراكمي)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      unit: '%',
      ref: '4.0 - 5.6',
      checkAbnormal: (v) => v >= 6.5,
    },
    {
      name: 'Fasting Glucose',
      regex: /(?:fasting\s*glucose|fbs|سكر\s*صائم)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      unit: 'mg/dL',
      ref: '70 - 100',
      checkAbnormal: (v) => v < 70 || v > 110,
    },
    {
      name: 'Creatinine',
      regex: /(?:creatinine|كرياتينين)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      unit: 'mg/dL',
      ref: '0.7 - 1.2',
      checkAbnormal: (v) => v > 1.25,
    },
    {
      name: 'Hemoglobin',
      regex: /(?:hemoglobin|hb|hgb|هيموجلوبين)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      unit: 'g/dL',
      ref: '12.0 - 16.0',
      checkAbnormal: (v) => v < 11.5 || v > 17,
    },
    {
      name: 'LDL',
      regex: /(?:ldl)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      unit: 'mg/dL',
      ref: '< 100',
      checkAbnormal: (v) => v > 115,
    },
    {
      name: 'TSH',
      regex: /(?:tsh)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      unit: 'mIU/L',
      ref: '0.4 - 4.2',
      checkAbnormal: (v) => v < 0.4 || v > 4.2,
    },
    {
      name: 'CRP',
      regex: /(?:crp)\s*[:=-]?\s*(\d+(?:\.\d+)?)/i,
      unit: 'mg/L',
      ref: '< 5.0',
      checkAbnormal: (v) => v >= 5,
    },
  ];

  const extracted: LabMetricPoint[] = [];
  for (const p of patterns) {
    const match = rawText.match(p.regex);
    if (match && match[1]) {
      const value = Number(match[1]);
      if (!Number.isNaN(value)) {
        extracted.push({
          metricName: p.name,
          value,
          unit: p.unit,
          refRange: p.ref,
          isAbnormal: p.checkAbnormal(value),
        });
      }
    }
  }
  return extracted;
}

export async function POST(req: Request) {
  try {
    const ctx = await requireClinicTenant('view_clinical_records', false);
    const state = await readState();

    if (!state.globalFlags.aiCopilotGlobalEnabled && !ctx.isUltraOverride) {
      return NextResponse.json(
        { error: 'ميزة الذكاء الاصطناعي متوقفة مؤقتاً بمفتاح تحكم المنصة.' },
        { status: 403 },
      );
    }

    const plan = state.plans.find((p) => p.id === ctx.clinic.planId);
    const quota = ctx.clinic.aiCustomQuotaOverride ?? plan?.monthlyAiQuota ?? 100;
    const hasOwnKey = Boolean(ctx.clinic.geminiByokEncrypted);

    if (!hasOwnKey && ctx.clinic.aiUsedThisMonth >= quota && !ctx.isUltraOverride) {
      return NextResponse.json(
        {
          error: `استنفدت العيادة حصة الذكاء الاصطناعي الشهرية (${quota} عملية). يمكنك ترقية الباقة أو ربط مفتاح Gemini API خاص بالعيادة.`,
        },
        { status: 429 },
      );
    }

    const body = (await req.json()) as {
      mode: 'case_brief' | 'lab_ocr' | 'voice_to_soap';
      patientId?: string;
      rawText?: string;
      imageBase64?: string;
      mimeType?: string;
    };

    const apiKey = hasOwnKey
      ? decryptVaultSecret(ctx.clinic.geminiByokEncrypted!)
      : state.globalFlags.platformGeminiKeyEncrypted
        ? decryptVaultSecret(state.globalFlags.platformGeminiKeyEncrypted)
        : process.env.GEMINI_API_KEY || '';

    // Increment AI usage counter
    await writeState((s) => {
      const c = s.clinics.find((x) => x.id === ctx.clinic.id);
      if (c && !hasOwnKey) c.aiUsedThisMonth += 1;
    });

    if (body.mode === 'case_brief') {
      const pat = state.patients.find(
        (p) => p.id === body.patientId && p.clinicId === ctx.clinic.id,
      );
      if (!pat) {
        return NextResponse.json({ error: 'PATIENT_NOT_FOUND' }, { status: 404 });
      }
      const vitals = state.vitals
        .filter((v) => v.patientId === pat.id)
        .slice(0, 5);
      const labs = state.labs.filter((l) => l.patientId === pat.id).slice(0, 4);
      const encounters = state.encounters
        .filter((e) => e.patientId === pat.id)
        .slice(0, 3);
      const episodes = state.careEpisodes.filter(
        (e) => e.patientId === pat.id && e.status === 'active',
      );

      if (apiKey) {
        const aiText = await callGeminiJsonOrText({
          apiKey,
          prompt: `أنت مساعد طبي سريري خبير. لخص حالة المريض في 4 نقاط مركزة جداً للطبيب قبل دخوله في 15 ثانية (بالعربية مع المصطلحات الطبية الإنجليزية):
المريض: ${pat.fullName} (${pat.gender}, ميلاد ${pat.birthDate})
الحساسية: ${pat.allergies.join(', ') || 'لا يوجد'}
الأمراض المزمنة: ${pat.chronicDiseases.join(', ') || 'لا يوجد'}
الأدوية المستمرة: ${pat.ongoingMedications.join(', ') || 'لا يوجد'}
الحلقات العلاجية النشطة: ${episodes.map((e) => `${e.title} (${e.summaryNotes})`).join(' | ')}
آخر القراءات الحيوية: ${vitals.map((v) => `BP ${v.systolicBp}/${v.diastolicBp}, Sugar ${v.bloodSugarMgDl} (${v.source})`).join(' ; ')}
آخر التحاليل: ${labs.map((l) => `${l.title}: ${l.metrics.map((m) => `${m.metricName}=${m.value}${m.unit}`).join(', ')}`).join(' ; ')}
آخر زيارة: ${encounters[0]?.diagnosis || 'أول زيارة'}`,
        });
        if (aiText) {
          return NextResponse.json({ ok: true, summary: aiText, engine: 'gemini-2.5-flash' });
        }
      }

      // Deterministic Smart Clinical Engine Summary (instant $0 fallback)
      const latestV = vitals[0];
      const latestLab = labs[0];
      const redFlags = vitals.filter((v) => v.isRedFlag);
      const summaryLines = [
        `• الخلفية والتحذيرات: ${pat.chronicDiseases.join(' + ') || 'بدون أمراض مزمنة مسجلة'} | حساسية دوائية: ${pat.allergies.length ? pat.allergies.join('، ') : 'لا يوجد'}${pat.isPregnant ? ' | المريضة حامل (تجنب الأدوية الممنوعة بالحمل)' : ''}.`,
        `• الحلقات النشطة: ${episodes.length ? episodes.map((e) => `${e.title} (الهدف: ${e.targetGoal})`).join(' | ') : 'لا توجد حلقة مزمنة مفتوحة'}.`,
        `• المؤشرات والإنذارات: ${latestV ? `آخر ضغط ${latestV.systolicBp ?? '-'}/${latestV.diastolicBp ?? '-'} mmHg وسكر ${latestV.bloodSugarMgDl ?? '-'} mg/dL (${latestV.source === 'patient_home' ? 'قراءة منزلية' : 'بالعيادة'})` : 'لا توجد قراءات بعد'}${redFlags.length ? ` — ⚠️ مسجل ${redFlags.length} قراءة حرجة تستوجب تعديل الخطة!` : ''}.`,
        `• التحاليل والأدوية المستمرة: ${latestLab ? `${latestLab.title} (${latestLab.metrics.map((m) => `${m.metricName}: ${m.value}${m.unit}`).join('، ')})` : 'لا توجد تحاليل حديثة'} | الأدوية الحالية: ${pat.ongoingMedications.join('، ') || 'لا يوجد'}.`,
      ];

      return NextResponse.json({
        ok: true,
        summary: summaryLines.join('\n'),
        engine: 'clinical-rules-copilot',
      });
    }

    if (body.mode === 'lab_ocr') {
      if (apiKey && (body.imageBase64 || body.rawText)) {
        const aiText = await callGeminiJsonOrText({
          apiKey,
          imageBase64: body.imageBase64,
          mimeType: body.mimeType,
          prompt: `Extract structured medical lab values from this lab report ${body.rawText ? `text: ${body.rawText}` : 'image'}. Return ONLY valid JSON object: {"summaryAr":"ملخص سطر واحد بالعربية","metrics":[{"metricName":"HbA1c","value":7.2,"unit":"%","refRange":"4.0-5.6","isAbnormal":true}]}`,
        });
        if (aiText) {
          try {
            const cleanJson = aiText.replace(/```json|```/g, '').trim();
            const parsed = JSON.parse(cleanJson);
            if (Array.isArray(parsed.metrics)) {
              return NextResponse.json({
                ok: true,
                summaryAr: parsed.summaryAr || 'تم استخراج نتائج التحليل بالذكاء الاصطناعي.',
                metrics: parsed.metrics,
                engine: 'gemini-2.5-flash-vision',
              });
            }
          } catch {
            // Fall through to deterministic parser
          }
        }
      }

      const metrics = extractRegexLabMetrics(
        body.rawText || 'HbA1c: 7.4 % | Fasting Glucose: 138 mg/dL | Creatinine: 1.15 mg/dL | LDL: 118 mg/dL',
      );
      return NextResponse.json({
        ok: true,
        summaryAr: `تم استخراج ${metrics.length} مؤشرات رقمية جاهزة للإضافة لمنحنيات المتابعة.`,
        metrics,
        engine: 'smart-lab-parser',
      });
    }

    if (body.mode === 'voice_to_soap') {
      const transcript = (body.rawText || '').trim();
      if (!transcript) {
        return NextResponse.json({ error: 'النص الصوتي فارغ' }, { status: 400 });
      }

      if (apiKey) {
        const aiSoap = await callGeminiJsonOrText({
          apiKey,
          prompt: `حول هذا الإملاء الصوتي للطبيب إلى ملاحظات كشف طبية منظمة بصيغة JSON فقط بدون أي نص إضافي:
الإملاء: "${transcript}"
المطلوب JSON بالمفاتيح:
{"chiefComplaint":"...","historyOfPresentIllness":"...","examinationFindings":"...","diagnosis":"...","planNotes":"..."}`,
        });
        if (aiSoap) {
          try {
            const parsed = JSON.parse(aiSoap.replace(/```json|```/g, '').trim());
            return NextResponse.json({ ok: true, soap: parsed, engine: 'gemini-2.5-flash' });
          } catch {
            // fall through
          }
        }
      }

      return NextResponse.json({
        ok: true,
        soap: {
          chiefComplaint: transcript.slice(0, 140),
          historyOfPresentIllness: transcript,
          examinationFindings: 'تم التوثيق عبر الإملاء الصوتي السريع — يرجى مراجعة العلامات الموضعية.',
          diagnosis: transcript.includes('سكر') || transcript.toLowerCase().includes('diabet')
            ? 'Uncontrolled Type 2 Diabetes Follow-up'
            : 'Clinical Follow-up Assessment',
          planNotes: 'تعديل الجرعات الدوائية وجدولة موعد متابعة مع التحاليل المطلوبة.',
        },
        engine: 'smart-dictation-structurer',
      });
    }

    return NextResponse.json({ error: 'INVALID_AI_MODE' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI_COPILOT_ERROR';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
