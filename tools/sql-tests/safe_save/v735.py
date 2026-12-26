"""v735a: حلقات دورة العمل المفقودة. كل فحص هنا كان يفشل قبل الترحيل. نسخة محلية فقط، وكل شيء يُتراجع عنه في النهاية."""
import os, json, uuid, psycopg2
J = json.dumps; c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); k = c.cursor(); fails = []
U = lambda n: f"00000000-0000-4000-8000-00000000000{n}"
def q(s, a=()):
    k.execute("savepoint z")
    try: k.execute(s, a or None); r = k.fetchall() if k.description else []; k.execute("release savepoint z"); return r[0][0] if r else None
    except psycopg2.Error as e: k.execute("rollback to savepoint z"); return "ERR " + str(e).split("\n")[0]
def S(n, s, a=()):
    k.execute("select set_config('request.jwt.claims',%s,true),set_config('request.jwt.claim.sub',%s,true)", (J({"sub": U(n), "role": "authenticated"}), U(n))); k.execute("set local role authenticated")
    r = q(s, a); k.execute("reset role"); k.execute("select set_config('request.jwt.claims','',true),set_config('request.jwt.claim.sub','',true)"); return r
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
q("create schema if not exists injaz_portal_write")
if not q("select to_regproc('injaz_portal_write.finalize_request') is not null"): q("create function injaz_portal_write.finalize_request(text, bigint, jsonb) returns integer language sql as 'select 0'")
q("grant usage on schema injaz_portal_write to public"); q("grant execute on all functions in schema injaz_portal_write to public")
C = "الجالية 1"; day = q("select (current_date+40)::text")
q("insert into coord_links(comm,token,active,dept) values(%s,'t735',true,'com_m') on conflict do nothing", (C,))
aid = q("insert into portal_accounts(comm,civil,name,phone,role,pin_hash,active,dept) values(%s,'280010112345','منسق تجريبي','50000001','منسق','x',true,'com_m') returning id::text", (C,)); t = "t735" + uuid.uuid4().hex
q("insert into portal_sessions(token,account_id,expires) values(%s,%s,now()+interval '1 hour')", (t, aid))
R = lambda n, f="status": q("select " + ("status" if f == "status" else "data->>'reply'") + " from requests where no=%s", (n,)); B = lambda n: q("select status from bookings where data->>'req'=%s", (str(n),))
reply = lambda i, no, dt, body: q("insert into watheqa_docs(id,no,subj,body,parent,parent_by,dept,doc_date,signer,to_whom,synced_at) values(%s,%s,'الرد على طلب إقامة دروس دينية للجاليات',%s,'w735o','thread','com_m',%s,'موظف في : إدارة المساجد','موظف في : إدارة العلاقات الخارجية',now())", (i, no, body, dt))
hall = lambda a, z: q("select portal_me_hall(%s,%s::jsonb)", (t, J({"hall": "thunayan", "day": day, "from": a, "to": z, "title": "ندوة " + a, "type": "ندوة"})))
print("القاعات"); h = hall("18:00", "20:00")["no"]; S(2, "update bookings set status='مؤكد' where data->>'req'=%s returning status", (str(h),)); ok(R(h) == "معتمد", "تأكيد الحجز يعتمد الطلب")
r = S(3, "update requests set status='مرفوض' where no=%s returning status", (h,)); ok("ألغِه من سجل القاعة" in str(r) and R(h) == "معتمد" and B(h) == "مؤكد", "طلب حجزه مؤكد لا يُرفض وحده")
S(3, "update bookings set status='ملغى' where data->>'req'=%s returning status", (str(h),)); ok(R(h) == "مرفوض", "إلغاء الحجز من سجله يتبعه الطلب")
h2 = hall("08:00", "09:00")["no"]; q("alter table bookings disable trigger user"); q("update bookings set day=current_date-3 where data->>'req'=%s", (str(h2),)); q("alter table bookings enable trigger user"); was = B(h2)
S(3, "select booking_review_close((select id from bookings where data->>'req'=%s),'انتهى الموعد بلا قرار',current_date)", (str(h2),)); ok(R(h2) == "ملغى" and "انتهى موعد الحجز" in (R(h2, "r") or "") and B(h2) == was, "إغلاق حجز مضى يغلق طلبه، وسجل الحجز كما هو")
print("التصريح والرد المتأخر"); mos = q("select id from mosques_n where dept='com_m' and coalesce(name,'')<>'' limit 1"); mn = q("select name from mosques_n where dept='com_m' and id=%s", (mos,)); D = q("select (current_date+90)::text")
q("insert into acts(id,data,dept) values('a735',%s,'com_m')", (J({"n": 735, "type": "درس ديني", "comm": C, "mosque": mos, "days": [1], "time": "بعد صلاة المغرب", "lect": "سالم تجريبي", "status": "مجدول", "doc": "735-1"}),))
q("insert into watheqa_docs(id,no,dir,dept,subj,body) values('w735o','735-1','out','com_m','طلب درس ديني',%s)", (f"| م | المحاضر | المسجد | اليوم | الوقت |\n| 1 | سالم تجريبي | مسجد {mn} | الاثنين | بعد صلاة المغرب |",))
P = q("insert into permits(data,until,act_id,dept,issued_by) values(%s,%s,'a735','com_m','00000000-0000-4000-8000-000000000003') returning id::text", (J({"sheikh": "سالم تجريبي", "mosque": "مسجد " + str(mn), "date": day, "time": "كل اثنين، بعد صلاة المغرب", "book": {"no": "735-1"}}), D)); ok(P and not P.startswith("ERR"), "تصريح ساري " + str(P)[:60])
L = lambda: S(3, "select count(*) from source_conflicts() where kind='permit_reply' and ref=%s", (P,)) if q("select 1 from information_schema.parameters where specific_name like 'source_conflicts%%' and parameter_name='kind'") else S(3, "select count(*) from source_conflicts() s where to_jsonb(s)::text like %s", ("%" + str(P) + "%",))
ok(L() == 0, "بلا رد: لا تنبيه"); reply("w735a", "735-9", "01/12/2026", "لا مانع من إقامة الدروس الواردة في كتابكم"); ok(L() == 0, "موافقة عامة: لا تنبيه")
reply("w735b", "735-10", "02/12/2026", "نعتذر عن الموافقة على إقامة الدرس"); ok(L() == 1, "اعتذار وصل بعد التصريح: يظهر للموظف"); ok(q("select revoked from permits where id=%s", (P,)) is False, "ولا يُلغى التصريح آليًا")
ok("ERR" in str(S(9, "select permit_replies_ok(%s)", (P,))), "التأكيد لغير الموظف مرفوض"); ok(S(3, "select permit_replies_ok(%s)", (P,)) == 1 and L() == 0, "بعد تأكيد الموظف لا يعود بالرد نفسه")
reply("w735c", "735-11", "03/12/2026", f"لا مانع من تاريخ 01/12/2026 م إلى {q('select to_char(current_date+20,%s)', ('DD/MM/YYYY',))} م"); ok(L() == 1, "رد بمدة أقصر: يظهر للموظف")
print("إلغاء التصريح"); n = q("insert into requests(data,status,dept) values(%s,'جديد','com_m') returning no", (J({"kind": "جديد", "comm": C, "permits": [P], "reply": "صدرت الموافقة والتصريح، وهو متاح في «التصاريح» بالبوابة."}),)); m = q("insert into requests(data,status,dept) values(%s,'جديد','com_m') returning no", (J({"kind": "جديد", "comm": C, "permits": [P], "reply": "رد كتبه الموظف"}),))
q("update permits set revoked=true where id=%s", (P,)); ok("أُلغي التصريح رقم" in (R(n, "r") or ""), "رد الطلب يقول إن التصريح أُلغي"); ok(R(m, "r") == "رد كتبه الموظف", "رد الموظف بيده لا يتغير")
print("تحديث البيانات والأنشطة"); q("insert into khatibs(id,data,dept) values('k735',%s,'com_m')", (J({"pid": "280010112345", "pri": "منسق تجريبي", "comm": C}),))
rq = q("insert into portal_profile_requests(account_id,comm,khatib,old_data,new_data) values(%s,%s,true,'{}',%s) returning id::text", (aid, C, J({"name": "منسق تجريبي جديد"}))); r = S(1, "select staff_profile_decide(%s,true,null)", (rq,)); ok(isinstance(r, dict) and r.get("ok"), "تحديث بيانات منسق هو خطيب يُعتمد " + ("" if isinstance(r, dict) else str(r)[:90]))
q("update acts set data=data||'{\"status\":\"ملغى\"}' where id='a735'"); e = q("insert into requests(data,status,dept) values(%s,'جديد','com_m') returning id::text", (J({"kind": "تعديل", "src": "portal", "comm": C, "act_ref": "a735", "edit": {"ed": "edit", "time": "بعد صلاة العشاء"}}),)); ok("النشاط موقوف" in J(q("select private.act_edit_match(r) from requests r where id=%s", (e,)), ensure_ascii=False), "تعديل نشاط موقوف يُنبَّه عليه قبل الاعتماد")
c.rollback(); print("النتيجة:", "ناجح" if not fails else f"{len(fails)} فشل"); raise SystemExit(bool(fails))
