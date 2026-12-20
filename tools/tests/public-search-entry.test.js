const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const read=(p)=>fs.readFileSync(p,"utf8");
const htmlWithoutSchema=p=>p.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g,"");
const schema=p=>JSON.parse(p.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const canonical="https://injazkwt.com/about/", english=canonical+"en/";
const deptPaths=["jaliyat-men","jaliyat-women","introducing-islam"];
test("خريطة إنجاز تحصر الفهرسة في الصفحات التعريفية العامة",()=>{
 const sitemap=read("about/sitemap.xml"),about=read("about/index.html"),en=read("about/en/index.html");
 assert.deepEqual([...read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),[canonical+"sitemap.xml"]);
 assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),[canonical,english,...deptPaths.map(p=>canonical+p+"/")]);
 assert.match(sitemap,/xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
 assert.match(read("robots.txt"),/^Sitemap: https:\/\/injazkwt\.com\/sitemap\.xml$/m);
 assert.ok(about.includes('rel="canonical" href="'+canonical+'"'));
 assert.ok(about.includes('property="og:url" content="'+canonical+'"'));
 assert.match(about,/<h1>منظومة إنجاز الجاليات<\/h1>/);
 assert.match(about,/href="\/bawaba\/">دخول بوابة المنسقين<\/a>/);
 assert.match(en,/<html lang="en-KW" dir="ltr">/);
 assert.match(about,/<html lang="ar-KW" dir="rtl">/);
 assert.match(about,/href="\/about\/en\/" lang="en"/);
 assert.match(en,/href="\/about\/" lang="ar"/);
 assert.match(en,/href="\/bawaba\/">Open the coordinators portal<\/a>/);
 for (const [page,url] of [[about,canonical],[en,english]]){
  assert.ok(page.includes('rel="canonical" href="'+url+'"'));
  assert.ok(page.includes('property="og:url" content="'+url+'"'));
  const ld=schema(page);assert.equal(ld["@type"],"WebPage");assert.equal(ld.url,url);
  assert.doesNotMatch(htmlWithoutSchema(page),/<script|<form|<iframe|noindex|supabase/i);
  for(const [locale,alt] of [["ar-KW",canonical],["en-KW",english],["x-default",canonical]]){
   assert.ok(page.includes('rel="alternate" hreflang="'+locale+'" href="'+alt+'"'),locale);
  }
 }
 assert.match(about,/<meta name="google-site-verification" content=/);
 assert.match(about,/<title>إنجاز الجاليات \| إدارة العلاقات الخارجية – وزارة الشؤون الإسلامية<\/title>/);
 assert.match(about,/<p class="eyebrow">إدارة العلاقات الخارجية – وزارة الشؤون الإسلامية<\/p>/);
 assert.match(en,/<p class="eyebrow">External Relations Department – Ministry of Islamic Affairs<\/p>/);
});
test("صفحات الدخول والعمل والتسجيلات لا تُعرض في نتائج البحث",()=>{
 for(const p of ["src/base/index.html","index.html","auth.html","bawaba/index.html","portal.html","sermon.html","verify.html","ai-check.html","components.html"]){
  assert.match(read(p).split("</head>")[0],/<meta name="robots" content="noindex(?:,nofollow)?"/i,p);
 }
});

test("لكل قسم عنوان فريد ورابط عام، والبوابة المشتركة تظل خارج الخريطة",()=>{
 const labels=["إنجاز الجاليات رجال","إنجاز الجاليات نساء","إنجاز التعريف بالإسلام"];
 for(const [i,d] of deptPaths.entries()){
  const path="about/"+d+"/",p=read(path+"index.html");
  assert.ok(p.includes("<h1>"+labels[i]+"</h1>"));
  assert.ok(p.includes('rel="canonical" href="'+canonical+d+'/"'));
  assert.ok(read("about/index.html").includes('href="/'+path+'"'));
  assert.ok(read("about/en/index.html").includes('href="/'+path+'"'));
  assert.match(p,/href="\/bawaba\/">فتح بوابة المنسقين/);
  const ld=schema(p);assert.equal(ld.url,canonical+d+"/");
  assert.equal(ld.breadcrumb["@type"],"BreadcrumbList");
  assert.deepEqual(ld.breadcrumb.itemListElement.map(x=>x.item),[canonical,canonical+d+"/"]);
  assert.doesNotMatch(htmlWithoutSchema(p),/<script|<form|iframe|noindex|supabase/i);
 }
});
