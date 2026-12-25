"""رحلة التصريح كاملة على النسخة المحلية ببيانات وهمية: طلب المنسق ← كتابنا ← الرد ← قرار كل درس ← التصريح ← ملفه ← اكتمال الطلب.
يشمل: رد مختلط، رد مكرر، رد معدَّل، مرفق متأخر، دورتين متزامنتين، انقطاعًا في الوسط، وفشل بناء الملف."""
import json, threading, sys, os; sys.argv = sys.argv[:1]
import psycopg2
C = lambda: psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres")
def q(s, a=(), c=None):
    own = c is None; c = c or C(); c.autocommit = own; k = c.cursor(); k.execute(s, a); r = k.fetchall() if k.description else None
    if own: c.close()
    return r
v = lambda s, a=(): (q(s, a) or [[None]])[0][0]; J = json.dumps; fails = []
def ok(c, t): print(("  ✓ " if c else "  ✗ ") + t); c or fails.append(t)
D = v("select to_char((now() at time zone 'Asia/Kuwait')::date,'DD/MM/YYYY')"); N = [500]; DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
q("update settings set value=jsonb_build_object('on',true,'hold','[]'::jsonb,'cleared','[]'::jsonb,'since',now()-interval '1 day') where key='permit_auto'; insert into settings(key,value) values('permit_assets','{\"head\":\"رئيس تجريبي\",\"sig\":\"x\",\"stamp\":\"y\"}') on conflict(key) do nothing")
q("insert into portal_accounts(comm,civil,name,phone,role,active,dept) values('الجالية 7','280010112345','منسق تجريبي','50000003','منسق',true,'com_m')")
def act(i, d, t="بعد صلاة المغرب", l=None): return {"lect": l or "زيد سالم " + "ابتثجحخدذ"[i % 9] + "رزسشصضطظعغ"[i // 9] + "ن التجريبي", "mosRaw": f"مسجد التجربة {i}", "mosque": "", "days": [d], "time": t, "type": "درس ديني", "title": "درس"}
def case(acts, comm="الجالية 7"):
    N[0] += 1; n = N[0]; no = f"2699-{n:04d}"
    rid = str(v("insert into requests(data,status,dept,created_at) values(%s,'بانتظار الموافقة','com_m',now()-interval '1 day') returning id", (J({"kind": "جديد", "src": "portal", "comm": comm, "acts": acts}),)))
    rows = "".join(f"{i+1}{a['lect']}درس ديني{a['mosRaw'].replace('مسجد ', '')}منطقة {int(a['mosRaw'].split()[-1]) % 9}{['العاصمة','حولي','الفروانية','الأحمدي'][1 + int(a['mosRaw'].split()[-1]) % 4 - (4 if 1 + int(a['mosRaw'].split()[-1]) % 4 > 3 else 0)]}{DAY[a['days'][0]]}{a['time']}" for i, a in enumerate(acts))
    q("insert into watheqa_docs(id,no,subj,body,dept,doc_date,signer,to_whom,synced_at) values(%s,%s,'طلب الموافقة على إقامة دروس دينية',%s,'com_m',%s,'(مدير إدارة العلاقات الخارجية)','موظف في : إدارة مساجد محافظة العاصمة',now())", (f"L{n}", no, "يرجى الموافقة لمدة 6 أشهر وفقاً للجدول الآتي:ماسم الشيخالبرنامجالمسجدالمنطقةالمحافظةاليومالوقت" + rows + "وتفضلوا بقبول فائق الاحترام", D))
    q("update watheqa_docs set dir='out',kind='طلب' where id=%s", (f"L{n}",)); return n, no, rid
def reply(n, body, k="", att="none_verified"):
    i = f"R{n}{k}"; q("insert into watheqa_docs(id,no,subj,body,parent,parent_by,dept,doc_date,signer,to_whom,synced_at) values(%s,%s,'الرد على طلب إقامة دروس دينية للجاليات',%s,%s,'thread','com_m',%s,'موظف في : إدارة المساجد','موظف في : إدارة العلاقات الخارجية',now())", (i, f"2699-{n:04d}-0{2 + len(k)}", body, f"L{n}", D))
    q("update watheqa_docs set dir='in', kind=public.wq_kind_of('in',no,subj,body,to_whom,approval,'out') where id=%s", (i,)); q("insert into wq_att_queue(doc_id,dept,state,priority,attempts,next_at,files_ok,updated_at) values(%s,'com_m',%s,0,0,now(),0,now()) on conflict(doc_id) do update set state=excluded.state", (i, att)); return i
run = lambda: v("select public.permit_auto_run()")
led = lambda no: {r[0]: r[1] for r in q("select coalesce((detail->>'row')::int,0),state from permit_auto where letter_no=%s", (no,))}
why = lambda no: [r[0] for r in q("select reason from permit_auto where letter_no=%s order by id", (no,))]
nper = lambda no: v("select count(*) from permits where data->'book'->>'no'=%s and not coalesce(revoked,false)", (no,)); st = lambda r: v("select status from requests where id=%s", (r,))
OKB = "نفيدكم بأنه لا مانع من إقامة الدروس المذكورة وفق اللوائح والضوابط"

print("1) موافقة كاملة"); n, no, r = case([act(60, 1), act(61, 2)]); R = reply(n, OKB); run()
ok(nper(no) == 2 and st(r) == "مكتمل", f"تصريحان واكتمل الطلب {led(no)} {why(no)} {st(r)}")
print("2) رد مختلط يحدد الدرس"); n, no, r = case([act(62, 1), act(63, 2), act(64, 3)]); reply(n, OKB + "، ونعتذر عن درس يوم الثلاثاء في مسجد التجربة 63 لوجود تعارض"); run()
ok(nper(no) == 2 and led(no).get(2) == "excluded" and st(r) != "مكتمل", f"صدر للموافق عليهما، والمستثنى بلا تصريح، والطلب لم يُغلق {led(no)} {why(no)}")
res = v("select private.req_results(%s)", (r,)); ok([z["st"] for z in res] == ["issued", "excluded", "issued"] and res[1].get("why"), "نتيجة كل درس مرتبطة به، ومع المستثنى سببه")
print("3) رد مختلط لا يحدد الدرس"); n, no, r = case([act(65, 1), act(66, 2)]); R = reply(n, OKB + "، ونعتذر عن بعضها"); k = v("select kind from watheqa_docs where id=%s", (R,)); run()
ok(k == "رد" and nper(no) == 0 and set(led(no).values()) == {"review"}, f"كان يُعد رفضًا فلا يراه أحد؛ صار يصل للموظف للمراجعة {k} {led(no)}")
print("4) اعتذار كامل"); n, no, r = case([act(67, 1)]); R = reply(n, "نعتذر عن الموافقة على إقامة الدرس"); run(); ok(v("select kind from watheqa_docs where id=%s", (R,)) == "رفض" and nper(no) == 0, "رفض، ولا تصريح")
print("5) الرد نفسه مرتين"); n, no, r = case([act(68, 1)]); reply(n, OKB); run(); a = nper(no); reply(n, OKB, "b"); run(); run(); ok(a == 1 and nper(no) == 1, "لا تصريح ثانٍ")
print("6) رد معدَّل يستثني بعد الموافقة"); n, no, r = case([act(69, 1), act(70, 2)]); reply(n, "نعتذر عن درس يوم الاثنين في مسجد التجربة 69، ولا مانع من بقية الدروس"); run(); x = led(no); reply(n, OKB, "b"); run(); ok(x.get(1) == "excluded" and x.get(2) == "issued" and nper(no) == 1, f"موافقة عامة لاحقة لا تلغي استثناءً صريحًا {x} {led(no)} {why(no)}")
print("7) مرفق متأخر"); n, no, r = case([act(71, 1)]); R = reply(n, OKB, att="unchecked"); run(); a = nper(no); q("update wq_att_queue set state='none_verified' where doc_id=%s; update permit_auto set updated_at=now()-interval '20 minutes' where letter_no=%s", (R, no)); run(); ok(a == 0 and nper(no) == 1, f"انتظر المرفق ثم صدر {led(no)}")
print("8) دورتان معًا"); n, no, r = case([act(72, 1), act(73, 2)]); R = reply(n, OKB); T = [threading.Thread(target=lambda: q("select private.permit_auto_reply(%s)", (R,))) for _ in range(8)]; [t.start() for t in T]; [t.join() for t in T]; ok(nper(no) == 2 and v("select count(*) from permit_auto where letter_no=%s", (no,)) == 2, f"ثماني دورات متزامنة: تصريح واحد لكل درس {led(no)}")
print("9) انقطاع في الوسط"); n, no, r = case([act(74, 1)]); R = reply(n, OKB); c = C(); q("select private.permit_auto_reply(%s)", (R,), c); c.close(); a = nper(no); run(); ok(a == 0 and nper(no) == 1 and st(r) == "مكتمل", "ما انقطع لم يُحفظ نصفه، والدورة التالية أكملته")
print("10) ملف التصريح"); pid = v("select id from permits where data->'book'->>'no'=%s", (no,)); K = None
for i in range(5):
    q("update permit_files set lease=now()-interval '1 minute' where permit_id=%s", (pid,)); L = []
    while True:
        z = v("select public.permit_pdf_next(10)"); L += z
        if not z: break
        [q("select public.permit_pdf_done(%s,%s,%s,%s,%s,%s)", (y["id"], y["key"], None, None, None, "فشل تجريبي") if y["id"] == str(pid) else (y["id"], y["key"], f"com_m/{y['id']}/a.pdf", "s", 9, None)) for y in z]
    K = next((y["key"] for y in L if y["id"] == str(pid)), K)
ok(v("select tries from permit_files where permit_id=%s", (pid,)) == 5 and v("select status from health_events where key='permit_pdf'") == "مفتوح", "بعد خمس محاولات يظهر تنبيه")
ok(not any(y["id"] == str(pid) for y in v("select public.permit_pdf_next(10)")), "ولا يُعاد فورًا"); q("update permit_files set lease=now()-interval '61 minutes' where permit_id=%s", (pid,)); z = [y for y in v("select public.permit_pdf_next(10)") if y["id"] == str(pid)]; ok(len(z) == 1, "ويُعاد بعد ساعة")
q("select public.permit_pdf_done(%s,%s,%s,'s',10)", (pid, z[0]["key"], f"com_m/{pid}/x.pdf")); ok(v("select status from health_events where key='permit_pdf'") == "مغلق" and nper(no) == 1, "نجح الملف فأُغلق التنبيه، والتصريح نفسه لم يتكرر")
print("11) عدد التصاريح لا يكفي"); n, no, r = case([act(75, 1), act(76, 2)]); q("update requests set data=data||jsonb_build_object('permits',jsonb_build_array('00000000-0000-0000-0000-000000000000')) where id=%s", (r,)); reply(n, OKB + "، ونعتذر عن درس يوم الثلاثاء في مسجد التجربة 76"); run(); ok(nper(no) == 1 and st(r) != "مكتمل", f"تصريح غريب في الطلب لا يُكمله {st(r)}")
q("set session_replication_role=replica"); q("insert into requests(id,dept,status,data) select '20000000-0000-4000-8000-000000000001','com_m','جديد',jsonb_build_object('kind','جديد','comm','الجالية 7')"); J1 = v("select private.req_results(%s)", (r,)); ok([x["st"] for x in J1] == ["issued", "excluded"], f"نتيجة كل درس في الطلب: {[x['st'] for x in J1]}")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
