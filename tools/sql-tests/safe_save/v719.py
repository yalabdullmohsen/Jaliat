"""v719a: الطلب لا يتكرر بعد انقطاع، وجواب جالية لا يمحو جواب أخرى، وإلغاء التصريح يصل المنسق، وتنبيه الصحة لا يُغلق قبل الإشعار، والتراجع مطابق حرفيًا. نسخة محلية فقط."""
import os, psycopg2, re
c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True; k = c.cursor()
def q(s, a=()):
    try: k.execute(s, a); r = k.fetchone() if k.description else None; return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/"); rd = lambda f: open(M + f, encoding="utf8").read()
FN = "select string_agg(p.oid::regprocedure::text||md5(p.prosrc)||coalesce(p.proacl::text,'')||p.proowner::regrole, '|' order by p.oid::regprocedure::text) from pg_proc p where proname in ('health_check','portal_submit','portal_me_submit','portal_renew','permit_revoked_push')"
q("create schema if not exists injaz_portal_write"); q("create or replace function injaz_portal_write.finalize_request(text, bigint, jsonb) returns integer language sql as 'select 0'")
q("create or replace function private.portal_permit_push(p_comm text, p_title text, p_body text) returns void language sql as 'insert into push_log values ($1,$2,$3)'"); q("create table if not exists push_log(a text, b text, c text)")
comm = q("select l.comm from coord_links l where l.active limit 1") or "الجالية 1"
if not q("select 1 from coord_links where active limit 1"): print(q("insert into coord_links(comm, token, active) values (%s,'t719',true)", (comm,)))
print(q("insert into portal_accounts(comm,civil,name,phone,role,pin_hash,active,dept) values (%s,'280010112345','منسق تجريبي','50000001','منسق','x',true,'com_m') returning id::text", (comm,)))
q("grant usage on schema injaz_portal_write to public"); q("grant execute on all functions in schema injaz_portal_write to public")
aid = q("select id::text from portal_accounts where civil='280010112345' limit 1"); q("insert into portal_sessions(token,account_id,expires) values ('s719',%s,now()+interval '1 hour')", (aid,))
import uuid, json; body = lambda: json.dumps({"kind": "استفسار", "subj": "س", "notes": "ن", "files": [], "rid": str(uuid.uuid4())}); rid = body()
n0 = q("select count(*) from requests"); a = q("select portal_me_submit('s719',%s::jsonb)", (rid,)); b = q("select portal_me_submit('s719',%s::jsonb)", (rid,))
ok(isinstance(a, dict) and isinstance(b, dict) and a["no"] == b["no"] and q("select count(*) from requests") == n0 + 1, f"إعادة الإرسال تعيد الرقم نفسه ولا تنشئ طلبًا {a if not isinstance(a, dict) else ''}")
c2 = q("select portal_me_submit('s719',%s::jsonb)", (body(),)); ok(isinstance(c2, dict) and c2["no"] != a["no"], "طلب بمعرّف آخر يُنشأ")
q("update health_events set status='مغلق'"); q("insert into health_events(key,source,severity,message,action) values ('permit_auto','x','حرج','x','x') on conflict (key) do update set status='مفتوح',last_seen=now(),notified=false")
h = q("select pg_get_functiondef('public.health_check()'::regprocedure)"); ok("not in ('permit_auto','permit_pdf','dept_sep','policy_fn')" in h and "set notified = false" in h and "o.status = 'succeeded'" in h, "فحص الصحة يغلق ما يملكه وحده ويصفّر الإشعار ويتجاهل التعثر العابر")
r = q("select pg_get_functiondef('public.portal_renew(text,text,text,text)'::regprocedure)"); ok("prev.comm is distinct from l.comm" in r, "جواب جالية لا يمحو جواب أخرى")
g = lambda: q("select (proacl::text !~ '(anon|authenticated)=X') from pg_proc where proname='permit_revoked_push'"); ok(g() is True, "دالة إشعار الإلغاء غير متاحة للمتصفح")
full = q(FN); [k.execute(rd(x)) for x in ("2026-12-26_v722b_down.sql", "2026-12-26_v722a_down.sql", "2026-12-26_v721a_down.sql")]; now = q(FN); k.execute(rd("2026-12-26_v719a_down.sql")); down = q(FN); ok("permit_revoked_push" not in down and down != now, "التراجع يُطبَّق")
up = rd("2026-12-26_v719a_review_fixes.sql"); k.execute(up); ok(q(FN) == now, "إعادة التطبيق بعد التراجع تعطي النص والصلاحيات نفسها"); [k.execute(rd(x)) for x in ("2026-12-26_v721a_staff_decides.sql", "2026-12-26_v722a_calm_server.sql", "2026-12-26_v722b_flow_fixes.sql")]; ok(q(FN) == full, "الأحدث يُعاد فوقه (التراجع من الأحدث إلى الأقدم)")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
