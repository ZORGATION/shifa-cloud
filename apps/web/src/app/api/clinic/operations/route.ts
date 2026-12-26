import { NextResponse } from 'next/server';
import {
  appendAuditLog,
  encryptVaultSecret,
  hashPassword,
  readState,
  uid,
  writeState,
} from '@shifa/db';
import type { ClinicStaffRole } from '@shifa/shared';
import { requireClinicTenant } from '@/lib/clinic-guard';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action: string;
      payload: Record<string, any>;
    };
    const p = body.payload || {};

    // Subscription payment submission MUST remain accessible even during grace_readonly / suspended!
    if (body.action === 'SUBMIT_SUBSCRIPTION_PAYMENT') {
      const ctx = await requireClinicTenant(undefined, false);
      let createdPayment: any = null;
      await writeState((s) => {
        const plan = s.plans.find((pl) => pl.id === p.planId) || s.plans[1];
        let amount =
          ctx.clinic.currency === 'EGP' ? plan.priceMonthlyEgp : plan.priceMonthlyUsd;
        if (p.promoCode) {
          const promo = s.promoCodes.find(
            (pc) => pc.code === String(p.promoCode).trim().toUpperCase() && pc.active,
          );
          if (promo) {
            amount = Math.round(amount * (1 - promo.discountPercent / 100));
          }
        }
        createdPayment = {
          id: uid('subpay'),
          clinicId: ctx.clinic.id,
          clinicName: ctx.clinic.nameAr,
          planId: plan.id,
          amount,
          currency: ctx.clinic.currency === 'EGP' ? 'EGP' : 'USD',
          method: p.method || 'instapay',
          referenceNumber: String(p.referenceNumber || ''),
          promoCode: p.promoCode || undefined,
          status: 'pending',
          submittedAt: new Date().toISOString(),
        };
        s.subscriptionPayments.unshift(createdPayment);
      });
      return NextResponse.json({ ok: true, payment: createdPayment });
    }

    // All operational mutations check clinic write state
    const ctx = await requireClinicTenant(undefined, true);
    const cid = ctx.clinic.id;

    switch (body.action) {
      case 'CREATE_INVOICE': {
        await writeState((s) => {
          const pat = s.patients.find((x) => x.id === p.patientId && x.clinicId === cid);
          if (!pat) throw new Error('PATIENT_NOT_FOUND');

          const totalAmount = Number(p.totalAmount || 0);
          const discountAmount = Number(p.discountAmount || 0);
          let insuranceCoveredAmount = 0;
          if (p.insuranceCompanyId) {
            const ins = s.insuranceCompanies.find(
              (ic) => ic.id === p.insuranceCompanyId && ic.clinicId === cid,
            );
            if (ins) {
              insuranceCoveredAmount = Math.round(
                ((totalAmount - discountAmount) * ins.clinicCoveragePercent) / 100,
              );
            }
          }
          const patientDue = Math.max(0, totalAmount - discountAmount - insuranceCoveredAmount);
          const paidAmount = Number(p.paidAmount ?? patientDue);
          const remainingAmount = Math.max(0, patientDue - paidAmount);
          const method = (p.paymentMethod || 'cash') as 'cash' | 'card' | 'instapay' | 'wallet';

          const openShift = s.shifts.find(
            (sh) => sh.clinicId === cid && sh.status === 'open',
          );

          s.invoices.unshift({
            id: uid('inv'),
            clinicId: cid,
            branchId: ctx.branchId,
            patientId: pat.id,
            patientName: pat.fullName,
            doctorId: p.doctorId || ctx.session.sub,
            serviceTitle: String(p.serviceTitle || 'كشف طبي'),
            totalAmount,
            insuranceCoveredAmount,
            discountAmount,
            paidAmount,
            remainingAmount,
            paymentMethod: method,
            insuranceCompanyId: p.insuranceCompanyId || undefined,
            shiftId: openShift?.id,
            createdAt: new Date().toISOString(),
          });

          pat.outstandingBalance = Math.max(0, pat.outstandingBalance + remainingAmount);

          if (openShift) {
            if (method === 'cash') openShift.cashTotal += paidAmount;
            if (method === 'card') openShift.cardTotal += paidAmount;
            if (method === 'instapay') openShift.instapayTotal += paidAmount;
            if (method === 'wallet') openShift.walletTotal += paidAmount;
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'CLOSE_AND_ROTATE_SHIFT': {
        await writeState((s) => {
          const openShift = s.shifts.find((sh) => sh.clinicId === cid && sh.status === 'open');
          if (openShift) {
            openShift.status = 'closed';
            openShift.closedAt = new Date().toISOString();
          }
          s.shifts.unshift({
            id: uid('shf'),
            clinicId: cid,
            branchId: ctx.branchId,
            openedByUserName: ctx.session.name,
            openedAt: new Date().toISOString(),
            openingBalance: Number(p.openingBalance || 0),
            cashTotal: 0,
            cardTotal: 0,
            instapayTotal: 0,
            walletTotal: 0,
            expensesTotal: 0,
            status: 'open',
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'CREATE_PACKAGE': {
        await writeState((s) => {
          const pat = s.patients.find((x) => x.id === p.patientId && x.clinicId === cid);
          if (!pat) throw new Error('PATIENT_NOT_FOUND');
          const totalPrice = Number(p.totalPrice || 0);
          const paidAmount = Number(p.paidAmount || 0);
          s.packages.unshift({
            id: uid('pkg'),
            clinicId: cid,
            patientId: pat.id,
            patientName: pat.fullName,
            packageName: String(p.packageName || 'باقة جلسات متابعة'),
            totalSessions: Number(p.totalSessions || 6),
            completedSessions: 0,
            totalPrice,
            paidAmount,
            nextInstallmentDate: p.nextInstallmentDate || undefined,
            status: 'active',
            createdAt: new Date().toISOString(),
          });
          pat.outstandingBalance += Math.max(0, totalPrice - paidAmount);
        });
        return NextResponse.json({ ok: true });
      }

      case 'CONSUME_PACKAGE_SESSION': {
        await writeState((s) => {
          const pkg = s.packages.find((x) => x.id === p.packageId && x.clinicId === cid);
          if (!pkg) throw new Error('PACKAGE_NOT_FOUND');
          if (pkg.completedSessions < pkg.totalSessions) {
            pkg.completedSessions += 1;
          }
          if (pkg.completedSessions >= pkg.totalSessions) {
            pkg.status = 'completed';
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_EXPENSE': {
        const amount = Number(p.amount || 0);
        await writeState((s) => {
          s.expenses.unshift({
            id: uid('exp'),
            clinicId: cid,
            branchId: ctx.branchId,
            category: p.category || 'other',
            title: String(p.title || 'مصروف عيادة'),
            amount,
            spentAt: new Date().toISOString().slice(0, 10),
          });
          const openShift = s.shifts.find((sh) => sh.clinicId === cid && sh.status === 'open');
          if (openShift) openShift.expensesTotal += amount;
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_INSURANCE_COMPANY': {
        await writeState((s) => {
          const coverage = Math.min(100, Math.max(0, Number(p.clinicCoveragePercent || 80)));
          s.insuranceCompanies.push({
            id: uid('ins'),
            clinicId: cid,
            name: String(p.name || 'شركة تأمين'),
            contractCode: String(p.contractCode || 'INS-2026'),
            clinicCoveragePercent: coverage,
            patientCopayPercent: 100 - coverage,
            active: true,
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'UPSERT_INVENTORY_ITEM': {
        await writeState((s) => {
          if (p.itemId) {
            const existing = s.inventory.find((i) => i.id === p.itemId && i.clinicId === cid);
            if (existing) {
              existing.quantity = Math.max(0, existing.quantity + Number(p.delta || 0));
              existing.updatedAt = new Date().toISOString();
              return;
            }
          }
          s.inventory.unshift({
            id: uid('inv_item'),
            clinicId: cid,
            branchId: ctx.branchId,
            name: String(p.name || 'مستلزم طبي'),
            unit: String(p.unit || 'وحدة'),
            quantity: Number(p.quantity || 10),
            minThreshold: Number(p.minThreshold || 3),
            costPerUnit: Number(p.costPerUnit || 0),
            updatedAt: new Date().toISOString(),
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'UPDATE_PRINT_TEMPLATE': {
        await writeState((s) => {
          const c = s.clinics.find((x) => x.id === cid);
          if (c) {
            c.printTemplate = {
              ...c.printTemplate,
              ...p,
            };
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_CUSTOM_FIELD': {
        await writeState((s) => {
          const c = s.clinics.find((x) => x.id === cid);
          if (c && p.labelAr) {
            c.customFields.push({
              id: uid('cf'),
              labelAr: String(p.labelAr),
              labelEn: String(p.labelEn || p.labelAr),
              type: p.type || 'text',
              options: p.optionsCsv
                ? String(p.optionsCsv)
                    .split(',')
                    .map((x) => x.trim())
                    .filter(Boolean)
                : undefined,
              unit: p.unit || undefined,
            });
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'UPDATE_CLINIC_SETTINGS': {
        await writeState((s) => {
          const c = s.clinics.find((x) => x.id === cid);
          if (!c) return;
          if (p.bookingMode) c.bookingMode = p.bookingMode;
          if (p.consultationFee !== undefined) c.consultationFee = Number(p.consultationFee);
          if (p.followupFee !== undefined) c.followupFee = Number(p.followupFee);
          if (p.whatsappWebhookUrl !== undefined) c.whatsappWebhookUrl = String(p.whatsappWebhookUrl);
          if (p.googleDriveFolderUrl !== undefined) c.googleDriveFolderUrl = String(p.googleDriveFolderUrl);
          if (p.geminiApiKeyPlain && String(p.geminiApiKeyPlain).trim()) {
            c.geminiByokEncrypted = encryptVaultSecret(String(p.geminiApiKeyPlain).trim());
          }
          if (p.whatsappApiTokenPlain && String(p.whatsappApiTokenPlain).trim()) {
            c.whatsappApiTokenEncrypted = encryptVaultSecret(String(p.whatsappApiTokenPlain).trim());
          }
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_BRANCH': {
        const state = await readState();
        const plan = state.plans.find((pl) => pl.id === ctx.clinic.planId);
        const currentBranches = state.branches.filter((b) => b.clinicId === cid).length;
        if (plan && currentBranches >= plan.maxBranches && !ctx.isUltraOverride) {
          throw new Error(`الحد الأقصى للفروع في باقتك الحالية هو (${plan.maxBranches}). قم بترقية الباقة لإضافة فروع جديدة.`);
        }
        await writeState((s) => {
          s.branches.push({
            id: uid('branch'),
            clinicId: cid,
            nameAr: String(p.nameAr || 'فرع جديد'),
            nameEn: String(p.nameEn || p.nameAr || 'New Branch'),
            address: String(p.address || ''),
            phone: String(p.phone || ctx.clinic.phone),
            workingHours: String(p.workingHours || 'يومياً 5 م - 10 م'),
            isMain: false,
          });
        });
        return NextResponse.json({ ok: true });
      }

      case 'ADD_STAFF_MEMBER': {
        const state = await readState();
        const plan = state.plans.find((pl) => pl.id === ctx.clinic.planId);
        const currentStaff = state.memberships.filter((m) => m.clinicId === cid).length;
        if (plan && currentStaff >= plan.maxStaff + plan.maxDoctors && !ctx.isUltraOverride) {
          throw new Error('وصلت للحد الأقصى لأعضاء الفريق في باقتك الحالية.');
        }
        const email = String(p.email || '').trim().toLowerCase();
        if (!email || !p.password || String(p.password).length < 8) {
          throw new Error('يرجى إدخال بريد صالح وكلمة مرور من 8 أحرف على الأقل.');
        }

        await writeState((s) => {
          if (s.users.some((u) => u.email.toLowerCase() === email)) {
            throw new Error('البريد الإلكتروني مستخدم بالفعل.');
          }
          const newUserId = uid('usr');
          s.users.push({
            id: newUserId,
            email,
            phone: String(p.phone || ''),
            nameAr: String(p.nameAr || email),
            nameEn: String(p.nameAr || email),
            passwordHash: hashPassword(String(p.password)),
            platformRole: 'USER',
            isActive: true,
            createdAt: new Date().toISOString(),
          });
          s.memberships.push({
            id: uid('mem'),
            clinicId: cid,
            userId: newUserId,
            branchId: String(p.branchId || ctx.branchId),
            role: (p.role || 'receptionist') as ClinicStaffRole,
            titleAr: String(p.titleAr || 'عضو فريق العيادة'),
            commissionPercent: Number(p.commissionPercent || 0),
            isActive: true,
          });
        });

        await appendAuditLog({
          clinicId: cid,
          actorId: ctx.session.sub,
          actorName: ctx.session.name,
          actorRole: ctx.session.clinicRole || ctx.session.platformRole,
          action: 'ADD_CLINIC_STAFF',
          entityType: 'membership',
          details: `إضافة عضو فريق جديد (${email}) بدور ${p.role}.`,
          isGhostImpersonation: Boolean(ctx.session.ghostClinicId),
        });
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: 'UNKNOWN_OPERATION' }, { status: 400 });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'OPERATION_FAILED';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
