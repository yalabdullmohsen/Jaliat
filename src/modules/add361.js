/* ================= v389 (طلبات يوسف 16/12/2026) =================
   1) جدول الخطباء: تحديد الجالية مع منسقها لكل مسجد بضغطة، ولوحة «مساجد وأنشطة لم يُحدد منسقها»؛ فتظهر للمنسق مساجده وخطباؤها وأنشطته.
   2) طلبات المنسقين فتح تسجيل درس: موافقة أو رفض من صفحة التسجيلات.
   3) تسجيل تراجع عنه المنسق قبل اطلاع القسم: يبقى محفوظًا بعلامة واضحة، ولا يُعد جديدًا. */
const CA = { asks:[] };
/* اسم جالية عام («الهندية – الأوردية») له أكثر من منسق: المرشحون منسقو المجموعة نفسها */
const caKey = s => String(s || "").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
const caCands = cm => (S.comms || []).filter(c => c.group && caKey(c.group) === caKey(cm)).map(c => c.name);
const caOpen = cm => !commNames.includes(cm) && caCands(cm).length > 0;
const caOpts = (cm, first) => { const C = caCands(cm), R = commNames.filter(c => !C.includes(c)); return `<option value="">${esc(first)}</option>` + (C.length ? `<optgroup label="منسقو ${esc(cm)}">${C.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</optgroup>` : "") + `<optgroup label="كل الجاليات">${R.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}</optgroup>`; };
function caPanel(){ if (!S.canWrite) return ""; const K = [...S.khatibs].filter(([, k]) => caOpen(k.comm)), A = S.E.filter(e => e.now && caOpen(e.comm)), by = new Map(); if (!K.length && !A.length) return "";
  const put = (cm, t, x) => { if (!by.has(cm)) by.set(cm, { k:[], a:[] }); by.get(cm)[t].push(x); }; K.forEach(x => put(x[1].comm, "k", x)); A.forEach(e => put(e.comm, "a", e));
  const row = (t, id, b, s, cm) => `<label class="ca-r"><span><b>${esc(b)}</b><span class="s">${esc(s)}</span></span><select class="f" data-ca="${esc(t + ":" + id)}" aria-label="${esc("منسق " + b)}">` + caOpts(cm, "حدد المنسق") + `</select></label>`;
  return `<details class="panel ca-p"${S.f.caop ? " open" : ""} data-cap><summary><b>لم يُحدد منسقها</b>${[K.length && arCount(K.length, "مسجد"), A.length && arCount(A.length, "نشاط")].filter(Boolean).map(x => `<span class="chip warn">${esc(x)}</span>`).join("")}<span class="s">تظهر الآن لكل منسقي الجالية كمشتركة. حدد منسق كل واحد لتظهر له وحده.</span></summary>` +
    [...by].map(([cm, v]) => `<section><h4>${esc(cm)}</h4>` + (v.k.length ? `<div class="ca-all"><span class="s">كل مساجد هذه الجالية لمنسق واحد</span><select class="f" data-caall="${esc(cm)}" aria-label="منسق كل المساجد">` + caOpts(cm, "اختر المنسق") + `</select></div>` : "") +
      `<div class="ca-g">` + v.k.map(([id, k]) => row("k", id, k.mosque || "مسجد", [k.area, k.pri && "الخطيب: " + k.pri].filter(Boolean).join(" · "), cm)).join("") + v.a.map(e => row("a", e.id, [e.type, e.lect].filter(Boolean).join(" · "), [e.mosName, daysText(e), e.time].filter(x => x && x !== "—").join(" · "), cm)).join("") + `</div></section>`).join("") + `</details>`; }
async function caSet(keys, comm){ for (const x of keys) { const i = x.indexOf(":"), t = x.slice(0, i), id = x.slice(i + 1);
    if (t === "k") { const k = S.khatibs.get(id); if (!k) continue; const v = { ...k, comm }; await T.put("khatibs", id, v); S.khatibs.set(id, v); }
    else { const a = S.acts.get(id); if (!a) continue; const v = { ...a, comm }; await T.put("acts", id, v); S.acts.set(id, v); } }
  derive(); }
document.addEventListener("change", async ev => { const t = ev.target, D = t.dataset || {}; if (!t.value || (!D.ca && !D.caall)) return; t.disabled = true;
  const keys = D.ca ? [D.ca] : [...S.khatibs].filter(([, k]) => k.comm === D.caall).map(([id]) => "k:" + id);
  if (D.caall && !(await uiDialog({ title:"تحديد المنسق", msg:`تُحدَّد ${arCount(keys.length, "مسجد")} من «${D.caall}» للمنسق «${t.value}».`, ok:"تحديد" }))) { t.disabled = false; t.value = ""; return; }
  try { await caSet(keys, t.value); S.f.caop = 1; const y = scrollY; render(); scrollTo(0, y); toast(`✓ حُدد المنسق: ${t.value}`); } catch (e) { t.disabled = false; writeFail(e); } });
document.addEventListener("toggle", ev => { if (ev.target.dataset?.cap !== undefined) S.f.caop = ev.target.open ? 1 : ""; }, true);
{ const _v = vKhatibs; vKhatibs = function(){ return caPanel() + _v(); }; }

/* ---------- طلبات فتح التسجيل ---------- */
const CA_WHY = { permit:"لم يصدر تصريح الدرس", approval:"لا موافقة مسجلة للدرس", ended:"انتهت موافقة الدرس", soon:"لم تبدأ مدة الموافقة" };
async function caLoad(){ const { data, error } = await sb.rpc("rec_open_list"); if (!error) CA.asks = Array.isArray(data) ? data : []; }
hookOn("boot9", bootLate(() => { caLoad().then(() => { if ($("#drawer").hidden && S.view === "sermrec") render(); }).catch(e => logErr("add361:load", e)); }), "add361:boot");
{ const _l = srecLoad; srecLoad = async function(){ await Promise.all([_l.apply(this, arguments), caLoad()]); }; }
{ const _v = vSermRec; vSermRec = function(){ const L = CA.asks, all = S.srecs, live = all.filter(r => !r.proof?.withdrawn); let h; S.srecs = [...live, ...all.filter(r => r.proof?.withdrawn)]; try { h = _v(); } finally { S.srecs = all; } if (!L.length) return h;
  return `<section class="panel ca-o"><div class="panel-h"><h3>طلبات فتح تسجيل درس</h3><span class="chip warn">${esc(String(L.length))}</span></div>${L.map(x => `<article class="sw-r"><div class="sw-m"><b>${esc(x.label || "درس")}</b><span>${esc([x.by, x.comm].filter(Boolean).join(" · "))}</span><span>${esc("السبب: " + (x.reason || "—"))}</span><span class="s">${esc([CA_WHY[x.why] || "", "اليوم المطلوب " + fmt(x.due), "أُرسل " + fmtTime(x.at)].filter(Boolean).join(" · "))}</span></div>
    ${S.canWrite ? `<div class="sw-a"><input class="f" type="date" id="${esc("ca-d-" + x.id)}" value="${esc(x.due || TODAY)}" min="${esc(TODAY)}" aria-label="متاح حتى"><button type="button" class="btn btn-ok" data-caok="${esc(x.id)}">فتح التسجيل</button><button type="button" class="btn btn-ghost bad-t" data-cano="${esc(x.id)}">رفض</button></div>` : ""}</article>`).join("")}</section>` + h; }; }
document.addEventListener("click", async ev => { const t = ev.target.closest && ev.target.closest("[data-caok],[data-cano]"); if (!t || t.disabled) return; const id = t.dataset.caok || t.dataset.cano, ok = !!t.dataset.caok; if (!ok && !t.dataset.sure) { t.dataset.sure = "1"; t.textContent = "تأكيد الرفض"; return; }
  t.disabled = true; const { error } = await sb.rpc("rec_open_decide", { p_id:id, p_ok:ok, p_due:document.getElementById("ca-d-" + id)?.value || null }); if (error) { t.disabled = false; return toast(/[؀-ۿ]/.test(error.message || "") ? error.message : "تعذّر حفظ القرار، حاول مرة أخرى"); }
  await caLoad(); render(); toast(ok ? "✓ فُتح التسجيل وأُبلغ المنسق" : "رُفض الطلب وأُبلغ المنسق"); });
hookOn("afterRender:chain", function(){ if (S.view !== "sermrec") return; for (const r of S.srecs) if (r.proof?.withdrawn) { const b = document.getElementById("sra-" + r.id); if (b && !b.querySelector(".ca-w")) { b.insertAdjacentHTML("beforeend", `<span class="chip bad ca-w">${esc("تراجع عنه المنسق " + fmtTime(r.proof.withdrawn))}</span>`); b.closest(".sr-i")?.classList.remove("sr-new"); } } }, "add361:wd");


/* لا نَستنتج الربط من تشابه الأسماء أو من نشاط عابر؛ القراءة والكتابة من مرجع ربط المسجد نفسه. */
function mc361Node(tag, value, cls){
  const el=document.createElement(tag); if(value) el.textContent=value; if(cls) el.className=cls; return el;
}
function mc361Err(err){
  if (err?.code==="42501") return "لا تملك صلاحية تغيير ربط هذا المسجد.";
  if (err?.code==="40001") return "تغيّر الربط أثناء عملك؛ افتح المسجد من جديد قبل التعديل.";
  if (err?.code==="23514" || err?.code==="22023") return "تعذّر التحقق من الجالية المختارة. راجع قائمة الجاليات.";
  return "تعذّر تأكيد ربط هذا المسجد. أعد فتحه للتحقق.";
}
const MC361={scope:"",rows:new Map(),pending:null,gen:0};
const mc361Scope=()=>String(S.me?.id || "")+"|"+jlSec();
async function mc361Load(force=false){
  const scope=mc361Scope();
  if(MC361.scope!==scope){++MC361.gen;MC361.scope=scope; MC361.rows=new Map(); MC361.pending=null; MC361.loaded=false;}
  if(MC361.pending) return MC361.pending;
  if(MC361.loaded && !force) return {data:MC361.rows};
  const gen=MC361.gen, job=(async()=>{
    const r=await sb.rpc("mosque_comm_list");
    if(MC361.gen!==gen || MC361.scope!==scope || mc361Scope()!==scope) return {error:true};
    if(r.error || !Array.isArray(r.data)) return {error:r.error || true};
    MC361.rows=new Map(r.data.filter(x=>x?.id).map(x=>[String(x.id),x]));
    MC361.loaded=true; return {data:MC361.rows};
  })();
  MC361.pending=job;
  try{return await job;}catch(_){return {error:true};}finally{if(MC361.pending===job) MC361.pending=null;}
}
function mc361Paint(){
  if(MC361.scope!==mc361Scope()) return;
  if(S.view==="mosques") for(const row of document.querySelectorAll('#view tr[data-open^="mos:"], #view .mq-card[data-open^="mos:"]')){
    row.querySelector("[data-mc361-badge]")?.remove();
    const link=MC361.rows.get(row.dataset.open.slice(4));
    if(link?.comm){ const el=mc361Node("span","الجالية الرئيسية: "+link.comm,"chip ok");el.dataset.mc361Badge="";(row.querySelector(".mq-body") || row.cells?.[1])?.append(el); }
  }
  if(S.view==="p360"&&typeof P3!=="undefined"&&P3.kind==="mos"){
    const head=$("#view .p3-nm"); if(!head)return;
    head.querySelector("[data-mc361-profile]")?.remove();
    const link=MC361.rows.get(String(P3.id));
    if(link?.comm){
      const b=mc361Node("button","الجالية الرئيسية: "+link.comm,"btn btn-ghost");b.type="button";b.dataset.mc361Profile="";
      b.dataset.p360="comm";b.dataset.p3id=encodeURIComponent(link.comm);head.append(b);
    }
  }
  if(S.view==="comm"||(S.view==="p360"&&typeof P3!=="undefined"&&P3.kind==="comm")){
    const comm=S.view==="comm"?S.comm:P3.id;
    const view=$("#view"); if(!view)return;
    view.querySelector("[data-mc361-list]")?.remove();
    const rows=[...MC361.rows.values()].filter(x=>x.comm===comm);
    if(!rows.length)return;
    const panel=mc361Node("section","","panel");panel.dataset.mc361List="";
    panel.append(mc361Node("h3","المساجد التي عُيّنت لها هذه الجالية رئيسية","panel-h"));
    const list=mc361Node("div","","panel-b");
    for (const x of rows){
      const m=S.mosques.find(y=>String(y.id)===String(x.id)); if(!m)continue;
      const btn=mc361Node("button",m.name+(m.area?" · "+m.area:""),"btn btn-ghost");btn.type="button";btn.dataset.open="mos:"+m.id;list.append(btn);
    }
    if(list.childElementCount){panel.append(list);view.append(panel);}
  }
}
let mc361LastView="";
hookOn("afterRender:chain", v=>{
  const fresh=mc361LastView!==v; mc361LastView=v;
  if(!["mosques","comm","p360"].includes(v))return;
  mc361Paint(); void mc361Load(fresh).then(r=>{if(r.data)mc361Paint();});
},"add361:mosqueCommunity");
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden && ["mosques","comm","p360"].includes(S.view)) void mc361Load(true).then(r=>{if(r.data)mc361Paint();});
});
async function mc361Open(id, form){
  const viewer=S.me?.id, dept=jlSec(), host=$("#drawer .drawer-b");
  if (!host) return;
  const panel=mc361Node("section", "", "bn-sec"), title=mc361Node("h4", "", "lk-i");
  const iconEl=document.createElementNS("http://www.w3.org/2000/svg","svg"), use=document.createElementNS("http://www.w3.org/2000/svg","use");
  use.setAttribute("href","#i-users"); iconEl.setAttribute("aria-hidden","true"); iconEl.append(use);
  title.append(iconEl,document.createTextNode(" الجالية الرئيسية للمسجد"));
  const status=mc361Node("p","جارٍ تحميل الربط…","s"); status.setAttribute("role","status"); panel.append(title,status);
  host.prepend(panel);
  const same=()=>S.form===form && jlSec()===dept && S.me?.id===viewer && panel.isConnected;
  let result;
  try { result=await mc361Load(true); }
  catch (_) { if(same()) status.textContent=mc361Err(); return; }
  if (!same()) return;
  if (result.error || !result.data) { status.textContent=mc361Err(result.error); return; }
  let link=result.data.get(String(id)), current=String(link?.comm || "");
  const summary=()=>{ status.textContent=current ? "الجالية الرئيسية حاليًا: " + current : "لم تُعيَّن جالية رئيسية لهذا المسجد."; };
  summary(); if (!S.canWrite) return;
  const label=mc361Node("label","","fld"); label.append(mc361Node("span","الجالية"));
  const choice=mc361Node("select","","f"); choice.setAttribute("aria-label","الجالية الرئيسية للمسجد");
  const fill=()=>{ choice.replaceChildren(); choice.append(new Option("اختر الجالية",""));
    const approved=(S.comms || []).filter(c=>!c.pending).map(c=>c.name);
    for (const n of [...new Set([current,...approved].filter(Boolean))]) choice.append(new Option(n,n,false,n===current));
    if(current) choice.append(new Option("إزالة الربط","__unlink"));
    choice.value=current;
  };
  fill(); label.append(choice); const save=mc361Node("button","حفظ ربط الجالية","btn btn-primary"); save.type="button"; save.disabled=true;
  choice.addEventListener("change",()=>{save.disabled=!choice.value || choice.value===current;});
  save.addEventListener("click",async()=>{
    const selected=choice.value; if (!same() || !selected || selected===current || save.disabled) return;
    save.disabled=true; choice.disabled=true;
    try {
      const comm=selected==="__unlink" ? null : selected;
      if(comm===null && !await uiDialog({title:"إزالة الربط",msg:"تُزال الجالية الرئيسية من دليل المسجد فقط. لن تتغيّر الأنشطة أو صلاحية الوصول.",ok:"إزالة الربط"})) return;
      if(!same())return;
      const {data,error}=await sb.rpc("mosque_comm_set",{p_mosque:String(id),p_comm:comm,p_expected:link?.rev || null});
      if (error || !data || String(data.id)!==String(id) || data.comm!==comm || !data.rev) { if(same())toast(mc361Err(error)); return; }
      if(MC361.scope===viewer+"|"+dept && mc361Scope()===MC361.scope){++MC361.gen;MC361.pending=null;MC361.rows.set(String(id),data);mc361Paint();}
      if(!same())return;
      link=data; current=data.comm || ""; summary(); fill();
      toast(comm===null ? "أُزيل الربط من دليل المسجد." : "حُفظ ربط المسجد بالجالية.");
    } catch (_) { if(same()) toast(mc361Err()); }
    finally { if(same()){ choice.disabled=false; save.disabled=!choice.value || choice.value===current; } }
  });
  panel.append(label,save,mc361Node("p","حفظ الربط لا يغيّر جاليات الأنشطة أو الخطباء المسجلة مسبقًا، ولا يمنح صلاحيات.","hint"));
}
const _listForm361mc=listForm;
listForm=function(kind,id){
  const ret=_listForm361mc.apply(this,arguments);
  if(kind==="mos" && id!==undefined && S.form?.kind==="list" && S.form.i>=0) void mc361Open(id,S.form);
  return ret;
};
