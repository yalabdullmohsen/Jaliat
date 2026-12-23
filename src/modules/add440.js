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
function srfPre(parent,label,text){parent.append(srfEl("h4",label));if(!label)parent.lastChild.remove();const p=srfEl("pre",text,"note");p.style.whiteSpace="pre-wrap";p.style.overflowWrap="anywhere";parent.append(p);}
function srfNearest(){
 const d=dOf(TODAY);d.setDate(d.getDate()+(5-d.getDay()+7)%7);return isoOf(d);
}
async function srfOpen(rec){
 const fri=rec?.fri||srfNearest();
 const form={kind:"sermon-reference"}, ctx={scope:srfScope(),form,rec:rec?.id||null,fri,who:[rec?.khatib,rec?.mosque].filter(Boolean).join("، ")};
 S.form=form;SRF=ctx;
 openDrawer(rec?"مقارنة التسجيل بالخطبة":"خطبة الجمعة",'<div id="srf-work" role="region" aria-label="خطبة الجمعة"></div>','<button type="button" class="btn btn-ghost" data-close>إغلاق</button>');
 ctx.host=$("#srf-work");
 if(!ctx.host)return;
 /* الجمعة: عنوانها بين زرَّي السابقة والتالية، فلا خانة تاريخ ولا زر عرض */
 const bar=srfEl("div","","sk-bar"), lab=srfEl("b"), skDay=()=>{lab.textContent="الجمعة "+fmt(ctx.fri);}; skDay();
 if(rec)bar.append(lab,srfEl("span",ctx.who,"s"));
 else { const step=n=>()=>{ctx.fri=addDays(ctx.fri,n);skDay();void srfLoad(ctx);}, a=srfBtn("السابقة",step(-7),"btn btn-ghost"), z=srfBtn("التالية",step(7),"btn btn-ghost"); bar.append(a,lab,z); }
 ctx.body=srfEl("div","","sk-body");ctx.host.append(bar,ctx.body);await srfLoad(ctx);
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
/* بطاقة الفهم: ما استخرجه الجهاز من نص الخطبة (add448) */
function srfRead(R){ const h=srfEl("div","","sk-read"), skList=(t,L,f)=>{if(!L.length)return;h.append(srfEl("h4",t));const u=srfEl("ul");for(const x of L)u.append(f(x));h.append(u);}, skLi=(t,s)=>{const x=srfEl("li",t);if(s)x.append(srfEl("span",s,"s"));return x;};
 h.append(srfEl("span",[R.two?"خطبتان":"",arCount(R.words,"كلمة"),"نحو "+arCount(R.mins,"دقيقة")].filter(Boolean).join(" · "),"s"));
 if(R.terms.length){h.append(srfEl("h4","محاور الخطبة"));const k=srfEl("div","","sk-k");for(const x of R.terms.slice(0,8))k.append(srfEl("span",x.t,"chip"));h.append(k);}
 skList("أهم الأفكار",R.points,x=>skLi(x));
 const more=(t,L)=>{if(!L.length)return;const d=srfEl("details"),u=srfEl("ul");d.append(srfEl("summary",t+" ("+L.length+")"),u);for(const x of L)u.append(skLi(x.text,x.ref));h.append(d);};
 more("الآيات",R.ayat);more("الأحاديث",R.hadith);return h; }
/* مضاهاة التسجيل: ما ورد من محاور الخطبة وما لم يظهر، مع تنبيه أن الحكم للمراجع */
function srfMatch(ref,text){ const m=SK.match(ref,text), h=srfEl("div","","sk-read"), skRow=(t,L,cls)=>{if(!L.length)return;h.append(srfEl("h4",t));const k=srfEl("div","","sk-k");for(const x of L)k.append(srfEl("span",x,"chip "+cls));h.append(k);};
 h.append(srfEl("b",m.enough?"ورد في التسجيل "+m.yes.length+" من "+(m.yes.length+m.no.length)+" من محاور الخطبة":"النص المفرّغ قصير، فالمقارنة غير كافية"));
 if(m.enough){skRow("ورد في التسجيل",m.yes.map(x=>x.t),"ok");skRow("لم يظهر في النص المفرّغ",m.no.map(x=>x.t),"warn");
  const q=m.q.filter(x=>x.ok).length;if(m.q.length)h.append(srfEl("span","الآيات والأحاديث الواردة: "+q+" من "+m.q.length,"s"));}
 h.append(srfEl("p","مؤشر آلي من تطابق الكلمات يساعدك في المراجعة، وليس حكمًا على الخطيب. قد يخطئ التفريغ أو الترجمة.","s"));return {h,m}; }
function srfView(c,d){
 const b=c.body, ref=d.ref;b.replaceChildren();
 if(ref){
   const k=srfEl("section","","sk-card");k.append(srfEl("span","موضوع الخطبة","s"),srfEl("h3",ref.title));if(!c.rec)k.append(srfRead(SK.read(ref.body)));
   const de=srfEl("details");de.append(srfEl("summary","النص الكامل"));srfPre(de,"",ref.body);k.append(de);
   if(ref.mime==="application/pdf")k.append(srfBtn("تنزيل ملف PDF",ev=>void srfDownload(c,ref.id,ev.currentTarget),"btn btn-ghost"));
   k.append(srfEl("span","أُضيفت "+fmtTime(ref.added_at),"s"));b.append(k);
 } else { const k=srfEl("section","","sk-card sk-0");k.append(srfEl("h3","لم تُضف خطبة هذه الجمعة بعد"),srfEl("p",d.can_write&&!c.rec?"ارفع ملف الخطبة، ويقرؤه النظام ويستخرج عنوانها ومحاورها وآياتها.":"يضيفها رئيس القسم من «خطبة الجمعة».","s"));b.append(k); }
 if(d.review){
   const q=d.review, t=srfEl("details");t.append(srfEl("summary","آخر ملاحظة مقارنة محفوظة"));
   if(q.ref_id!==ref?.id)t.append(srfEl("p","هذه الملاحظة مرتبطة بنسخة سابقة من المرجع.","note"));
   srfPre(t,q.title,q.ref_quote);srfPre(t,"الاقتباس من التسجيل",q.rec_quote);srfPre(t,"الملاحظة",q.note);b.append(t);
 }
 if(!c.rec){if(c.fri<SERM_SINCE)b.prepend(srfEl("p","تجربة قبل البدء الرسمي في "+fmt(SERM_SINCE)+": المقارنة هنا لا تدخل في السجل ولا المكافآت.","sk-try"));if(ref)b.append(srfAll(c,ref));}
 if(!c.rec&&d.can_write)srfEdit(c,b,ref);
 if(!c.rec&&!ref)b.append(srfAll(c,null));
 if(!c.rec||!ref)return;
 const sources=[["translation","الترجمة العربية",d.translation],["transcript","التفريغ الأصلي",d.transcript]].filter(x=>x[2]?.trim());
 if(!sources.length){b.append(srfEl("p","لا يوجد تفريغ أو ترجمة متاحة لهذا التسجيل بعد. يمكنك الاستماع إليه، ولا تُسجّل ملاحظة مقارنة من دون شاهد نصي.","note"));return;}
 const source=srfEl("select","","f"); source.setAttribute("aria-label","مصدر النص من التسجيل");
 for(const [k,l] of sources)source.append(new Option(l,k));b.append(source);
 const excerpt=srfEl("details"); excerpt.append(srfEl("summary","عرض نص التسجيل"));b.append(excerpt);
 const paint=()=>{excerpt.querySelector("pre")?.remove();const p=srfEl("pre",sources.find(x=>x[0]===source.value)?.[2],"note");p.style.whiteSpace="pre-wrap";p.style.overflowWrap="anywhere";excerpt.append(p);};
 const cmp=srfEl("section","","sk-card");source.before(cmp);let best=null;const judge=()=>{const r=srfMatch(ref.body,sources.find(x=>x[0]===source.value)?.[2]||"");best=r.m.pair;cmp.replaceChildren(srfEl("h3","المقارنة بالخطبة"),r.h);};
 source.addEventListener("change",()=>{paint();judge();});paint();judge();
 if(!d.can_review)return;
 b.append(srfEl("h4","ملاحظتك"));if(best)b.append(srfBtn("تعبئة الشاهدين تلقائيًا",()=>{if(best){rq.value=best.a;aq.value=best.b;}},"btn btn-ghost"));
 const rq=srfField(b,"اقتباس حرفي من النص المرجعي","textarea","",{maxLength:1200,rows:2});
 const aq=srfField(b,"اقتباس حرفي من نص التسجيل","textarea","",{maxLength:1200,rows:2});
 const note=srfField(b,"ملاحظة المقارنة (التوافق أو الاختلاف مع بيان السبب)","textarea","",{maxLength:1400,rows:3});
 b.append(srfBtn("حفظ الملاحظة مع الشاهدين",async ev=>{
   if(!srfValid(c)||!rq.value.trim()||!aq.value.trim()||note.value.trim().length<5)return toast("اكتب الاقتباسين والملاحظة.");
   const t=ev.currentTarget;
   await srfSend(c,t,"sermon_ref_review_save",{p_rec:c.rec,p_ref:ref.id,p_source:source.value,p_ref_quote:rq.value,p_rec_quote:aq.value,p_note:note.value},"حُفظت ملاحظة المقارنة لهذه النسخة.");
 },"btn btn-primary"));
}
/* كل تسجيلات الجمعة في مكان واحد: ما ورد من محاور الخطبة في كل مسجد. التفريغ الناقص يُذكر ولا يُحكم عليه */
function srfAll(c,ref){
 const L=(S.srecs||[]).filter(r=>r.fri===c.fri&&r.kind==="sermon"&&!r.proof?.withdrawn), k=srfEl("section","","sk-card");
 k.append(srfEl("h3","تسجيلات هذه الجمعة"),srfEl("p",L.length?"وصل "+arCount(L.length,"تسجيل")+(ref?".":". تظهر المقارنة بعد حفظ الخطبة."):"لم يصل تسجيل بعد. تظهر التسجيلات هنا فور إرسالها من البوابة.","s"));
 const rate=r=>{const t=r.translation||r.transcript||"",n=SK.words(t).length;if(!t.trim())return {o:-1,l:r.status==="error"?"تعذّر التفريغ":"لم يُفرّغ بعد",k:""};if(n<60||(r.secs>300&&n/(r.secs/60)<25))return {o:0,l:"التفريغ ناقص",k:"warn"};if(!ref)return {o:1,l:"جاهز للمقارنة",k:"ok"};const m=SK.match(ref.body,t),a=m.yes.length,z=a+m.no.length;return {o:1+m.pct,l:"ورد "+a+" من "+z,k:m.pct>=50?"ok":"warn"};};
 const u=srfEl("div","","sk-all");for(const [rec,g] of L.map(x=>[x,rate(x)]).sort((x,y)=>y[1].o-x[1].o)){const b=srfBtn("",()=>void srfOpen(rec),"sk-one"),t=srfEl("span");t.append(srfEl("b",rec.mosque||"مسجد غير محدد"),srfEl("span",[rec.khatib,rec.secs?arCount(Math.max(1,Math.round(rec.secs/60)),"دقيقة"):""].filter(Boolean).join(" · "),"s"));b.append(t,srfEl("span",g.l,"chip "+g.k));u.append(b);}
 k.append(u);return k;
}
function srfEdit(c,p,ref){
 /* خطوتان: ارفع الملف (أو ألصق النص)، ثم راجع ما فهمه النظام واحفظ */
 const b=srfEl(ref?"details":"section","","sk-edit");if(ref)b.append(srfEl("summary","تحديث الخطبة بنسخة جديدة"));p.append(b);
 const file=srfField(b,"ملف الخطبة (PDF أو TXT، حتى 2 ميغابايت)","file","",{accept:"application/pdf,.pdf,text/plain,.txt"}), state=srfEl("p","يُقرأ الملف داخل جهازك ولا يُرسل لأي خدمة خارجية.","s");state.setAttribute("role","status");b.append(state);
 const title=srfField(b,"عنوان الخطبة","text","",{maxLength:200,placeholder:"يُستخرج من الملف تلقائيًا"});
 const body=srfField(b,"نص الخطبة","textarea","",{rows:5,maxLength:60000,placeholder:"يُملأ من الملف، أو ألصق النص هنا"}), prev=srfEl("section","","sk-card");prev.hidden=true;b.append(prev);
 let auto="",wait=0;const read=()=>{const v=body.value.trim();prev.hidden=SK.words(v).length<40;if(prev.hidden)return;const R=SK.read(v);if(R.title&&(!title.value.trim()||title.value===auto))title.value=auto=R.title;prev.replaceChildren(srfEl("h3","ما فهمه النظام من الخطبة"),srfRead(R));};
 body.addEventListener("input",()=>{clearTimeout(wait);wait=setTimeout(read,400);});
 file.addEventListener("change",async ()=>{
   const chosen=file.files?.[0],seq=c.seq,txt=/\.txt$/i.test(chosen?.name||"");
   if(!chosen)return;
   if(chosen.size>(txt?240000:2097152)){file.value="";return toast("الملف أكبر من الحد المسموح.");}
   state.textContent="جارٍ قراءة الملف…";
   try{const value=txt?await chosen.text():await skPdf(chosen);if(!srfValid(c)||seq!==c.seq||file.files?.[0]!==chosen)return;
   if(value.length>60000){file.value="";state.textContent="";return toast("النص أطول من ٦٠ ألف حرف.");}
   if(SK.words(value).length<40){state.textContent="الملف صورة ممسوحة لا نص فيها. ألصق نص الخطبة في الخانة، ويُحفظ الملف معها.";return;}
   body.value=value;title.value===auto&&(title.value="");read();state.textContent="قُرئ الملف. راجع العنوان والمحاور ثم احفظ.";if(txt)file.value="";
   }catch(e){logErr("sermonRef:read",e);if(srfValid(c))state.textContent="تعذّرت قراءة الملف. ألصق نص الخطبة في الخانة.";}
 });
 b.append(srfBtn(ref?"حفظ النسخة الجديدة":"حفظ الخطبة",async ev=>{
   const t=ev.currentTarget,fri=c.fri,seq=c.seq, f=file.files?.[0];let enc=null;
   if(!srfValid(c)||title.value.trim().length<2||body.value.trim().length<15)return toast("اكتب عنوان الخطبة ونصها الكامل.");
   if(f&&/\.txt$/i.test(f.name))return toast("انتظر تحميل نص الملف، ثم احفظ.");
   if(f&&f.size>2097152)return toast("اختر ملف PDF أقل من 2 ميغابايت.");
   if(f){ t.disabled=true;try{ enc=await new Promise((yes,no)=>{const r=new FileReader();r.onload=()=>yes(String(r.result).split(",")[1]);r.onerror=no;r.readAsDataURL(f);}); }catch(_){return toast("تعذّرت قراءة ملف PDF.");}finally{t.disabled=false;} }
   if(!srfValid(c)||seq!==c.seq||fri!==c.fri)return;
   await srfSend(c,t,"sermon_ref_save",{p_fri:fri,p_title:title.value,p_body:body.value,p_mime:enc?"application/pdf":null,p_file:enc},"حُفظت خطبة الجمعة.");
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
 wrap.append(srfBtn("خطبة الجمعة",()=>void srfOpen(null),"btn btn-ghost"));view.prepend(wrap);
 for(const old of view.querySelectorAll("[data-srcmp]"))old.remove();
 for(const item of view.querySelectorAll(".sr-i")){
   const p=item.querySelector("[data-srplay]"), r=S.srecs.find(z=>String(z.id)===p?.dataset.srplay);
   if(!r?.fri||r.kind!=="sermon"||r.proof?.withdrawn)continue;
   p?.parentElement?.append(srfBtn("مقارنة بالخطبة",()=>void srfOpen(r),"btn btn-ghost"));
   const legacy=item.querySelector(".sr-adh");if(legacy){legacy.prepend(srfEl("small","مؤشر آلي سابق؛ ليس قرارًا معتمدًا.","s"));}
 }
},"add440:sermonReference");
