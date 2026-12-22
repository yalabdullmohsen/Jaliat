// ورقة التصريح بصيغة PDF على الخادم: نفس قالب التصريح المعتمد في النظام (permitViewBase في add17) بمقاساته، نصه منحنيات بخط القاهرة.
// منطق نقي بلا شبكة: يُختبر في Node (tools/tests/permit-pdf.test.js) ويعمل كما هو في Deno.
const W = 794, H = 1123, K = 595.28 / W, INK = "#1F1F1F", MU = "#555555", GOLD = "#B98A00", GL = "#C9A227", LN = "#DDDDDD", FILL = "#F7F7F7";
const DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const HJ = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuwait" });
const dmy = (d) => String(d || "").slice(0, 10).split("-").reverse().join("/"), noon = (d) => new Date(String(d).slice(0, 10) + "T12:00:00+03:00");
export const kwDay = (ts) => new Date(new Date(ts).getTime() + 108e5).toISOString().slice(0, 10);
// مسميات النوع والعنوان كما في add160 وadd17
export function kindOf(t) {
  t = String(t || "").trim() || "درس ديني"; if (/(^|\s)حلق/.test(t)) return ["تصريح حلقة", "إقامة حلقة", "الحلقة"];
  return { "درس ديني": ["تصريح إلقاء درس", "إلقاء درس", "الدرس"], "دورة علمية": ["تصريح دورة علمية", "إقامة دورة علمية", "الدورة"], "محاضرة دينية": ["تصريح محاضرة", "إلقاء محاضرة", "المحاضرة"] }[t] || ["تصريح " + t, "إقامة " + t, "النشاط"];
}
export function topicOf(t) { t = String(t || "").replace(/\s+/g, " ").trim(); return !t || /^(طلب|موافقة|كتاب)(\s|$|[(:\-–])/.test(t) || /(تجديد|إقامة|اقامة|إيقاف|تعديل)\s+(دروس|أنشطة|انشطة|نشاط)/.test(t) || /^(درس|دروس|محاضرة|دورة|نشاط)$/.test(t) ? "درس ديني" : t; }
const noteDup = (d) => !!d.book?.no && /^موافقة\s+[\d-]+\s+سارية حتى/.test(d.note || "") && String(d.note).includes(d.book.no);

// اتجاه السطر: عربي من اليمين، والأرقام واللاتيني مقطع واحد من اليسار
const MIR = { "(": ")", ")": "(", "«": "»", "»": "«", "[": "]", "]": "[" };
export function runs(s) {
  const out = [], re = /[0-9A-Za-z٠-٩]+(?:[\/:.\-][0-9A-Za-z٠-٩]+)*/g; let i = 0, m;
  while ((m = re.exec(s))) { if (m.index > i) out.push([1, s.slice(i, m.index)]); out.push([0, m[0]]); i = m.index + m[0].length; }
  if (i < s.length) out.push([1, s.slice(i)]);
  return out;
}
const f2 = (n) => (Math.round(n * 100) / 100).toString();
const rgb = (h) => [1, 3, 5].map((i) => f2(parseInt(h.slice(i, i + 2), 16) / 255)).join(" ");

// الدرس الأسبوعي أو الشهري موعده في «الوقت» ومدته في «مدة التصريح»: لا يُكتب له تاريخ يوم بعينه (أمر يوسف 22/12/2026)
export const isDated = (p) => { const d = p.data || {}; return d.rep === "once" || String(d.date || "") === String(p.until || "") || !/^(كل|أول|ثاني|ثالث|رابع|آخر)\s|^يوميًا/.test(String(d.time || "").trim()); };
export function makePaper({ PDFDocument, fontkit, qrcode }, assets) {
  const F = { r: fontkit.create(assets.regular), b: fontkit.create(assets.bold) }, cache = new Map();
  // fontkit يحفظ الحرف برمزه عند أول قراءة، وتفكيك «ة» يقرأ «ه» بلا رمز فلا تتصل بعدها أبدًا: تُقرأ الحروف كلها برموزها أولًا
  for (const f of [F.r, F.b]) for (const c of f.characterSet) f.glyphForCodePoint(c);
  const shape = (s, w) => {
    const k = w + s; if (cache.has(k)) return cache.get(k); const f = F[w], g = []; let x = 0;
    for (const [rtl, t] of runs(s).reverse()) {
      const L = f.layout(rtl ? [...t].map((c) => MIR[c] || c).join("") : t, undefined, rtl && /[\u0600-\u06FF]/.test(t) ? "arab" : "latn", undefined, rtl ? "rtl" : "ltr");
      L.glyphs.forEach((q, i) => { const p = L.positions[i]; g.push([q, x + p.xOffset, p.yOffset]); x += p.xAdvance; });
    }
    const r = { g, w: x / f.unitsPerEm }; if (cache.size > 4000) cache.clear(); cache.set(k, r); return r;
  };
  const wid = (s, z, w) => shape(s, w).w * z;

  return async function paper(p, url, sigs = {}) {
    const d = p.data || {}, op = [], doc = await PDFDocument.create(), page = doc.addPage([595.28, 841.89]);
    const Y = (y) => H - y, fill = (c) => op.push(rgb(c) + " rg"), stroke = (c, w) => op.push(rgb(c) + " RG " + f2(w) + " w");
    const box = (x, y, w, h, r, c, ln, lw = 1) => {
      const k = r * .5523, a = Y(y + h), b = Y(y), P = (...n) => n.map(f2).join(" "); if (c) fill(c); if (ln) stroke(ln, lw);
      op.push(P(x + r, a) + " m", P(x + w - r, a) + " l", P(x + w - r + k, a, x + w, a + r - k, x + w, a + r) + " c", P(x + w, b - r) + " l", P(x + w, b - r + k, x + w - r + k, b, x + w - r, b) + " c", P(x + r, b) + " l", P(x + r - k, b, x, b - r + k, x, b - r) + " c", P(x, a + r) + " l", P(x, a + r - k, x + r - k, a, x + r, a) + " c h " + (c && ln ? "B" : c ? "f" : "S"));
    };
    // نص: x طرفه الأيمن (r) أو وسطه (c) أو طرفه الأيسر (l)، وy خط الكتابة
    const text = (s, x, y, z, w = "r", c = INK, al = "r") => {
      s = String(s ?? "").replace(/[\u200e\u200f\u2066-\u2069]/g, ""); const L = shape(s, w), u = z / F[w].unitsPerEm; let x0 = al === "r" ? x - L.w * z : al === "c" ? x - L.w * z / 2 : x; fill(c);
      for (const [q, gx, gy] of L.g) {
        const cm = q.path.commands; if (!cm.length) continue; let cx = 0, cy = 0; const X = (v) => x0 + (gx + v) * u, V = (v) => Y(y) + (gy + v) * u;
        for (const { command: k, args: a } of cm) {
          if (k === "moveTo") op.push(f2(X(a[0])) + " " + f2(V(a[1])) + " m"); else if (k === "lineTo") op.push(f2(X(a[0])) + " " + f2(V(a[1])) + " l");
          else if (k === "quadraticCurveTo") op.push([X(cx + 2 / 3 * (a[0] - cx)), V(cy + 2 / 3 * (a[1] - cy)), X(a[2] + 2 / 3 * (a[0] - a[2])), V(a[3] + 2 / 3 * (a[1] - a[3])), X(a[2]), V(a[3])].map(f2).join(" ") + " c");
          else if (k === "bezierCurveTo") op.push(a.map((v, i) => f2(i % 2 ? V(v) : X(v))).join(" ") + " c"); else if (k === "closePath") op.push("h");
          if (a.length) { cx = a[a.length - 2]; cy = a[a.length - 1]; }
        }
        op.push("f");
      }
    };
    // فقرة: كلمات بوزنين، تلتف داخل العرض. ترجع عدد الأسطر
    const para = (parts, xr, y, w, z, lh, c = INK, draw = true) => {
      const ws = parts.flatMap(([s, b]) => String(s).split(/\s+/).filter(Boolean).map((t) => [t, b || "r"])), sp = wid(" ", z, "r"); let x = xr, n = 1;
      for (const [t, b] of ws) { const k = wid(t, z, b); if (x < xr && x - k < xr - w) { x = xr; n++; } if (draw) text(t, x, y + (n - 1) * lh, z, b, c); x -= k + sp; }
      return n;
    };
    const img = async (src, x, y, w, h) => { const im = await (src[0] === 0xff ? doc.embedJpg(src) : doc.embedPng(src)), k = Math.min(w / im.width, h / im.height), a = im.width * k, b = im.height * k, nm = page.node.newXObject("Im", im.ref); op.push(`q ${f2(a)} 0 0 ${f2(b)} ${f2(x + (w - a) / 2)} ${f2(Y(y + (h + b) / 2))} cm ${nm} Do Q`); };

    op.push(`q ${K} 0 0 ${K} 0 0 cm`);
    box(17, 17, 760, 1089, 14, null, GL, 2); box(23.5, 23.5, 747, 1076, 10, null, GL, 1);
    await img(assets.logo, 667, 66, 76, 110); await img(assets.logo2, 76, 71, 101, 101);
    text("دولة الكويت", 422, 78, 23, "b", GOLD, "c"); text("وزارة الشؤون الإسلامية", 422, 125, 35, "b", GOLD, "c"); text("إدارة العلاقات الخارجية", 422, 156, 15, "b", INK, "c"); text("قسم الجاليات ورعاية المهتدين وطلبة البعوث", 422, 181, 15, "b", INK, "c");
    box(76, 205, 665, 2, 0, GL);
    const iss = kwDay(p.issued_at), sd = d.date || iss, kd = kindOf(p.kind || d.kind);
    box(76, 217, 665, 57, 10, FILL, LN);
    [["رقم التصريح", p.no, 723, "r"], ["تاريخ الإصدار", dmy(iss), 420, "c"], ["الموافق", HJ.format(noon(iss)), 94, "l"]].forEach(([a, b, x, al]) => { const w = Math.max(wid(a, 12, "b"), wid(b, 15, "b")), r = al === "r" ? x : al === "c" ? x + w / 2 : x + w; text(a, r, 239, 12, "b", MU); text(b, r, 260, 15, "b"); });
    box(76, 284, 665, 81, 10, FILL, LN); text(kd[0], 408, 326, 36, "b", GOLD, "c"); text("يُبرِز لإمام المسجد عند إقامة " + kd[2], 408, 352, 13, "r", MU, "c");
    const many = String(d.sheikh || "").split(/\s+و\s+|\s*[\/،]\s*/).filter(Boolean).length > 1;
    const lead = [["تُصرِّح إدارة العلاقات الخارجية (قسم الجاليات ورعاية المهتدين وطلبة البعوث) " + (many ? "لأصحاب الفضيلة المشايخ" : "لفضيلة الشيخ") + " /"], [d.sheikh, "b"], ["ب" + kd[1] + " في"], [d.mosque, "b"], ["، وفق البيانات الموضحة أدناه."]];
    lead[3][0] = String(d.mosque || "") + "،"; lead[4][0] = "وفق البيانات الموضحة أدناه.";
    let y = 380 + para(lead, 741, 397, 665, 16, 27) * 27 + 7;
    const rows = [["اسم الشيخ", d.sheikh], ["المسجد", d.mosque], ["عنوان " + kd[2], topicOf(d.topic)], d.lang && ["لغة " + kd[2], d.lang], isDated(p) && ["التاريخ", `${DAYS[noon(sd).getUTCDay()]} ${dmy(sd)}، ${HJ.format(noon(sd))}`], ["الوقت", d.time || ""],
      d.book?.no && ["كتاب الموافقة", `رقم ${d.book.no}${d.book.date ? " بتاريخ " + dmy(d.book.date) : ""}${d.book.to ? "، سارٍ حتى " + dmy(d.book.to) : ""}`], d.note && !noteDup(d) && ["ملاحظات", d.note]].filter(Boolean).map(([a, b]) => [a, b, para([[b]], 579, 0, 486, 16, 25, INK, false)]);
    // ورقة واحدة دائمًا: النص الطويل يضيّق الأسطر، وما لا يتسع لا يُقصّ بل يُرفض ويُراجع
    let rh, lh, hs, th; for ([rh, lh] of [[34.6, 25], [31, 23], [28, 21]]) { hs = rows.map((r) => rh + (r[2] - 1) * lh); th = hs.reduce((a, b) => a + b, 0) + 2; if (y + th + 122 <= 862) break; }
    if (y + th + 122 > 862) throw new Error("overflow");
    box(76, y, 665, th, 10, "#FFFFFF"); box(595, y, 146, th, 10, "#F4F4F4"); box(595, y, 20, th, 0, "#F4F4F4");
    let ry = y + 1; rows.forEach(([a, b], i) => { if (i) { stroke(LN, 1); op.push(`${f2(76)} ${f2(Y(ry))} m ${f2(741)} ${f2(Y(ry))} l S`); } text(a, 725, ry + rh / 2 + 5.7, 15, "b"); para([[b]], 579, ry + rh / 2 + 5.7, 486, 16, lh); ry += hs[i]; });
    box(76, y, 665, th, 10, null, LN); y += th + 10;
    [[415, "مدة التصريح", d.dur || ""], [76, "ينتهي العمل به", dmy(p.until) + "، 11:59 م"]].forEach(([x, a, b]) => { box(x, y, 326, 60, 10, FILL, LN); text(a, x + 309, y + 22, 12, "b", MU); text(b, x + 309, y + 46, 16, "b"); }); y += 70;
    para([["يُعدّ هذا التصريح رسميًا ونافذًا خلال مدته فقط ويُلغى تلقائيًا بانتهائها. على إمام المسجد مسح الباركود للتحقق الفوري من صحته وصلاحيته عبر نظام «إنجاز»."]], 741, y + 16, 665, 13, 20, MU);
    text("اعتماد رئيس قسم الجاليات ورعاية المهتدين وطلبة البعوث", 741, 923, 13, "r", MU); text(d.head || "", 741, 957, 19, "b");
    if (sigs.sig) await img(sigs.sig, 492, 973, 249, 74); if (sigs.stamp) await img(sigs.stamp, 231, 973, 249, 74);
    const q = qrcode(0, "M"); q.addData(url); q.make(); const n = q.getModuleCount(), m = 140 / (n + 8); fill("#000000");
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) { let e = c; while (e + 1 < n && q.isDark(r, e + 1)) e++; op.push(`${f2(76 + (c + 4) * m)} ${f2(Y(863 + (r + 5) * m))} ${f2((e - c + 1) * m)} ${f2(m)} re`); c = e; } op.push("f");
    text("امسح للتحقق", 146, 1020, 12, "r", MU, "c"); text(p.code.slice(0, 4) + "-" + p.code.slice(4), 146, 1042, 13, "b", INK, "c"); box(76, 1056, 665, 4, 2, "#C99A06");
    op.push("Q"); page.node.addContentStream(doc.context.register(doc.context.flateStream(op.join("\n"))));
    doc.setTitle([kd[0], "الشيخ " + String(d.sheikh || "").replace(/^الشيخ\s+/, ""), String(d.mosque || "").split("،")[0]].join(" - ")); doc.setSubject("تصريح رقم " + p.no); doc.setProducer("إنجاز"); doc.setCreator("إنجاز"); doc.setLanguage("ar"); doc.setCreationDate(new Date(p.issued_at)); doc.setModificationDate(new Date(p.issued_at));
    return doc.save();
  };
}
