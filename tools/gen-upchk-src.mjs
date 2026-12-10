// يولّد supabase/functions/_shared/upload_check_src.ts من upload-check.js (نص الوحدة كسلسلة) ليُضمَّن في نشر Edge
// (Deno.readTextFile لملف غير مستورد لا يُرفع مع الدالة). التشغيل: node tools/gen-upchk-src.mjs
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(ROOT, "upload-check.js"), "utf8");
fs.writeFileSync(path.join(ROOT, "supabase/functions/_shared/upload_check_src.ts"),
  "// مولَّد آليًا من upload-check.js بـ tools/gen-upchk-src.mjs؛ لا تعدّله يدويًا (اختبار wq-b12 يتحقق من التطابق)\nexport const UPCHK_SRC = " + JSON.stringify(src) + ";\n");
