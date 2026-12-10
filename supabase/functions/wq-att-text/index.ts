// wq-att-text (B12-watheqa، 10/12/2026): استخراج نص مرفقات كتب وثيقة على الخادم بدل متصفح الموظف.
// المدخل: { ids: ["<معرّف الكتاب>", ...] } (حتى 10) أو بلا ids = أقدم الكتب التي لها مرفقات ولم يُقرأ نصها.
// المصادقة: جلسة محرر/مدير فعّال (يقرأ كتب قسمه فقط)، أو x-cron-key يطابق app_secrets «wq_att_cron» (لـ pg_cron + pg_net، اختياري).
// لكل مرفق: فحص النوع والمحتوى بنفس قواعد upload-check.js (نسخة مطابقة في _shared، يتحقق منها اختبار)، ثم:
//   PDF نصي → unpdf (pdf.js بلا شبكة)، Word/Excel → ZIP+XML، صورة أو PDF ممسوح → needs_ocr (يقرؤه متصفح الموظف بـ OCR محلي كما كان).
// الأصل لا يُعدَّل أبدًا؛ تُحفظ بصمته SHA-256 في النتيجة. لا خدمة OCR أو ذكاء اصطناعي خارجية. لا يُسجَّل أي نص.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";
import { docxText, xlsxText, pdfPagesText } from "../_shared/wq_text.ts";
import { sha256Hex } from "../_shared/wq_sig.ts";
import { UPCHK_SRC } from "../_shared/upload_check_src.ts"; // نص upload-check.js مضمَّن في النشر (لا قراءة من القرص)
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-cron-key", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });
// upload-check.js نفسه (المتصفح والبوابة) بلا تعديل: يُحمَّل كنص ويُقيَّم في نطاق معزول
const UPCHK = new Function(UPCHK_SRC + "\nreturn UPCHK;")();

async function who(req: Request): Promise<{ dept: string | null } | null> {
  const ck = req.headers.get("x-cron-key");
  if (ck) {
    const { data } = await sb.from("app_secrets").select("v").eq("k", "wq_att_cron").maybeSingle();
    const v = typeof data?.v === "string" ? data.v : "";
    if (v.length < 16 || (await sha256Hex(v)) !== (await sha256Hex(ck))) return null;
    return { dept: null };
  }
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = jwt ? await sb.auth.getUser(jwt) : { data: null };
  if (!u?.user) return null;
  const { data: p } = await sb.from("profiles").select("role,active,dept").eq("id", u.user.id).maybeSingle();
  return p?.active && ["admin", "editor"].includes(p.role) && ["com_m", "daw_w"].includes(p.dept) ? { dept: p.dept } : null;
}

type Att = { path: string; name?: string; type?: string };
async function one(a: Att) {
  const { data: blob, error } = await sb.storage.from("wq-att").download(a.path);
  if (error || !blob) return { path: a.path, state: "missing" };
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const sha = await sha256Hex(bytes);
  const chk = await UPCHK.check(new File([bytes], a.name || a.path.split("/").pop()!, { type: a.type || blob.type || "" }), { strict: true });
  if (!chk.ok) return { path: a.path, sha256: sha, state: "rejected", code: chk.code };
  try {
    if (chk.kind === "pdf") {
      const pdf = await getDocumentProxy(bytes);
      const { text } = await extractText(pdf, { mergePages: false });
      const r = pdfPagesText(text as string[]);
      return { path: a.path, sha256: sha, kind: "pdf", state: r.scanned.length === (text as string[]).length ? "needs_ocr" : "ok", text: r.text, scanned: r.scanned };
    }
    if (chk.kind === "docx") return { path: a.path, sha256: sha, kind: "docx", state: "ok", text: await docxText(bytes) };
    if (chk.kind === "xlsx") return { path: a.path, sha256: sha, kind: "xlsx", state: "ok", text: await xlsxText(bytes) };
    return { path: a.path, sha256: sha, kind: chk.kind, state: "needs_ocr" };
  } catch (_) { return { path: a.path, sha256: sha, kind: chk.kind, state: "failed" }; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const w = await who(req);
    if (!w) return new Response("forbidden", { status: 403, headers: CORS });
    const { ids } = await req.json().catch(() => ({ ids: null }));
    let q = sb.from("watheqa_docs").select("id,dept,att_meta").not("att_meta", "is", null).is("att_text", null).limit(10);
    if (Array.isArray(ids) && ids.length) q = q.in("id", ids.map(String).filter((x: string) => /^\d+$/.test(x)).slice(0, 10));
    if (w.dept) q = q.eq("dept", w.dept);
    const { data: docs, error } = await q;
    if (error) return json({ ok: false, error: "query" }, 500);
    const out = [];
    for (const d of docs || []) {
      const list: Att[] = Array.isArray(d.att_meta) ? d.att_meta.slice(0, 6) : [];
      if (!list.length) continue;
      const res = [];
      for (const a of list) res.push(await one(a));
      // يُحفظ النص فقط إن قُرئت كل المرفقات نصيًا؛ وإلا يبقى att_text فارغًا فيكمله متصفح الموظف (OCR) — لا نص ناقص يُعرض كأنه كامل
      const allText = res.every((r) => r.state === "ok");
      if (allText) {
        const text = res.map((r, i) => `«${list[i].name || "مرفق"}»\n${(r as { text: string }).text}`).join("\n\n").slice(0, 20000);
        await sb.from("watheqa_docs").update({ att_text: text }).eq("id", d.id).is("att_text", null);
      }
      out.push({ id: d.id, saved: allText, files: res.map(({ text: _t, ...r }) => r) });
    }
    return json({ ok: true, docs: out });
  } catch (e) {
    console.error("wq-att-text", (e as { code?: string })?.code || "error");
    return json({ ok: false, error: "server_error" }, 500);
  }
});
