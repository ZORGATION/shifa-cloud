import { NextResponse } from 'next/server';
import { decryptVaultSecret, uid, writeState } from '@shifa/db';
import type { LabMetricPoint } from '@shifa/shared';
import { requireClinicTenant } from '@/lib/clinic-guard';

export async function POST(req: Request) {
  try {
    const ctx = await requireClinicTenant('view_clinical_records', true);
    const body = (await req.json()) as {
      action:
        | 'CREATE_EPISODE'
        | 'UPDATE_EPISODE_STATUS'
        | 'ADD_LAB_RESULT'
        | 'MARK_LAB_REVIEWED'
        | 'ADD_MEDIA_PAIR'
        | 'RESOLVE_ALERT'
        | 'SEND_CLINIC_MESSAGE';
      payload: Record<string, any>;
    };
    const cid = ctx.clinic.id;
    const p = body.payload || {};

    switch (body.action) {
      case 'CREATE_EPISODE': {
        let created: any = null;
        await writeState((s) => {
          created = {
            id: uid('ep'),
            clinicId: cid,
            patientId: String(p.patientId),
            title: String(p.title || 'حلقة متابعة جديدة'),
            category: String(p.category || ctx.clinic.specialty),
            status: 'active',
            targetGoal: String(p.targetGoal || 'تحقيق الاستقرار العلاجي'),
            startedAt: new Date().toISOString(),
            nextFollowupDate: p.nextFollowupDate || undefined,
            riskLevel: (p.riskLevel || 'normal') as 'normal' | 'watch' | 'critical',
            summaryNotes: p.summaryNotes || '',
          };
          s.careEpisodes.unshift(created);
        });
        return NextResponse.json({ ok: true, episode: created });
      }

      case 'UPDATE_EPISODE_STATUS': {
        await writeState((s) => {
          const ep = s.careEpisodes.find((e) => e.id === p.episodeId && e.clinicId === cid);
          if (ep) {
            if (p.status) ep.status = p.status;
            if (p.riskLevel) ep.riskLevel = p.riskLevel;
            if (p.nextFollowupDate) ep.nextFollowupDate = p.nextFollowupDate;
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_LAB_RESULT': {
        const metrics: LabMetricPoint[] = Array.isArray(p.metrics) ? p.metrics : [];
        let createdLab: any = null;
        await writeState((s) => {
          createdLab = {
            id: uid('lab'),
            clinicId: cid,
            patientId: String(p.patientId),
            episodeId: p.episodeId || undefined,
            title: String(p.title || 'تحليل طبي'),
            category: (p.category || 'lab') as 'lab' | 'radiology' | 'pathology',
            uploadedBy: 'clinic',
            fileUrl: p.fileUrl || undefined,
            storageProvider: p.fileUrl?.includes('drive.google')
              ? 'google_drive'
              : 'cloudinary',
            aiSummary: p.aiSummary || '',
            metrics,
            reviewedByDoctor: true,
            recordedAt: p.recordedAt || new Date().toISOString(),
          };
          s.labs.unshift(createdLab);
        });
        return NextResponse.json({ ok: true, lab: createdLab });
      }

      case 'MARK_LAB_REVIEWED': {
        await writeState((s) => {
          const lab = s.labs.find((l) => l.id === p.labId && l.clinicId === cid);
          if (lab) lab.reviewedByDoctor = true;
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_MEDIA_PAIR': {
        let pair: any = null;
        await writeState((s) => {
          pair = {
            id: uid('mp'),
            clinicId: cid,
            patientId: String(p.patientId),
            episodeId: p.episodeId || undefined,
            title: String(p.title || 'مقارنة تطور الحالة قبل وبعد'),
            bodyArea: String(p.bodyArea || ''),
            beforeLabel: String(p.beforeLabel || 'قبل العلاج'),
            beforeImageUrl: String(p.beforeImageUrl || ''),
            beforeDate: String(p.beforeDate || new Date().toISOString().slice(0, 10)),
            afterLabel: String(p.afterLabel || 'بعد المتابعة'),
            afterImageUrl: String(p.afterImageUrl || ''),
            afterDate: String(p.afterDate || new Date().toISOString().slice(0, 10)),
            doctorComment: p.doctorComment || '',
          };
          s.mediaPairs.unshift(pair);
        });
        return NextResponse.json({ ok: true, mediaPair: pair });
      }

      case 'RESOLVE_ALERT': {
        await writeState((s) => {
          const alt = s.alerts.find((a) => a.id === p.alertId && a.clinicId === cid);
          if (alt) alt.isResolved = true;
        });
        return NextResponse.json({ ok: true });
      }

      case 'SEND_CLINIC_MESSAGE': {
        let patientPhone = '';
        await writeState((s) => {
          const pat = s.patients.find((x) => x.id === p.patientId && x.clinicId === cid);
          if (!pat) throw new Error('PATIENT_NOT_FOUND');
          patientPhone = pat.phone;
          s.messages.push({
            id: uid('msg'),
            clinicId: cid,
            patientId: pat.id,
            patientName: pat.fullName,
            sender: 'doctor',
            text: String(p.text || ''),
            createdAt: new Date().toISOString(),
          });
        });

        if (p.sendViaWhatsappApi && ctx.clinic.whatsappWebhookUrl && patientPhone) {
          try {
            const token = ctx.clinic.whatsappApiTokenEncrypted
              ? decryptVaultSecret(ctx.clinic.whatsappApiTokenEncrypted)
              : '';
            await fetch(ctx.clinic.whatsappWebhookUrl, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
              body: JSON.stringify({
                phone: patientPhone,
                message: p.text,
                clinicName: ctx.clinic.nameAr,
              }),
              signal: AbortSignal.timeout(2500),
            });
          } catch {
            // non-blocking webhook dispatch
          }
        }

        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: 'UNKNOWN_CASE_ACTION' }, { status: 400 });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'CASE_OPERATION_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
