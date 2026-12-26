# شفاء كلاود (ShifaCloud) — Multi-Tenant Cloud Medical Clinic & Case Follow-up SaaS

منصة سحابية متكاملة (**Multi-Tenant SaaS**) لإدارة العيادات والمراكز الطبية ومتابعة الحالات المرضية الطولية، مصممة للعمل بتكلفة تشغيلية **`0$`** وبأعلى كفاءة عبر معمارية هجينة:
**Vercel (Next.js PWA) + Render (Realtime WebSockets & Cron Worker) + TiDB Cloud Serverless + Cloudinary + Gemini AI**.

---

## 1. التشغيل المحلي الفوري (Quick Start)

```powershell
# 1. تثبيت الحزم
npm.cmd install

# 2. تشغيل الواجهة والخادم السحابي الفوري (المنفذ 3000)
npm.cmd run dev

# 3. (اختياري) تشغيل خادم البث اللحظي لطابور الانتظار والجدولة (المنفذ 4001)
npm.cmd run dev:worker
```

---

## 2. تأسيس وتحصين حساب المالك السيادي (`Ultra Admin`)

لا يحتوي الكود على أي كلمة مرور افتراضية إطلاقاً (**Zero Hardcoded Secrets**):

1. افتح مسار البوابة المخفية (**Stealth Vault Gateway**):
   - افتراضياً في بيئة التطوير: `http://localhost:3000/vault/sovereign-command-7x9k2m`
   - (في الإنتاج غيّر `ULTRA_ADMIN_STEALTH_KEY` في متغيرات البيئة إلى مسار سري خاص بك؛ أي مسار آخر يرجع `404 Not Found`).
2. امسح رمز **QR** بتطبيق **Google Authenticator** أو **Microsoft Authenticator** على هاتفك.
3. أدخل رمز التأسيس لمرة واحدة (يظهر تلقائياً على `localhost` ويُحفظ في `.data/ULTRA_ADMIN_BOOTSTRAP_TOKEN.txt` ثم يُتلف تلقائياً فور التأسيس)، واختر بريدك وكلمة مرورك القوية (تُشفر بمعيار `Scrypt` المقاوم للاختراق) وأدخل الرمز المكون من 6 أرقام من تطبيق هاتفك.
4. احتفظ بـ **8 أكواد استرداد طوارئ لمرة واحدة** التي تظهر لك بعد التأسيس.

---

## 3. النشر السحابي المجاني 100% (`Vercel + Render + TiDB`)

1. **TiDB Cloud Serverless (مجاناً بدون فيزا - 5GB + 50M RU):**
   - أنشئ Cluster مجاني `Starter` من لوحة TiDB Cloud وانسخ رابط الاتصال `TIDB_DATABASE_URL`.
   - لدفع الجداول الكاملة: `npm.cmd run db:push`.
2. **Vercel (الواجهة وعمليات القراءة/الكتابة الفورية بدون Cold Start):**
   - اربط المستودع مع Vercel (ملف `vercel.json` معد مسبقاً).
   - أضف متغيرات البيئة من `.env.example` (`SESSION_SECRET`, `VAULT_ENCRYPTION_KEY`, `ULTRA_ADMIN_STEALTH_KEY`, `TIDB_DATABASE_URL`, `NEXT_PUBLIC_REALTIME_URL`, `GEMINI_API_KEY`).
3. **Render (خادم الطابور الحي WebSockets والجدولة الخلفية):**
   - اربط المستودع كـ **Blueprint** في Render (ملف `render.yaml` معد تلقائياً على الخطة المجانية `plan: free`).
