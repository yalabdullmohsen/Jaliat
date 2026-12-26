"""v722b: ما أثبتته المراجعة المستقلة على 721. كل فحص هنا كان يفشل قبل الترحيل. نسخة محلية فقط."""
import os, psycopg2, json, uuid
def conn(n=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if n: c.cursor().execute("select set_config('request.jwt.claims',%s,false); set role authenticated", (json.dumps({"sub": f"00000000-0000-4000-8000-00000000000{n}", "role": "authenticated"}),))
    return c.cursor()
k = conn(); E = conn(3)
def q(s, a=(), cur=None):
    cur = cur or k
    try: cur.execute(s, a); r = cur.fetchone() if cur.description else None; return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []; err = lambda x: str(x).startswith("ERR"); J = json.dumps
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
q("grant authenticated to jl_portal"); q("alter table requests enable row level security")
if not q("select 1 from pg_policy where polname='b25_cap_upd' and polrelid='requests'::regclass"): q("create policy b25_cap_upd on requests as restrictive for update to authenticated using (perm_area_can('requests','edit')) with check (perm_area_can('requests','edit'))")
A, B, DOC = "الغربية - ألف", "الغربية - باء", "722-1"; S = {}; AID = {}
q("update refs set data=jsonb_set(data,'{list}',(data->'list')||%s::jsonb) where id=jl_ref('docs')", (J([{"no": DOC, "comm": "الغربية", "start": q("select (current_date-170)::text"), "end": q("select (((now() at time zone 'Asia/Kuwait')::date)+3)::text")}]),))
for c, civ in ((A, "280010112345"), (B, "290010112345")):
    if not q("select 1 from coord_links where comm=%s and active", (c,)): q("insert into coord_links(comm,token,active) values (%s,%s,true)", (c, uuid.uuid4().hex))
    AID[c] = q("insert into portal_accounts(comm,civil,name,phone,role,pin_hash,active,dept) values (%s,%s,'منسق تجريبي','50000001','منسق','x',true,'com_m') returning id::text", (c, civ))
    S[c] = "s722-" + uuid.uuid4().hex; q("insert into portal_sessions(token,account_id,expires) values (%s,%s,now()+interval '1 hour')", (S[c], AID[c])); q("insert into portal_push(account_id,endpoint,p256dh,auth) values (%s,%s,'x','x')", (AID[c], "https://example.invalid/" + civ))
mk = lambda kind, st="جديد", **d: q("insert into requests(data,status,dept) values (%s::jsonb,%s,'com_m') returning id::text", (J({"src": "portal", "kind": kind, "comm": A, "by": {"id": AID[A], "name": "م"}, **d}), st)); no = lambda i: q("select no from requests where id=%s", (i,)); st = lambda i: q("select status from requests where id=%s", (i,))
r = mk("جديد", subj="درس"); x = q("select portal_me_request_cancel(%s,%s,'')", (S[A], no(r))); ok(isinstance(x, dict) and x.get("ok") and st(r) == "ملغى", f"المنسق يلغي طلبه الجديد {x}")
r = mk("جديد", subj="درس"); x = q("select portal_me_request_cancel(%s,%s,'')", (S[B], no(r))); ok(isinstance(x, dict) and not x.get("ok") and st(r) == "جديد", "ولا يلغي طلب غيره")
r = mk("تجديد", "ملغى", renew_of=DOC); ok(q("select pa_renew_req(%s)", (DOC,)) is None, "طلب تجديد ملغى لا يُخفي ما بعده"); q("delete from requests where id=%s", (r,))
call = lambda t: q("select string_agg(distinct body->>'comm','|' order by body->>'comm') from net.http_calls where body->>'title'=%s", (t,)); q("delete from renew_answers where doc_no=%s", (DOC,)); q("delete from net.http_calls")
z = q("select jln_portal_expiry_push()"); ok(call("موافقتك تقترب من نهايتها") == A + "|" + B, f"تذكير الموافقة المشتركة يصل المنسقَين {call('موافقتك تقترب من نهايتها')} {z or ''}")
q("delete from net.http_calls"); q("select private.portal_permit_push('الغربية','ت722','x')"); ok(call("ت722") == A + "|" + B, "وتصريحها كذلك")
ren = lambda c, a: q("select portal_me_renew(%s,%s,%s)", (S[c], DOC, a)); dec = lambda a, cur=E: q("select renew_decide(%s,%s)", (DOC, a), cur); row = lambda: q("select jsonb_build_object('a',answer,'c',comm,'d',decided->>'answer','p',decided->'prev'->>'answer','w',jsonb_array_length(decided->'was')) from renew_answers where doc_no=%s", (DOC,))
ren(A, "نعم"); ren(B, "لا"); q("delete from net.http_calls"); d = dec("لا"); w = row(); ok(w["a"] == "لا" and call("قرار تجديد الموافقة") == A + "|" + B, f"القرار يصل المنسقَين {str(d)[:60]} {w}")
d = dec("نعم"); w = row(); ok(w["a"] == "نعم" and w["c"] == A and w["d"] == "نعم" and w["p"] == "لا" and w["w"] == 2, f"الموظف يغيّر قراره ويبقى السابق محفوظًا {str(d)[:60]} {w}")
n = q("select count(*) from net.http_calls"); dec("نعم"); ok(q("select count(*) from net.http_calls") == n, "تأكيد القرار نفسه لا يعيد الإشعار")
q("delete from renew_answers where doc_no=%s", (DOC,)); ren(A, "نعم"); q("update renew_answers set staff_state='جاري' where doc_no=%s", (DOC,)); n = q("select count(*) from notifications where title like 'ألغى المنسق طلب تجديد%%'"); q("select portal_me_renew_cancel(%s,%s)", (S[A], DOC)); ok(q("select count(*) from notifications where title like 'ألغى المنسق طلب تجديد%%'") > n, "سحب التجديد بعد تأكيده يصل الموظف")
# كشف الشهر
q("create or replace function public.reward_clock() returns timestamptz language sql stable as $$ select '2027-02-03 09:00+03'::timestamptz $$"); v = q("select reward_sheet_review('2027-01')", (), E); ok(isinstance(v, dict) and v.get("unreviewed", 0) > 0 and "unreviewed_rec" in v, f"الكشف يذكر ما لم يُراجع {str(v)[:120]}")
# القاعة
day = q("select (current_date+30)::text"); r = mk("حجز قاعة"); b = q("insert into bookings(hall,day,t_from,t_to,status,data,dept) values ('thunayan',%s,'08:00','09:00','مبدئي',%s::jsonb,'com_m') returning id::text", (day, J({"src": "portal", "req": str(no(r)), "title": "ت"}))); q("update requests set status='مرفوض' where id=%s", (r,)); ok(q("select status from bookings where id=%s", (b,)) == "ملغى", "رفض الطلب يحرر الحجز المبدئي")
q("set session_replication_role=replica"); r = mk("حجز قاعة"); b = q("insert into bookings(hall,day,t_from,t_to,status,data,dept) values ('thunayan',%s,'10:00','11:00','مؤكد',%s::jsonb,'com_m') returning id::text", (day, J({"src": "portal", "req": str(no(r)), "title": "ت"}))); q("set session_replication_role=origin"); q("update requests set status='مرفوض' where id=%s", (r,)); ok(q("select status from bookings where id=%s", (b,)) == "مؤكد", "والمؤكد لا يُمس")
# تغيير اسم الجالية
q("insert into rec_links(account_id,comm,kind,khatib) values (%s,%s,'sermon','خ')", (AID[A], A)); m = q("select jlm_staff_comm_rename(%s,%s)", (A, "الغربية - جيم"), conn(1)) ; m = q("select staff_comm_rename(%s,%s)", (A, "الغربية - جيم"), conn(1)) if err(m) else m
ok(q("select count(*) from rec_links where comm='الغربية - جيم'") == 1, f"روابط التسجيل تتبع اسم الجالية {m}")
ok(q("select count(*) from pg_policy where polname='dept_jl' and polrelid in ('permit_files'::regclass,'personal_work_followup'::regclass)") == 2 and not err(q("select count(*) from permit_files", (), E)), "عزل الجدولين صريح والقراءة تعمل")
ok("'تجديد'" in q("select prosrc from pg_proc where proname='req_close_on_permit'"), "طلب التجديد يُغلق بتصريحه")
FN = "select string_agg(md5(p.prosrc)||coalesce(p.proacl::text,'')||p.proowner::regrole, '|' order by p.oid::regprocedure::text) from pg_proc p where proname in ('pa_renew_req','reward_sheet_review','jln_portal_expiry_push','portal_permit_push','act_ext_set','renew_decide','req_close_on_permit','portal_me_renew_cancel','jlm_staff_comm_rename','jlm_comm_rename_rest','hall_req_sync')"
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/"); rd = lambda f: open(M + f, encoding="utf8").read()
now = q(FN); k.execute(rd("2026-12-26_v722b_down.sql")); down = q(FN); k.execute(rd("2026-12-26_v722b_flow_fixes.sql")); ok(down != now and q(FN) == now, "التراجع ثم إعادة التطبيق مطابقان")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
