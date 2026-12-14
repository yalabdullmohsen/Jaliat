// v342: صور معاينة الروابط (واتساب وغيره) 1200×630، والمحتوى كله في المربع الأوسط 630×630 لأن واتساب يقص الصورة مربعًا من الوسط.
// التشغيل: OGFONT=<مجلد ملفات noto-kufi-arabic woff2> node tools/og/make-og.js
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const fs = require("fs"), path = require("path"), R = path.resolve(__dirname, "../..");
const F = process.env.OGFONT, b64 = p => fs.readFileSync(p).toString("base64");
const font = w => `@font-face{font-family:K;font-weight:${w};src:url(data:font/woff2;base64,${b64(path.join(F, `noto-kufi-arabic-arabic-${w}-normal.woff2`))})}`;
const card = (icon, title, sub) => `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>${[400,600,800].map(font).join("")}
*{margin:0;box-sizing:border-box}html,body{width:1200px;height:630px;overflow:hidden}.w{position:fixed;inset:0;overflow:hidden;font-family:K;background:radial-gradient(ellipse at 50% 40%,#FFFBF2 0%,#F6EEDD 60%,#EFE4CC 100%);}
.bar{position:absolute;top:0;left:0;right:0;height:12px;background:linear-gradient(90deg,#C9A24A,#7E9A4E 30%,#2A7A4E 60%,#1A5A3C)}
.ring{position:absolute;border-radius:50%;border:2px solid rgba(201,162,74,.28)}
.c{position:absolute;left:285px;width:630px;top:0;height:630px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.ic{width:180px;height:180px;border-radius:44px;box-shadow:0 18px 40px rgba(20,70,45,.25);margin-bottom:30px}
h1{font-weight:800;font-size:88px;line-height:1.15;color:#1B5A3C}
.d{width:90px;height:4px;border-radius:2px;background:#C9A24A;margin:20px 0 22px}
p{font-weight:600;font-size:30px;color:#6B5330}</style></head><body><div class="w"><div class="bar"></div>
<div class="ring" style="width:520px;height:520px;left:-250px;top:60px"></div><div class="ring" style="width:380px;height:380px;left:-180px;top:130px"></div>
<div class="ring" style="width:520px;height:520px;right:-250px;top:60px"></div><div class="ring" style="width:380px;height:380px;right:-180px;top:130px"></div>
<div class="c"><img class="ic" src="data:image/png;base64,${b64(path.join(R, icon))}"><h1>${title}</h1><div class="d"></div><p>${sub}</p></div></div></body></html>`;
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [out, icon, title, sub] of [["brand/og-portal.jpg", "brand/bawaba-512.png", "بوابة إنجاز", "قسم الجاليات · وزارة الشؤون الإسلامية"],
                                         ["brand/og-injaz.jpg", "icon-v2-512.png", "إنجاز", "قسم الجاليات · وزارة الشؤون الإسلامية"]]) {
    await pg.setContent(card(icon, title, sub)); await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: path.join(R, out), type: "jpeg", quality: 88 }); }
  await b.close(); })();
