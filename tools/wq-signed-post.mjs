#!/usr/bin/env node
// إرسال موقّع إلى watheqa-ingest لمسار الرمز المشترك (جهاز الدوام / المزامنة المساعدة)، B12 م4.
// يوقّع HMAC-SHA256(الرمز، ts.nonce.sha256(body)) كما تتحقق منه supabase/functions/_shared/wq_sig.ts، ولا يرسل الرمز نفسه (لا x-key).
// بعد أن يرسل كل مرسل بالرمز عبر هذا التوقيع، يفعّل المالك الإلزام: select public.wqx_admin('require_sig', '{"on":true}');
// الاستعمال (الرمز من متغير بيئة فقط، لا يُكتب في سطر الأوامر ولا في ملف):
//   WQ_INGEST_KEY=… node tools/wq-signed-post.mjs https://<ref>.supabase.co/functions/v1/watheqa-ingest docs.json
//   (الملف: {"docs":[…]}؛ بلا مسار ملف يُقرأ من stdin). الرد يُطبع كما هو، ورمز الخروج 0 عند ok.
import { createHash, createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const sha256Hex = (s) => createHash("sha256").update(s, "utf8").digest("hex");
export function signedHeaders(key, body, now = Date.now()) {
  if (typeof key !== "string" || key.length < 16) throw new Error("WQ_INGEST_KEY مفقود أو أقصر من 16 حرفًا");
  const ts = String(now), nonce = randomBytes(24).toString("hex");
  const sig = createHmac("sha256", key).update(`${ts}.${nonce}.${sha256Hex(body)}`, "utf8").digest("hex");
  return { "Content-Type": "application/json", "x-ts": ts, "x-nonce": nonce, "x-sig": sig };
}

async function main() {
  const [url, file] = process.argv.slice(2);
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/functions\/v1\/watheqa-ingest$/.test(url || "")) { console.error("الرابط غير صحيح"); process.exit(2); }
  const body = readFileSync(file || 0, "utf8");
  JSON.parse(body); // يرفض JSON تالفًا قبل الإرسال
  const r = await fetch(url, { method: "POST", headers: signedHeaders(process.env.WQ_INGEST_KEY, body), body });
  const t = await r.text(); console.log(r.status, t.slice(0, 2000));
  process.exit(r.ok ? 0 : 1);
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) main().catch((e) => { console.error(String(e.message || e)); process.exit(1); });
