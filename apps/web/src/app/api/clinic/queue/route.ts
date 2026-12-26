import { NextResponse } from 'next/server';
import { evaluateVitalsRedFlags, uid, writeState } from '@shifa/db';
import type { AppointmentType, QueueStatus } from '@shifa/shared';
import { notifyRealtimeWorker, requireClinicTenant } from '@/lib/clinic-guard';

export async function POST(req: Request) {
  try {
    const ctx = await requireClinicTenant('manage_queue_appointments', true);
    const body = (await req.json()) as {
      action: 'ADD_APPOINTMENT' | 'UPDATE_STATUS' | 'RECORD_TRIAGE_VITALS';
      payload: Record<string, any>;
    };
    const cid = ctx.clinic.id;
    const p = body.payload || {};

    if (body.action === 'ADD_APPOINTMENT') {
      const todayIso = new Date().toISOString().slice(0, 10);
      const date = p.date || todayIso;
      const visitType = (p.visitType || 'new_visit') as AppointmentType;
      let createdAppt: any = null;

      await writeState((s) => {
        const pat = s.patients.find((x) => x.id === p.patientId && x.clinicId === cid);
        if (!pat) throw new Error('PATIENT_NOT_FOUND');
        const dayTickets = s.appointments.filter((a) => a.clinicId === cid && a.date === date);
        const nextNum =
          dayTickets.reduce((max, item) => Math.max(max, item.queueNumber), 0) + 1;

        const fee =
          visitType === 'followup' || visitType === 'quick_consult'
            ? ctx.clinic.followupFee
            : ctx.clinic.consultationFee;

        createdAppt = {
          id: uid('appt'),
          clinicId: cid,
          branchId: p.branchId || ctx.branchId,
          patientId: pat.id,
          patientName: pat.fullName,
          patientPhone: pat.phone,
          doctorId: p.doctorId || ctx.session.sub,
          doctorName: p.doctorName || ctx.session.name,
          date,
          slotTime: p.slotTime || undefined,
          queueNumber: nextNum,
          visitType,
          status: (p.status || 'waiting') as QueueStatus,
          bookedVia: 'reception',
          telemedicineRoomCode:
            visitType === 'telemedicine'
              ? `SHIFA-${ctx.clinic.slug.toUpperCase()}-${nextNum}`
              : undefined,
          feeAmount: Number(p.feeAmount ?? fee),
          isPaid: Boolean(p.isPaid),
          notes: p.notes || '',
          createdAt: new Date().toISOString(),
        };
        s.appointments.push(createdAppt);
      });

      await notifyRealtimeWorker({
        clinicId: cid,
        clinicSlug: ctx.clinic.slug,
        event: 'queue_updated',
        payload: createdAppt,
      });

      return NextResponse.json({ ok: true, appointment: createdAppt });
    }

    if (body.action === 'UPDATE_STATUS') {
      const appointmentId = String(p.appointmentId || '');
      const status = String(p.status || 'waiting') as QueueStatus;
      let updated: any = null;

      await writeState((s) => {
        const appt = s.appointments.find((a) => a.id === appointmentId && a.clinicId === cid);
        if (!appt) throw new Error('APPOINTMENT_NOT_FOUND');
        appt.status = status;
        if (typeof p.isPaid === 'boolean') appt.isPaid = p.isPaid;
        updated = appt;
      });

      if (updated) {
        await notifyRealtimeWorker({
          clinicId: cid,
          clinicSlug: ctx.clinic.slug,
          event: status === 'with_doctor' ? 'queue_called' : 'queue_updated',
          payload: {
            clinicId: cid,
            clinicSlug: ctx.clinic.slug,
            queueNumber: updated.queueNumber,
            patientName: updated.patientName,
            status: updated.status,
          },
        });
      }

      return NextResponse.json({ ok: true, appointment: updated });
    }

    if (body.action === 'RECORD_TRIAGE_VITALS') {
      const patientId = String(p.patientId || '');
      const check = evaluateVitalsRedFlags({
        systolicBp: p.systolicBp ? Number(p.systolicBp) : undefined,
        diastolicBp: p.diastolicBp ? Number(p.diastolicBp) : undefined,
        bloodSugarMgDl: p.bloodSugarMgDl ? Number(p.bloodSugarMgDl) : undefined,
        heartRate: p.heartRate ? Number(p.heartRate) : undefined,
        temperatureC: p.temperatureC ? Number(p.temperatureC) : undefined,
        spo2Percent: p.spo2Percent ? Number(p.spo2Percent) : undefined,
        painScore: p.painScore ? Number(p.painScore) : undefined,
      });

      await writeState((s) => {
        const pat = s.patients.find((x) => x.id === patientId && x.clinicId === cid);
        if (!pat) throw new Error('PATIENT_NOT_FOUND');
        s.vitals.unshift({
          id: uid('vit'),
          clinicId: cid,
          patientId,
          source: 'clinic_nurse',
          systolicBp: p.systolicBp ? Number(p.systolicBp) : undefined,
          diastolicBp: p.diastolicBp ? Number(p.diastolicBp) : undefined,
          bloodSugarMgDl: p.bloodSugarMgDl ? Number(p.bloodSugarMgDl) : undefined,
          sugarType: p.sugarType || 'random',
          heartRate: p.heartRate ? Number(p.heartRate) : undefined,
          temperatureC: p.temperatureC ? Number(p.temperatureC) : undefined,
          spo2Percent: p.spo2Percent ? Number(p.spo2Percent) : undefined,
          weightKg: p.weightKg ? Number(p.weightKg) : undefined,
          heightCm: p.heightCm ? Number(p.heightCm) : undefined,
          painScore: p.painScore ? Number(p.painScore) : undefined,
          symptomNote: p.symptomNote || '',
          isRedFlag: check.isRedFlag,
          redFlagReasons: check.reasons,
          recordedAt: new Date().toISOString(),
        });

        if (check.isRedFlag) {
          s.alerts.unshift({
            id: uid('alt'),
            clinicId: cid,
            patientId,
            patientName: pat.fullName,
            patientPhone: pat.phone,
            type: 'red_flag_vitals',
            severity: 'critical',
            title: `علامات حيوية حرجة بغرفة التمريض: ${check.reasons.join(' | ')}`,
            description: p.symptomNote || 'يرجى فحص الحالة بأولوية قصوى.',
            isResolved: false,
            createdAt: new Date().toISOString(),
          });
        }
      });

      return NextResponse.json({ ok: true, redFlag: check });
    }

    return NextResponse.json({ error: 'UNKNOWN_QUEUE_ACTION' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'QUEUE_OPERATION_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
