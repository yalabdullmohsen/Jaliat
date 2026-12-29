/* v212 (ENJ-ARC-01، ENJ-ARC-03، ENJ-SEC-06)
   1) jobLease/jobDone: المهام الدورية في المتصفح (ربط التصاريح، الربط التلقائي، مرفقات وثيقة، إكمال الأنشطة) يشغّلها متصفح واحد في كل مرة
      بقفل خادمي بمهلة (job_lease)، ويُسجَّل آخر نجاح وآخر خطأ في job_leases للمراقبة. تعذّر القفل = لا تشغيل (آمن).
   2) logErr: بديل catch الصامت؛ يرسل الخطأ إلى client_errors بعد التنقية.
   3) تنقية كل ما يُرسل إلى client_errors: لا أرقام مدنية ولا آيبانات ولا هواتف ولا رموز جلسات أو مفاتيح. */
async function jobLease(name, ttl){ try { const { data, error } = await sb.rpc("job_lease", { p_name:name, p_ttl:ttl || 60 }); return !error && data === true; } catch (_) { return false; } }
function jobDone(name, n, err){ try { sb.rpc("job_done", { p_name:name, p_n:n || 0, p_err:err ? ceClean(errTx(err)).slice(0, 200) : null }).then(() => {}, e => (logErr("add212", e))); } catch (e) { logErr("add212", e); } }
function ceClean(s){
  return String(s == null ? "" : s)
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, "<jwt>")
    .replace(/\b(inz|sb_secret|sb_publishable)_[A-Za-z0-9_-]{8,}/g, "<key>")
    .replace(/\bKW\d{2}[A-Z0-9]{4}[A-Z0-9]{10,22}\b/gi, "<iban>")
    .replace(/(^|\D)[1-3]\d{11}(?!\d)/g, "$1<cid>")
    .replace(/(^|\D)(\+?965)?[124569]\d{7}(?!\d)/g, "$1<tel>")
    .replace(/([?&](token|p_s|code|key|access_token|refresh_token)=)[^&\s"]+/gi, "$1<redacted>");
}
/* نص الخطأ: خطأ شبكة من المخزن رسالته «{}» فيُكتب اسمه، وكائن بلا رسالة يُكتب رمزه */
function errTx(e){ const st = +e?.originalError?.status || 0; return (e?.message && e.message !== "{}" ? e.message : e?.name || e?.code || String(e)) + (st ? ` (${st})` : ""); }
function logErr(ctx, e){ try { const m = errTx(e); console.warn(ctx, m); ceLog(`[${ctx}] ${m}`, e?.stack); } catch (_) { /* لا يُسجَّل فشل الإبلاغ نفسه حتى لا يتكرر */ } }
