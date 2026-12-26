import { NextResponse } from 'next/server';
import { appendAuditLog, readState, uid, writeState } from '@shifa/db';
import type { PatientRecord } from '@shifa/shared';
import { requireClinicTenant } from '@/lib/clinic-guard';

export async function GET(req: Request) {
  try {
    const ctx = await requireClinicTenant('manage_patients', false);
    const url = new URL(req.url);
    const format = url.searchParams.get('format') || 'json';
    const state = await readState();
    const cid = ctx.clinic.id;

    const patients = state.patients.filter((p) => p.clinicId === cid);

    if (format === 'csv') {
      const header = [
        'رقم الملف',
        'الاسم الكامل',
        'الهاتف',
        'هاتف رب الأسرة',
        'النوع',
        'تاريخ الميلاد',
        'فصيلة الدم',
        'الحساسية الدوائية',
        'الأمراض المزمنة',
        'كود بوابة المريض PIN',
        'المديونية',
      ].join(',');

      const rows = patients.map((p) =>
        [
          p.fileNumber,
          `"${p.fullName.replace(/"/g, '""')}"`,
          p.phone,
          p.familyHeadPhone || p.phone,
          p.gender,
          p.birthDate,
          p.bloodGroup || '',
          `"${p.allergies.join(' | ')}"`,
          `"${p.chronicDiseases.join(' | ')}"`,
          p.portalPinCode,
          p.outstandingBalance,
        ].join(','),
      );

      // UTF-8 BOM so Microsoft Excel displays Arabic columns cleanly
      const csvContent = `\uFEFF${header}\n${rows.join('\n')}`;
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${ctx.clinic.slug}-patients-export.csv"`,
        },
      });
    }

    if (format === 'full_backup') {
      const backupPayload = {
        exportedAt: new Date().toISOString(),
        clinic: ctx.clinic,
        branches: state.branches.filter((b) => b.clinicId === cid),
        patients,
        careEpisodes: state.careEpisodes.filter((e) => e.clinicId === cid),
        encounters: state.encounters.filter((e) => e.clinicId === cid),
        prescriptions: state.prescriptions.filter((r) => r.clinicId === cid),
        vitals: state.vitals.filter((v) => v.clinicId === cid),
        labs: state.labs.filter((l) => l.clinicId === cid),
        invoices: state.invoices.filter((i) => i.clinicId === cid),
      };
      return new NextResponse(JSON.stringify(backupPayload, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${ctx.clinic.slug}-full-backup.json"`,
        },
      });
    }

    return NextResponse.json({ patients });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'EXPORT_FAILED';
    return NextResponse.json({ error: msg }, { status: 403 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireClinicTenant('manage_patients', true);
    const body = (await req.json()) as {
      action?: 'UPSERT_PATIENT' | 'BULK_IMPORT_CSV';
      patient?: Partial<PatientRecord>;
      csvText?: string;
    };

    const cid = ctx.clinic.id;

    if (body.action === 'BULK_IMPORT_CSV' && body.csvText) {
      const lines = body.csvText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      let importedCount = 0;

      await writeState((s) => {
        const existingCount = s.patients.filter((p) => p.clinicId === cid).length;
        lines.forEach((line, idx) => {
          // Skip header row if it contains Arabic/English column titles
          if (idx === 0 && (line.includes('الاسم') || line.toLowerCase().includes('name'))) {
            return;
          }
          const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
          const fullName = cols[0];
          const phone = cols[1] || '01000000000';
          if (!fullName) return;
          const gender = cols[2]?.toLowerCase() === 'female' || cols[2] === 'أنثى' ? 'female' : 'male';
          const birthDate = cols[3] || '1990-01-01';
          const chronic = cols[4] ? cols[4].split('|').map((x) => x.trim()).filter(Boolean) : [];
          const allergies = cols[5] ? cols[5].split('|').map((x) => x.trim()).filter(Boolean) : [];

          s.patients.push({
            id: uid('pat'),
            clinicId: cid,
            fileNumber: `PT-${1001 + existingCount + importedCount}`,
            fullName,
            phone,
            familyHeadPhone: phone,
            relationToHead: 'مستورد من Excel',
            gender,
            birthDate,
            portalPinCode: String(Math.floor(1000 + Math.random() * 9000)),
            allergies,
            chronicDiseases: chronic,
            surgeriesHistory: [],
            ongoingMedications: [],
            outstandingBalance: 0,
            createdAt: new Date().toISOString(),
          });
          importedCount++;
        });
      });

      await appendAuditLog({
        clinicId: cid,
        actorId: ctx.session.sub,
        actorName: ctx.session.name,
        actorRole: ctx.session.clinicRole || ctx.session.platformRole,
        action: 'BULK_EXCEL_PATIENT_IMPORT',
        entityType: 'patient',
        details: `استيراد ${importedCount} ملف مريض دفعة واحدة من ملف Excel/CSV.`,
        isGhostImpersonation: Boolean(ctx.session.ghostClinicId),
      });

      return NextResponse.json({ ok: true, importedCount });
    }

    // UPSERT SINGLE PATIENT
    const p = body.patient || {};
    if (!p.fullName || !p.phone) {
      return NextResponse.json({ error: 'اسم المريض ورقم الهاتف مطلوبان.' }, { status: 400 });
    }

    let savedPatient: PatientRecord | null = null;
    await writeState((s) => {
      if (p.id) {
        const existing = s.patients.find((x) => x.id === p.id && x.clinicId === cid);
        if (existing) {
          Object.assign(existing, {
            fullName: p.fullName!.trim(),
            phone: p.phone!.trim(),
            familyHeadPhone: p.familyHeadPhone?.trim() || p.phone!.trim(),
            relationToHead: p.relationToHead || existing.relationToHead,
            gender: p.gender || existing.gender,
            birthDate: p.birthDate || existing.birthDate,
            bloodGroup: p.bloodGroup ?? existing.bloodGroup,
            address: p.address ?? existing.address,
            insuranceCompanyId: p.insuranceCompanyId ?? existing.insuranceCompanyId,
            insuranceMemberNumber: p.insuranceMemberNumber ?? existing.insuranceMemberNumber,
            allergies: p.allergies ?? existing.allergies,
            chronicDiseases: p.chronicDiseases ?? existing.chronicDiseases,
            ongoingMedications: p.ongoingMedications ?? existing.ongoingMedications,
            isPregnant: p.isPregnant ?? existing.isPregnant,
            lmpDate: p.lmpDate ?? existing.lmpDate,
          });
          savedPatient = existing;
        }
      }

      if (!savedPatient) {
        const count = s.patients.filter((x) => x.clinicId === cid).length;
        savedPatient = {
          id: uid('pat'),
          clinicId: cid,
          fileNumber: `PT-${1001 + count}`,
          fullName: p.fullName!.trim(),
          phone: p.phone!.trim(),
          familyHeadPhone: p.familyHeadPhone?.trim() || p.phone!.trim(),
          relationToHead: p.relationToHead || 'صاحب الملف',
          gender: p.gender || 'male',
          birthDate: p.birthDate || '1990-01-01',
          bloodGroup: p.bloodGroup || 'O+',
          address: p.address || '',
          insuranceCompanyId: p.insuranceCompanyId || undefined,
          insuranceMemberNumber: p.insuranceMemberNumber || undefined,
          portalPinCode: String(Math.floor(1000 + Math.random() * 9000)),
          allergies: p.allergies || [],
          chronicDiseases: p.chronicDiseases || [],
          surgeriesHistory: p.surgeriesHistory || [],
          ongoingMedications: p.ongoingMedications || [],
          isPregnant: Boolean(p.isPregnant),
          lmpDate: p.lmpDate || undefined,
          outstandingBalance: 0,
          createdAt: new Date().toISOString(),
        };
        s.patients.unshift(savedPatient);
      }
    });

    return NextResponse.json({ ok: true, patient: savedPatient });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'PATIENT_SAVE_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
