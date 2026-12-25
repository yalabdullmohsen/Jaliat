"""مسار المعاملة الواحد على النسخة المحلية: الطلب ← الكتاب ← الموافقة ← النشاط ← التصريح، من أي سجل يُفتح."""
import json, os, time, psycopg2
def C(who=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if who: c.cursor().execute("select set_config('request.jwt.claim.sub',%s,false); set role authenticated", ("00000000-0000-4000-8000-0000000000%02d" % who,))
    return c
def q(c, s, a=()): k = c.cursor(); k.execute(s, a); return k.fetchall() if k.description else None
fails = []; J = json.dumps
def ok(c, t): print(("  ✓ " if c else "  ✗ ") + t); c or fails.append(t)
A = C(); e = C(3); q(A, "set session_replication_role=replica")
RQ = "10000000-0000-4000-8000-000000000001"; RS = "10000000-0000-4000-8000-000000000002"
q(A, "insert into requests(id,dept,status,data) values(%s,'com_m','جديد',%s),(%s,'com_m','جديد',%s)", (RQ, J({"kind": "جديد", "comm": "الجالية 1", "subj": "درس", "date": "2026-12-20"}), RS, J({"kind": "استبدال خطيب", "comm": "الجالية 1", "subj": "استبدال", "date": "2026-12-20"})))
F = lambda t, i, c=e: q(c, "select public.tx_flow(%s,%s)", (t, i))[0][0]; S = lambda f: {s["t"]: s["st"] for s in f["steps"]}
f = F("request", RQ); ok(f["ref"] == "rq:" + RQ and S(f) == {"request": "now", "wq": "wait", "approval": "wait", "act": "wait", "permit": "wait"}, f"طلب جديد: القرار فيه هو الحالي {S(f)}")
q(A, "update requests set status='بانتظار الموافقة' where id=%s", (RQ,)); q(A, "insert into watheqa_docs(id,no,dir,kind,subj,doc_date,dept,parent) values('wA','900-1','out','طلب','طلب موافقة درس الجاليات','2026/12/21','com_m',null),('wB','900-2','in','موافقة','موافقة درس الجاليات','2026/12/23','com_m','wA')")
ok(F("wq", "wB")["ref"] == F("wq", "wA")["ref"] == "wq:wA", "الرد وكتابنا معاملة واحدة"); f = F("wq", "wB"); ok(S(f)["wq"] == "done" and S(f)["approval"] == "now", f"الكتاب أُرسل، والموافقة هي الحالية {S(f)}")
q(A, "update refs set data=jsonb_set(data,'{list}',coalesce(data->'list','[]')||%s::jsonb) where id='docs' or id='com_m:docs'", (J([{"no": "900-2", "comm": "الجالية 1", "date": "2026-12-23", "start": "2026-12-23", "end": "2027-12-23", "subj": "درس"}]),))
q(A, "update requests set data=data||'{\"doc\":\"900-2\"}',status='معتمد' where id=%s", (RQ,)); f = F("request", RQ); ok(f["ref"] == "ap:900-2" and S(f) == {"request": "done", "wq": "done", "approval": "done", "act": "now", "permit": "wait"}, f"بعد الموافقة: تسجيل النشاط {S(f)} {f['next']}")
q(A, "insert into acts(id,dept,data) select 'fx'||i,'com_m',jsonb_build_object('n',9000+i,'type','درس ديني','comm','الجالية 1','mosque','m001','lect','محاضر','days','[1]'::jsonb,'time','19:00','start','2026-12-24','end','2027-12-23','status','مجدول','doc','900-2') from generate_series(1,2) i"); f = F("act", "fx1"); ok(S(f)["act"] == "done" and S(f)["permit"] == "now" and f["next"] == "إصدار التصريح", f"نشاطان: التصريح هو الحالي {f['next']}")
q(A, "insert into permits(no,code,data,act_id,until,dept) values('P1','AAAA0001','{}','fx1','2027-06-01','com_m')"); f = F("act", "fx2"); ok(S(f)["permit"] == "now" and f["steps"][4]["n"] == "1 من 2", "تصريح لواحد من اثنين: لم تكتمل"); q(A, "insert into permits(no,code,data,act_id,until,dept) values('P2','AAAA0002','{}','fx2','2027-06-01','com_m')")
pid = str(q(A, "select id from permits where no='P2'")[0][0]); f = F("permit", pid); ok(set(S(f).values()) == {"done"} and not f["open"], "كل المراحل مكتملة"); ok(len({F("request", RQ)["ref"], F("wq", "wA")["ref"] and F("wq", "wB")["ref"], F("act", "fx1")["ref"], F("permit", pid)["ref"], F("doc", "900-2")["ref"]}) == 1, "رقم معاملة واحد من الطلب والرد والنشاط والتصريح والموافقة")
f = F("request", RS); ok([s["l"] for s in f["steps"]] == ["استبدال خطيب", "القرار", "إبلاغ المنسق"], "طلب لا يحتاج كتابًا له مساره"); ok(F("request", RQ, C(6)) is None, "قسم آخر لا يرى المعاملة"); ok(F("act", "zz") is None, "سجل غير موجود")
acc = q(A, "insert into portal_accounts(comm,civil,name,phone,role,active,dept) values('الجالية 1','280010112345','منسق تجريبي','50000002','منسق',true,'com_m') returning id")[0][0]; q(A, "insert into portal_sessions(token,account_id,expires) values(encode(sha256('tok-test'),'hex'),%s,now()+interval '1 day')", (acc,)); rno = q(A, "update requests set data=data||'{\"src\":\"portal\"}' where id=%s returning no", (RQ,))[0][0]
P_ = C(); P_.cursor().execute("set role anon"); j = q(P_, "select public.portal_me_journey('tok-test',%s)", (rno,))[0][0]; ok(bool(j and j.get("stages")), "رحلة الطلب في البوابة تعمل بحساب المنسق")
t = time.time(); [F("act", "fx1") for _ in range(10)]; print(f"  زمن الاستدعاء: {(time.time() - t) * 100:.0f} مللي ثانية")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
