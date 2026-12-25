"""الاختصاص بالدور لا باسم الدخول، ونتيجة المزامنة، والحجوزات المنتهية، والتحقق بخطوتين مطفأً ومفعّلًا مع الاستعادة. نسخة محلية فقط."""
import json, os, re, psycopg2
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/")
def C(u=None, aal=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if u: c.cursor().execute("select set_config('request.jwt.claims',%s,false); set role authenticated", (json.dumps({"sub": U(u), "role": "authenticated", "aal": aal or "aal1"}),))
    return c
U = lambda n: "00000000-0000-4000-8000-0000000000%02d" % n
def q(c, s, a=()):
    k = c.cursor()
    try: k.execute(s, a); return k.fetchone()[0] if k.description else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
E = lambda x: str(x).startswith("ERR"); A = C()
print("1) الدور")
R = {n: (q(C(n), "select is_owner()"), q(C(n), "select is_section_head()"), q(C(n), "select is_com_owner()")) for n in range(1, 11)}
ok(R[1] == (True, False, True) and R[2] == (False, True, True) and all(R[n] == (False, False, False) for n in range(3, 11)), f"المالك ورئيس القسم وحدهما كما كانا {R[1]} {R[2]}")
q(A, "alter table profiles disable trigger user"); q(A, "update profiles set username='boss' where id=%s", (U(1),)); q(A, "update profiles set username='yousef' where id=%s", (U(3),))
ok(q(C(1), "select is_owner()") is True and q(C(3), "select is_owner()") is False, "تغيّر الاسم لا ينقل الاختصاص، ومن أخذ الاسم لا يأخذه"); q(A, "update profiles set username='ed1' where id=%s", (U(3),)); q(A, "update profiles set username='yousef' where id=%s", (U(1),))
q(A, "update profiles set active=false where id=%s", (U(1),)); ok(q(C(1), "select is_owner()") is False, "المالك الموقوف لا يعمل"); q(A, "update profiles set active=true where id=%s", (U(1),)); q(A, "alter table profiles enable trigger user")
ok(E(q(C(1), "update private.system_owner set user_id=%s", (U(3),))) and E(q(C(2), "select private.owner_id()")), "السجل لا يُقرأ ولا يُغيَّر من الواجهة")
a = q(C(3), "select my_authority()"); ok(a["owner"] is False and a["owner_id"] == U(1) and a["head_id"] == U(2), "الواجهة تعرف من هما"); z = C(); z.cursor().execute("set role anon"); ok(E(q(z, "select my_authority()")), "الزائر ممنوع")
ok(E(q(C(2), "update profiles set role='viewer' where id=%s", (U(1),))) or q(A, "select role from profiles where id=%s", (U(1),)) == "admin", "رئيس القسم لا يخفض المالك")
print("2) المزامنة")
def sync(raw):
    q(A, "delete from watheqa_sync_requests"); q(A, "delete from wqx_raw"); q(A, "insert into settings(key,value) values('wqx_cfg','{\"mode\":\"primary\"}') on conflict(key) do update set value=excluded.value")
    q(A, "insert into watheqa_sync_requests(requested_by,requested_at,status,claimed_at) values(%s,now()-interval '1 minute','running',now()-interval '50 seconds')", (U(3),))
    for i, s in enumerate(raw): r = q(A, "insert into wqx_raw(dept,source,doc_id,sha256,idem_key,payload,status,last_seen,received_at) values('com_m','user',%s,%s,%s,'{}',%s,now(),now())", (str(900 + i), "%064x" % i, f"k{i}", s)); E(r) and print(r)
    r = q(A, "insert into settings(key,value) values('watheqa_sync',jsonb_build_object('last',now())) on conflict(key) do update set value=excluded.value"); E(r) and print(r)
    return q(A, "select outcome from watheqa_sync_requests")
X = [sync(x) for x in (["done", "skipped"], [], ["done", "dead"], ["retry"])]; ok(X == ["complete", "no_new", "partial", "att_pending"], f"مكتملة، ولا جديد، وجزئية، ومعلّقة {X}")
print("2ب) الصفة لا الاسم")
of = lambda n: q(A, "select acct_office(%s)", (U(n),)); ok([of(1), of(2), of(3)] == ["owner", "head", None] and E(q(C(1), "select acct_office(%s)", (U(1),))), "مالك ورئيس وموظف من السجل، ولا تُستدعى من المتصفح")
def ren(n, name):
    c = C(1); c.autocommit = False; r = q(c, "reset role"); r = q(c, "update profiles set username=%s where id=%s", (name, U(n))); c.rollback(); return r
ok(E(ren(1, "zz1")) and E(ren(2, "zz2")) and not E(ren(3, "zz3")), "اسم المالك ورئيس القسم ثابت بالصفة، وغيرهما يتغيّر")
print("3) الحجوزات")
q(A, "delete from booking_reviews"); q(A, "delete from bookings"); hall = q(A, "select id from halls limit 1") or (q(A, "insert into halls(id,name) values('h1','قاعة') returning id"))
for d, s in ((-3, "مؤكد"), (3, "مؤكد"), (-2, "مبدئي")): r = q(A, "insert into bookings(hall,day,t_from,t_to,status,data,created_by,dept) values(%s,current_date+%s,'10:00','11:00',%s,'{}',%s,'com_m')", (hall, d, s, U(3))); E(r) and print(r)
B = q(C(3), "select jsonb_object_agg(status||(day<current_date)::text,cls) from booking_board()"); ok(B == {"مؤكدtrue": "closed", "مؤكدfalse": "approved", "مبدئيtrue": "stale"} and q(A, "select count(*) from bookings where status='مؤكد'") == 2, f"المؤكد الماضي منتهٍ وحالته محفوظة، والمبدئي للمراجعة {B}")
print("4) الخطوة الثانية")
ok(q(C(1), "select mfa_state()")["on"] is False and q(C(1), "select my_role()") == "admin" and E(q(C(1, "aal2"), "select mfa_codes_new()")), "مطفأة: لا أثر لها")
m = open(D + "2026-12-25_v715d_mfa_activate.PENDING.sql", encoding="utf8").read(); r = q(A, m); ok(not E(r), f"ملف التفعيل يعمل {r}"); ok(q(C(1), "select my_role()") == "admin" and q(C(3), "select my_role()") == "editor", "من لم يربط جهازه يعمل كالمعتاد")
q(A, "insert into auth.mfa_factors(id,user_id,status) values(gen_random_uuid(),%s,'verified')", (U(1),)); ok(q(C(1), "select my_role()") == "admin", "ربط الجهاز وحده لا يفرض شيئًا بعد")
cd = q(C(1, "aal2"), "select mfa_codes_new()")["codes"]; ok(len(set(cd)) == 10 and q(A, "select count(*) from private.mfa_codes where hash=any(%s)", (cd,)) == 0, "عشرة رموز، والمحفوظ بصمتها"); ok(q(C(1), "select my_role()") == "admin", "ولا إصدار الرموز")
ok(q(C(1, "aal2"), "select mfa_ready('bad')")["ok"] is False and E(q(C(1), "select mfa_ready(%s)", (cd[3],))) and q(C(1, "aal2"), "select mfa_ready(%s)", (cd[3],))["ok"], "يُفرض بعد إثبات رمز استعادة محفوظ")
ok(q(C(1), "select my_role()") is None and q(C(1), "select count(*) from acts") == 0 and q(C(1), "select is_owner()") is False and q(C(1, "aal2"), "select my_role()") == "admin", "وبعده: كلمة المرور وحدها لا تفتح شيئًا")
q(A, "insert into private.mfa_ready(user_id) values(%s)", (U(2),)); ok([q(C(2), f"select {f}") for f in ("is_section_head()", "my_head_dept()", "is_com_owner()", "is_dept_head('com_m')")] == [False, None, False, False] and [q(C(2, "aal2"), f"select {f}") for f in ("is_section_head()", "is_com_owner()", "is_dept_head('com_m')")] == [True, True, True] and E(q(C(2), "select rec_ref_decide(gen_random_uuid(),true,'سبب تجربة')")), "وقرارات رئيس القسم كذلك"); q(A, "delete from private.mfa_ready where user_id=%s", (U(2),))
ok(E(q(C(1), "select mfa_codes_new()")), "لا رموز بلا الخطوة الثانية")
ok(q(C(2), "select mfa_recover(%s)", (cd[0],))["ok"] is False, "رمز غيره لا يعمل"); x = q(C(1), "select mfa_recover(%s)", (cd[0].upper()[:4] + "-" + cd[0].upper()[4:],)); ok(x["ok"] and x["left"] == 9 and q(C(1), "select my_role()") == "admin", f"رمز الاستعادة يلغي الجهاز القديم {x}")
ok(q(A, "select count(*) from private.mfa_ready") == 0, "بعد الاستعادة لا فرض حتى يُثبت الجهاز الجديد"); q(A, "insert into auth.mfa_factors(id,user_id,status) values(gen_random_uuid(),%s,'verified')", (U(1),)); ok(q(C(1), "select mfa_recover(%s)", (cd[0],))["ok"] is False, "الرمز مرة واحدة"); L = [q(C(1), "select mfa_recover('bad')")["msg"] for _ in range(6)]; ok("محاولات" in L[-1] and q(C(1), "select mfa_recover(%s)", (cd[1],))["ok"] is False, "التخمين يتوقف بعد خمس")
q(A, "insert into auth.mfa_factors(id,user_id,status) values(gen_random_uuid(),%s,'verified')", (U(2),)); ok(E(q(C(2, "aal2"), "select mfa_reset(%s,'ضاع الجوال')", (U(1),))) and E(q(C(1), "select mfa_reset(%s,'ضاع الجوال')", (U(2),))) and q(C(1, "aal2"), "select mfa_reset(%s,'ضاع الجوال')", (U(2),))["ok"], "الإلغاء لموظف: المالك وحده وبعد خطوته")
q(A, "update settings set value='{\"on\":false}' where key='mfa'"); ok(q(C(1), "select my_role()") == "admin", "الإطفاء الفوري يعيد العمل")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
