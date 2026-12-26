import { NextResponse } from 'next/server';
import {
  appendAuditLog,
  evaluateVitalsRedFlags,
  uid,
  writeState,
} from '@shifa/db';
import type { AppointmentType, PrescriptionItem } from '@shifa/shared';
import { notifyRealtimeWorker, requireClinicTenant } from '@/lib/clinic-guard';

export async function POST(req: Request) {
  try {
    const ctx = await requireClinicTenant('write_clinical_records', true);
    const body = (await req.json()) as {
      patientId: string;
      appointmentId?: string;
      episodeId?: string;
      newEpisodeTitle?: string;
      newEpisodeGoal?: string;
      visitType?: AppointmentType;
      chiefComplaint: string;
      historyOfPresentIllness?: string;
      examinationFindings?: string;
      diagnosis: string;
      icd10Code?: string;
      planNotes?: string;
      specialtyData?: Record<string, unknown>;
      customFieldsData?: Record<string, string | number | boolean>;
      vitals?: {
        systolicBp?: number;
        diastolicBp?: number;
        bloodSugarMgDl?: number;
        heartRate?: number;
        temperatureC?: number;
        spo2Percent?: number;
        weightKg?: number;
        heightCm?: number;
      };
      prescriptionItems: PrescriptionItem[];
      requestedInvestigations: string[];
      generalInstructionsAr: string;
      nextFollowupDate?: string;
      safetyWarningsAcknowledged?: string[];
      autoCallNextPatient?: boolean;
    };

    const cid = ctx.clinic.id;
    const nowIso = new Date().toISOString();
    const encounterId = uid('enc');
    const prescriptionId = uid('rx');
    const qrToken = `QR-${prescriptionId.toUpperCase()}`;

    let nextCalledTicket: { queueNumber: number; patientName: string } | null = null;

    await writeState((s) => {
      const patient = s.patients.find((p) => p.id === body.patientId && p.clinicId === cid);
      if (!patient) throw new Error('PATIENT_NOT_FOUND');

      let activeEpisodeId = body.episodeId;
      if (body.newEpisodeTitle && body.newEpisodeTitle.trim()) {
        activeEpisodeId = uid('ep');
        s.careEpisodes.unshift({
          id: activeEpisodeId,
          clinicId: cid,
          patientId: patient.id,
          title: body.newEpisodeTitle.trim(),
          category: ctx.clinic.specialty,
          status: 'active',
          targetGoal: body.newEpisodeGoal?.trim() || body.planNotes || 'متابعة الخطة العلاجية',
          startedAt: nowIso,
          nextFollowupDate: body.nextFollowupDate || undefined,
          riskLevel: 'normal',
          summaryNotes: body.diagnosis,
        });
      } else if (activeEpisodeId) {
        const ep = s.careEpisodes.find((x) => x.id === activeEpisodeId && x.clinicId === cid);
        if (ep) {
          if (body.nextFollowupDate) ep.nextFollowupDate = body.nextFollowupDate;
          ep.summaryNotes = `${body.diagnosis} — ${body.planNotes || ''}`.trim();
        }
      }

      if (body.vitals && Object.values(body.vitals).some((v) => v !== undefined && v !== null && Number(v) > 0)) {
        const check = evaluateVitalsRedFlags(body.vitals);
        s.vitals.unshift({
          id: uid('vit'),
          clinicId: cid,
          patientId: patient.id,
          encounterId,
          source: 'doctor',
          ...body.vitals,
          isRedFlag: check.isRedFlag,
          redFlagReasons: check.reasons,
          recordedAt: nowIso,
        });
      }

      s.encounters.unshift({
        id: encounterId,
        clinicId: cid,
        branchId: ctx.branchId,
        patientId: patient.id,
        episodeId: activeEpisodeId,
        appointmentId: body.appointmentId,
        doctorId: ctx.session.sub,
        doctorName: ctx.session.name,
        visitType: body.visitType || 'new_visit',
        chiefComplaint: body.chiefComplaint || '',
        historyOfPresentIllness: body.historyOfPresentIllness || '',
        examinationFindings: body.examinationFindings || '',
        diagnosis: body.diagnosis || 'Clinical Consultation',
        icd10Code: body.icd10Code,
        planNotes: body.planNotes || '',
        specialtyData: body.specialtyData || {},
        customFieldsData: body.customFieldsData || {},
        nextFollowupDate: body.nextFollowupDate || undefined,
        prescriptionId,
        createdAt: nowIso,
      });

      s.prescriptions.unshift({
        id: prescriptionId,
        clinicId: cid,
        branchId: ctx.branchId,
        patientId: patient.id,
        encounterId,
        doctorName: ctx.session.name,
        diagnosis: body.diagnosis || 'Clinical Consultation',
        items: body.prescriptionItems || [],
        requestedInvestigations: body.requestedInvestigations || [],
        generalInstructionsAr: body.generalInstructionsAr || '',
        nextFollowupDate: body.nextFollowupDate || undefined,
        qrToken,
        safetyWarningsAcknowledged: body.safetyWarningsAcknowledged || [],
        createdAt: nowIso,
      });

      if (body.appointmentId) {
        const appt = s.appointments.find((a) => a.id === body.appointmentId && a.clinicId === cid);
        if (appt) appt.status = 'completed';
      }

      if (body.autoCallNextPatient) {
        const todayIso = nowIso.slice(0, 10);
        const nextWaiting = s.appointments
          .filter(
            (a) =>
              a.clinicId === cid &&
              a.date === todayIso &&
              (a.status === 'vitals_room' || a.status === 'waiting'),
          )
          .sort((a, b) => a.queueNumber - b.queueNumber)[0];
        if (nextWaiting) {
          nextWaiting.status = 'with_doctor';
          nextCalledTicket = {
            queueNumber: nextWaiting.queueNumber,
            patientName: nextWaiting.patientName,
          };
        }
      }
    });

    await appendAuditLog({
      clinicId: cid,
      actorId: ctx.session.sub,
      actorName: ctx.session.name,
      actorRole: ctx.session.clinicRole || ctx.session.platformRole,
      action: 'COMPLETE_CONSULTATION_AND_RX',
      entityType: 'encounter',
      entityId: encounterId,
      details: `حفظ كشف وروشتة (${prescriptionId}) بتشخيص: ${body.diagnosis}`,
      isGhostImpersonation: Boolean(ctx.session.ghostClinicId),
    });

    if (nextCalledTicket) {
      await notifyRealtimeWorker({
        clinicId: cid,
        clinicSlug: ctx.clinic.slug,
        event: 'queue_called',
        payload: {
          clinicId: cid,
          clinicSlug: ctx.clinic.slug,
          ...(nextCalledTicket as object),
        },
      });
    }

    return NextResponse.json({
      ok: true,
      encounterId,
      prescriptionId,
      qrToken,
      nextCalledTicket,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ENCOUNTER_SAVE_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
