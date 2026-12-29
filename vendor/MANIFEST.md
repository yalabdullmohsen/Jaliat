# المكتبات المستضافة محليًا (v256، 10/12/2026)

قرار المالك 10/12/2026 2:40 ص: المكتبات الخمس التي كانت تُحمَّل من cdnjs (ومعها Leaflet للخريطة، وكانت سادستها من cdnjs في brand/cal-core.js) تُستضاف هنا بإصداراتها نفسها، من سجل npm الرسمي (`npm pack`)، وتطابق بصمة كل حزمة `dist.integrity` في السجل. الملفات منسوخة كما هي دون تعديل. البصمة SHA-384 هي قيمة `integrity` المستخدمة في `src/modules/add11.js` (SRI_MAP)، ويتحقق منها `tools/tests/vendor.test.js`.

لا تُعدَّل الملفات؛ الترقية = مجلد جديد بإصدار جديد وبصمة جديدة.

| المكتبة | الإصدار | المصدر (npm) | بصمة الحزمة في السجل | الترخيص | الملف | SHA-384 |
|---|---|---|---|---|---|---|
| xlsx | 0.18.5 | `xlsx@0.18.5` | `sha512-dmg3LCjBPHZnQp5/F/+nnTa+miPJxUXB6vtk42YjBBKayDNagxGEeIdWApkYPOf3Z3pm3k62Knjzp7lMeTEtFQ==` | Apache-2.0 | `xlsx@0.18.5/xlsx.full.min.js` | `sha384-vtjasyidUo0kW94K5MXDXntzOJpQgBKXmE7e2Ga4LG0skTTLeBi97eFAXsqewJjw` |
| jspdf | 2.5.1 | `jspdf@2.5.1` | `sha512-hXObxz7ZqoyhxET78+XR34Xu2qFGrJJ2I2bE5w4SM8eFaFEkW2xcGRVUss360fYelwRSid/jT078kbNvmoW0QA==` | MIT | `jspdf@2.5.1/jspdf.umd.min.js` | `sha384-JcnsjUPPylna1s1fvi1u12X5qjY5OL56iySh75FdtrwhO/SWXgMjoVqcKyIIWOLk` |
| mammoth | 1.6.0 | `mammoth@1.6.0` | `sha512-jOwbj6BwJzxCf6jr2l1zmSemniIkLnchvELXnDJCANlJawhzyIKObIq48B8kWEPLgUUh57k7FtEO3DHFQMnjMg==` | BSD-2-Clause | `mammoth@1.6.0/mammoth.browser.min.js` | `sha384-nFoSjZIoH3CCp8W639jJyQkuPHinJ2NHe7on1xvlUA7SuGfJAfvMldrsoAVm6ECz` |
| pdf.js | 3.11.174 | `pdfjs-dist@3.11.174` | `sha512-TdTZPf1trZ8/UFu5Cx/GXB7GZM30LT+wWUNfsi6Bq8ePLnb+woNKtDymI2mxZYBpMbonNFqKmiz684DIfnd8dA==` | Apache-2.0 | `pdfjs-dist@3.11.174/pdf.min.js` | `sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e` |
| pdf.js (العامل) | 3.11.174 | `pdfjs-dist@3.11.174` | `(نفس الحزمة)` | Apache-2.0 | `pdfjs-dist@3.11.174/pdf.worker.min.js` | `sha384-SnzOobpRMLXZ52iJvZm/C0fYw0OQemTXzTjIsdsfMcrCtCEe9qgzxTd3RSklO5x2` |
| qrcode-generator | 1.4.4 | `qrcode-generator@1.4.4` | `sha512-HM7yY8O2ilqhmULxGMpcHSF1EhJJ9yBj8gvDEuZ6M+KGJ0YY2hKpnXvRD+hZPLrDVck3ExIGhmPtSdcjC+guuw==` | MIT | `qrcode-generator@1.4.4/qrcode.js` | `sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k` |
| html2canvas-pro | 1.5.8 | `html2canvas-pro@1.5.8` | `sha512-bVGAU7IvhBwBlRAmX6QhekX8lsaxmYoF6zIwf/HNlHscjx+KN8jw/U4PQRYqeEVm9+m13hcS1l5ChJB9/e29Lw==` | MIT | `html2canvas-pro@1.5.8/html2canvas-pro.min.js` | `sha384-QbVSYhU9faw2C7l92rI0Dmke8Yod6KaOixC1kkbO/dGnMDKtbWhwcxSSOkmHXWom` |
| xlsx-js-style | 1.2.0 | `xlsx-js-style@1.2.0` | `sha512-DDT4FXFSWfT4DXMSok/m3TvmP1gvO3dn0Eu/c+eXHW5Kzmp7IczNkxg/iEPnImbG9X0Vb8QhROda5eatSR/97Q==` | Apache-2.0 | `xlsx-js-style@1.2.0/xlsx.bundle.js` | `sha384-OUW9euuUyxyHcAhTqbhI+Iyb8LMssXt/cpz0yXhs9UWG2/R/uaWdakx/4cfww7Vb` |
| Leaflet | 1.9.4 | `leaflet@1.9.4` | `sha512-nxS1ynzJOmOlHp+iL3FyWqK89GtNL8U8rvlMOsQdTTssxZwCXh8N2NB3GDQOL+YR3XnWyZAxwQixURb+FA74PA==` | BSD-2-Clause | `leaflet@1.9.4/leaflet.js` | `sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH` |
| Leaflet (الأنماط) | 1.9.4 | `leaflet@1.9.4` | `(نفس الحزمة)` | BSD-2-Clause | `leaflet@1.9.4/leaflet.css` | `sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H` |

## ملاحظات

- كل مجلد يحوي ملف الترخيص الأصلي من الحزمة (`LICENSE`). حزمة qrcode-generator لا تشحن ملف ترخيص مستقلًا؛ ترخيصها MIT مذكور في رأس `qrcode.js` نفسه، و`LICENSE` هنا نسخة حرفية من ذلك الرأس.
- qrcode-generator: كان يُحمَّل `qrcode.min.js` من cdnjs؛ حزمة npm تشحن `qrcode.js` غير المضغوط (نفس الإصدار ونفس الواجهة `qrcode()`).
- xlsx: إصدار npm الرسمي 0.18.5 (آخر إصدار في سجل npm)، وهو نفس الإصدار الذي كان يُحمَّل من cdnjs. حزمة xlsx-js-style@1.2.0 (للتصدير المنسّق) مستضافة محليًا من v815 بالبصمة نفسها (كان تصدير إكسل وملف التصريح يتوقفان لو حُجب jsdelivr).
- عامل pdf.js يُحمَّل عبر `GlobalWorkerOptions.workerSrc` (لا يدعم المتصفح integrity للعمّال)؛ أصله المحلي نفسه وبصمته مسجلة هنا ويتحقق منها الاختبار.
- عامل الخدمة (sw.js) يخزّن أصول الموقع نفسه تلقائيًا (stale-while-revalidate)، والمسار يحمل الإصدار فلا يتقادم المحتوى.
- سطر `sourceMappingURL` في jspdf أُبقي كما هو (الملف غير معدّل)؛ ملف الخريطة غير مستضاف، ولا أثر له إلا في أدوات المطوّر.
- Leaflet: cdnjs كان يقدّم `leaflet.min.js` و`leaflet.min.css`؛ حزمة npm تشحن `dist/leaflet.js` (مضغوط أصلًا) و`dist/leaflet.css`، ومعها `images/` التي يشير إليها ملف الأنماط بمسار نسبي.

## بيانات خريطة الكويت (v264، 10/12/2026)

ليست مكتبة بل بيانات جغرافية متجهة مفتوحة (OpenStreetMap عبر geoBoundaries بترخيص ODbL، وNatural Earth ملك عام)، مبنية محليًا بـ `tools/build-kuwait-map.sh`. المصادر والبصمات وطريقة البناء في `kuwait-map/SOURCE.md`، والتراخيص في `kuwait-map/LICENSE`. تُجلب بـ `fetch` مع `integrity` (`GEO_SRI` في `brand/cal-core.js`).

| الملف | SHA-384 |
|---|---|
| `kuwait-map/kuwait.topo.json` | `sha384-WlBOZoW2wKLx9spXcTOR9kBSUtYhEwBLZP2f5izurGU4Wu95Eqg3f3xhF+0ywDDg` |

## web-llm 0.2.89 (v324، 12/12/2026): الذكاء الاصطناعي المحلي لمساعد إنجاز

قرار المالك 12/12/2026 2:41 ص: ذكاء اصطناعي يعمل داخل المتصفح (WebGPU) بلا إرسال بيانات. ملف المكتبة نفسه (`lib/index.js`) لا يُستضاف هنا: يُحمَّل من cdn.jsdelivr.net (نطاق معتمد) ببصمة SRI ثابتة `sha384-Ref84b4rj3w459Bs/OGwaU2/d/XWiolN9Bp7MM/4sEPtBCVvkEGEHGmJ5NbiNj/A` تطابق ملف الحزمة الرسمية، لأنه يضمّن wasm بترميز base64 يطابق شكليًا نمط مفاتيح AWS في فاحص الأسرار. هنا ملفات wasm للنماذج فقط: المكتبة من `@mlc-ai/web-llm@0.2.89` (npm، بصمة الحزمة `sha512-DfWwDED9Lrdh3IspBvDiJypGqQ4KVrjz1FYNQc9fqNOyetpk8QvWj75mld8aEaGGWfU1/83yNZw5vFI6599Fxg==`، ترخيص Apache-2.0)، وملفات wasm للنماذج من `mlc-ai/binary-mlc-llm-libs` (الإصدار `v0_2_87/base`) كما هي. أوزان النموذج نفسها (Qwen2.5، Apache-2.0) تُنزَّل من huggingface.co/mlc-ai عند التفعيل فقط.

| الملف | SHA-384 |
|---|---|
| `web-llm@0.2.89/libs/Qwen2-1.5B-Instruct-q4f16_1_cs1k-webgpu.wasm` | `sha384-LqpglGl7vUInmGS4OYNXTQAiqb9UGU2NrHr7CCy4vFqFiVPdk12p8FABkPSDvwRr` |
| `web-llm@0.2.89/libs/Qwen2-1.5B-Instruct-q4f32_1_cs1k-webgpu.wasm` | `sha384-whU7/Bx5xEJ47pa1lMHbrCuwAxv7ep2zRqezLY5gKxeITrOM/Zx7hA1sFLK140sy` |
| `web-llm@0.2.89/libs/Qwen2.5-3B-Instruct-q4f16_1_cs1k-webgpu.wasm` | `sha384-1/Mt5PIzT1kG9A/RFCxiTz1S/WFsGgupBoFfSiq/AQt6EOVyrkxLBbvthrlxZQUm` |

### Supabase JS لتشغيل إنجاز

`supabase-js@2.45.4/supabase.js` هو ملف `dist/umd/supabase.js` من حزمة npm الرسمية `@supabase/supabase-js@2.45.4`، مع الترخيص الأصلي. نفس النسخة ونفس بصمة الملف الذي كانت تستعمله صفحة الموظفين من CDN: `sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o`.
