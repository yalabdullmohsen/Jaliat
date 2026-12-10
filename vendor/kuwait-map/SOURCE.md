# خريطة الكويت المحلية (v264، 10/12/2026)

قرار المالك 10/12/2026: خريطة الكويت تُستضاف داخل إنجاز، بلا أي خادم خرائط خارجي وبلا صور بلاطات.
الملف `kuwait.topo.json` متجهي (TopoJSON مكمَّم)، يُرسم في المتصفح بـ Leaflet المحلية عبر `KWMAP.base` في `brand/cal-core.js`، وألوانه من `brand/kwmap.css`.

## المصادر والتراخيص

| الطبقة | المحتوى | المصدر | الترخيص |
|---|---|---|---|
| `land` (KW-*) | المحافظات الست (والساحل والجزر) | geoBoundaries gbOpen `KWT/ADM1` (أصلها OpenStreetMap) | ODbL 1.0، مع النسب |
| `land` (SA) | حدود السعودية ضمن النطاق | geoBoundaries gbOpen `SAU/ADM0` (أصلها OpenStreetMap) | ODbL 1.0، مع النسب |
| `land` (IQ, IR) | العراق وإيران ضمن النطاق | Natural Earth 1:10m `admin_0_countries` | ملك عام |
| `areas` | حدود المناطق الداخلية (خطوط فقط، بلا أسماء) | geoBoundaries gbOpen `KWT/ADM2` (أصلها OpenStreetMap) | ODbL 1.0، مع النسب |
| `urban` | الكتلة العمرانية | Natural Earth 1:10m `urban_areas` | ملك عام |
| `roads` | الطرق الرئيسية (تقريبية، مقياس صغير) | Natural Earth 1:10m `roads` | ملك عام |

- geoBoundaries: مستودع GitHub `wmgeolab/geoBoundaries`، الفرع main عند `8ce2700661a28ee944350e2b329bbabb58d2ff83`، المسار `releaseData/gbOpen/<ISO>/<ADM>/geoBoundaries-<ISO>-<ADM>.geojson`.
- Natural Earth: مستودع GitHub `nvkelso/natural-earth-vector` عند `ca96624a56bd078437bca8184e78163e5039ad19` (الإصدار 5.2.0-pre)، المجلد `geojson/`.
- نص النسب الظاهر على الخريطة: «بيانات الخريطة: © OpenStreetMap (ODbL) · geoBoundaries · Natural Earth». نص التراخيص الكامل في `LICENSE` بجانب هذا الملف.
- الملف الناتج قاعدة بيانات مشتقة من OpenStreetMap، فهو نفسه متاح بترخيص ODbL 1.0.
- أسماء المحافظات والمناطق العربية وإحداثياتها التقريبية من بيانات إنجاز نفسها (`GOV_XY` و`AREA_XY` في `brand/cal-core.js`)، لا من هذه المصادر.
- لم تُنزَّل أي صور خرائط من أي خادم، ولا يُتصل بأي خادم خرائط عند التشغيل.

## بصمات المدخلات (SHA-256)

| الملف | SHA-256 |
|---|---|
| geoBoundaries-KWT-ADM1.geojson | `82a7335b62c7eac5db5ac19d8f7d1cff77dca114bcc71aec93b9febb92267aa2` |
| geoBoundaries-KWT-ADM2.geojson | `407be520dfd756ec4d281b92ca4ca9f11ae43ff1bc22babe0037ed5491595f76` |
| geoBoundaries-SAU-ADM0.geojson | `665890080c978f7acdf4b10b814436cc305a5c37d5c7ad406856714a9a3843c5` |
| ne_10m_admin_0_countries.geojson | `239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255` |
| ne_10m_urban_areas.geojson | `5136ffd816a9b28c0f295e6797b4c03eaa421be80d78b90f542db4a932dd4497` |
| ne_10m_roads.geojson | `66a0c7b438e92fd124822cc5921cfa11042f48c294ade5e0f03f2c6640fd0248` |

## إعادة البناء

`tools/build-kuwait-map.sh <مجلد geoBoundaries> <مجلد geojson من Natural Earth> <مسار mapshaper>` (mapshaper 0.8.21 من npm). ملفات geoBoundaries تُسمّى في المجلد `ADM1.geojson` و`ADM2.geojson` و`SAU-ADM0.geojson`.
المعالجة: قصّ على النطاق 45.4,27.6 إلى 49.9,31.0، توحيد اليابسة في طوبولوجيا واحدة (حدود الكويت الدقيقة مقدَّمة وسدّ الفجوات مع الجوار)، تبسيط بفاصل 20 مترًا، تكميم الإحداثيات.
بعد أي إعادة بناء: حدّث `GEO_SRI` في `brand/cal-core.js` والبصمة في `vendor/MANIFEST.md` (يفرضهما `tools/tests/local-map.test.js`).

## الحجم

`kuwait.topo.json`: 132,976 بايت، و42,251 بايت مضغوطًا gzip (الهدف أقل من 300 ك.ب).
