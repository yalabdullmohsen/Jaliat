const P = (id, username, name, role, dept) => ({ id, username, name, role, dept, active: true, title: "", can_permit: false, created_at: "2026-01-01T00:00:00Z" });
window.__DB = {
  depts: [{code:"all",name:"إدارة العلاقات الخارجية",parent:null,ord:0,kinds:[]},{code:"ctl_ext",name:"مراقبة العلاقات الخارجية",parent:"all",ord:10,kinds:[]},
   {code:"ext_research",name:"قسم البحوث والمنظمات الدولية",parent:"ctl_ext",ord:11,kinds:["بحوث ودراسات","منظمات دولية","كتب ومراسلات","مهام ومتابعة"]},
   {code:"ext_aid",name:"قسم المعونات والمنح الدراسية",parent:"ctl_ext",ord:12,kinds:["مشاريع ومعونات","منح دراسية","طلاب دارسون","كتب ومراسلات","مهام ومتابعة"]},
   {code:"ctl_com",name:"مراقبة الجاليات",parent:"all",ord:20,kinds:[]},{code:"com_m",name:"قسم الجاليات ورعاية المهتدين وطلبة البعوث - رجال",parent:"ctl_com",ord:21,kinds:[]}],
  profiles: [P("u1","yousef","يوسف","admin","all"),P("u2","mgr_aid","مدير المعونات","admin","ext_aid"),P("u3","emp_aid","موظف معونات","editor","ext_aid"),P("u4","emp_res","موظف بحوث","editor","ext_research"),P("u5","emp_com","موظف جاليات","editor","com_m")],
  dept_items: [
   {id:"i1",dept:"ext_aid",kind:"منح دراسية",title:"منحة الكويت للدراسة",status:"قيد التنفيذ",data:{due:"2026-11-01",log:[]},created_at:"2026-10-05T08:00:00Z",updated_at:"2026-11-02T08:00:00Z"},
   {id:"i2",dept:"ext_aid",kind:"مشاريع ومعونات",title:"مشروع بئر ماء",status:"منجز",data:{done_at:"2026-11-05",due:"2026-11-10"},created_at:"2026-11-01T08:00:00Z",updated_at:"2026-11-05T08:00:00Z"},
   {id:"i3",dept:"ext_research",kind:"بحوث ودراسات",title:"بحث سري للبحوث",status:"بانتظار رد",data:{party:"المنظمة الدولية"},created_at:"2026-11-03T08:00:00Z",updated_at:"2026-11-03T08:00:00Z"}],
  notes: [{id:"n_com",data:{title:"ملاحظة الجاليات",prio:"عالية",status:"مفتوحة",date:"2026-11-01",body:"x"},dept:"com_m"},{id:"n_aid",data:{title:"ملاحظة المعونات",prio:"متوسطة",status:"مفتوحة",date:"2026-11-02",body:"y"},dept:"ext_aid"},{id:"n_res",data:{title:"ملاحظة البحوث",prio:"متوسطة",status:"مفتوحة",date:"2026-11-02",body:"z"},dept:"ext_research"}],
  audit: [{id:1,at:"2026-11-02T08:00:00Z",user_id:"u3",tbl:"dept_items",row_id:"i1",action:"UPDATE",summary:"منحة الكويت للدراسة",dept:"ext_aid"},{id:2,at:"2026-11-03T08:00:00Z",user_id:"u4",tbl:"dept_items",row_id:"i3",action:"INSERT",summary:"بحث سري للبحوث",dept:"ext_research"},{id:3,at:"2026-11-03T09:00:00Z",user_id:"u5",tbl:"acts",row_id:"a1",action:"INSERT",summary:"درس الجاليات",dept:"com_m"}],
  od_saves: [], dept_backups: [{id:1,dept:"ext_aid",at:"2026-11-08T21:05:00Z",data:{tables:{dept_items:[{id:"i1",dept:"ext_aid",title:"منحة",kind:"منح دراسية",status:"جديد",data:{a:1}}]}}}], feature_requests: [], tasks: [{id:1,title:"مهمة جاليات متأخرة",assignee:"u5",due:"2026-11-01",status:"جديدة",waiting:null,created_at:"2026-10-30T08:00:00Z"},{id:2,title:"طلب اعتماد رئيس القسم",assignee:"u5",due:"2026-12-01",status:"جديدة",waiting:"mgr",created_at:"2026-11-08T08:00:00Z"}], watheqa_outbox: [{id:1,subj:"كتاب منحة دراسية",to_whom:"وزارة الخارجية",status:"drafted",created_by:"u5",created_at:"2026-11-09T08:00:00Z"}], my_notes: [], acts: [], khatibs: [], refs: [{id:"mosques",data:{list:[]}},{id:"docs",data:{list:[]}},{id:"comms",data:{list:[]}},{id:"coords",data:{list:[]}}],
};
<<<<<<< HEAD

// v225: معاملات اصطناعية لمركز المعاملات (tx_list / tx_timeline في fake.js) — أسماء وأرقام وهمية، بلا أرقام مدنية ولا هواتف
{
  const L = (t, id, label, st, via) => ({ t, id, label, st: st || "مؤكد", via });
  const R = (o) => ({ party:"", subj:"", owner:null, due:null, late:0, natt:0, links:[], next_step:"لا إجراء مطلوب", next_tok:null, why:"", open:false, wid:null, ...o });
  window.__DB.tx = [
    R({ ref:"ap:2611-7001", no:"2611-7001", src:"approval", kind:"موافقة", party:"الجالية الهندية – المليبارية", subj:"موافقة درس ديني أسبوعي، الجالية الهندية", at:"2026-11-24", status:"بانتظار التصريح", owner:"u5", due:"2026-11-27", late:13, natt:2, wid:"w7001",
      next_step:"إصدار التصريح", next_tok:"pact:a1", why:"2 نشاط جارٍ بلا تصريح", open:true,
      links:[L("wq","w6990","طلب 2611-6990","مؤكد","يذكر الرقم مرجعًا"), L("act","a1","درس ديني · مسجد النور · الشيخ محمد","مؤكد","رقم الموافقة في النشاط"), L("act","a2","حلقة تحفيظ · مسجد الفاروق · الشيخ أحمد","مؤكد","رقم الموافقة في النشاط"), L("task","t1","مهمة 31: إصدار تصريح درس الجالية","مؤكد","مهمة إصدار التصريح"), L("act","a9","درس ديني · مسجد الرحمة","مقترح","نفس الجالية بلا رقم موافقة")] }),
    R({ ref:"wq:w7102", no:"2612-7102", src:"wq", kind:"كتاب وارد", party:"إدارة المساجد", subj:"طلب إفادة عن نشاط دعوي في مسجد الهدى خلال شهر ديسمبر", at:"2026-12-01", status:"لم يُتخذ إجراء", owner:null, due:"2026-12-08", late:2, natt:1, wid:"w7102",
      next_step:"دراسة الكتاب واتخاذ إجراء", next_tok:"wq:w7102", why:"حالته في وثيقة: لم يُتخذ إجراء", open:true, links:[L("wq","w7050","صادر 2611-7050","مقترح","رقم المرجع بترتيب معكوس")] }),
    R({ ref:"wq:w7110", no:"2612-7110", src:"wq", kind:"كتاب طلب", party:"رئيس قسم البرامج الثقافية", subj:"طلب الموافقة على دورة علمية للجالية الفلبينية في قاعة القسم", at:"2026-12-03", status:"قيد المعالجة", owner:"u1", due:"2026-12-17", late:0, natt:3, wid:"w7110",
      next_step:"متابعة الرد على الكتاب", next_tok:"wq:w7110", why:"لا رد مسجل على الكتاب", open:true, links:[L("booking","b1","دورة علمية · 2026-12-20 · مبدئي","مؤكد","الحجز مربوط بالكتاب"), L("task","t2","مهمة 33: متابعة رد البرامج الثقافية","مؤكد","مهمة الكتاب")] }),
    R({ ref:"ap:2610-6800", no:"2610-6800", src:"approval", kind:"موافقة", party:"الجالية البنغالية", subj:"موافقة محاضرات شهرية، الجالية البنغالية", at:"2026-10-14", status:"سارية", owner:"u5", due:"2026-12-18", late:0, natt:0, wid:"w6800",
      next_step:"تجديد الموافقة قبل انتهاء التصريح", next_tok:"permit:p1", why:"أقرب تصريح ينتهي 2026-12-18", open:true,
      links:[L("act","a3","محاضرة شهرية · مسجد السلام","مؤكد","رقم الموافقة في النشاط"), L("permit","p1","تصريح JL-20261015-004 حتى 2026-12-18","مؤكد","تصريح النشاط")] }),
    R({ ref:"rq:r1", no:"ط-41", src:"request", kind:"طلب منسق", party:"الجالية الإندونيسية · منسق الجالية", subj:"طلب درس أسبوعي للنساء", at:"2026-12-06", status:"جديد", due:"2026-12-09", late:1, natt:2,
      next_step:"البت في الطلب", next_tok:"req:r1", why:"الطلب بحالة «جديد»", open:true, links:[L("approval","2612-7200","موافقة 2612-7200 · الجالية الإندونيسية","مقترح","موافقة لاحقة لنفس الجالية")] }),
    R({ ref:"pp:p77", no:"ت-9a1b2c", src:"profile", kind:"تعديل بيانات منسق", party:"الجالية السريلانكية", subj:"طلب تعديل بيانات منسق", at:"2026-12-09", status:"بانتظار البت", due:"2026-12-12", next_step:"اعتماد التعديل أو رفضه", next_tok:"portal", why:"طلب تعديل بلا قرار", open:true }),
    R({ ref:"wq:w6500", no:"2609-6500", src:"wq", kind:"رد وارد", party:"مدير إدارة العلاقات الخارجية", subj:"الرد على طلب إقامة معرض تعريفي بالإسلام", at:"2026-09-20", status:"منجز", natt:1, wid:"w6500", why:"وُسم منجزًا في متابعة الكتب" }),
    R({ ref:"ap:2607-5050", no:"2607-5050", src:"approval", kind:"موافقة", party:"الجالية الباكستانية", subj:"موافقة درس ديني، الجالية الباكستانية", at:"2026-07-30", status:"منتهية", wid:"w5050", why:"انتهت مدة الموافقة",
      links:[L("act","a4","درس ديني · مسجد البلقيس","مؤكد","رقم الموافقة في النشاط"), L("permit","p2","تصريح JL-20260801-002 حتى 2026-11-30","مؤكد","تصريح النشاط")] }),
  ];
  for (let i = 0; i < 14; i++) window.__DB.tx.push(R({ ref:`wq:w80${i}`, no:`2611-80${10 + i}`, src:"wq", kind:i % 3 ? "كتاب صادر" : "مذكرة داخلية", party:i % 2 ? "إدارة الشؤون الإدارية" : "قسم الجاليات", subj:`كتاب متابعة رقم ${i + 1} بشأن تنظيم أنشطة الجاليات`, at:`2026-11-${String(28 - i).padStart(2, "0")}`, status:"مكتمل", wid:`w80${i}`, why:"مكتمل في وثيقة" }));
  window.__DB.tx_events = { "ap:2611-7001": [
    { at:"2026-11-20", title:"كتاب مرتبط: طلب 2611-6990", detail:"طلب موافقة على درس ديني للجالية الهندية", src:"وثيقة", tok:"wq:w6990" },
    { at:"2026-11-24", title:"تاريخ الكتاب 2611-7001", detail:"موافقة درس ديني أسبوعي", src:"وثيقة", tok:"wq:w7001" },
    { at:"2026-11-24", title:"تاريخ الموافقة 2611-7001", detail:"الجالية الهندية – المليبارية", src:"الموافقات", tok:"doc:2611-7001" },
    { at:"2026-11-25T09:40", title:"إضافة نشاط", detail:"درس ديني · مسجد النور", src:"سجل التدقيق", who:"u5", tok:"act:a1" },
    { at:"2026-11-25T10:05", title:"إنشاء المهمة 31", detail:"إصدار تصريح درس الجالية", src:"المهام", who:"u1", tok:"task:t1" },
    { at:"2026-11-27", title:"موعد المهمة 31", detail:"جديدة", src:"المهام", who:"u5", tok:"task:t1" },
    { at:"2026-11-26", title:"بداية سريان الموافقة", detail:"", src:"الموافقات", tok:"doc:2611-7001" },
    { at:"2027-05-24", title:"نهاية سريان الموافقة", detail:"", src:"الموافقات", tok:"doc:2611-7001", future:true }] };
}
=======
/* v224: أعداد اصطناعية لـ exec_dashboard (لوحة القيادة التنفيذية) بالشكل الذي تعيده دالة الخادم: { n, src } لكل مؤشر */
window.__DB.exec = (() => { const m = (n, src) => ({ n, src }), o = {
  req_new:m(4, "requests: status = جديد"), req_open:m(11, "requests: status ليست معتمد/مرفوض/مكتمل/ملغى"), req_done:m(57, "requests: status = معتمد أو مكتمل"), req_rej:m(6, "requests: status = مرفوض"),
  req_late:m(3, "requests: مفتوح و created_at أقدم من 3 أيام (قاعدة الرادار)"), req_wait:m(2, "requests: status = بانتظار الموافقة"), portal_pending:m(1, "portal_profile_requests + portal_signups: status = pending"),
  task_open:m(9, "tasks: status في جديدة/تم الاستلام/قيد التنفيذ"), task_late:m(2, "tasks: مفتوحة و due < اليوم"), task_mgr:m(1, "tasks: مفتوحة و waiting = mgr"),
  ap_valid:m(113, "refs(docs).list: end فارغ أو >= اليوم"), ap_soon:m(19, "refs(docs).list: end خلال 30 يومًا"), pm_valid:m(146, "permits: غير ملغى و until >= اليوم"), pm_soon:m(5, "permits: غير ملغى و until خلال 14 يومًا"),
  pm_need:m(7, "acts ⟵ refs(docs): موافقة سارية بتاريخ >= permit_epoch بلا تصريح في permits"),
  act_up:m(3, "acts: الحالة المشتقة = قادم"), act_run:m(280, "acts: الحالة المشتقة = جارٍ أو ينتهي قريباً"), act_soon:m(41, "acts: الحالة المشتقة = ينتهي قريباً (<= 30 يومًا)"), act_ended:m(25, "acts: الحالة المشتقة = منتهٍ"), act_nodate:m(2, "acts: بلا بداية أو نهاية في النشاط وموافقته"),
  dq_total:m(6, "acts: مجدول ولم ينته وينقصه المسجد أو المحاضر أو الوقت أو الأيام"), dq_mosque:m(1, "acts: مجدول ولم ينته و mosque فارغ"), dq_lect:m(3, "acts: مجدول ولم ينته و lect فارغ"), dq_time:m(0, "acts: مجدول ولم ينته و time فارغ"), dq_days:m(2, "acts: مجدول ولم ينته وبلا أيام وغير يومي"),
  comm_live:m(38, "acts: جاليات مميزة (data.comm) لها نشاط جارٍ"), comm_n:m(43, "refs(comms).list: كل الجاليات"), coord_active:m(69, "refs(coords).list: status ليست سابق"),
  comm_norep:m(12, "refs(comms).list بلا تقرير في coord_reports خلال 60 يومًا"), rep_unseen:m(3, "coord_reports: seen_at فارغ"),
  fri_next:"2026-12-11", fri_prev:"2026-12-04", fri_slots:m(80, "khatibs: mosque غير فارغ"), fri_next_miss:m(4, "khatibs: الجمعة القادمة بلا خطيب أساسي/مؤقت أو اعتذار بلا بديل (قاعدة الرادار)"),
  fri_next_ok:m(76, "khatibs: fri_slots ناقص fri_next_miss"), fri_prev_rec:m(71, "sermons: fri = الجمعة الماضية لمساجد khatibs"), fri_prev_miss:m(9, "khatibs بلا سجل في sermons للجمعة الماضية"),
  rw_last:{ m:"2026-11", v:1, n:74, src:"reward_approvals: أحدث شهر معتمد (أعلى نسخة)" }, rw_recon:m(2, "reward_approvals.recon لأحدث شهر معتمد"), rw_hist:{ m:"2026-11", src:"reward_history: أحدث شهر في سجل الكشوف" },
  rw_gaps:m(1, "finance_gaps(): أشهر غائبة من سجل المكافآت"),
  bottlenecks:[{ kind:"permit_expiring", n:5, oldest:"2026-11-28", crit:1 }, { kind:"coord_request", n:3, oldest:"2026-12-01", crit:0 }, { kind:"task_overdue", n:2, oldest:"2026-11-02", crit:0 }, { kind:"finance_gap", n:1, oldest:null, crit:0 }, { kind:"missing_data", n:1, oldest:null, crit:0 }],
  bottlenecks_src:"radar_items(): تجميع بالنوع، العدد وأقدم بداية (at أو due)",
  workload:[{ uid:"u5", open:5, late:2 }, { uid:"u3", open:3, late:0 }, { uid:"u4", open:1, late:0 }], workload_src:"tasks: مفتوحة مجمّعة حسب assignee",
  health_open:m(1, "health_events: status = مفتوح"), health_crit:m(0, "health_events: مفتوح و severity = حرج"), at:new Date().toISOString(), today:"2026-12-10", dept:"com_m" }; return o; })();
>>>>>>> bc28fef (v224: executive dashboard for the manager and section head, every number opens its records)
