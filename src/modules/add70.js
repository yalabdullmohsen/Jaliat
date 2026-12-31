/* ===== v70: تسجيلات الخطب والدروس: تبويب «حسب المنسق» (منسق ← مساجده، مربوط بمساجد الخطباء)، مزامنة فورية، الترجمة ظاهرة، وإلغاء «موضوع الجمعة المعتمد» ===== */
let srecCh = null;
function srecLive(){ try { if (srecCh) sb.removeChannel(srecCh);
  srecCh = sb.channel("srecs").on("postgres_changes", { event:"*", schema:"public", table:"sermon_recs" }, p => { const n = p.new;
    if (p.eventType === "DELETE") S.srecs = S.srecs.filter(x => x.id !== p.old?.id);
    else if (n?.id && n.comm !== "__test__" && (!n.dept || n.dept === jlSec())) { const o = S.srecs.find(x => x.id === n.id); S.srecs = [{ ...(o || {}), ...n, lite:n.translation === undefined && !!o?.lite }, ...S.srecs.filter(x => x.id !== n.id)].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))); }
    if (srecOpen() && $("#drawer").hidden) render(); }).subscribe(); } catch (e) { logErr("add70:8", e); } }
hookOn("boot9", () => { srecLive(); }, "add70:_boot70");
/* احتياط إن لم يُفعَّل البث الفوري على الجدول: تحديث كل دقيقة والصفحة مفتوحة */
setInterval(() => { if (srecOpen() && !document.hidden && $("#drawer")?.hidden) srecLoad().then(() => { if (srecOpen() && $("#drawer").hidden) render(); }).catch(e => (logErr("add70", e))); }, 60000);

/* ---- v384 (طلب يوسف 16/12/2026): ثلاثة تبويبات فقط (تسجيل الخطب، تسجيل الدروس، الكل) والبحث ---- */
const SR70 = [["sermon", "تسجيل الخطب"], ["lesson", "تسجيل الدروس"], ["all", "الكل"]];
const srKind = r => r.kind || "sermon", srTab = () => SR70.some(x => x[0] === S.f.srtab) || S.f.srtab === "kh" ? S.f.srtab : "all";
/* التسجيلات بشهر الحدث في الكويت. لا نعتبر العينة الحديثة أرشيفًا كاملاً. */
const SRM70={scope:"",choice:"",auto:false,month:"",options:[],rows:[],gen:0};
const SRM_NAMES70=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const srMonthScope70=()=>String(S.me?.id||"")+"|"+jlSec(), srMonthDept70=(r,dept)=>!r.dept||r.dept===dept, srMonthValid70=s=>/^\d{4}-(0[1-9]|1[0-2])$/.test(s);
function srMonthDate70(s){
 const d=new Date(s||"");if(!Number.isFinite(d.getTime()))return "";
 const p=new Intl.DateTimeFormat("en",{timeZone:"Asia/Kuwait",year:"numeric",month:"2-digit"}).formatToParts(d);
 return p.find(x=>x.type==="year").value+"-"+p.find(x=>x.type==="month").value;
}
function srMonthKey70(r){
 const f=String(r.fri||"");return /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(f)?f.slice(0,7):srMonthDate70(r.recorded_at)||srMonthDate70(r.created_at);
}
function srMonthRange70(m){
 const [y,n]=m.split("-").map(Number);
 return [m+"-01",(n===12?y+1:y)+"-"+String(n===12?1:n+1).padStart(2,"0")+"-01"];
}
const srMonthLabel70=x=>SRM_NAMES70[Number(x.slice(5))-1]+" "+x.slice(0,4);
const srMonthClean70=r=>{if(r.error||r.complete===false)throw Error("recordings-incomplete");return r.data||[];};
function srMonthState70(){
 const scope=srMonthScope70();
 if(SRM70.scope!==scope)Object.assign(SRM70,{scope,choice:"",auto:false,month:"",options:[],rows:[],loaded:false,pending:false,error:false,indexError:false,indexDone:false,indexPending:false,gen:SRM70.gen+1});
 return SRM70;
}
function srMonthRender70(){if(!srecOpen())return;if($("#drawer")?.hidden)render();else setTimeout(srMonthRender70,1000)}
/* لا انتظار مفتوح: قراءة بلا رد خلال 25 ثانية عطلٌ يظهر معه زر إعادة التحميل */
const srMonthWait70=p=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(Error("recordings-timeout")),25000)})]).finally(()=>clearTimeout(t))};
function srMonthMerge70(rows){
 const merged=new Map((S.srecs||[]).map(x=>[x.id,x])); for(const x of rows)merged.set(x.id,x);
 S.srecs=[...merged.values()].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
}
async function srMonthIndex70(){
 const m=srMonthState70(),scope=m.scope,dept=jlSec(); if(m.indexDone||m.indexPending)return; m.indexPending=true;
 try {
  const r=srMonthClean70(await srMonthWait70(sbAll("sermon_recs",{select:"id,fri,recorded_at,created_at",filter:q=>q.eq("dept",dept).neq("comm","__test__")})));
  if(scope!==srMonthScope70()||scope!==m.scope)return;
  m.options=[...new Set(r.map(srMonthKey70).filter(Boolean))].sort().reverse();m.indexError=false;
 }catch(e){logErr("add70:index",e);if(scope!==m.scope)return;m.indexError=true}
 finally {if(scope===m.scope&&scope===srMonthScope70()){
  m.indexPending=false;m.indexDone=true;
  if(!m.choice){const actual=srMonthDate70(new Date());m.choice=m.options.includes(actual)?actual:m.options[0]||actual;m.auto=true;}
  void srMonthLoad70();srMonthRender70();
 }}
}
async function srMonthLoad70(force=false){
 const m=srMonthState70(),scope=m.scope,ym=m.choice,dept=jlSec();if(!srMonthValid70(ym))return;
 if(!force&&m.month===ym&&(m.loaded||m.pending||m.error))return;
 const gen=++m.gen;m.month=ym;m.pending=true;m.error=false;if(!force)m.loaded=false;
 try{
  const [a,z]=srMonthRange70(ym),from=a+"T00:00:00+03:00",until=z+"T00:00:00+03:00";
  const terms="and(fri.gte."+a+",fri.lt."+z+"),and(fri.is.null,recorded_at.gte."+from+",recorded_at.lt."+until+"),and(fri.is.null,recorded_at.is.null,created_at.gte."+from+",created_at.lt."+until+")";
  const r=srMonthClean70(await srMonthWait70(sbAll("sermon_recs",{filter:q=>q.eq("dept",dept).neq("comm","__test__").or(terms),order:[["created_at",false]]})));
  if(gen!==m.gen||scope!==srMonthScope70())return;
  const next=r.filter(x=>srMonthDept70(x,dept)&&srMonthKey70(x)===ym),ids=new Set(next.map(x=>x.id));S.srecs=S.srecs.filter(x=>srMonthKey70(x)!==ym||ids.has(x.id));
  m.rows=next;srMonthMerge70(next);m.loaded=true;
 }catch(e){logErr("add70:month",e);if(gen===m.gen&&scope===srMonthScope70())m.error=true}
 finally{if(gen===m.gen&&scope===srMonthScope70()){m.pending=false;srMonthRender70()}}
}
function srMonthControl70(m){
 const current=srMonthDate70(new Date()), [y,mo]=current.split("-").map(Number);
 const recentMonths=Array.from({length:12},(_,i)=>{const ix=y*12+mo-1-i;return Math.floor(ix/12)+"-"+String(ix%12+1).padStart(2,"0");});
 const keys=[...new Set([...recentMonths,...m.options,...S.srecs.map(srMonthKey70),m.choice].filter(srMonthValid70))].sort().reverse();
 const value=m.choice||current, opt=(k,l)=>'<option value="'+esc(k)+'"'+(value===k?' selected':'')+'>'+esc(l)+'</option>';
 return '<div class="toolbar"><label class="fld"><span>شهر الخطبة أو الدرس (بتوقيت الكويت)</span><select class="f" id="sr-month-filter">'+keys.map(x=>opt(x,srMonthLabel70(x))).join("")+opt("recent","عرض أحدث 300 تسجيل (بدون شهر)")+'</select></label>'+(m.error||m.indexError?'<button type="button" class="btn" data-srmonth-retry>إعادة تحميل التسجيلات</button>':'')+'</div>';
}
document.addEventListener("change",ev=>{
 const t=ev.target;if(t.id!=="sr-month-filter"||!(t.value==="recent"||srMonthValid70(t.value)))return;
 const m=srMonthState70(); if(m.choice===t.value)return;m.choice=t.value; m.auto=false; m.month="";m.pending=m.loaded=m.error=false;++m.gen;
 void srMonthLoad70();render();
});
document.addEventListener("click",ev=>{
 if(!ev.target.closest("[data-srmonth-retry]"))return;
 const m=srMonthState70(); if(m.indexError){m.indexDone=false;void srMonthIndex70();}
 if(m.error)void srMonthLoad70(true);
});
function srFiltered(source=S.srecs){ const f = S.f, q = String(f.srq || "").trim(), t = srTab(); const cn = {}; S.coords.forEach(k => { (cn[k.comm] = cn[k.comm] || []).push(k.name || ""); });
  return source.filter(r => r.comm !== "__test__" && (t === "all" || srKind(r) === t) && (!f.srcm || r.comm === f.srcm)
    && (!q || qhas([r.khatib, r.comm, r.mosque, r.summary, r.translation, r.flags, r.proof?.by, (cn[r.comm] || []).join(" ")].filter(Boolean).join(" "), q))); }
document.addEventListener("input", ev => { if (ev.target.id !== "sr-q") return; S.f.srq = ev.target.value; clearTimeout(window.__srqT); window.__srqT = setTimeout(() => { render(); const e = $("#sr-q"); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }, 250); });
document.addEventListener("click", ev => { if (!ev.target.closest("[data-srclr]")) return; delete S.f.srcm; render(); });
/* شهر اختاره النظام لا الموظف: ينتقل إلى الشهر الجديد مع وصول أول تسجيل فيه */
function srMonthRoll70(m){ const now=srMonthDate70(new Date()),dept=jlSec(); if(m.auto&&m.choice<now&&S.srecs.some(r=>r.comm!=="__test__"&&srMonthDept70(r,dept)&&srMonthKey70(r)===now))m.choice=now; }
function srecMonth70(){ const m=srMonthState70();void srMonthIndex70(); srMonthRoll70(m); if(m.choice&&m.month!==m.choice)void srMonthLoad70(); if(m.choice==="recent"&&!m.txt&&S.srecs.some(r=>r.lite)){m.txt=true;void srecText(S.srecs.slice(0,300)).then(ok=>{m.txt=!ok;if(ok)srMonthRender70();});} const t = srTab(), dept=jlSec(), all = S.srecs.filter(r => srMonthDept70(r,dept) && r.comm !== "__test__" && (m.choice==="recent" || (m.loaded && srMonthKey70(r)===m.choice))).slice(0,m.choice==="recent"?300:undefined), n = k => k === "all" ? all.length : all.filter(r => srKind(r) === k).length;
  const head = srMonthControl70(m) + `<div class="toolbar sr-fl"><div class="seg">${SR70.map(x => `<button type="button" class="${t === x[0] ? "on" : ""}" data-srtab="${esc(x[0])}">${esc(x[1])} <span class="num">${esc(String(n(x[0])))}</span></button>`).join("")}</div>
    <div class="search"><svg aria-hidden="true"><use href="#i-search"/></svg><input class="f" id="sr-q" type="search" placeholder="ابحث: خطيب، مسجد، جالية، منسق، أو كلمة من الترجمة" value="${esc(S.f.srq || "")}" autocomplete="off"></div>${S.f.srcm ? `<button type="button" class="btn" data-srclr>${esc(S.f.srcm)} ×</button>` : ""}</div>`;
  if (t === "kh") return head + vKhRecord();   /* يُفتح من تنبيه صفحة المكافآت */
  if(m.choice!=="recent"&&!m.loaded){if(m.error)return head+'<div class="check warn">تعذّر تحميل تسجيلات هذا الشهر كاملة.</div>';return head+'<div class="loading">جارٍ تحميل تسجيلات الشهر…</div>';}
  const warning=m.error?'<div class="check warn">تعذّر تحديث الشهر، وهذه آخر نتائج مؤكدة.</div>':"";
  const L = srFiltered(all); if (!L.length) return head + warning + (all.length?'<div class="empty">لا توجد تسجيلات مطابقة للفلاتر.</div>':'<div class="empty">لا توجد تسجيلات في الفترة المختارة.</div>');

  const keep = S.srecs; S.srecs = L; try { return head + warning + srecTour() + vSermRec0(); } finally { S.srecs = keep; } }

/* ---- ربط مساجد الخطباء بكشف المساجد (صفحة المساجد نفسها في add198) ---- */
const mkM = m => nkey(String(m).replace(/^مسجد\s+/, ""));
/* ربط مساجد الخطباء (وهي نفسها مساجد مكافآت الخطب) بكشف المساجد: تطابق تام، ثم تطابق جزئي إن كان وحيدًا */
/* بلا ذاكرة: تصحيح اسم مسجد أو خطيب يظهر فورًا ولو وصل من موظف آخر، والحساب مرة واحدة في كل رسم */
function mosLink(){ const byKey = new Map(), ids = new Map(), lost = []; S.mosques.forEach(m => { const k = mkM(m.name); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(m); });
  /* أسماء متكررة (مثل «الصحابة» في أبو حليفة والشرق): يُفضَّل المسجد الذي تطابق منطقته أو محافظته */
  const pick = (L, k) => !L ? null : L.length === 1 ? L[0] : L.find(m => k.area && (m.area || "").includes(k.area)) || L.find(m => k.area && k.area.includes(m.area || "\u0000")) || L.find(m => k.gov && m.gov === k.gov) || null;
  /* JL-MOS-BLK: رقم القطعة في اسم مسجد الخطيب («مزيد هلال العتيبي ق7» أو «(ق7)») يُفصل عن الاسم ويُرجَّح به المسجد الذي منطقته أو اسمه فيه القطعة نفسها */
  const blkRe = /\s*\(?\s*ق\s*(\d+)\s*\)?\s*$/, blkOf = s => { const x = String(s || "").match(/ق\s*(\d+)/); return x ? x[1] : ""; };
  const pickB = (L, k, b) => { if (!L || !b) return pick(L, k); const hit = L.filter(m => blkOf(m.area) === b || blkOf(m.name) === b); return hit.length ? hit.sort((x, y) => (y.gov ? 1 : 0) - (x.gov ? 1 : 0))[0] : pick(L, k); };
  for (const [id, k] of S.khatibs) { const raw = String(k.mosque || ""), b = blkOf((raw.match(blkRe) || [""])[0]), key = mkM(b ? raw.replace(blkRe, "") : raw); let m = pickB(byKey.get(key), k, b);
    if (!m && key.length >= 3) { const c = S.mosques.filter(x => { const a = mkM(x.name); return a.length >= 3 && (a.includes(key) || key.includes(a)); }); if (c.length === 1) m = c[0]; }
    if (m) { if (!ids.has(m.id)) ids.set(m.id, []); ids.get(m.id).push(String(id)); } else lost.push(k.mosque || String(id)); }
  return { ids, lost }; }
