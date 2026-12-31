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
 assert.deepEqual([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]),[canonical,english,...deptPaths.map(p=>canonical+p+"/"),...deptPaths.map(p=>english+p+"/")]);
 assert.match(sitemap,/xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
 assert.match(read("robots.txt"),/^Sitemap: https:\/\/injazkwt\.com\/sitemap\.xml$/m);
 assert.ok(about.includes('rel="canonical" href="'+canonical+'"'));
 assert.ok(about.includes('property="og:url" content="'+canonical+'"'));
 assert.match(about,/<h1>منظومة إنجاز الجاليات<\/h1>/);
 assert.match(about,/<a class="access-card" href="\/portal\.html"><strong>دخول المنسقين<\/strong>/);
 assert.match(en,/<html lang="en-KW" dir="ltr">/);
 assert.match(about,/<html lang="ar-KW" dir="rtl">/);
 assert.match(about,/href="\/about\/en\/" lang="en"/);
 assert.match(en,/href="\/about\/" lang="ar"/);
 assert.match(en,/<a class="access-card" href="\/portal\.html"><strong>Coordinator sign-in<\/strong>/);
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
 assert.match(about,/<p class="eyebrow">إدارة العلاقات الخارجية · وزارة الشؤون الإسلامية<\/p>/);
 assert.match(en,/<p class="eyebrow">External Relations Department · Ministry of Islamic Affairs<\/p>/);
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
  assert.ok(read("about/en/index.html").includes('href="/about/en/'+d+'/"'));
  assert.match(p,/href="\/portal\.html">فتح بوابة المنسقين/);
  const ld=schema(p);assert.equal(ld.url,canonical+d+"/");
  assert.equal(ld.breadcrumb["@type"],"BreadcrumbList");
  assert.deepEqual(ld.breadcrumb.itemListElement.map(x=>x.item),[canonical,canonical+d+"/"]);
  assert.doesNotMatch(htmlWithoutSchema(p),/<script|<form|iframe|noindex|supabase/i);
 }
});

test("تتطابق روابط اللغة بين صفحتي كل قسم دون تغيير عنوانهما الأساسي",()=>{
 const enHome=read("about/en/index.html"), sitemap=read("about/sitemap.xml");
 for(const dept of deptPaths){
  const arPath="/about/"+dept+"/", enPath="/about/en/"+dept+"/", host="https://injazkwt.com";
  const ar=read(arPath.slice(1)+"index.html"), en=read(enPath.slice(1)+"index.html");
  assert.ok(enHome.includes('href="'+enPath+'"'));
  for(const [html,path,lang,other] of [[ar,arPath,"ar-KW",enPath],[en,enPath,"en-KW",arPath]]){
   assert.ok(html.includes('rel="canonical" href="'+host+path+'"'));
   assert.ok(html.includes('property="og:url" content="'+host+path+'"'));
   assert.ok(html.includes('href="'+other+'" lang='));
   assert.ok(sitemap.includes("<loc>"+host+path+"</loc>"));
   for(const [locale,alt] of [["ar-KW",arPath],["en-KW",enPath],["x-default",arPath]]){
    assert.ok(html.includes('rel="alternate" hreflang="'+locale+'" href="'+host+alt+'"'));
   }
   const ld=schema(html); assert.equal(ld.url,host+path); assert.equal(ld.inLanguage,lang);
   assert.doesNotMatch(htmlWithoutSchema(html),/<script|<form|iframe|noindex|supabase/i);
  }
  assert.deepEqual(schema(en).breadcrumb.itemListElement.map(x=>x.item),[english,host+enPath]);
  assert.match(en,/<html lang="en-KW" dir="ltr">/);
  assert.ok(en.includes('href="/portal.html">Open the coordinators portal'));
  for(const other of deptPaths.filter(x=>x!==dept))assert.ok(en.includes('href="/about/en/'+other+'/"'));
 }
});

test("هوية إنجاز ثنائية اللغة وزر الدخول ينتقل مباشرة للبوابة",()=>{
 const ar=read("about/index.html"),en=read("about/en/index.html");
 for(const html of [ar,en]){
  const entity=schema(html).mainEntity;
  assert.equal(entity["@id"],canonical+"#injaz-jaliyat");
  assert.equal(entity["@type"],"WebApplication");
  assert.deepEqual([...html.matchAll(/<a class="access-card" href="([^"]+)"/g)].map(x=>x[1]),["/","/portal.html"]);
  assert.ok(html.indexOf('class="access-grid"')<html.indexOf('aria-labelledby="departments"'));
 }
 assert.match(ar,/إنجاز الكويت/);
 assert.match(en,/INJAZ Kuwait youth training/);
 assert.match(read("about/site.css"),/\.access-hub \.access-card\{[^\n]*min-height:70px/);
});

test("صفحتا رجال مستقلتان في البحث، وتظل بوابة الدخول المشتركة خاصة (أمر يوسف 29/12/2026)",()=>{
 for(const [prefix,lang,dir,title] of [["","ar-KW","rtl","إنجاز الجاليات رجال"],["en/","en-KW","ltr","Injaz Jaliyat – Men"]]){
  const path="about/"+prefix+"jaliyat-men/",h=read(path+"index.html");
  assert.ok(h.includes('<html lang="'+lang+'" dir="'+dir+'">'));
  assert.ok(h.includes("<h1>"+title+"</h1>"));
  assert.doesNotMatch(h,/http-equiv="refresh"|noindex/i);
  assert.ok(h.includes('href="/portal.html"'));
  assert.ok(read("about/"+prefix+"index.html").includes('href="/'+path+'"'));
  assert.match(h,lang==="ar-KW"?/دون عرض أي بيانات داخلية للقسم/:/Department records are not visible here/);
  assert.match(h,lang==="ar-KW"?/رقم الطلب واسم المسجد واسم المحاضر، عند توفرها، على تحديد الطلب/:/request number, mosque name and lecturer name, when available, help you identify it/);
  assert.doesNotMatch(h,/وابحث برقم الطلب|search by request number/i);
  for(const d of deptPaths.filter(x=>x!=="jaliyat-men")){
   assert.ok(h.includes('href="/about/'+prefix+d+'/"'));
   assert.ok(read("about/"+prefix+d+"/index.html").includes('href="/'+path+'"'));
  }
 }
 assert.doesNotMatch(read("about/sitemap.xml"),/portal\.html|auth\.html|sermon\.html|verify\.html/);
});

test("صور المشاركة العامة تحمل نصًا بديلاً بلغة الصفحة",()=>{
 for(const prefix of ["","en/"]){
  const expected=prefix?"Injaz Jaliyat icon":"أيقونة منظومة إنجاز";
  for(const dept of ["",...deptPaths.map(d=>d+"/")]){
   const path="about/"+prefix+dept+"index.html",html=read(path);
   assert.ok(html.includes('<meta property="og:image" content="https://injazkwt.com/icon-v2-512.png">'),path);
   assert.deepEqual([...html.matchAll(/<meta property="og:image:alt" content="([^"]+)">/g)].map(m=>m[1]),[expected],path);
  }
 }
});

test("تتشارك الصفحات العامة إصدار التنسيق وتبقى بؤرة لوحة المفاتيح واضحة",()=>{
 const pages=["",...deptPaths.map(p=>p+"/")];
 const version='/about/site.css?v=public-access-3';
 for (const prefix of ["","en/"]) for (const page of pages){
  const path="about/"+prefix+page+"index.html",h=read(path);
  assert.deepEqual([...h.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m=>m[1]),[version],path);
 }
 const css=read("about/site.css");
 const light=css.match(/^a:focus-visible\{outline:3px solid (#[a-f0-9]{6});outline-offset:4px\}/mi);
 const dark=css.match(/^\.hero a:focus-visible\{outline-color:(#[a-f0-9]{6})\}/mi);
 assert.ok(light&&dark);
 const luminance=hex=>[.2126,.7152,.0722].reduce((sum,w,i)=>{
  const v=parseInt(hex.slice(1+i*2,3+i*2),16)/255;
  return sum+w*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 },0);
 const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
 for (const bg of ["#fff","#f6f5f0"]) assert.ok(contrast(light[1],bg==="#fff"?"#ffffff":bg)>=3,bg);
 for (const bg of ["#1e3a31","#18372b","#25483a"]) assert.ok(contrast(dark[1],bg)>=3,bg);
});
