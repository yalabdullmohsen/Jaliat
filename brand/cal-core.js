/* KWMAP (JL-PORTAL-CAL 2026-11-30): كود التقويم والخريطة المشترك بين إنجاز وبوابة الجاليات، مصدر واحد.
   إنجاز: يُضمَّن في app.js أول الوحدات عبر src/build.py (بلا وسم سكربت جديد). البوابة: <script src="brand/cal-core.js">.
   نُقل من src/modules/add44.js (إحداثيات المناطق والمحافظات وألوانها وareaXY ومحمّل Leaflet) ومن vCal/weekStartSun (شبكة الشهر وبداية الأسبوع). */
const KWMAP = (() => {
const AREA_XY = { "الشرق":[29.381,47.986],"القبلة":[29.372,47.972],"المرقاب":[29.366,47.981],"الصالحية":[29.372,47.991],"الشويخ الإدارية":[29.345,47.960],"الشويخ الصناعية":[29.329,47.942],"شويخ الصناعية":[29.329,47.942],"الشعب":[29.349,48.026],"الدسمة":[29.360,48.010],"الروضة":[29.330,48.000],"العديلية":[29.322,47.985],"الخالدية":[29.326,47.968],"كيفان":[29.338,47.957],"الفيحاء":[29.345,47.980],"القادسية":[29.350,48.000],"اليرموك":[29.312,47.970],"الصليبيخات":[29.318,47.868],"الدوحة":[29.316,47.815],"غرناطة":[29.317,47.870],
    "حولي":[29.333,48.028],"السالمية":[29.334,48.077],"الجابرية":[29.315,48.025],"الرميثية":[29.313,48.075],"مشرف":[29.282,48.068],"النقرة الجنوبي":[29.328,48.038],"بيان":[29.293,48.048],"سلوى":[29.293,48.085],
    "الفروانية":[29.277,47.958],"خيطان":[29.282,47.975],"أبرق خيطان":[29.296,47.987],"جليب الشيوخ":[29.268,47.930],"الجليب":[29.268,47.930],"العارضية":[29.297,47.905],"العارضية الحرفية":[29.290,47.915],"الأندلس":[29.297,47.888],"الرقعي":[29.315,47.935],"العمرية":[29.296,47.960],"الفردوس":[29.296,47.870],"الري":[29.305,47.950],"صبحان":[29.233,48.008],
    "الجهراء القديمة":[29.338,47.675],"الجهراء الصناعية":[29.334,47.700],"العيون":[29.330,47.686],"القصر":[29.343,47.660],"امغرة":[29.358,47.640],"الصليبية":[29.288,47.818],"الصليبية الزراعية":[29.276,47.798],"المطلاع السكنية":[29.470,47.700],"كبد":[29.190,47.745],"معسكرات المباركية":[29.320,47.650],
    "الأحمدي":[29.077,48.083],"الفحيحيل":[29.083,48.130],"الفحاحيل":[29.083,48.130],"المنقف":[29.098,48.130],"أبو حليفة":[29.122,48.125],"أبو حليفه":[29.122,48.125],"الرقة":[29.145,48.110],"العقيلة":[29.170,48.100],"الصباحية":[29.115,48.105],"الفنطاس":[29.172,48.120],"المهبولة":[29.146,48.122],"صباح الأحمد":[28.810,48.060],"ميناء عبد الله":[29.000,48.150],
    "القصور":[29.215,48.065],"أبو فطيرة":[29.200,48.040] };
  const GOV_XY = { "العاصمة":[29.36,47.98],"حولي":[29.32,48.04],"الفروانية":[29.28,47.94],"الجهراء":[29.34,47.68],"الأحمدي":[29.10,48.11],"مبارك الكبير":[29.21,48.06] };
  const GOV_C = { "العاصمة":"#0F5440","حولي":"#2D6A9F","الفروانية":"#8C6416","الجهراء":"#7A3E9D","الأحمدي":"#A63F33","مبارك الكبير":"#2E8A68" };
  function areaXY(m){ let a = String(m.area || "").replace(/\s*\(.*?\)\s*/g, "").replace(/\s+ق\s*\d+.*$/, "").replace(/\s+\d+.*$/, "").trim(); const p = AREA_XY[a] || AREA_XY[a.replace(/^ال/, "")] || GOV_XY[m.gov]; if (!p) return null;
    let h = 0; for (const ch of String(m.id || m.name)) h = (h * 31 + ch.charCodeAt(0)) | 0; return [p[0] + ((h % 100) / 100 - .5) * .012, p[1] + (((h >> 7) % 100) / 100 - .5) * .012]; }
  /* شبكة الشهر تبدأ بالسبت، 5 أو 6 أسابيع */
  function monthCells(y, m){ const first = new Date(y, m, 1), off = (first.getDay() + 1) % 7, cells = [];
    for (let i = 0; i < 42; i++) cells.push(new Date(y, m, 1 - off + i));
    return cells.slice(0, cells.slice(35).every(d => d.getMonth() !== m) ? 35 : 42); }
  /* أحد الأسبوع الذي فيه اليوم المرجعي، مزاحًا بعدد أسابيع */
  function weekStartSun(ref, off){ const d = new Date(ref); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay() + 7 * (off || 0)); return d; }
  /* Leaflet 1.9.4 نفسها المستعملة في إنجاز، تُحمَّل عند الحاجة مرة واحدة.
     v256: مستضافة محليًا (vendor/leaflet@1.9.4 من npm، ببصمة SRI؛ vendor/MANIFEST.md) بدل cdnjs */
  function loadLeaflet(cb){ if (typeof window === "undefined") return; if (window.L) return cb();
    if (!document.querySelector("#lf-css")) { const l = document.createElement("link"); l.id = "lf-css"; l.rel = "stylesheet"; l.href = "vendor/leaflet@1.9.4/leaflet.css"; l.integrity = "sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H"; l.crossOrigin = "anonymous"; document.head.appendChild(l); }
    let sc = document.querySelector("#lf-js"); if (!sc) { sc = document.createElement("script"); sc.id = "lf-js"; sc.src = "vendor/leaflet@1.9.4/leaflet.js"; sc.integrity = "sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH"; sc.crossOrigin = "anonymous"; document.head.appendChild(sc); }
    sc.addEventListener("load", () => cb(), { once:true }); }
  /* ---------- v264: خريطة الكويت المحلية (قرار المالك 10/12/2026) ----------
     بلا أي خادم خرائط خارجي: ملف متجهي واحد مضغوط (TopoJSON) من مصادر مفتوحة (vendor/kuwait-map/SOURCE.md) يُرسم طبقات L.geoJSON،
     وألوانه من متغيرات التصميم (brand/kwmap.css) فيتبع الوضعين الفاتح والداكن تلقائيًا. قاعدة واحدة لإنجاز والبوابة. */
  const GEO_URL = "vendor/kuwait-map/kuwait.topo.json", GEO_SRI = "sha384-WlBOZoW2wKLx9spXcTOR9kBSUtYhEwBLZP2f5izurGU4Wu95Eqg3f3xhF+0ywDDg";
  const GEO_ATTR = "© OpenStreetMap (ODbL) · geoBoundaries · Natural Earth";
  const GOV_ISO = { "KW-KU":"العاصمة","KW-HA":"حولي","KW-FA":"الفروانية","KW-JA":"الجهراء","KW-AH":"الأحمدي","KW-MU":"مبارك الكبير" };
  const MAP_BOUNDS = [[27.6, 45.4], [31.0, 49.9]];
  const MAP_LBL = [["العراق", 30.38, 46.95, "nb"], ["السعودية", 28.33, 47.55, "nb"], ["إيران", 30.55, 49.35, "nb"], ["الخليج العربي", 29.22, 48.40, "sea"], ["جون الكويت", 29.455, 47.90, "sea s"], ["جزيرة بوبيان", 29.78, 48.22, "isl"], ["جزيرة فيلكا", 29.44, 48.335, "isl"]];
  /* نصوص واجهة الخريطة: تُترجم في البوابة (portal-i18n) ويفحص اكتمالها tools/tests/local-map.test.js */
  const MAP_TX = ["ابحث عن مسجد أو منطقة", "لا نتائج", "بيانات الخريطة", "منطقة", "محافظة"].concat(MAP_LBL.map(x => x[0]));
  /* TopoJSON ← GeoJSON بلا مكتبة: فكّ الأقواس المكمّمة ووصلها */
  function topoDecode(t){ const T = t.transform, arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(p => { x += p[0]; y += p[1]; return [+(x * T.scale[0] + T.translate[0]).toFixed(5), +(y * T.scale[1] + T.translate[1]).toFixed(5)]; }); });
    const line = ix => { const o = []; ix.forEach(i => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; for (let j = o.length ? 1 : 0; j < a.length; j++) o.push(a[j]); }); return o; };
    const geom = g => g.type === "LineString" ? line(g.arcs) : g.type === "MultiPolygon" ? g.arcs.map(p => p.map(line)) : g.arcs.map(line);
    const out = {}; Object.keys(t.objects).forEach(k => { const o = t.objects[k]; out[k] = { type:"FeatureCollection", features:(o.geometries || [o]).filter(g => g.arcs).map(g => ({ type:"Feature", properties:g.properties || {}, geometry:{ type:g.type, coordinates:geom(g) } })) }; }); return out; }
  let GEO = null, GEOP = null;
  function loadGeo(){ return GEOP || (GEOP = fetch(GEO_URL, { integrity:GEO_SRI }).then(r => { if (!r.ok) throw new Error("kwmap " + r.status); return r.json(); }).then(t => (GEO = topoDecode(t))).catch(e => { console.warn("kwmap", e); GEOP = null; return null; })); }
  /* المكتبة + الأنماط + البيانات، ثم الرسم (إن تعذّرت البيانات تبقى العلامات والأسماء كما كانت) */
  function loadMap(cb){ loadLeaflet(() => { if (!document.querySelector("#km-css")) { const l = document.createElement("link"); l.id = "km-css"; l.rel = "stylesheet"; l.href = "brand/kwmap.css?v=1"; document.head.appendChild(l); } loadGeo().then(() => cb()); }); }
  const span = tx => { const s = document.createElement("span"); s.textContent = tx; return s; };
  function mapLabel(map, tx, p, cls){ return window.L.tooltip({ permanent:true, direction:"center", className:"km-lbl " + cls, opacity:1, interactive:false }).setLatLng(p).setContent(span(tx)).addTo(map); }
  /* الطبقات الأساسية: الجوار، المحافظات الست، العمران، حدود المناطق، الطرق الرئيسية، ثم الأسماء. o.t دالة الترجمة (البوابة) */
  function base(map, o){ const L = window.L, t = (o && o.t) || (x => x), c = map.getContainer(); c.classList.add("kwmap");
    map.setMinZoom(8); map.setMaxZoom(15); map.setMaxBounds(MAP_BOUNDS); map.options.maxBoundsViscosity = .9;
    if (map.attributionControl) { map.attributionControl.setPrefix(false); map.attributionControl.addAttribution(t("بيانات الخريطة") + ": " + GEO_ATTR); }
    if (GEO) { const lay = (fc, cls, f) => L.geoJSON(fc, { interactive:false, filter:f, style:ft => ({ className:typeof cls === "function" ? cls(ft) : cls }) }).addTo(map);
      lay(GEO.land, "km-nb", ft => !GOV_ISO[ft.properties.k]);
      lay(GEO.land, "km-gov", ft => !!GOV_ISO[ft.properties.k]).eachLayer(l => { const el = l.getElement && l.getElement(); if (el) el.style.setProperty("--gc", GOV_C[GOV_ISO[l.feature.properties.k]] || ""); });
      if (GEO.urban) lay(GEO.urban, "km-urb"); if (GEO.areas) lay(GEO.areas, "km-area");
      if (GEO.roads) lay(GEO.roads, ft => "km-rd km-rd" + (ft.properties.t || 2)); }
    MAP_LBL.forEach(x => mapLabel(map, t(x[0]), [x[1], x[2]], "km-" + x[3].replace(" ", " km-")));
    Object.keys(GOV_XY).forEach(g => mapLabel(map, t(g), GOV_XY[g], "lm-gov"));
    areaList().forEach(a => mapLabel(map, a.n, a.p, "km-ar"));
    const z = () => { const n = map.getZoom(); c.classList.toggle("km-z11", n >= 11); c.classList.toggle("km-z12", n >= 12); c.classList.toggle("km-z13", n >= 13); }; map.on("zoomend", z); z(); return map; }
  /* أسماء المناطق بلا تكرار (الأسماء البديلة لها الإحداثيات نفسها) */
  function areaList(){ const seen = {}, out = []; Object.keys(AREA_XY).forEach(n => { const p = AREA_XY[n], k = p.join(","); if (seen[k]) return; seen[k] = 1; out.push({ n, p }); }); return out; }
  /* بحث محلي: توحيد الحروف العربية ثم مطابقة جزئية؛ البادئ بالنص أولًا */
  function norm(s){ return String(s || "").toLowerCase().replace(/[ً-ٰٟـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/[ىئ]/g, "ي").replace(/ؤ/g, "و").replace(/\s+/g, " ").trim(); }
  function searchItems(items, q, max){ const k = norm(q); if (!k) return []; const out = [];
    items.forEach(it => { const n = norm(it.t), s = norm(it.s), i = n.indexOf(k); if (i >= 0) out.push([i === 0 ? 0 : 1, it]); else if (k.length > 1 && s.indexOf(k) >= 0) out.push([2, it]); });
    return out.sort((a, b) => a[0] - b[0] || String(a[1].t).localeCompare(String(b[1].t), "ar")).slice(0, max || 8).map(x => x[1]); }
  /* حقل البحث على الخريطة: items = [{ t:الاسم, s:وصف, p:[lat,lng], mk:علامة اختيارية }]، وتُضاف المناطق والمحافظات تلقائيًا. كله في المتصفح */
  function search(map, items, o){ const L = window.L, t = (o && o.t) || (x => x);
    const all = (items || []).concat(Object.keys(GOV_XY).map(g => ({ t:t(g), s:t("محافظة"), p:GOV_XY[g], z:11 })), areaList().map(a => ({ t:a.n, s:t("منطقة"), p:a.p, z:13 })));
    const Ctl = L.Control.extend({ options:{ position:"topright" }, onAdd(){ const box = L.DomUtil.create("div", "km-search leaflet-bar"), inp = L.DomUtil.create("input", "", box), res = L.DomUtil.create("div", "km-res", box);
      box.dir = document.documentElement.dir || "rtl"; inp.type = "search"; inp.placeholder = t("ابحث عن مسجد أو منطقة"); inp.setAttribute("aria-label", inp.placeholder); inp.autocomplete = "off"; inp.enterKeyHint = "search"; res.setAttribute("role", "listbox"); res.hidden = true;
      let cur = [];
      const go = it => { if (!it) return; res.hidden = true; inp.value = it.t; inp.blur(); map.setView(it.p, Math.max(map.getZoom(), it.z || 14));
        if (it.mk && it.mk.getPopup && it.mk.getPopup()) it.mk.openPopup(); else { const d = document.createElement("div"); d.className = "km-pop"; d.dir = box.dir; const b = document.createElement("b"); b.textContent = it.t; d.appendChild(b); if (it.s) d.appendChild(span(it.s)); L.popup({ closeButton:false, offset:[0, -4] }).setLatLng(it.p).setContent(d).openOn(map); } };
      const draw = () => { cur = searchItems(all, inp.value, 8); res.textContent = ""; res.hidden = !norm(inp.value);
        if (!cur.length && !res.hidden) { const n = L.DomUtil.create("div", "km-none", res); n.textContent = t("لا نتائج"); }
        cur.forEach(it => { const b = L.DomUtil.create("button", "", res); b.type = "button"; b.setAttribute("role", "option"); const n = document.createElement("b"); n.textContent = it.t; b.appendChild(n); if (it.s) b.appendChild(span(it.s)); b.addEventListener("click", () => go(it)); }); };
      inp.addEventListener("input", draw); inp.addEventListener("focus", draw);
      inp.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); go(cur[0]); } else if (ev.key === "Escape") { res.hidden = true; inp.blur(); } });
      map.on("click", () => { res.hidden = true; }); L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box); return box; } });
    return new Ctl().addTo(map); }
  return { AREA_XY, GOV_XY, GOV_C, areaXY, monthCells, weekStartSun, loadLeaflet, loadMap, loadGeo, base, search, searchItems, norm, topoDecode, areaList, GOV_ISO, MAP_TX, GEO_URL, GEO_SRI, GEO_ATTR };
})();
if (typeof module !== "undefined") module.exports = KWMAP;
