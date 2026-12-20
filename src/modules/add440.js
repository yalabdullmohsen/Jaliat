/* ملف الجمعة المرجعي: حفظ نسخة مستقلة، ومضاهاة يدوية موثقة بعد توفر التفريغ. */
let SRF=null;
const srfScope=()=>String(S.me?.id||"")+"|"+jlSec();
const srfEl=(tag,text,cls)=>{const x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x;};
function srfBtn(label,fn,cls="btn"){const b=srfEl("button",label,cls);b.type="button";b.addEventListener("click",fn);return b;}
function srfField(parent,label,type,value,opts={}){
 const l=srfEl("label","","fld");l.append(srfEl("span",label));const x=srfEl(type==="textarea"?"textarea":"input","","f");if(type!=="textarea")x.type=type;
 if(value)x.value=value;for(const [k,v] of Object.entries(opts))x[k]=v;
 l.append(x);parent.append(l);return x;
}
function srfError(x){return x?.code==="42501"?"هذه العملية غير متاحة لصلاحيتك أو قسمك.":x?.code==="22023"?"راجع تاريخ الجمعة، وحجم المرفق، ومطابقة الاقتباسات حرفيًا.":"تعذّر تأكيد الإجراء. حاول مرة أخرى.";}
const srfValid=c=>SRF===c&&S.form===c.form&&srfScope()===c.scope&&c.host?.isConnected&&!$("#drawer")?.hidden;
function srfPre(parent,label,text){parent.append(srfEl("h4",label));const p=srfEl("pre",text,"note");p.style.whiteSpace="pre-wrap";p.style.overflowWrap="anywhere";parent.append(p);}
function srfNearest(){
 const d=dOf(TODAY);d.setDate(d.getDate()+(5-d.getDay()+7)%7);return isoOf(d);
}
async function srfOpen(rec){
 const fri=rec?.fri||srfNearest();
 const form={kind:"sermon-reference"}, ctx={scope:srfScope(),form,rec:rec?.id||null,fri};
 S.form=form;SRF=ctx;
 openDrawer(rec?"مرجع الخطبة والمقارنة اليدوية":"موضوع الجمعة وملف الخطبة",'<div id="srf-work" role="region" aria-label="مرجع الخطبة"></div>','<button type="button" class="btn btn-ghost" data-close>إغلاق</button>');
 ctx.host=$("#srf-work");
 if(!ctx.host)return;
 if(!rec){ const controls=srfEl("div","","toolbar"), date=srfField(controls,"تاريخ الجمعة","date",fri);
   controls.append(srfBtn("عرض مرجع الجمعة",()=>{if(date.value){ctx.fri=date.value;void srfLoad(ctx)}}));ctx.host.append(controls); }
 ctx.body=srfEl("div");ctx.host.append(ctx.body);await srfLoad(ctx);
}
async function srfLoad(c){
 if(!srfValid(c))return; const fri=c.fri,seq=(c.seq||0)+1;c.seq=seq;
 c.body.replaceChildren(srfEl("p","جارٍ تحميل مرجع الجمعة…","s"));
 try{
  const {data,error}=await sb.rpc("sermon_ref_get",{p_fri:fri,p_rec:c.rec});if(!srfValid(c)||seq!==c.seq)return;
  if(error||!data||data.dept!==jlSec()){c.body.replaceChildren(srfEl("p",srfError(error),"note"));return;}
  srfView(c,data);
 }catch(_){if(srfValid(c)&&seq===c.seq)c.body.replaceChildren(srfEl("p",srfError(),"note"));}
}
function srfView(c,d){
 const b=c.body, ref=d.ref;b.replaceChildren();
 b.append(srfEl("p","المقارنة قراءة بشرية للنص المفرّغ؛ ليست درجة أو حكمًا آليًا على الخطيب.","note"));
 if(ref){
   b.append(srfEl("b",ref.title),srfEl("p","نسخة مرجعية · "+fmtTime(ref.added_at),"s"));
   const de=srfEl("details");de.append(srfEl("summary","عرض النص المرجعي الكامل"));srfPre(de,"النص المعتمد للرجوع إليه",ref.body);b.append(de);
   if(ref.mime==="application/pdf")b.append(srfBtn("تنزيل نسخة PDF الخاصة",ev=>void srfDownload(c,ref.id,ev.currentTarget)));
 } else b.append(srfEl("p","لا يوجد مرجع محفوظ لهذه الجمعة.","note"));
 if(d.review){
   const q=d.review, t=srfEl("details");t.append(srfEl("summary","آخر ملاحظة مقارنة محفوظة"));
   if(q.ref_id!==ref?.id)t.append(srfEl("p","هذه الملاحظة مرتبطة بنسخة سابقة من المرجع.","note"));
   srfPre(t,q.title,q.ref_quote);srfPre(t,"الاقتباس من التسجيل",q.rec_quote);srfPre(t,"الملاحظة",q.note);b.append(t);
 }
 if(!c.rec&&d.can_write)srfEdit(c,b,ref);
 if(!c.rec||!ref)return;
 const sources=[["transcript","التفريغ الأصلي",d.transcript],["translation","الترجمة الموجودة",d.translation]].filter(x=>x[2]?.trim());
 if(!sources.length){b.append(srfEl("p","لا يوجد تفريغ أو ترجمة متاحة لهذا التسجيل بعد. يمكنك الاستماع إليه، ولا تُسجّل ملاحظة مقارنة من دون شاهد نصي.","note"));return;}
 const source=srfEl("select","","f"); source.setAttribute("aria-label","مصدر النص من التسجيل");
 for(const [k,l] of sources)source.append(new Option(l,k));b.append(source);
 const excerpt=srfEl("details"); excerpt.append(srfEl("summary","عرض نص التسجيل"));b.append(excerpt);
 const paint=()=>{excerpt.querySelector("pre")?.remove();const p=srfEl("pre",sources.find(x=>x[0]===source.value)?.[2],"note");p.style.whiteSpace="pre-wrap";p.style.overflowWrap="anywhere";excerpt.append(p);};
 source.addEventListener("change",paint);paint();
 if(!d.can_review)return;
 const rq=srfField(b,"اقتباس حرفي من النص المرجعي","textarea","",{maxLength:1200,rows:2});
 const aq=srfField(b,"اقتباس حرفي من نص التسجيل","textarea","",{maxLength:1200,rows:2});
 const note=srfField(b,"ملاحظة المقارنة (التوافق أو الاختلاف مع بيان السبب)","textarea","",{maxLength:1400,rows:3});
 b.append(srfBtn("حفظ الملاحظة مع الشاهدين",async ev=>{
   if(!srfValid(c)||!rq.value.trim()||!aq.value.trim()||note.value.trim().length<5)return toast("اكتب الاقتباسين والملاحظة.");
   const t=ev.currentTarget;
   await srfSend(c,t,"sermon_ref_review_save",{p_rec:c.rec,p_ref:ref.id,p_source:source.value,p_ref_quote:rq.value,p_rec_quote:aq.value,p_note:note.value},"حُفظت ملاحظة المقارنة لهذه النسخة.");
 },"btn btn-primary"));
}
function srfEdit(c,p,ref){
 const b=srfEl("details");b.append(srfEl("summary","إضافة نسخة مرجعية لهذه الجمعة"));p.append(b);
 const title=srfField(b,"عنوان الخطبة","text",ref?.title||"",{maxLength:200});
 const body=srfField(b,"نص الخطبة الكامل (يلزم للشواهد الحرفية)","textarea",ref?.body||"",{rows:8,maxLength:60000});
 const file=srfField(b,"ملف الخطبة PDF أو TXT (اختياري، حتى 2 ميغابايت)","file","",{accept:"application/pdf,.pdf,text/plain,.txt"});
 b.append(srfEl("p","يملأ ملف TXT خانة النص مباشرة. لملف PDF: ألصق نصه في الخانة؛ يُحفظ الملف الخاص للمراجعة دون استخراجه أو إرساله لخدمة خارجية.","note"));
 file.addEventListener("change",async ()=>{
   const chosen=file.files?.[0],seq=c.seq;
   if(!chosen||!/\.txt$/i.test(chosen.name))return;
   if(chosen.size>240000){file.value="";return toast("ملف النص أكبر من الحد المسموح.");}
   try{const value=await chosen.text();if(!srfValid(c)||seq!==c.seq||file.files?.[0]!==chosen)return;
   if(value.length>60000){file.value="";return toast("ملف النص أطول من ٦٠ ألف حرف.");}
   body.value=value;file.value="";
   }catch(_){if(srfValid(c))toast("تعذّرت قراءة ملف النص.");}
 });
 b.append(srfBtn("حفظ نسخة مرجعية جديدة",async ev=>{
   const t=ev.currentTarget,fri=c.fri,seq=c.seq, f=file.files?.[0];let enc=null;
   if(!srfValid(c)||title.value.trim().length<2||body.value.trim().length<15)return toast("اكتب عنوان الخطبة ونصها الكامل.");
   if(f&&/\.txt$/i.test(f.name))return toast("انتظر تحميل نص الملف، ثم احفظ.");
   if(f&&f.size>2097152)return toast("اختر ملف PDF أقل من 2 ميغابايت.");
   if(f){ t.disabled=true;try{ enc=await new Promise((yes,no)=>{const r=new FileReader();r.onload=()=>yes(String(r.result).split(",")[1]);r.onerror=no;r.readAsDataURL(f);}); }catch(_){return toast("تعذّرت قراءة ملف PDF.");}finally{t.disabled=false;} }
   if(!srfValid(c)||seq!==c.seq||fri!==c.fri)return;
   await srfSend(c,t,"sermon_ref_save",{p_fri:fri,p_title:title.value,p_body:body.value,p_mime:enc?"application/pdf":null,p_file:enc},"حُفظت نسخة مرجعية جديدة.");
 },"btn btn-primary"));
}
async function srfSend(c,t,fn,p,msg){
 const seq=c.seq; if(t.disabled)return; t.disabled=true;
 try{const {data,error}=await sb.rpc(fn,p);if(!srfValid(c)||seq!==c.seq)return;
 if(error||!data?.id)return toast(srfError(error));toast(msg);await srfLoad(c);
 }catch(_){if(srfValid(c)&&seq===c.seq)toast(srfError());}finally{t.disabled=false;}
}
async function srfDownload(c,id,b){
 const seq=c.seq;b.disabled=true;
 try{
  const {data,error}=await sb.rpc("sermon_ref_attachment",{p_id:id}); if(!srfValid(c)||seq!==c.seq)return;
  if(error||typeof data!=="string")return toast(srfError(error));
  const bytes=Uint8Array.from(atob(data.replace(/\s/g,"")),x=>x.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:"application/pdf"}));
  const anchor=document.createElement("a");anchor.href=url;anchor.download="مرجع-خطبة-"+c.fri+".pdf";document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }catch(_){if(srfValid(c)&&seq===c.seq)toast(srfError());}finally{b.disabled=false}
}
hookOn("afterRender:chain",v=>{
 if(v!=="sermrec"||jlSec()!=="com_m")return;
 const view=$("#view");if(!view||view.querySelector("[data-srf-toolbar]"))return;
 const wrap=srfEl("div","","toolbar");wrap.dataset.srfToolbar="";
 wrap.append(srfBtn("موضوع الجمعة وملف الخطبة",()=>void srfOpen(null),"btn btn-ghost"));view.prepend(wrap);
 for(const old of view.querySelectorAll("[data-srcmp]"))old.remove();
 for(const item of view.querySelectorAll(".sr-i")){
   const p=item.querySelector("[data-srplay]"), r=S.srecs.find(z=>String(z.id)===p?.dataset.srplay);
   if(!r?.fri||r.kind!=="sermon"||r.proof?.withdrawn)continue;
   p?.parentElement?.append(srfBtn("المرجع ومراجعة النص",()=>void srfOpen(r),"btn btn-ghost"));
   const legacy=item.querySelector(".sr-adh");if(legacy){legacy.prepend(srfEl("small","مؤشر آلي سابق؛ ليس قرارًا معتمدًا.","s"));}
 }
},"add440:sermonReference");
