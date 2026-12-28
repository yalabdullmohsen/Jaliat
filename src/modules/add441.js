/* Export the already-rendered, filtered khatib table locally. A genuine PDF
   avoids the delayed native printing path that standalone iOS can ignore. */
const KH_PDF_WIDTHS=[44,151,94,111,151,94,111,131,168,103,113,153];
const KH_PDF_HEADERS=["م","الأساسي","هاتف الأساسي","مدني الأساسي","الاحتياط","هاتف الاحتياط","مدني الاحتياط","الجالية","المسجد","المحافظة","المنطقة","ملاحظات"];
/*KH-PDF-PURE*/
function khPdfWrap(text,max,measure){
 const out=[];let line="";
 for(const word of String(text||"").replace(/\s+/g," ").trim().split(" ").filter(Boolean)){
   if(line&&measure(line+" "+word)<=max){line+=" "+word;continue;}
   if(line){out.push(line);line="";}
   if(measure(word)<=max){line=word;continue;}
   for(const x of word){if(line&&measure(line+x)>max){out.push(line);line="";}line+=x;}
 }
 if(line)out.push(line);
 return out.length?out:[""];
}
function khPdfPages(matrix,capacity){
 const out=[];let pg=[], rem=capacity;
 for(const row of matrix){
   const tall=Math.max(1,...row.map(x=>x.length));
   if(rem<tall&&tall<=capacity&&pg.length){out.push(pg);pg=[];rem=capacity;}
   for(let i=0;i<tall;){
     if(!rem){out.push(pg);pg=[];rem=capacity;}
     const n=Math.min(tall-i,rem);
     pg.push({cells:row.map(x=>x.slice(i,i+n)),n,continued:i>0});
     rem-=n;i+=n;
   }
 }
 if(pg.length)out.push(pg);return out;
}
/*/KH-PDF-PURE*/
let khPdfJob=null;
function khPdfAlive(x){return khPdfJob===x&&aprScope()===x.scope&&!!S.me&&x.box?.isConnected&&$("#drawer").hidden===false;}
function khPdfDispose(x){
 if(!x)return;
 if(x.url)URL.revokeObjectURL(x.url);
 x.watch?.disconnect(); x.file=null;
 if(khPdfJob===x)khPdfJob=null;
}
function khPdfTable(){
 const src=$("#kh-sheet");
 if(!src)return null;
 const all=[...src.querySelectorAll(".kh-t tbody > tr")].map(row=>{
   const compact=[...row.querySelectorAll("[data-kh-pdf]")];
   if(compact.length===12)return compact.sort((a,b)=>Number(a.dataset.khPdf)-Number(b.dataset.khPdf)).map(c=>c.textContent.trim());
   return [...row.cells].filter(c=>!c.classList.contains("kh-bc")).slice(0,12).map(c=>c.textContent.trim());
 }).filter(r=>r.length===12);
 return {rows:all,title:src.querySelector(".kt-title")?.textContent.trim()||"جدول خطباء الجاليات",sub:src.querySelector(".kt-sub")?.textContent.trim()||""};
}
async function khPdfBuild(x,snapshot){
 if(!window.jspdf?.jsPDF)await loadScript("vendor/jspdf@2.5.1/jspdf.umd.min.js",true);
 if(!khPdfAlive(x))return null;
 if(!window.jspdf?.jsPDF)throw Error("PDF generator missing");
 const c=document.createElement("canvas"), w=1488, h=1052;
 c.width=w;c.height=h;const g=c.getContext("2d");
 if(!g)throw Error("PDF canvas missing");
 const widths=KH_PDF_WIDTHS, horizontal=Math.round((w-widths.reduce((a,b)=>a+b,0))/2);
 const head=122, body=174, line=27, date=fmt(TODAY), cap=29;
 g.font="20px Arial, Tahoma, sans-serif";
 const matrix=snapshot.rows.map(r=>r.map((v,i)=>khPdfWrap(v,widths[i]-14,t=>g.measureText(t).width)));
 const pages=khPdfPages(matrix,cap);
 const pdf=new window.jspdf.jsPDF({orientation:"landscape",unit:"mm",format:"a4",compress:true});
 let preview="";
 for(const [pi,page] of pages.entries()){
   if(!khPdfAlive(x))return null;
   g.fillStyle="#fff";g.fillRect(0,0,w,h);
   g.direction="rtl";g.textAlign="center";g.textBaseline="middle";
   g.fillStyle="#163b2d";g.font="bold 35px Arial, Tahoma, sans-serif";g.fillText(snapshot.title,w/2,38,w-40);
   g.fillStyle="#3a4e46";g.font="21px Arial, Tahoma, sans-serif";g.fillText(snapshot.sub,w/2,76,w-55);
   g.font="17px Arial, Tahoma, sans-serif";g.fillText(date+" · "+arCount(snapshot.rows.length,"سجل"),w/2,105);
   let right=w-horizontal;
   for(let i=0;i<widths.length;i++){
     const col=widths[i];right-=col;g.fillStyle="#235741";g.fillRect(right,head,col,body-head);
     g.strokeStyle="#d9e3dd";g.strokeRect(right,head,col,body-head);
     g.fillStyle="#fff";g.font="bold 17px Arial, Tahoma, sans-serif";g.fillText(KH_PDF_HEADERS[i],right+col/2,(head+body)/2,col-8);
   }
   let y=body;
   // 6px margins are accounted for separately below; cap keeps all lines inside A4.
   for(const [i,r] of page.entries()){
     const rowH=r.n*line;right=w-horizontal;
     for(let j=0;j<widths.length;j++){
       const col=widths[j];right-=col;g.fillStyle=i%2?"#f5f8f6":"#fff";g.fillRect(right,y,col,rowH);
       g.strokeStyle="#d3ded7";g.strokeRect(right,y,col,rowH);g.fillStyle="#152a21";
       g.font="20px Arial, Tahoma, sans-serif";g.direction=[0,2,3,5,6].includes(j)?"ltr":"rtl";
       for(const [k,v] of r.cells[j].entries())g.fillText(v,right+col/2,y+(k+.5)*line,col-12);
     }
     y+=rowH;
   }
   g.direction="rtl";g.fillStyle="#3a4e46";g.font="18px Arial, Tahoma, sans-serif";
   g.fillText("صفحة "+(pi+1)+" من "+pages.length,w/2,h-30);
   const data=c.toDataURL("image/jpeg",.9);
   if(!preview)preview=data;
   if(pi)pdf.addPage("a4","landscape");
   pdf.addImage(data,"JPEG",5,5,287,200);
   await new Promise(resolve=>setTimeout(resolve,0));
 }
 c.width=c.height=1;
 if(!khPdfAlive(x))return null;
 const blob=pdf.output("blob");
 if(!blob?.size)throw Error("empty PDF");
 return {file:new File([blob],`Injaz-Khatibs-${TODAY}.pdf`,{type:"application/pdf"}),preview,pages:pages.length};
}
async function khOpenTablePdf(){
 if(khPdfJob&&khPdfAlive(khPdfJob))return;
 const snapshot=khPdfTable();
 if(!snapshot?.rows.length||!S.me)return toast("ما فيه بيانات لطباعتها حسب التصفية الحالية.");
 const x={scope:aprScope(),url:null};khPdfDispose(khPdfJob);khPdfJob=x;
 openDrawer("ملف جدول الخطباء",
  '<div id="kh-pdf-box"><p id="kh-pdf-status" role="status">جارٍ تجهيز ملف PDF…</p><div id="kh-pdf-preview"></div></div>',
  '<button type="button" class="btn btn-ghost" data-close>إغلاق</button>');
 x.box=$("#kh-pdf-box");
 if(!x.box){khPdfDispose(x);return;}
 const drawer=$("#drawer");
 x.watch=new MutationObserver(()=>{if(!khPdfAlive(x))khPdfDispose(x);});
 x.watch.observe(drawer,{attributes:true,attributeFilter:["hidden"],childList:true,subtree:true});
 try{
   const out=await khPdfBuild(x,snapshot);
   if(!out||!khPdfAlive(x)){khPdfDispose(x);return;}
   x.file=out.file;x.url=URL.createObjectURL(x.file);
   const status=$("#kh-pdf-status");status.textContent=`الملف جاهز · ${arCount(snapshot.rows.length,"سجل")} · ${arCount(out.pages,"صفحة")}. استخدم فتح الملف أو تنزيله.`;
   const toolbar=document.createElement("div");toolbar.className="toolbar";
   const link=(label,download)=>{
     const a=document.createElement("a");a.className=download?"btn btn-primary":"btn";
     a.textContent=label;a.href=x.url;
     if(download)a.download=x.file.name;else{a.target="_blank";a.rel="noopener";}
     a.addEventListener("click",ev=>{if(!khPdfAlive(x))ev.preventDefault();});
     toolbar.appendChild(a);
   };
   link("فتح PDF",false);link("تنزيل PDF",true);
   let shareable=false;
   try{shareable=!!navigator.share&&!!navigator.canShare?.({files:[x.file]});}catch(e){logErr("kh-pdf:share-support",e);}
   if(shareable){
     status.textContent+=' على الآيفون، استخدم «مشاركة / طباعة» للحفظ في الملفات أو للطباعة.';
     const b=document.createElement("button");b.type="button";b.className="btn";b.textContent="مشاركة / طباعة";
     b.addEventListener("click",async()=>{if(!khPdfAlive(x))return;try{await navigator.share({files:[x.file]});}catch(e){if(e?.name!=="AbortError"){logErr("kh-pdf:share",e);toast("تعذّرت المشاركة، استخدم «تنزيل PDF».");}}});
     toolbar.appendChild(b);
   }
   const preview=$("#kh-pdf-preview");preview.appendChild(toolbar);
   const pic=document.createElement("img");pic.className="kh-file-preview";pic.alt="معاينة الصفحة الأولى من جدول الخطباء";pic.src=out.preview;
   preview.appendChild(pic);
 }catch(e){
   if(khPdfAlive(x))$("#kh-pdf-status").textContent="تعذّر تجهيز ملف PDF. أغلق النافذة وجرّب مرة ثانية بعد التأكد من الاتصال.";
   logErr("kh-pdf:export",e);khPdfDispose(x);
 }
}
