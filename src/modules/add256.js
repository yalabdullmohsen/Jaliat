/* v256 — إغلاق بنود سجل التنفيذ المتبقية في الواجهة.
   ARC-02: سجل hooks بدل سلاسل الأغلفة. بدل غلاف يحفظ afterRender القديمة ثم يعيد تعريفها ويستدعيها، تسجّل الوحدة:
     hookOn("afterRender", v => x(), "مفتاح-فريد")
   المزايا: خطأ في hook لا يكسر بقية السلسلة (يُسجَّل عبر logErr)، ولا تكرار عند إعادة التحميل (المفتاح)، والترتيب صريح، ويمكن إلغاء التسجيل.
   الدوال تصريحات function (مرفوعة) والمخزن خاصية على hookOn، فيصح استدعاؤها من أي وحدة وفي أي لحظة من الإقلاع (لا منطقة TDZ).
   نقطة النداء: afterRender الأساسية في add.js تستدعي hookRun("afterRender", v) أولًا، ثم تعمل الأغلفة القديمة فوقها كما كانت.
   القاعدة من v256: لا أغلفة جديدة على afterRender (اختبار tools/tests/register-256.test.js يمنعها ويقفل العدد الحالي). */
function hookStore(){ return hookOn.s || (hookOn.s = Object.create(null)); }
function hookOn(name, fn, key, opt){ if (typeof fn !== "function") throw new TypeError("hookOn: fn"); const L = hookStore()[name] || (hookStore()[name] = []);
  if (key) { const i = L.findIndex(h => h.key === key); if (i >= 0) L.splice(i, 1); }
  const h = { fn, key:key || null, gate:opt && typeof opt.gate === "function" ? opt.gate : null }; L.push(h); return () => { const i = L.indexOf(h); if (i >= 0) L.splice(i, 1); }; }
function hookRun(name, ...a){ const L = hookStore()[name]; if (!L || !L.length) return 0; let n = 0;
  for (const h of L.slice()) { try { h.fn(...a); n++; } catch (e) { try { logErr("hook:" + name + (h.key ? ":" + h.key : ""), e); } catch (_) { /* المسجّل نفسه غير متاح أثناء الإقلاع المبكر */ } } }
  return n; }
/* ARC-02 (B13، 10/12/2026): حُوّلت أغلفة afterRender الـ63 كلها إلى السجل بمرحلتين تحفظان ترتيب السلسلة القديمة حرفيًا:
   غلاف { pre; السابق(v); post } ⇒ hookOn("afterRender:pre", pre) وhookOn("afterRender:chain", post).
   السلسلة القديمة كانت تنفّذ pre من الأحدث إلى الأقدم، ثم الأساس، ثم post من الأقدم إلى الأحدث؛ لذا pre تُشغَّل بترتيب عكسي (hookRunRev). */
function hookRunRev(name, ...a){ const L = hookStore()[name]; if (!L || !L.length) return 0; let n = 0;
  for (const h of L.slice().reverse()) { try { h.fn(...a); n++; } catch (e) { try { logErr("hook:" + name + (h.key ? ":" + h.key : ""), e); } catch (_) { /* المسجّل نفسه غير متاح أثناء الإقلاع المبكر */ } } }
  return n; }
/* ARC-02 (B14، 10/12/2026): بقية السلاسل. boot9 كلها «السابق ثم post» ⇒ hookRun("boot9") في آخر boot9 الأساسية (add.js).
   priorities وpalAll كلها «A = السابق(); عدّل A؛ return A» ⇒ تحويلات متتابعة: hookPipe(name, base) تشغّل الأساس ثم كل hook بترتيب
   التسجيل وتمرّر ناتجه للتالي، وهو ترتيب السلسلة القديمة حرفيًا (الأقدم أقرب للأساس). hook يرمي يُسجَّل ويُتجاوز ويبقى الناتج السابق.
   v694: وظائف الشاشات (vHome وvWatheqa وvRewards وpermitForm وغيرها) على النمط نفسه، والوسائط تُمرَّر للأساس ولكل hook.
   البوابة (gate): غلاف التخزين المؤقت القديم في add235 كان يعيد نسخته المخزنة دون استدعاء ما تحته؛ hookOn(name, fn, key, { gate }) يحفظ ذلك:
   تُقيَّم البوابات من الأحدث إلى الأقدم قبل الأساس، وأول بوابة تعيد قيمة تُستأنف السلسلة بعدها مباشرة (لا الأساس ولا ما قبلها). */
function hookPipe(name, base, ...a){ const L = (hookStore()[name] || []).slice(); let i = 0, v, hit = false;
  for (let g = L.length - 1; g >= 0 && !hit; g--) if (L[g].gate) { let c; try { c = L[g].gate(); } catch (e) { try { logErr("hook:" + name + ":gate", e); } catch (_) { /* المسجّل غير متاح */ } }
    if (c !== undefined) { v = c; i = g + 1; hit = true; } }
  if (!hit) v = base(...a);
  for (; i < L.length; i++) { const h = L[i]; try { v = h.fn(v, ...a); } catch (e) { try { logErr("hook:" + name + (h.key ? ":" + h.key : ""), e); } catch (_) { /* المسجّل نفسه غير متاح أثناء الإقلاع المبكر */ } } }
  return v; }

/* جزء ثانوي داخل شاشة: خطؤه يُسجَّل ويغيب وحده، ولا تتوقف الشاشة */
function part(fn, ...a){ try { return fn(...a) ?? ""; } catch (e) { logErr("part:" + fn.name, e); return ""; } }

/* أول جواب: من الأحدث إلى الأقدم، وأول hook يعيد قيمة تُعتمد. لا يبتلع الأخطاء عمدًا: حارس يرمي يوقف العملية ولا يمررها */
function hookFirst(name, ...a){ const L = hookStore()[name] || []; for (let i = L.length - 1; i >= 0; i--) { const v = L[i].fn(...a); if (v !== undefined) return v; } }

/* مثل hookPipe لنافذة تُبنى على مراحل فيها طلبات للخادم: كل مرحلة تنتظر سابقتها، وخطأ مرحلة يُسجَّل ولا يوقف التالية */
async function hookSeq(name, ...a){ for (const h of (hookStore()[name] || []).slice()) try { await h.fn(...a); } catch (e) { logErr("hook:" + name + ":" + (h.key || ""), e); } }

/* SEC-13 (جزء الواجهة): مرفقات الطلب تُفتح فقط إن كان مسارها من مجلد الطلب نفسه (أو مرفق بوابة/زيارة بالصيغة المعروفة)
   وكان الطلب في نطاق قسم المستخدم. الخادم هو الحكم النهائي (سياسة المخزن في الترحيل الخاص 30_sec13)، وهذا دفاع إضافي
   يمنع مصفوفة files معدّلة من الإشارة لملف طلب آخر، ولا يطلب روابط موقّعة لمسارات غريبة. */
function reqFileOk(r, p){
  if (!r || typeof p !== "string" || !p || p.length > 300 || /(^|\/)\.\.(\/|$)|^\/|\\|[\u0000-\u001f]/.test(p)) return false;
  const own = p.startsWith(String(r.id) + "/") || /^portal\/[\w-]+\/[\w.-]+$/.test(p) || /^visits\/[\w./-]+$/.test(p);
  if (!own) return false;
  const me = S.me?.dept; if (!me || me === "all" || !r.dept || me === r.dept) return true;
  if (!/^ctl_/.test(me)) return false;
  const D = typeof DP === "object" && Array.isArray(DP.depts) ? DP.depts : [];
  return D.length ? D.some(d => d.code === r.dept && d.parent === me) : true;   /* شجرة الأقسام لم تُحمَّل: الخادم يحكم */
}
/* v672: ما لا تحتاجه الرئيسية من تحميلات الإقلاع ينتظر حتى تصل بياناتها (1.2 ثانية)، أو يبدأ فورًا عند فتح أي شاشة أخرى.
   hookOn("boot9", bootLate(() => …), "مفتاح") */
function bootLate(fn){ return () => { const Q = bootLate.q || (bootLate.q = []); Q.push(fn); if (S.view !== "home") return bootFlush(); bootLate.t ||= setTimeout(bootFlush, 1200); }; }
function bootFlush(){ clearTimeout(bootLate.t); bootLate.t = 0; const Q = bootLate.q || []; bootLate.q = []; for (const fn of Q) try { fn(); } catch (e) { logErr("bootLate", e); } }
