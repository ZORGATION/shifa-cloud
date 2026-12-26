import { NextResponse } from 'next/server';
import {
  computeEffectiveClinicStatus,
  evaluateVitalsRedFlags,
  readState,
  uid,
  writeState,
} from '@shifa/db';
import { SPECIALTY_CATALOG } from '@shifa/shared';
import { notifyRealtimeWorker } from '@/lib/clinic-guard';

export async function GET(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const url = new URL(req.url);
  const phone = (url.searchParams.get('phone') || '').trim();
  const pin = (url.searchParams.get('pin') || '').trim();
  const qrToken = (url.searchParams.get('qr') || '').trim();

  const state = await readState();
  const clinic = state.clinics.find((c) => c.slug === slug);
  if (!clinic) {
    return NextResponse.json({ error: 'CLINIC_NOT_FOUND' }, { status: 404 });
  }

  const branches = state.branches.filter((b) => b.clinicId === clinic.id);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayQueue = state.appointments
    .filter((a) => a.clinicId === clinic.id && a.date === todayIso && a.status !== 'cancelled')
    .sort((a, b) => a.queueNumber - b.queueNumber);

  const currentWithDoctor = todayQueue.find((a) => a.status === 'with_doctor');
  const waitingCount = todayQueue.filter(
    (a) => a.status === 'waiting' || a.status === 'vitals_room',
  ).length;

  // Privacy-safe public queue tickets for Waiting Room TV & Public Booking Page
  const publicQueue = todayQueue.map((t) => ({
    id: t.id,
    queueNumber: t.queueNumber,
    maskedName: t.patientName
      .split(' ')
      .map((part, idx) => (idx === 0 ? part : `${part[0] || ''}.`))
      .join(' '),
    status: t.status,
    visitType: t.visitType,
    slotTime: t.slotTime,
  }));

  // Resolve authenticated Patient Portal & Family Dependents if credentials supplied
  let familyProfiles: any[] = [];
  if (qrToken) {
    const rx = state.prescriptions.find(
      (r) => r.clinicId === clinic.id && r.qrToken === qrToken,
    );
    if (rx) {
      const targetPat = state.patients.find((p) => p.id === rx.patientId);
      if (targetPat) {
        const headPhone = targetPat.familyHeadPhone || targetPat.phone;
        familyProfiles = state.patients.filter(
          (p) =>
            p.clinicId === clinic.id &&
            (p.phone === headPhone || p.familyHeadPhone === headPhone),
        );
      }
    }
  } else if (phone && pin) {
    const matched = state.patients.find(
      (p) =>
        p.clinicId === clinic.id &&
        (p.phone === phone || p.familyHeadPhone === phone) &&
        p.portalPinCode === pin,
    );
    if (matched) {
      const headPhone = matched.familyHeadPhone || matched.phone;
      familyProfiles = state.patients.filter(
        (p) =>
          p.clinicId === clinic.id &&
          (p.phone === headPhone || p.familyHeadPhone === headPhone),
      );
    }
  }

  const portalRecords = familyProfiles.map((pat) => ({
    patient: pat,
    careEpisodes: state.careEpisodes.filter((e) => e.patientId === pat.id),
    prescriptions: state.prescriptions.filter((r) => r.patientId === pat.id),
    vitals: state.vitals.filter((v) => v.patientId === pat.id),
    labs: state.labs.filter((l) => l.patientId === pat.id),
    appointments: state.appointments.filter((a) => a.patientId === pat.id),
    messages: state.messages.filter((m) => m.patientId === pat.id),
    packages: state.packages.filter((pk) => pk.patientId === pat.id),
  }));

  return NextResponse.json({
    clinic: {
      id: clinic.id,
      slug: clinic.slug,
      nameAr: clinic.nameAr,
      nameEn: clinic.nameEn,
      specialty: clinic.specialty,
      specialtyLabelAr: SPECIALTY_CATALOG[clinic.specialty]?.nameAr || clinic.specialty,
      currency: clinic.currency,
      phone: clinic.phone,
      bookingMode: clinic.bookingMode,
      consultationFee: clinic.consultationFee,
      followupFee: clinic.followupFee,
      effectiveStatus: computeEffectiveClinicStatus(clinic),
      printTemplate: clinic.printTemplate,
    },
    branches,
    liveQueue: {
      currentServingNumber: currentWithDoctor?.queueNumber ?? null,
      currentServingMaskedName: currentWithDoctor
        ? currentWithDoctor.patientName.split(' ').slice(0, 2).join(' ')
        : null,
      waitingCount,
      tickets: publicQueue,
    },
    authenticatedFamilyPortal: portalRecords.length > 0 ? portalRecords : null,
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const state = await readState();
  const clinic = state.clinics.find((c) => c.slug === slug);
  if (!clinic) {
    return NextResponse.json({ error: 'CLINIC_NOT_FOUND' }, { status: 404 });
  }
  if (!state.globalFlags.patientPortalGlobalEnabled) {
    return NextResponse.json({ error: 'بوابة المرضى متوقفة مؤقتاً.' }, { status: 503 });
  }

  try {
    const body = (await req.json()) as {
      action:
        | 'BOOK_ONLINE'
        | 'LOG_HOME_VITALS'
        | 'UPLOAD_HOME_LAB'
        | 'SEND_PATIENT_MESSAGE';
      payload: Record<string, any>;
    };
    const p = body.payload || {};
    const cid = clinic.id;

    if (body.action === 'BOOK_ONLINE') {
      const fullName = String(p.fullName || '').trim();
      const phone = String(p.phone || '').trim();
      if (!fullName || !phone) {
        return NextResponse.json({ error: 'الاسم ورقم الموبايل مطلوبان.' }, { status: 400 });
      }
      const date = p.date || new Date().toISOString().slice(0, 10);
      const visitType = p.visitType || 'new_visit';
      let bookedTicket: any = null;
      let patientPin = '';

      await writeState((s) => {
        let patient = s.patients.find(
          (pt) => pt.clinicId === cid && pt.phone === phone && pt.fullName === fullName,
        );
        if (!patient) {
          const existingFamily = s.patients.find(
            (pt) => pt.clinicId === cid && pt.phone === phone,
          );
          const count = s.patients.filter((pt) => pt.clinicId === cid).length;
          patient = {
            id: uid('pat'),
            clinicId: cid,
            fileNumber: `PT-${1001 + count}`,
            fullName,
            phone,
            familyHeadPhone: phone,
            relationToHead: existingFamily ? 'فرد عائلة مرتبط' : 'صاحب الملف',
            gender: p.gender || 'male',
            birthDate: p.birthDate || '1990-01-01',
            portalPinCode: existingFamily?.portalPinCode || String(Math.floor(1000 + Math.random() * 9000)),
            allergies: [],
            chronicDiseases: [],
            surgeriesHistory: [],
            ongoingMedications: [],
            outstandingBalance: 0,
            createdAt: new Date().toISOString(),
          };
          s.patients.unshift(patient);
        }
        patientPin = patient.portalPinCode;

        const mainBranch = s.branches.find((b) => b.clinicId === cid);
        const dayQueue = s.appointments.filter((a) => a.clinicId === cid && a.date === date);
        const queueNumber =
          dayQueue.reduce((max, item) => Math.max(max, item.queueNumber), 0) + 1;

        bookedTicket = {
          id: uid('appt'),
          clinicId: cid,
          branchId: p.branchId || mainBranch?.id || 'main',
          patientId: patient.id,
          patientName: patient.fullName,
          patientPhone: patient.phone,
          doctorId: 'owner',
          doctorName: clinic.printTemplate.headerTitleAr,
          date,
          slotTime: p.slotTime || '18:00',
          queueNumber,
          visitType,
          status: 'waiting',
          bookedVia: 'patient_portal',
          telemedicineRoomCode:
            visitType === 'telemedicine'
              ? `SHIFA-${clinic.slug.toUpperCase()}-${queueNumber}`
              : undefined,
          feeAmount:
            visitType === 'followup' ? clinic.followupFee : clinic.consultationFee,
          isPaid: false,
          notes: p.notes || '',
          createdAt: new Date().toISOString(),
        };
        s.appointments.push(bookedTicket);
      });

      await notifyRealtimeWorker({
        clinicId: cid,
        clinicSlug: clinic.slug,
        event: 'queue_updated',
        payload: bookedTicket,
      });

      return NextResponse.json({
        ok: true,
        appointment: bookedTicket,
        portalPinCode: patientPin,
      });
    }

    if (body.action === 'LOG_HOME_VITALS') {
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
          source: 'patient_home',
          systolicBp: p.systolicBp ? Number(p.systolicBp) : undefined,
          diastolicBp: p.diastolicBp ? Number(p.diastolicBp) : undefined,
          bloodSugarMgDl: p.bloodSugarMgDl ? Number(p.bloodSugarMgDl) : undefined,
          sugarType: p.sugarType || 'random',
          heartRate: p.heartRate ? Number(p.heartRate) : undefined,
          temperatureC: p.temperatureC ? Number(p.temperatureC) : undefined,
          spo2Percent: p.spo2Percent ? Number(p.spo2Percent) : undefined,
          weightKg: p.weightKg ? Number(p.weightKg) : undefined,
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
            title: `إنذار قراءة منزلية خطرة من المريض: ${check.reasons.join(' | ')}`,
            description: p.symptomNote || 'تم التسجيل عبر بوابة المريض الذكية.',
            isResolved: false,
            createdAt: new Date().toISOString(),
          });
        }
      });

      if (check.isRedFlag) {
        await notifyRealtimeWorker({
          clinicId: cid,
          event: 'red_flag_alert',
          payload: { patientId, reasons: check.reasons },
        });
      }

      return NextResponse.json({ ok: true, redFlag: check });
    }

    if (body.action === 'UPLOAD_HOME_LAB') {
      const patientId = String(p.patientId || '');
      await writeState((s) => {
        const pat = s.patients.find((x) => x.id === patientId && x.clinicId === cid);
        if (!pat) throw new Error('PATIENT_NOT_FOUND');

        const metrics = Array.isArray(p.metrics) ? p.metrics : [];
        s.labs.unshift({
          id: uid('lab'),
          clinicId: cid,
          patientId,
          title: String(p.title || 'تحليل مرفوع من المريض'),
          category: p.category || 'lab',
          uploadedBy: 'patient_home',
          fileUrl: p.fileUrl || undefined,
          storageProvider: 'cloudinary',
          aiSummary: p.notes || '',
          metrics,
          reviewedByDoctor: false,
          recordedAt: new Date().toISOString(),
        });

        s.alerts.unshift({
          id: uid('alt'),
          clinicId: cid,
          patientId,
          patientName: pat.fullName,
          patientPhone: pat.phone,
          type: 'unreviewed_lab',
          severity: 'warning',
          title: `تحليل/أشعة جديدة رفعها المريض (${p.title || 'مرفق طبي'})`,
          description: p.notes || 'بانتظار مراجعة الطبيب في ملف المتابعة.',
          isResolved: false,
          createdAt: new Date().toISOString(),
        });
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === 'SEND_PATIENT_MESSAGE') {
      const patientId = String(p.patientId || '');
      await writeState((s) => {
        const pat = s.patients.find((x) => x.id === patientId && x.clinicId === cid);
        if (!pat) throw new Error('PATIENT_NOT_FOUND');
        s.messages.push({
          id: uid('msg'),
          clinicId: cid,
          patientId,
          patientName: pat.fullName,
          sender: 'patient',
          text: String(p.text || ''),
          createdAt: new Date().toISOString(),
        });
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'UNKNOWN_PORTAL_ACTION' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'PORTAL_ACTION_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
