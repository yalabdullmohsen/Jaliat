"""حفظ متزامن وصلاحيات وعزل أقسام بجلسات مستقلة فعلية على نسخة محلية من البنية ببيانات وهمية.
تشغيل: PGHOST=/tmp PGPORT=5460 python3 check.py (النسخة المحلية تُبنى بـ tools/sql-tests/README.md). لا يعمل على الإنتاج."""
import json, os, threading, psycopg2
HOST, PORT = os.environ.get("PGHOST", "/tmp"), int(os.environ.get("PGPORT", "5460"))
assert HOST.startswith("/") or HOST in ("localhost", "127.0.0.1"), "محلي فقط"
U = {n: "00000000-0000-4000-8000-0000000000%02d" % i for n, i in dict(owner=1, head=2, e1=3, e2=4, e3=5, w=6, d=7, v=8, v2=9, off=10).items()}
fails = []
def ok(c, t):
    print(("  ✓ " if c else "  ✗ ") + t); c or fails.append(t)
class S:
    """جلسة مستقلة بهوية موظف، كما تفعل PostgREST: دور authenticated ومعرّف المستخدم لكل معاملة"""
    def __init__(s, who): s.who = who; s.c = psycopg2.connect(host=HOST, port=PORT, user="postgres", dbname="postgres"); s.k = s.c.cursor(); s.begin()
    def begin(s): s.k.execute("select set_config('request.jwt.claim.sub', %s, true)", (U[s.who],)); s.k.execute("set local role authenticated")
    def q(s, sql, a=(), commit=True):
        try: s.k.execute(sql, a); r = s.k.fetchall() if s.k.description else s.k.rowcount
        except psycopg2.Error as e: s.c.rollback(); s.begin(); return ("ERR", e.pgcode, str(e).split("\n")[0])
        if commit: s.c.commit(); s.begin()
        return r
    def one(s, sql, a=()): r = s.q(sql, a); return r if isinstance(r, tuple) else r[0][0]
def adm(sql, a=()):
    c = psycopg2.connect(host=HOST, port=PORT, user="postgres", dbname="postgres"); c.autocommit = True; k = c.cursor(); k.execute(sql, a); r = k.fetchall() if k.description else None; c.close(); return r
J = json.dumps
def row(s, t, i, b, n, cols={}, exp={}): return s.one("select public.row_save(%s,%s,%s,%s,%s,%s)", (t, i, J(b), J(n), J(cols), J(exp)))
def ref(s, r, ops): return s.one("select public.ref_save(%s,%s)", (r, J(ops)))
get = lambda t, i: adm(f"select data from {t} where id=%s", (i,))[0][0]
lst = lambda r: adm("select data->'list' from refs where id=%s", (r,))[0][0]

print("1) سجل واحد"); a, b = S("e1"), S("e2"); base = get("acts", "a001")
r1 = row(a, "acts", "a001", base, {**base, "lect": "محاضر جديد"}); r2 = row(b, "acts", "a001", base, {**base, "time": "بعد صلاة العصر"})
now = get("acts", "a001"); ok(r1["ok"] and r2["ok"] and now["lect"] == "محاضر جديد" and now["time"] == "بعد صلاة العصر", "موظفان عدّلا حقلين مختلفين: بقي التعديلان")
r3 = row(b, "acts", "a001", base, {**base, "lect": "اسم ثالث"}); ok(not r3["ok"] and r3["conflicts"][0]["f"] == "lect" and r3["conflicts"][0]["now"] == "محاضر جديد" and get("acts", "a001")["lect"] == "محاضر جديد", "الحقل نفسه: تعارض يعرض القيمة الحالية ولا يكتب شيئًا")
ok(row(b, "acts", "a001", now, {**now, "lect": "اسم ثالث"})["ok"], "بعد الاطلاع على القيمة الحديثة يُحفظ")
ok(row(a, "acts", "لا-يوجد", {}, {"x": 1}).get("gone"), "سجل محذوف: يُبلَّغ ولا يُنشأ من جديد")
print("2) القوائم"); L = lst("mosques"); m1, m2 = L[0], L[1]
ref(a, "mosques", [{"op": "set", "base": m1, "next": {**m1, "area": "السالمية"}}]); x = ref(b, "mosques", [{"op": "set", "base": m2, "next": {**m2, "name": "مسجد ب"}}])
N = lst("mosques"); ok(x["ok"] and N[0]["area"] == "السالمية" and N[1]["name"] == "مسجد ب" and len(N) == len(L), "مسجدان مختلفان من جهازين: بقي التعديلان")
x = ref(b, "mosques", [{"op": "set", "base": m1, "next": {**m1, "area": "حولي"}}]); ok(not x["ok"] and lst("mosques")[0]["area"] == "السالمية", "المسجد نفسه بقيمة قديمة: تعارض")
new = {"id": "m101", "name": "مسجد أول", "area": "أ", "gov": ""}; ref(a, "mosques", [{"op": "add", "item": new}]); x = ref(b, "mosques", [{"op": "add", "item": {**new, "name": "مسجد ثان"}}])
ok(x["ids"].get("m101") == "m102" and [z["name"] for z in lst("mosques")[-2:]] == ["مسجد أول", "مسجد ثان"], "إضافتان بالرقم نفسه: لكل مسجد رقمه")
x = ref(a, "mosques", [{"op": "del", "base": m1}]); ok(not x["ok"], "حذف مسجد عدّله زميل بعد عرضه: يتوقف")
x = ref(a, "mosques", [{"op": "set", "base": m2, "next": {**m2, "name": "س"}}, {"op": "set", "base": L[4], "next": {**L[4], "area": "ي"}}]); ok(not x["ok"] and lst("mosques")[4]["area"] == L[4]["area"], "دفعة فيها تعارض: لا يُكتب منها شيء")
print("3) 40 حفظًا في اللحظة نفسها"); D = lst("docs"); adm("delete from audit"); T = []; bar = threading.Barrier(40)
def w(i):
    s = S(["e1", "e2", "e3", "head"][i % 4]); bar.wait(); o = D[i % 20]; f = "notes" if i < 20 else "subj"; ref(s, "docs", [{"op": "set", "base": o, "next": {**o, f: f"ك{i}"}}])
T = [threading.Thread(target=w, args=(i,)) for i in range(40)]; [t.start() for t in T]; [t.join() for t in T]; N = lst("docs")
ok(all(N[i]["notes"] == f"ك{i}" and N[i]["subj"] == f"ك{i+20}" for i in range(20)), "40 تعديلًا من 40 جلسة على قائمة واحدة: لم يضع شيء")
bar = threading.Barrier(12); out = []
def ins(i): s = S(["e1", "e2", "e3"][i % 3]); bar.wait(); out.append(s.one("insert into acts(data) values(%s) returning (data->>'n')::int", (J({"n": 41, "type": "درس ديني", "comm": "الجالية 1", "mosque": "m010", "lect": "م", "days": [1], "time": "بعد صلاة العصر", "status": "مجدول"}),)))
T = [threading.Thread(target=ins, args=(i,)) for i in range(12)]; [t.start() for t in T]; [t.join() for t in T]; ok(sorted(out) == list(range(41, 53)), f"12 نشاطًا أُضيف معًا: أرقام فريدة")
print("4) النسخة القديمة"); full = {"list": L}
if adm("select 1 from pg_trigger where tgname='a00_safe_save'"):
    x = a.q("update refs set data=%s where id='mosques'", (J(full),)); ok(x[0] == "ERR" and "نسخة قديمة" in x[2], "كتابة القائمة كلها من جهاز قديم: مرفوضة")
    x = a.q("insert into acts(id,data) values('a001',%s) on conflict(id) do update set data=excluded.data", (J(base),)); ok(x[0] == "ERR", "كتابة النشاط كله من جهاز قديم: مرفوضة")
    adm("update refs set data=data where id='mosques'"); ok(True, "دوال الخادم لا يوقفها الحارس")
print("5) الصلاحيات"); e = S("e1"); can = lambda s, x, y: s.one("select public.perm_area_can(%s,%s)", (x, y))
key = lambda k, on: adm("update settings set value = jsonb_set(value, array[%s], case when %s then coalesce(value->%s,'[]') || to_jsonb(%s::text) else coalesce(value->%s,'[]') - %s end) where key='perms'", (k, on, k, U["e1"], k, U["e1"]))
key("task_add", True); ok(can(e, "tasks", "add") and can(e, "tasks", "edit") and can(e, "tasks", "delete"), "منح «إضافة مهمة» لا يسلب التعديل ولا الحذف")
h = S("head"); x = h.one("select public.dept_perm_limit(%s,'tasks',true,'اختبار التقييد')", (U["e1"],)); ok(x["changed"] and can(e, "tasks", "add") and not can(e, "tasks", "edit"), "التقييد الصريح: يعمل بالممنوح وحده")
key("task_add", False); ok(not can(e, "tasks", "add") and not can(e, "tasks", "edit"), "سحب آخر صلاحية لا يعيد شيئًا")
ok(e.q("select public.dept_perm_limit(%s,'tasks',false,'أفتح لنفسي')", (U["e1"],))[0] == "ERR", "الموظف لا يفك تقييد نفسه"); h.q("select public.dept_perm_limit(%s,'tasks',false,'انتهى الاختبار')", (U["e1"],)); ok(can(e, "tasks", "edit"), "فك التقييد يعيد صلاحيات الدور")
ok(not can(S("v"), "acts", "edit") and can(S("v2"), "tasks", "add") and not can(S("v2"), "tasks", "delete") and not can(S("off"), "acts", "edit"), "المطّلع بالممنوح وحده، والموقوف لا شيء له")
print("6) الاعتماد"); 
def req(kind, dept="com_m", extra={}):
    adm("set session_replication_role=replica; insert into requests(id,dept,status,data) values(gen_random_uuid(),%s,'جديد',%s)", (dept, J({"kind": kind, "src": "portal", "comm": "الجالية 3", **extra}))); return str(adm("select id from requests order by no desc limit 1")[0][0])
A = adm("select id,data from acts where data->>'n'='2'")[0]; ed = lambda ty: {"act_ref": A[0], "edit": {"ed": ty, "lect": "محاضر معدّل"}, "acts": [{"lect": "محاضر معدّل"}]}
r = req("إيقاف", extra={"act_ref": A[0], "acts": [{}]}); x = e.one("select public.act_edit_approve(%s)", (r,)); ok(not isinstance(x, tuple) and x["req"]["status"] == "معتمد", f"الموظف المخوّل يعتمد إيقاف نشاط" + ("" if not isinstance(x, tuple) else str(x)))
r = req("تجديد"); x = e.q("update requests set status='معتمد' where id=%s", (r,)); ok(x[0] == "ERR", "اعتماد غيرها يبقى لرئيس القسم"); x = S("head").q("update requests set status='معتمد' where id=%s", (r,)); ok(x == 1, "رئيس القسم يعتمد")
adm("update profiles set view_dept='com_m' where username='yousef'"); r = req("تجديد"); o = S("owner"); ok(o.q("update requests set status='معتمد' where id=%s", (r,)) == 1, "مدير النظام ينوب عنه"); r = req("إيقاف", extra={"act_ref": A[0], "acts": [{}]})
ok(S("w").q("select public.act_edit_approve(%s)", (r,))[0] == "ERR" and S("v").q("select public.act_edit_approve(%s)", (r,))[0] == "ERR", "موظفة قسم آخر والمطّلع: مرفوض")
print("7) عزل الأقسام"); w_ = S("w"); ok(w_.one("select count(*) from acts") == 0 and w_.one("select count(*) from khatibs") == 0 and S("d").one("select count(*) from requests") == 0, "لا يرى قسم سجلات قسم آخر")
x = row(w_, "acts", "a003", {}, {"lect": "اختراق"}); ok(x.get("gone") is True and get("acts", "a003")["lect"] != "اختراق", "ولا يكتب فيها"); x = ref(w_, "mosques", [{"op": "add", "item": {"id": "m900", "name": "س"}}]); ok(isinstance(x, tuple), "ولا في قوائمها")
print("7ب) ثغرات المراجعة المستقلة"); E = S("e1"); kid, kup = adm("select id, updated_at from khatibs where dept='com_m' order by id limit 1")[0]; x = E.one("select public.kh_staff_save(%s,'{\"note\":\"ملاحظة تجربة\"}','[]',%s)", (kid, kup)); ok(not isinstance(x, tuple) and x["data"]["note"] == "ملاحظة تجربة", f"نموذج الخطيب يحفظ مع حارس الأجهزة القديمة {x if isinstance(x, tuple) else ''}")
x = E.q("update khatibs set data=data||'{\"note\":\"x\"}' where id=%s", (kid,)); ok(isinstance(x, tuple), "والكتابة المباشرة ما زالت مرفوضة")
x = E.one("select public.row_save('khatibs',%s,null,'{\"note\":\"قديم\"}')", (kid,)); ok(isinstance(x, tuple), "حفظ بلا أساس معروف مرفوض")
adm("update refs set data=jsonb_set(data,'{list}',(data->'list')||'[{\"no\":\"D-1\",\"subj\":\"أ\"},{\"no\":\"D-1\",\"subj\":\"ب\"}]'::jsonb) where id='docs'")
x = E.one("select public.ref_save('docs',%s)", (json.dumps([{"op": "set", "base": {"no": "D-1", "subj": "أ"}}]),)); ok(isinstance(x, tuple), "تعديل بلا محتوى لا يمسح العنصر")
x = E.one("select public.ref_save('docs',%s)", (json.dumps([{"op": "del", "base": {"no": "D-1", "subj": "ب"}}]),)); L_ = adm("select e->>'subj' from refs, jsonb_array_elements(data->'list') e where id='docs' and e->>'no'='D-1'"); ok([z[0] for z in L_] == ["أ"], f"رقم مكرر: يُحذف المقصود وحده {L_}")
adm("select set_config('session_replication_role','replica',false); insert into requests(id,dept,status,data) values('30000000-0000-4000-8000-000000000001','com_m','جديد','{\"src\":\"portal\",\"kind\":\"تحديث بيانات\",\"comm\":\"الجالية 1\"}')"); x = E.one("select public.row_save('requests','30000000-0000-4000-8000-000000000001','{\"kind\":\"تحديث بيانات\"}','{\"kind\":\"إيقاف\"}')"); ok(isinstance(x, tuple), "الموظف لا يغيّر نوع طلب المنسق ليعتمده")
print("8) التجديد"); adm("select set_config('app.dept','com_m',false)"); adm("update refs set data=jsonb_set(data,'{list,0,end}',to_jsonb(((now() at time zone 'Asia/Kuwait')::date+7)::text)) where id='docs'; delete from notifications; select public.daily_notify()")
ok(adm("select count(*) from notifications where kind='doc_expiring'")[0][0] == 0, "لا إشعار تجديد للموظفين من الخادم")
T_ = " ".join(z[0] for z in adm("select prosrc from pg_proc where proname in ('obligations_list','radar_items','tx_rows','jln_daily_notify')")); ok("جدّد" not in T_ and "تجديد الموافقة" not in T_, "ولا نص يطلب التجديد في الالتزامات والرادار والمعاملات")
print("\n" + ("فشل: " + "، ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
