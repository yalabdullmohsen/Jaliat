// أوامر الجهاز: pair (رمز يُستعمل مرة) ثم بمفتاحه: list, url, saved, bad, kept, slot, prove, restore, nofile, beat. لا يصل إلا إلى ملفات الصوت ولا أمر حذف له؛
// لكن إثباته شرط لحذف الأصل بعد 14 يومًا، فمن يملك مفتاحه يملك ذلك الإثبات. المفتاح مشفّر بحساب ويندوز، ويُلغى بفصل الجهاز.
// الإثبات والاستعادة: الجهاز يرفع نسخته إلى مكان مؤقت، والخادم هو من يحسب البصمة ويطابقها بالأصل، ثم يُمسح المؤقت.
// deno-lint-ignore-file no-explicit-any
const PATH = /^portal\/[a-z0-9-]{36}\/[a-z0-9-]{36}\.(m4a|webm|ogg|aac|mp3|wav)$/, B = "requests";
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const hex = async (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b as any))].map((x) => x.toString(16).padStart(2, "0")).join("");
export const tmp = (p: string) => "restore-test/" + p.slice(7);
export async function handle(req: Request, sb: any): Promise<Response> {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  const q = await req.json().catch(() => null), key = req.headers.get("x-device-key") || "", at = (s: string) => hex(new TextEncoder().encode(s));
  if (!q || typeof q.do !== "string") return json({ error: "bad" }, 400);
  const rpc = async (n: string, a: Record<string, unknown> = {}) => { const { data, error } = await sb.rpc(n, a); if (error) throw new Error(n + " " + error.code); return data; };
  const sum = async (p: string) => { const { data, error } = await sb.storage.from(B).download(p); if (error || !data) return ""; return hex(await data.arrayBuffer()); };
  try {
    if (q.do === "pair") return typeof q.code === "string" && q.code.length >= 40 && /^[0-9a-f]{64}$/.test(key) && await rpc("rec_arch_pair", { p_code: await at(q.code), p_key: await at(key), p_host: String(q.host || "") }) === true ? json({ ok: true }) : json({ error: "code" }, 403);
    if (!/^[0-9a-f]{64}$/.test(key) || await rpc("rec_arch_auth", { p_key: await at(key) }) !== true) return json({ error: "revoked" }, 403);
    if (q.do === "list") return json(await rpc("rec_arch_list"));
    if (q.do === "beat") { const n = (x: unknown) => Math.max(0, Math.min(1e6, Math.trunc(Number(x) || 0))); await rpc("rec_arch_beat", { p_ok: q.ok === true, p_left: n(q.left), p_lost: n(q.lost), p_free: n(q.free), p_ver: n(q.ver), p_err: String(q.err || "") }); return json({ ok: true }); }
    if (q.do === "saved") return json({ n: await rpc("rec_arch_saved", { p: [{ path: q.path, etag: q.etag, size: q.size, sha256: q.sha256 }] }) });
    if (q.do === "bad" && q.path === undefined) { await rpc("rec_arch_bad"); return json({ ok: true }); }
    const p = String(q.path || ""); if (!PATH.test(p)) return json({ error: "path" }, 400);
    const it = await rpc("rec_arch_item", { p_path: p }), st = sb.storage.from(B);
    if (q.do === "bad") { await rpc("rec_arch_bad", { p_path: p }); return json({ ok: true }); }
    if (q.do === "kept") { if (!it.live) await rpc("rec_arch_kept", { p_path: p, p_ok: q.ok === true }); return json({ ok: true }); }
    if (q.do === "nofile") { await rpc("rec_arch_back", { p_path: p, p_err: "الملف غير موجود على الجهاز" }); return json({ ok: true }); }
    if (q.do === "url") { if (!it.live) return json({ error: "gone" }, 404); const { data, error } = await st.createSignedUrl(p, 3600); if (error) throw new Error("sign"); return json({ url: data.signedUrl }); }
    if (!it.sha256 || !(it.live || it.want)) return json({ error: "gone" }, 404);
    if (q.do === "slot") { const { data, error } = await st.createSignedUploadUrl(tmp(p), { upsert: true }); if (error) throw new Error("slot"); return json({ url: data.signedUrl }); }
    if (q.do === "prove" || q.do === "restore") {
      try {
        const got = await sum(tmp(p)); if (!got || got !== it.sha256) { if (q.do === "restore") await rpc("rec_arch_back", { p_path: p, p_err: "نسخة الجهاز لا تطابق الأصل" }); else await rpc("rec_arch_bad", { p_path: p }); return json({ ok: false, error: "mismatch" }); }
        if (q.do === "prove") { if (!it.live) return json({ ok: false, error: "gone" }); const o = await sum(p); if (!o) throw new Error("read"); if (o !== got) { await rpc("rec_arch_bad", { p_path: p, p_drop: true }); return json({ ok: false, error: "original" }); } return json({ ok: await rpc("rec_arch_proved", { p_path: p, p_sha: got }) }); }
        if (!it.want) return json({ ok: false, error: "want" });
        if (!it.live) { const { error } = await st.copy(tmp(p), p); if (error) throw new Error("copy"); }
        if (await sum(p) !== got) { await rpc("rec_arch_back", { p_path: p, p_err: "في النظام ملف آخر بالاسم نفسه" }); return json({ ok: false, error: "copy" }); }
        return json({ ok: await rpc("rec_arch_back", { p_path: p }) });
      } finally { await st.remove([tmp(p)]); }
    }
    return json({ error: "bad" }, 400);
  } catch (e) { console.error("rec-archive", q.do, (e as Error).message); return json({ error: "server" }, 500); }
}
