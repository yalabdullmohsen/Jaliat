"""ثغرات المراجعة المستقلة 26/12/2026: كل فحص هنا كان يفشل قبل v715e. نسخة محلية فقط."""
import json, os, psycopg2
def C(u=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if u: c.cursor().execute("select set_config('request.jwt.claims',%s,false); set role authenticated", (json.dumps({"sub": "00000000-0000-4000-8000-0000000000%02d" % u, "role": "authenticated"}),))
    return c
def q(c, s, a=()):
    k = c.cursor()
    try: k.execute(s, a); r = k.fetchone() if k.description else (k.rowcount,); return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []; E = lambda x: str(x).startswith("ERR"); A = C()
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
A.cursor().execute("create or replace function public.reward_clock() returns timestamptz language sql stable as $$ select '2027-02-03 09:00+03'::timestamptz $$")
k = A.cursor(); k.execute("select id, data->>'pri', data->>'pid', data->>'mosque' from khatibs where dept='com_m' and coalesce(data->>'pid','') ~ '^\\d{12}$' order by id limit 6"); K = k.fetchall(); F = "2027-01-01"
def rec(i, **p):
    kid, nm, pid, mos = K[i]; q(A, "delete from sermons where fri=%s and kh_id=%s", (F, kid)); q(A, "delete from sermon_recs where fri=%s and kh_id=%s", (F, kid))
    r = q(A, "insert into sermon_recs(comm,kind,fri,kh_id,khatib,mosque,dept,path,secs,proof) values('الجالية 1','sermon',%s,%s,%s,%s,'com_m','x/y.m4a',900,%s) returning id::text", (F, kid, p.pop("khatib", nm), mos, json.dumps({"bytes": 9000, "civil": pid, **p}))); E(r) and print(r); return r
mark = lambda i, why="": q(C(3), "select reward_mark_batch('2027-01',%s)", (json.dumps([{"fri": F, "kh_id": K[i][0], "who": "pri", "seen": q(A, "select to_jsonb(updated_at)#>>'{}' from sermons where fri=%s and kh_id=%s", (F, K[i][0])) if q(A, "select count(*) from sermons where fri=%s and kh_id=%s", (F, K[i][0])) else None, "why": why}]),))
src = lambda i: q(A, "select coalesce(src,'counted') from sermons where fri=%s and kh_id=%s", (F, K[i][0]))
sheet = lambda: q(A, "select reward_sheet_compute('2027-01','com_m')")
rec(0); x = mark(0); ok(x["saved"] == 1 and x["held"] == 0 and src(0) == "counted", f"تسجيل سليم يُحتسب {x}")
rec(1, ref="out"); x = mark(1, "خارج نطاق المسجد"); ok(x["held"] == 1 and src(1) == "held", f"مكان التسجيل بلا قرار: معلّقة {x}")
r2 = rec(2); mark(2); q(A, "update sermon_recs set proof=proof||'{\"ref\":\"out\",\"ref_dec\":{\"ok\":false}}' where id::text=%s", (r2,)); s = sheet(); ok(src(2) == "counted" and any(K[2][1][:10] in v and "تسجيل مقبول" in v for v in s["issues"]), "رُفض التسجيل بعد الاحتساب: السجل كما هو، والكشف لا يُعتمد ويذكر السبب")
rv = [r for r in q(C(3), "select reward_review('2027-01')")["rows"] if r["fri"] == F and r["kh_id"] in (K[0][0], K[2][0])]; ok({r["kh_id"]: r["saved"]["proven"] for r in rv} == {K[0][0]: True, K[2][0]: False}, "وتظهر للموظف أنها فقدت دليلها")
r3 = rec(3); mark(3); q(A, "update sermon_recs set proof=proof||'{\"withdrawn\":true}' where id::text=%s", (r3,)); ok(any(K[3][1][:10] in v for v in sheet()["issues"]), "سحب المنسق تسجيله كذلك")
rec(4); z = q(C(3), "insert into sermons(fri,kh_id,who,name,pid,amount,note,dept) values(%s,%s,'pri',%s,%s,20,'سبب مكتوب','com_m')", (F, K[4][0], K[4][1], K[5][2])); ok(E(z) or src(4) == "held", "الاسم نفسه برقم مدني لغيره: لا يُحتسب")
ok(all(E(q(C(3), s, (r2,))) for s in ("update sermon_recs set proof=proof-'ref_dec' where id::text=%s", "update sermon_recs set khatib='غيره' where id::text=%s", "delete from sermon_recs where id::text=%s")), "الموظف لا يعدّل دليل التسجيل ولا يحذفه"); ok(q(C(3), "update sermon_recs set reviewed_at=now(), review_note='سُمعت' where id::text=%s", (r2,)) == 1, "ويسجّل اطلاعه وملاحظته كالمعتاد")
rq = q(A, "insert into requests(data,dept) values('{\"kind\":\"جديد\"}','com_m') returning id::text"); q(A, "update requests set data=data||'{\"src\":\"portal\",\"kind\":\"جديد\"}' where id::text=%s", (rq,)); ok(E(q(C(3), "update requests set data=data-'src' where id::text=%s", (rq,))), "مصدر طلب المنسق لا يُمحى للالتفاف على نوعه")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
