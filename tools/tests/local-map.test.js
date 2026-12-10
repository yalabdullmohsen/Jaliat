/* v264: خريطة الكويت محلية متجهة. لا بلاطات ولا خادم خرائط خارجي، والبيانات مفتوحة موثّقة المصدر والترخيص، والقاعدة مشتركة بين النظام والبوابة */
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "../.."), rd = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const K = require(path.join(ROOT, "brand/cal-core.js")), GEO_FILE = "vendor/kuwait-map/kuwait.topo.json";
const ls = (d, re) => fs.readdirSync(path.join(ROOT, d)).filter(f => re.test(f)).map(f => (d === "." ? "" : d + "/") + f);
const SRC = [...ls("src/modules", /\.(js|css)$/), ...ls("brand", /\.(js|css)$/), ...ls(".", /^(portal.*\.(js|css|html)|sermon\.html|verify\.html|sw\.js)$/), "src/base/index.html"].filter(f => fs.existsSync(path.join(ROOT, f)));

test("لا رابط بلاطات خرائط ولا خادم خرائط خارجي في أي مصدر", () => {
  const BAD = [/tileLayer\s*\(/, /\{z\}\s*\/\s*\{x\}\s*\/\s*\{y\}/, /\{s\}\./, /tile\.openstreetmap|openstreetmap\.(org|fr|de)\/|basemaps\.cartocdn|cartocdn\.com|api\.mapbox|tiles\.mapbox|arcgisonline|maps\.googleapis|maps\.gstatic|mt\d\.google|stadiamaps|maptiler|thunderforest|tile\.osm|nominatim|virtualearth|here(api)?\.com\/maps/i];
  assert.ok(SRC.length > 100, "قائمة المصادر ناقصة");
  for (const f of SRC) { const s = rd(f); for (const re of BAD) assert.ok(!re.test(s), `${f}: ${re}`); }
  /* القاعدة المشتركة وأنماطها بلا أي عنوان خارجي إطلاقًا */
  for (const f of ["brand/cal-core.js", "brand/kwmap.css"]) assert.ok(!/https?:\/\/|\/\/[a-z0-9-]+\.[a-z]{2,}\//i.test(rd(f).replace(/\/\*[\s\S]*?\*\//g, "")), f + " يحوي عنوانًا خارجيًا");
  assert.equal(K.GEO_URL, GEO_FILE, "البيانات من مسار محلي نسبي");
});

test("ملف الخريطة صغير، ببصمة مطابقة للكود وMANIFEST، ومعه المصدر والترخيص", () => {
  const b = fs.readFileSync(path.join(ROOT, GEO_FILE)), sri = "sha384-" + crypto.createHash("sha384").update(b).digest("base64");
  assert.ok(b.length < 300 * 1024, "الحجم " + b.length);
  assert.ok(require("zlib").gzipSync(b).length < 100 * 1024, "الحجم المضغوط");
  assert.equal(K.GEO_SRI, sri); assert.ok(rd("vendor/MANIFEST.md").includes("`kuwait-map/kuwait.topo.json` | `" + sri + "`"));
  const lic = rd("vendor/kuwait-map/LICENSE"), src = rd("vendor/kuwait-map/SOURCE.md");
  assert.match(lic, /OpenStreetMap contributors/); assert.match(lic, /Open Database License \(ODbL\) 1\.0/); assert.match(lic, /public domain/i);
  assert.match(src, /wmgeolab\/geoBoundaries/); assert.match(src, /nvkelso\/natural-earth-vector/); assert.match(src, /tools\/build-kuwait-map\.sh/);
  assert.match(K.GEO_ATTR, /© OpenStreetMap \(ODbL\)/); assert.match(K.GEO_ATTR, /Natural Earth/);
  assert.ok(fs.existsSync(path.join(ROOT, "tools/build-kuwait-map.sh")));
});

const G = K.topoDecode(JSON.parse(rd(GEO_FILE)));
const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const inGeom = (p, g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates).some(pl => inRing(p, pl[0]) && !pl.slice(1).some(h => inRing(p, h)));
const at = ([la, lo]) => { const f = G.land.features.find(f => inGeom([lo, la], f.geometry)); return f ? f.properties.k : null; };

test("فكّ TopoJSON: المحافظات الست والجوار والطبقات، والحلقات مغلقة داخل نطاق الكويت", () => {
  const ks = G.land.features.map(f => f.properties.k).sort();
  assert.deepEqual(ks, ["IQ", "IR", "KW-AH", "KW-FA", "KW-HA", "KW-JA", "KW-KU", "KW-MU", "SA"]);
  assert.deepEqual(Object.keys(K.GOV_ISO).sort(), ks.filter(k => k.startsWith("KW-")));
  for (const k of ["areas", "urban", "roads"]) assert.ok(G[k] && G[k].features.length >= 1, k);
  for (const f of G.land.features) for (const pl of (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates)) for (const r of pl) {
    assert.ok(r.length >= 4); assert.deepEqual(r[0], r[r.length - 1], "حلقة غير مغلقة في " + f.properties.k);
    for (const [x, y] of r) assert.ok(x >= 45.39 && x <= 49.91 && y >= 27.59 && y <= 31.01, "خارج النطاق"); }
});

test("إحداثيات إنجاز تطابق الخريطة: كل محافظة داخل حدودها، وكل منطقة على يابسة الكويت", () => {
  for (const [g, p] of Object.entries(K.GOV_XY)) assert.equal(K.GOV_ISO[at(p)], g, g);
  for (const [a, p] of Object.entries(K.AREA_XY)) assert.ok(K.GOV_ISO[at(p)], a + " ليست على يابسة الكويت");
  assert.equal(at([29.25, 48.6]), null, "الخليج ليس يابسة"); assert.equal(at([28.2, 47.0]), "SA"); assert.equal(at([30.6, 47.0]), "IQ");
});

test("البحث المحلي: توحيد الحروف، البادئ أولًا، والوصف، وحد النتائج", () => {
  const items = [{ t:"مسجد الإمام أحمد", s:"السالمية، حولي" }, { t:"مسجد العثمان", s:"حولي" }, { t:"أحمد الفارسي", s:"الفحيحيل" }, ...K.areaList().map(a => ({ t:a.n, s:"منطقة", p:a.p }))];
  assert.equal(K.norm("  الإِمَام  أحمدَ "), "الامام احمد"); assert.equal(K.norm("أبو حليفة"), K.norm("ابو حليفه"));
  assert.deepEqual(K.searchItems(items, "احمد", 8).slice(0, 2).map(x => x.t), ["أحمد الفارسي", "الأحمدي"].sort((a, b) => a.localeCompare(b, "ar")));
  assert.ok(K.searchItems(items, "احمد", 8).some(x => x.t === "مسجد الإمام أحمد"));
  assert.ok(K.searchItems(items, "حولي", 20).some(x => x.t === "مسجد العثمان"), "يطابق الوصف");
  assert.equal(K.searchItems(items, "ا", 5).length, 5); assert.deepEqual(K.searchItems(items, "  ", 8), []); assert.deepEqual(K.searchItems(items, "zzz", 8), []);
  const al = K.areaList(); assert.equal(new Set(al.map(a => a.p.join(","))).size, al.length, "أسماء بديلة مكررة");
});

test("النظام والبوابة يرسمان من القاعدة المشتركة، والأنماط من متغيرات التصميم للوضعين", () => {
  const a44 = rd("src/modules/add44.js"), pc = rd("portal-cal.js"), css = rd("brand/kwmap.css"), cal = rd("brand/cal-core.js");
  for (const [n, s] of [["add44.js", a44], ["portal-cal.js", pc]]) { assert.match(s, /KWMAP\.loadMap\(/, n); assert.match(s, /KWMAP\.base\(/, n); assert.match(s, /KWMAP\.search\(/, n); }
  assert.match(pc, /KWMAP\.base\(C\.map, \{ t: _t \}\)/, "البوابة تترجم نصوص الخريطة");
  assert.match(cal, /fetch\(GEO_URL, \{ integrity:GEO_SRI \}\)/); assert.match(cal, /interactive:false/);
  assert.ok(!/:root/.test(css), "لا متغيرات على :root خارج tokens.css");
  for (const v of ["--bg", "--ink", "--line", "--gold", "--card"]) assert.ok(css.includes("var(" + v), "متغير " + v);
  assert.ok(!/data-theme|prefers-color-scheme/.test(css), "الوضع الداكن يأتي من المتغيرات لا من قواعد خاصة");
  assert.ok(!/leaflet-tile/.test(rd("portal-cal.css")), "بقايا أنماط البلاطات");
});

test("نصوص الخريطة مترجمة في كل لغات البوابة", () => {
  assert.ok(K.MAP_TX.length >= 10);
  for (const f of ls("portal-i18n", /\.json$/)) { const d = JSON.parse(rd(f)); for (const k of K.MAP_TX) assert.ok(d[k] && d[k].trim(), `${f}: ${k}`); }
});
