const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=(p)=>fs.readFileSync(p,"utf8");
const canonical="https://injazkwt.com/about/";
test("خريطة إنجاز تحصر الفهرسة في الصفحة التعريفية العامة",()=>{
 const sitemap=read("about/sitemap.xml"),about=read("about/index.html");
 assert.deepEqual([...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),[canonical+"sitemap.xml"]);
 assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),[canonical]);
 assert.match(sitemap,/xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
 assert.match(read("robots.txt"),/^Sitemap: https:\/\/injazkwt\.com\/sitemap\.xml$/m);
 assert.ok(about.includes('rel="canonical" href="'+canonical+'"'));
 assert.ok(about.includes('property="og:url" content="'+canonical+'"'));
 assert.match(about,/<h1>منظومة إنجاز الكويت<\/h1>/);
 assert.match(about,/href="\/bawaba\/">دخول بوابة المنسقين<\/a>/);
 assert.doesNotMatch(about,/<script|<form|<iframe|noindex|supabase/i);
});
test("صفحات الدخول والعمل والتسجيلات لا تُعرض في نتائج البحث",()=>{
 for(const p of ["src/base/index.html","index.html","auth.html","bawaba/index.html","portal.html","sermon.html","verify.html","ai-check.html","components.html"]){
  assert.match(read(p).split("</head>")[0],/<meta name="robots" content="noindex(?:,nofollow)?"/i,p);
 }
});
