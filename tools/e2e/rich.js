function extra(){
  const D = window.__DB, iso = d => d.toISOString().slice(0, 10), day = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); }, ts = n => day(n) + "T09:00:00Z";
  const P = (id, username, name, role, dept) => ({ id, username, name, role, dept, active: true, title: "", can_permit: false, created_at: "2026-01-01T00:00:00Z" });
  D.profiles.push(P("u6", "view_com", "مطّلع الجاليات", "viewer", "com_m"), P("u7", "mgr_com", "مدير بلا صلاحيات مالية", "admin", "com_m"));
  const ref = (id, list) => { const r = D.refs.find(x => x.id === id); if (r) r.data.list = list; };
  ref("mosques", [{ id: "m1", name: "عبدالله المبارك", area: "الصالحية", gov: "العاصمة" }, { id: "m2", name: "الدولة الكبير", area: "القبلة", gov: "العاصمة" }, { id: "m3", name: "النور", area: "حولي", gov: "حولي" }]);
  ref("comms", [{ name: "الهندية" }, { name: "الفلبينية" }, { name: "البنغالية" }]);
  ref("docs", [{ no: "2611-50", date: day(-40), subj: "موافقة دروس", comm: "الهندية", start: day(-38), end: day(140) }, { no: "2611-77", date: day(-9), subj: "موافقة درس", comm: "الفلبينية", start: day(-5), end: day(170) }]);
  ref("coords", [{ id: "c1", name: "منسق تجريبي", comm: "الهندية", status: "حالي" }, { id: "c2", name: "منسق ثان", comm: "الفلبينية", status: "حالي" }]);
  const A = (id, n, o) => ({ id, dept: "com_m", data: { n, type: "درس ديني", comm: "الهندية", mosque: "m1", lect: "الشيخ أحمد", time: "بعد صلاة العشاء", days: [1, 3], status: "مجدول", start: "", end: "", ...o } });
  D.acts.push(A("a1", 1, { doc: "2611-50" }), A("a2", 2, { doc: "2611-77", comm: "الفلبينية", mosque: "m2" }), A("a3", 3, { type: "محاضرة دينية", comm: "البنغالية", mosque: "m3", start: day(-60), end: day(-2), lect: "الشيخ محمد" }));
  for (let i=4;i<26;i++) D.acts.push(A("a"+i,i,{doc:i%3?"2611-50":"2611-77",comm:["الهندية","الفلبينية","البنغالية"][i%3],mosque:"m"+(1+i%3),lect:["أحمد عبدالله التجريبي","محمد سالم التجريبي","خالد يوسف التجريبي"][i%3],type:["درس ديني","محاضرة دينية","دورة علمية","ندوة"][i%4],days:[i%7],time:["بعد صلاة العشاء","بعد صلاة المغرب","بعد صلاة العصر"][i%3]}));
  for (let i=2;i<14;i++) D.khatibs.push({id:"k"+i,data:{mosque:"m"+(1+i%3),pri:["أحمد عبدالله التجريبي","محمد سالم التجريبي"][i%2],bak:"خالد يوسف التجريبي",pid:"280010112345",lang:"الأردية",comm:["الهندية","الفلبينية","البنغالية"][i%3],area:"حولي",gov:"حولي"}});
  D.khatibs.push({ id: "k1", data: { mosque: "m1", name: "خطيب تجريبي", lang: "الأردية", comm: "الهندية" } });
  D.permits = [{ id: "p1", no: "P-2611-001", act_id: "a1", until: day(6), revoked: false, issued_at: ts(-35), issued_by: "u1", code: "12345678", data: { mosque: "عبدالله المبارك", sheikh: "الشيخ أحمد", comm: "الهندية" } }];
  for (let i=2;i<12;i++) D.permits.push({id:"p"+i,no:"P-2611-0"+(10+i),act_id:"a"+i,until:day(i*9-20),revoked:false,issued_at:ts(-i),issued_by:"u1",code:"1234567"+i,data:{mosque:"مسجد النور، حولي",sheikh:"محمد سالم التجريبي",comm:"الفلبينية",time:"بعد صلاة العشاء"}});
  D.requests=D.requests||[]; for (let i=2;i<9;i++) D.requests.push({id:"r"+i,no:41+i,status:["جديد","بانتظار الموافقة","معتمد"][i%3],created_at:ts(-i),updated_at:ts(-i),data:{src:"portal",org:"",comm:["الهندية","الفلبينية"][i%2],coord:"منسق تجريبي",kind:"جديد",subj:"طلب درس أسبوعي في مسجد النور",date:day(-i),acts:[]}});
  (D.requests = D.requests || []).push({ id: "r1", no: 41, status: "جديد", created_at: ts(-6), updated_at: ts(-6), data: { org: "مركز الجالية الهندية", comm: "الهندية", coord: "منسق تجريبي", subj: "طلب درس أسبوعي", date: day(-6), acts: [] } });
  /* المعرّفات في الخادم uuid مع رقم تسلسلي no (seed.js يستعمل أرقامًا): نوحّدها هنا كالإنتاج */
  const U = (t, i) => `00000000-0000-4000-8000-${t}${String(i).padStart(11, "0")}`;
  D.tasks.forEach(t => { t.no = t.no || t.id; t.id = U(1, t.id); t.assigner = t.assigner || "u1"; });
  D.watheqa_outbox.forEach(t => { t.no = t.no || t.id; t.id = U(2, t.id); });
  D.tasks.push({ id: U(1, 7), no: 7, title: "متابعة إصدار تصاريح الجالية الهندية", assignee: "u1", assigner: "u1", due: day(-4), status: "جديدة", waiting: null, created_at: ts(-10) });
  D.halls = [{ id: "h1", name: "قاعة القسم", cap: 40 }];
  D.bookings = [{ id: U(3, 41), hall: "h1", day: day(1), t_from: "18:00", t_to: "20:00", status: "مبدئي", created_by: "u1", created_at: ts(-3), data: { title: "لقاء الجالية الفلبينية" } }];
  D.questions = [{ id: U(4, 1), no: 1, from_id: "u5", to_id: "u1", body: "سؤال تجريبي عن موافقة الجالية", answer: null, link: null, seen_at: null, answered_at: null, created_at: ts(-2), dept: "com_m" }];
  const R = (kind, title, reason, view, ref, o) => ({ kind, title, reason, evidence: reason, prio: "عالٍ", impact: "", owner: null, action: "", view, ref, at: ts(-3), due: null, needs_mgr: false, st: "open", score: 5, age_days: 3, skey: kind + ":" + ref, ...o });
  const radar = [R("permit_expiring", "تصريح ينتهي قريبًا لنشاط جارٍ", "ينتهي التصريح خلال 6 يوم", "acts", "a1"), R("coord_request", "طلب منسق بلا بت", "مضى 6 يوم بلا قرار", "inbox", "r1"), R("task_overdue", "مهمة متأخرة", "تجاوزت موعدها", "tasks", U(1, 7), { owner: "u1" })];
  const oblig = [{ kind: "request_reply", title: "طلب منسق بلا رد", reason: "الحالة: جديد", ref: "ط-41", ref_date: day(-6), due: day(-3), owner: null, owner_label: "موظف القسم", action: "", view: "inbox" }];
  D.rpcFns = Object.assign(D.rpcFns || {}, {
    my_perms: () => (window.__PERMS || []), radar_sync: () => radar, radar_items: () => radar, radar_stats: () => [{ resolved_7: 1, resolved_30: 3, avg_open_days: 4 }],
    obligations_list: () => oblig, booking_board: () => [], finance_gaps: () => [], health_summary: () => ({ events: [], jobs: [], leases: [] }),
    act_exec: () => ({}), tx_list_cls: a => (D.tx || []).map(r => ({ ...r, cls: r.late > 0 ? "late" : r.open ? "open" : "done", closed: null, nconf: (r.links || []).length, nsug: 0 })) });
  /* تقليد XLSX والطباعة والتنزيل وwindow.open وclipboard: كل استدعاء يُعدّ أثرًا للزر */
  const FX = window.__FX = { xlsx: 0, print: 0, dl: 0, open: 0, clip: 0, log: [] };
  const wb = () => ({ SheetNames: [], Sheets: {} });
  window.XLSX = { __styled: true, utils: { book_new: wb, json_to_sheet: r => ({ r }), aoa_to_sheet: r => ({ r }), sheet_add_json: () => {}, encode_cell: () => "A1", sheet_to_csv: () => "", book_append_sheet: (b, s, n) => { b.SheetNames.push(n); b.Sheets[n] = s; } },
    write: () => { FX.xlsx++; return new Uint8Array(4); }, writeFile: (b, n) => { FX.xlsx++; FX.log.push("xlsx:" + n); }, read: () => wb() };
  window.print = () => { FX.print++; };
  window.open = () => { FX.open++; return { document: { write() {}, close() {}, open() {} }, focus() {}, print() { FX.print++; }, close() {}, addEventListener() {}, location: {} }; };
  const _click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function(){ if (this.download || /^blob:|^data:/.test(this.href)) { FX.dl++; FX.log.push("dl:" + this.download); return; } return _click.call(this); };
  try { Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { FX.clip++; }, readText: async () => "", write: async () => { FX.clip++; } } }); } catch (_) {}
  window.confirm = () => { FX.confirm = (FX.confirm || 0) + 1; return false; };   /* الإلغاء: لا حذف فعلي أثناء المسح */
  window.prompt = () => { FX.prompt = (FX.prompt || 0) + 1; return null; };
  window.alert = () => { FX.alert = (FX.alert || 0) + 1; };
}
extra();