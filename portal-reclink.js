/* JL-REC-LINK (1/12/2026): المنسق يُدخل بيانات الخطيب أو المحاضر ويرسل له «رابط تسجيل» بلا حساب؛ من يفتحه يرى شاشة التسجيل فقط ببياناته. */
function roBanner(){const r=I.rec||{};if(RA())return'<div class="card pad" style="margin-bottom:12px;gap:4px"><b>'+_t("تسجيل الخطب والدروس")+' · <bdi>'+e(I.me&&I.me.name||"")+'</bdi></b><span class="note"><bdi>'+e(commTx(I.comm))+'</bdi></span><span class="note">'+_t("هذا الحساب للتسجيل فقط، ويصل تسجيلك للقسم باسمك.")+'</span><button type="button" class="link" data-out style="justify-self:start">'+_t("خروج")+'</button></div>';return'<div class="card pad" style="margin-bottom:12px;gap:4px"><b>'+(r.kind==="lesson"?_t("تسجيل درس"):_t("تسجيل خطبة الجمعة"))+' · <bdi>'+e(I.me&&I.me.name||"")+'</bdi></b><span class="note"><bdi>'+e(commTx(I.comm))+'</bdi>'+(r.mosque?' · '+e(r.mosque):'')+'</span><span class="note">'+_t("هذا الرابط للتسجيل فقط. اضغط زر التسجيل عند البداية، ثم أرسل.")+'</span></div>'}
let RL=null,RLN=null,RLK="sermon",RLO=false,RLX=null,RLM="",RLA="",RLV="",RLP="";document.addEventListener("pc:who",()=>{RL=RLN=RLX=null;RLO=false;RLM=RLA=RLV=RLP=""});const rlUrl=tk=>location.origin+location.pathname+"#s="+tk;
const recPub=()=>location.origin+location.pathname+"#rec";
document.addEventListener("click",async ev=>{const b=ev.target.closest&&ev.target.closest("[data-rlpub]");if(!b)return;if(b.dataset.rlpub==="wa"){window.open("https://wa.me/?text="+encodeURIComponent([_t("تسجيل الخطب والدروس"),recPub(),_t("أنشئ حسابك مرة واحدة، ثم سجّل خطبة الجمعة أو درسك من هذا الرابط في أي وقت.")].join("\n")),"_blank");return}try{await navigator.clipboard.writeText(recPub());b.textContent=_t("نُسخ ✓")}catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }});
function rlLoad(){rpc("portal_me_reclinks",{p_s:S_}).then(x=>{RL=Array.isArray(x)?x:[];rlRe()}).catch(()=>{RL=[]})}
function rlRe(){if(tab==="me"){const y=scrollY;draw();scrollTo(0,y)}}
function rlCtx(){RLX={mosques:[],all:[],busy:1};rpc("portal_me_rec_ctx",{p_s:S_}).then(x=>{RLX=x&&x.ok?x:{mosques:[],all:[]};rlRe()}).catch(()=>{RLX={mosques:[],all:[]}})}
const DN=a=>a.daily?_t("يوميًا"):(a.days||[]).map(d=>_t(DAYS[d])).join(SEP());
/* ربط واضح ببيانات إنجاز: اختيار المسجد من مساجد الجالية ← يظهر خطباؤه (للخطبة) أو دروسه (للدرس) ← الضغط يعبّئ الاسم */
function recLinkBox(){if(RL===null){RL=[];rlLoad()}if(RLO&&!RLX)rlCtx();
 const X=RLX||{mosques:[],all:[]},M=(X.mosques||[]).filter(m=>RLK==="lesson"?(m.acts||[]).length:true).sort((a,b)=>(RLK==="sermon"?(b.khatibs||[]).length-(a.khatibs||[]).length:0)),cur=(X.mosques||[]).find(m=>m.name===RLM);
 let f='<div class="seg"><button type="button" data-rlk="sermon" class="'+(RLK==="sermon"?"on":"")+'">'+_t("خطبة الجمعة")+'</button><button type="button" data-rlk="lesson" class="'+(RLK==="lesson"?"on":"")+'">'+_t("درس ديني")+'</button></div>';
 f+='<div><b class="rl-st">1. '+_t("اختر المسجد")+'</b>'+(X.busy?'<p class="note">'+_t("جارٍ التحميل…")+'</p>':M.length?'<div class="rl-ch">'+M.map(m=>'<button type="button" class="rl-c'+(m.name===RLM?" on":"")+'" data-rlm="'+e(m.name)+'"><b>'+e(m.name)+'</b><small>'+[m.area,RLK==="lesson"?_t("{0} درس",(m.acts||[]).length):(m.khatibs||[]).length?_t("{0} خطيب",(m.khatibs||[]).length):""].filter(Boolean).map(e).join(" · ")+'</small></button>').join("")+'</div>':'<p class="note">'+(RLK==="lesson"?_t("لا توجد دروس مسجّلة لجاليتك في إنجاز."):_t("لا توجد مساجد مسجّلة لجاليتك في إنجاز."))+'</p>')+
  (RLK==="sermon"?'<input id="rl-m" list="rl-ml" autocomplete="off" style="margin-top:8px" placeholder="'+e(_t("أو ابحث عن مسجد آخر"))+'" value="'+e(cur?"":RLM)+'"><datalist id="rl-ml">'+(X.all||[]).map(n=>'<option value="'+e(n)+'">').join("")+'</datalist>':'')+'</div>';
 if(RLM&&RLK==="sermon"){const K=cur?cur.khatibs||[]:[];f+='<div><b class="rl-st">2. '+_t("الخطيب")+'</b>'+(K.length?'<p class="note" style="margin:4px 0">'+_t("خطباء هذا المسجد في إنجاز، اضغط الاسم:")+'</p><div class="rl-ch">'+K.map(n=>'<button type="button" class="rl-c'+(n===RLV?" on":"")+'" data-rln="'+e(n)+'"><b>'+e(n)+'</b></button>').join("")+'</div>':'')+field("اسم الخطيب",'<input id="rl-n" value="'+e(RLV)+'">')+'</div>'}
 if(RLM&&RLK==="lesson"){const A=cur?cur.acts||[]:[];f+='<div><b class="rl-st">2. '+_t("الدرس")+'</b><div class="rl-ch rl-col">'+A.map(a=>'<button type="button" class="rl-c'+(a.id===RLA?" on":"")+'" data-rla="'+e(a.id)+'"><b>'+e(a.lect||_t("محاضر"))+'</b><small>'+[_t(a.type||"درس"),a.title&&a.title!==a.type?a.title:"",_t(a.time||""),DN(a)].filter(Boolean).map(e).join(" · ")+'</small></button>').join("")+'</div>'+(RLA?field("اسم المحاضر",'<input id="rl-n" value="'+e(RLV)+'">'):'')+'</div>'}
 const ready=RLM&&(RLK==="sermon"||RLA);
 if(ready)f+=field("رقم واتساب الخطيب أو المحاضر",'<input id="rl-p" inputmode="tel" dir="ltr" placeholder="'+e(_t("لإرسال الرابط له مباشرة"))+'" value="'+e(RLP)+'">',1);
 if(ready)f+='<div class="rl-sum">'+_t("سيُنشأ رابط {0} في مسجد {1} باسم {2}",RLK==="lesson"?_t("درس"):_t("خطبة"),e(RLM),'<b>'+e(RLV||"…")+'</b>')+'</div>';
 f+=errBox("erl")+'<button class="btn p" type="submit"'+(ready?"":" disabled")+'>'+_t("إنشاء الرابط")+'</button>';
 let h='<div class="sec"><h2>'+_t("روابط التسجيل للخطباء والمحاضرين")+'</h2></div><div class="card pad" style="gap:8px;margin-bottom:10px"><b>'+_t("الرابط العام للتسجيل")+'</b><span class="note">'+_t("أرسله لأي خطيب أو محاضر. ينشئ حسابه بنفسه ويسجّل في أي وقت، ولا ينتهي الرابط.")+'</span><input readonly dir="ltr" value="'+e(recPub())+'" data-selall><div class="g2"><button type="button" class="btn s" data-rlpub="wa">'+_t("إرسال بواتساب")+'</button><button type="button" class="btn s" data-rlpub="cp">'+_t("نسخ الرابط")+'</button></div></div><details class="card pad"'+(RLN||RLO?" open":"")+' data-rldet><summary>+ '+_t("رابط تسجيل جديد")+'</summary><form data-form="rl" style="display:grid;gap:14px;margin-top:12px"><p class="note" style="margin:0">'+_t("اكتب بيانات الخطيب أو المحاضر، ثم أرسل له الرابط. يفتحه من جواله ويسجّل فقط، بلا حساب ولا يرى أي بيانات أخرى.")+'</p>'+f+'</form></details>';
 if(RLN)h+='<div class="card pad" style="gap:8px;margin-top:10px;border-color:var(--pri,#1f6b4f)"><b>'+_t("الرابط جاهز: {0}",e(RLN.khatib))+'</b><input readonly dir="ltr" value="'+e(rlUrl(RLN.token))+'" data-selall><div class="g2"><button type="button" class="btn s" data-rlwa>'+_t("إرسال بواتساب")+'</button><button type="button" class="btn s" data-rlcopy>'+_t("نسخ الرابط")+'</button></div><span class="note">'+_t("صالح حتى {0}",fd(String(RLN.expires).slice(0,10)))+'</span></div>';
 h+='<div class="card list" style="margin-top:10px">'+(RL.length?RL.map(l=>'<div class="row"><div class="tx"><b>'+e(l.khatib)+'</b><span class="sub">'+(l.kind==="any"?_t("تسجيل الخطب والدروس"):l.kind==="lesson"?_t("درس"):_t("خطبة"))+(l.mosque?' · '+e(l.mosque):'')+' · '+_t("حتى {0}",fd(String(l.expires).slice(0,10)))+(l.n?' · '+_t("{0} تسجيل",l.n):'')+'</span></div><button type="button" class="link dz" data-rloff="'+e(l.id)+'">'+_t("إيقاف")+'</button></div>').join(""):'<div class="empty">'+_t("لا توجد روابط تسجيل فعّالة.")+'</div>')+'</div>';
 return h}
document.addEventListener("focusin",ev=>{const i=ev.target;if(i&&i.dataset&&i.dataset.selall!==undefined)i.select()});
document.addEventListener("toggle",ev=>{const d=ev.target;if(d&&d.dataset&&d.dataset.rldet!==undefined){RLO=d.open;if(RLO&&!RLX){rlCtx();rlRe()}}},true);
document.addEventListener("input",ev=>{if(ev.target.id==="rl-n")RLV=ev.target.value;if(ev.target.id==="rl-p")RLP=ev.target.value});
document.addEventListener("change",ev=>{if(ev.target.id==="rl-m"){const v=ev.target.value.trim();if(v&&(RLX&&RLX.all||[]).includes(v)){RLM=v;RLV="";rlRe()}}});
document.addEventListener("submit",async ev=>{if(ev.target.dataset.form!=="rl")return;ev.preventDefault();ev.stopImmediatePropagation();const b=ev.target.querySelector("button[type=submit]");
 const p={kind:RLK,khatib:(($("rl-n")||{}).value||RLV||"").trim(),mosque:RLM,act:RLA,days:30};
 if(!p.khatib.trim())return err(RLK==="lesson"?"اكتب اسم المحاضر":"اكتب اسم الخطيب","erl");
 b.disabled=true;try{const x=await rpc("portal_me_reclink",{p_s:S_,p});if(!x.ok)throw new Error(x.msg);const c0=((RLX||{}).mosques||[]).find(m=>m.name===RLM),a0=c0&&(c0.acts||[]).find(z=>z.id===RLA);RLN={token:x.token,expires:x.expires,khatib:p.khatib,kind:RLK,mosque:RLM,phone:String(RLP||"").replace(/\D/g,""),when:a0?[_t(a0.time||""),DN(a0)].filter(Boolean).join(" · "):""};RL=null;RLM="";RLA="";RLV="";RLP="";RLO=false;const y=scrollY;draw();scrollTo(0,y)}catch(x){b.disabled=false;err(x.message||"تعذّر إنشاء الرابط","erl")}},true);
document.addEventListener("click",async ev=>{const b=ev.target.closest("[data-rlk],[data-rloff],[data-rlcopy],[data-rlwa],[data-rlm],[data-rln],[data-rla]");if(!b)return;const D=b.dataset;
 if(D.rlk){RLK=D.rlk;RLO=true;RLM="";RLA="";RLV="";return rlRe()}if(D.rlm!==undefined){RLM=D.rlm;RLA="";RLV="";return rlRe()}if(D.rln!==undefined){RLV=D.rln;return rlRe()}if(D.rla!==undefined){RLA=D.rla;const c=((RLX||{}).mosques||[]).find(m=>m.name===RLM),a=c&&(c.acts||[]).find(x=>x.id===RLA);RLV=a&&a.lect||"";return rlRe()}
 if(D.rlcopy!==undefined){try{await navigator.clipboard.writeText(rlUrl(RLN.token));b.textContent=_t("نُسخ ✓")}catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }return}
 if(D.rlwa!==undefined){const L=[_t("السلام عليكم {0}",RLN.khatib),"",_t("رابط تسجيل {0} من بوابة إنجاز:",RLN.kind==="lesson"?_t("الدرس"):_t("خطبة الجمعة")),"• "+_t("الجالية: {0}",commTx(I.comm)),"• "+_t("المسجد: {0}",RLN.mosque),RLN.when?"• "+_t("الموعد: {0}",RLN.when):"","• "+_t("الاسم: {0}",RLN.khatib),"",_t("افتحه عند البداية، واضغط زر التسجيل، ثم «إرسال». لا تحتاج حسابًا."),rlUrl(RLN.token)].filter(x=>x!=="").join("\n");
  let ph=RLN.phone||"";if(ph.length===8)ph="965"+ph;window.open("https://wa.me/"+ph+"?text="+encodeURIComponent(L),"_blank");return}
 if(D.rloff){const o=ev.target.closest("[data-rloff]");if(!arm2(o,_t("إيقاف هذا الرابط؟")))return;o.disabled=true;try{const x=await rpc("portal_me_reclink_off",{p_s:S_,p_id:D.rloff});if(!x.ok)throw new Error(x.msg);RL=null;const y=scrollY;draw();scrollTo(0,y)}catch(x){o.disabled=false;say(x.message)}}});
/* رابط التسجيل: بلا شريط تبويبات ولا بحث ولا صورة الحساب */
(function(){const _nav=nav;nav=function(){const ro=RO();document.body.classList.toggle("ro",ro);if(ro){const t=$("tabs");if(t)t.innerHTML="";return}return _nav.apply(this,arguments)};
 const st=document.createElement("style");st.textContent="body.ro #tabs,body.ro #pn-q,body.ro #pn-r,body.ro #av{display:none!important}body.ro{padding-bottom:0}";document.head.appendChild(st)})();
(function(){const st=document.createElement("style");st.textContent=".rl-st{display:block;font-size:14px;margin-bottom:6px}.rl-ch{display:flex;flex-wrap:wrap;gap:8px}.rl-ch.rl-col{flex-direction:column}.rl-c{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:9px 12px;border:1px solid var(--line);border-radius:12px;background:var(--card);font:inherit;color:inherit;cursor:pointer;text-align:start}.rl-c small{color:var(--mu);font-size:12px}.rl-c.on{border-color:var(--pri,#1f6b4f);box-shadow:0 0 0 2px color-mix(in srgb,var(--pri,#1f6b4f) 22%,transparent);background:color-mix(in srgb,var(--pri,#1f6b4f) 7%,var(--card))}.rl-sum{font-size:13px;padding:8px 12px;border-radius:10px;background:color-mix(in srgb,var(--pri,#1f6b4f) 7%,var(--card))}";document.head.appendChild(st)})();

/* تعديل الوصف أو سحب الطلب في رحلته. الخادم وحده يقرر الملكية وبدء التنفيذ. */
(function(){
 const pending=new WeakMap();
 const _vj=vJourney;
 vJourney=function(q,j){
   const h=_vj(q,j); if(!q)return h;
   const possible=["منسق","نائب"].includes(I?.me?.role)&&q.status==="جديد"&&!q.done&&!q.reply;
   const box=q.status==="ملغى"?'<div class="card pad rq-x"><b>'+_t("أُلغي هذا الطلب")+'</b></div>':
     possible?'<div data-rq-self="'+e(q.no)+'"></div>':"";
   if(possible)setTimeout(()=>fill(String(q.no),S_),0);
   return box?(h.includes('<div class="card jr-top">')?h.replace('<div class="card jr-top">',box+'<div class="card jr-top">'):h+box):h;
 };
 async function fill(no,session){
   const box=document.querySelector("[data-rq-self]");
   if(!box||box.dataset.rqSelf!==no||session!==S_)return;
   try{
     const x=await rpc("portal_me_request_draft",{p_s:session,p_no:no});
     if(!box.isConnected||session!==S_||!x?.ok)return;
     pending.set(box,{...x,session,no});
     const areas=(x.acts||[]).map((a,i)=>
       '<fieldset data-rq-act><legend>'+_t("النشاط {0}",i+1)+'</legend>'+
       field("عنوان النشاط",'<input name="title" maxlength="200" value="'+e(a.title)+'"'+(a.title?" required":"")+'>')+
       field("نبذة عن النشاط",'<textarea name="summary" maxlength="4000" rows="3"'+(a.summary?" required":"")+'>'+e(a.summary)+'</textarea>')+'</fieldset>').join("");
     box.innerHTML='<details class="card pad rq-x"><summary>'+_t("تعديل الطلب")+'</summary>'+
       '<div class="rq-fields"><p class="note">'+_t("يمكن تعديل الوصف فقط قبل أن يبدأ القسم العمل على الطلب.")+'</p>'+areas+
       field(x.notes_required?"الرسالة":"ملاحظات",'<textarea name="notes" maxlength="3000" rows="4"'+(x.notes_required?" required":"")+'>'+e(x.notes)+'</textarea>')+
       '<button type="button" class="btn p" data-rq-save>'+_t("حفظ")+'</button></div></details>'+
       '<details class="card pad rq-x"><summary>'+_t("إلغاء الطلب")+'</summary>'+
       '<div class="rq-fields"><p class="note">'+_t("يمكن إلغاء الطلب قبل أن يبدأ القسم تنفيذه. يصل للقسم إشعار بالإلغاء.")+'</p>'+
       field("سبب الإلغاء",'<input name="reason" maxlength="500">',1)+
       '<button type="button" class="btn dz-b" data-rq-cancel>'+_t("تأكيد إلغاء الطلب")+'</button></div></details>'+
       '<p class="note" role="status" data-rq-message></p>';
   }catch(_){ /* لا تظهر أدوات التعديل قبل التحقق من الخادم. */ }
 }
 document.addEventListener("click",async ev=>{
   const b=ev.target.closest("[data-rq-save],[data-rq-cancel]"); if(!b)return;
   const box=b.closest("[data-rq-self]"), m=pending.get(box); if(!m||m.busy||m.session!==S_)return;
   const save=b.hasAttribute("data-rq-save"), notes=box.querySelector('[name="notes"]'), msg=box.querySelector("[data-rq-message]");
   const shown=[...box.querySelectorAll("[data-rq-act]")];
   const fields=shown.flatMap(el=>[el.querySelector('[name="title"]'),el.querySelector('[name="summary"]')]);
   if(save&&![notes,...fields].every(el=>el.reportValidity()))return;
   const args={p_s:m.session,p_no:m.no};
   if(save){
     args.p_rev=m.rev;args.p={notes:notes.value};
     if(shown.length)args.p.acts=shown.map((el,i)=>{
       const a={}; for(const k of ["title","summary"]){const val=el.querySelector('[name="'+k+'"]').value;if(val!==m.acts[i][k])a[k]=val;}return a;
     });
   }else args.p_reason=box.querySelector('[name="reason"]').value;
   const controls=[...box.querySelectorAll("button,input,textarea")];
   m.busy=true; controls.forEach(x=>x.disabled=true); msg.textContent="";
   try{
     const r=await rpc(save?"portal_me_request_update":"portal_me_request_cancel",args);
     if(!r?.ok)throw new Error(r?.msg||"تعذّر التنفيذ");
     if(m.session!==S_||!box.isConnected)return;
     await reload();
     if(m.session!==S_||!box.isConnected)return;
     await openJourney(m.no);
     if(m.session===S_){
       const ch=$("app").querySelector(".hello");
       if(ch){const st=document.createElement("p");st.className="note";st.setAttribute("role","status");st.textContent=_t(save?"حُفظت التعديلات":"أُلغي هذا الطلب");ch.append(st);}
     }
   }catch(x){if(box.isConnected&&m.session===S_)msg.textContent=_t(x.message||"تعذّر التنفيذ");}
   finally{m.busy=false;controls.forEach(x=>x.disabled=false);}
 });
 const st=document.createElement("style");st.textContent=".rq-x{margin-bottom:10px}.rq-x summary{font-weight:700;cursor:pointer}.rq-fields{display:grid;gap:10px;margin-top:10px}.rq-fields fieldset{display:grid;gap:8px;min-width:0;border:1px solid var(--line);border-radius:10px}.dz-b{background:var(--bad,#b3261e);color:#fff;border:0}";document.head.appendChild(st);
})();

/* JL-REQ-SIMPLE (1/12/2026): حالة الطلب بلغة بسيطة للمنسق: «تم الاستلام، جاري التنفيذ» ثم «تم التنفيذ» عند صدور الموافقة، مع التصريح وملفه. */
const RQ_ST=q=>q.status==="ملغى"?["ملغى","mu"]:q.status==="مرفوض"?["لم يُعتمد","no"]:
 q.status==="بانتظار الموافقة"?["تم عمل اللازم، بانتظار الموافقة","w"]:
 (q.done||q.status==="مكتمل"||q.status==="معتمد")?["تم عمل اللازم",""]:
 q.status==="قيد المراجعة"?["قيد المراجعة","w"]:["تم الإرسال","mu"];
const pmFile=p=>"verify.html#"+encodeURIComponent(p.id+"."+p.code);
(function(){reqRow=function(q){const s=RQ_ST(q),P=(q.permits||[]).filter(p=>p.code);
 return'<button type="button" class="rowb" data-jr="'+e(q.no)+'"><div class="row"><div class="tx"><b>'+e(_t(q.kind))+' · <bdi>'+e(q.subj)+'</bdi></b><span class="sub">'+_t("طلب رقم {0}", rqn(q.no))+' · '+rqw(q)+(q.by?' · '+e(q.by.name)+(q.by.role==="نائب"?' ('+_t("النائب")+')':''):'')+'</span>'+(q.done&&q.doc?'<span class="sub">'+_t("الموافقة {0}",'<bdi dir="ltr">'+e(q.doc)+'</bdi>')+(P.length?' · '+_t("{0} تصريح",P.length):'')+'</span>':'')+(q.reply?'<div class="rep"><b>ردّ القسم</b>'+e(q.reply)+'</div>':'')+'</div><span class="pill '+s[1]+'">'+e(_t(s[0]))+'</span><span class="go">›</span></div></button>'+sbAgain(q)};
 const _vj2=vJourney;vJourney=function(q,j){let h=_vj2(q,j);if(!q)return h;const s=RQ_ST(q),P=(q.permits||[]).filter(p=>p.code);
  let top='<div class="card pad rq-s '+(s[1]||"ok")+'"><b>'+e(_t(s[0]))+'</b>'+(q.done&&q.doc?'<span class="note">'+_t("صدرت الموافقة {0}",'<bdi dir="ltr">'+e(q.doc)+'</bdi>')+'</span>':q.status==="بانتظار الموافقة"?'<span class="note">'+_t("وصل طلبك للقسم ويُتابع الآن، وتظهر هنا الموافقة والتصريح فور صدورهما.")+'</span>':'')+
   (P.length?'<div class="card list" style="margin-top:8px">'+P.map(p=>'<div class="rq-p"><div class="tx"><b>'+_t("التصريح {0}",'<bdi dir="ltr">'+e(p.no)+'</bdi>')+'</b><span class="sub">'+[p.mosque,p.sheikh,p.until?_t("حتى {0}",fd(p.until)):""].filter(Boolean).map(e).join(" · ")+'</span></div><a class="btn s" target="_blank" rel="noopener" href="'+pmFile(p)+'">'+_t("ملف التصريح")+'</a></div>').join("")+'</div>':(q.done?'<span class="note">'+_t("يظهر التصريح هنا فور إصداره من القسم.")+'</span>':''))+'</div>';
  const i=h.search(/<(details|div) class="card pad rq-x"|<div class="card jr-top">/);return i<0?top+h:h.slice(0,i)+top+h.slice(i)};
 const st=document.createElement("style");st.textContent=".rq-s{margin-bottom:10px;gap:6px}.rq-s>b{font-size:17px}.rq-s.ok>b{color:var(--pri,#1f6b4f)}.rq-s.w>b{color:var(--w,#8a6a00)}.rq-s.no>b{color:var(--bad,#b3261e)}.rq-p{display:flex;flex-direction:column;gap:8px;padding:12px}.rq-p+.rq-p{border-top:1px solid var(--line)}.rq-p .tx{display:flex;flex-direction:column;gap:2px}.rq-p .btn{align-self:flex-start;width:auto;padding:8px 16px}";document.head.appendChild(st)})();
