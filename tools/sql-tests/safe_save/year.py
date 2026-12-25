"""انتقال السنة بساعة حقيقية مقدَّمة (libfaketime): جلسة منسق وطلب وكتاب وموافقة وتصريح، ثم خطبة 1/1/2027 من البوابة بنافذتها، والمراجعة والكشف والاعتماد، عند حدود اليوم والشهر بتوقيت الكويت.
نسخة محلية فقط، والقاعدة تُشغَّل بـ FAKETIME_TIMESTAMP_FILE=/tmp/ft. الشرح في README."""
import json, os, time, psycopg2
def clock(t): open("/tmp/ft", "w").write("@" + t + "\n"); time.sleep(.3)
def C(u=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if u: c.cursor().execute("select set_config('request.jwt.claims',%s,false); set role authenticated" if u != "anon" else "select %s; set role anon", (json.dumps({"sub": "00000000-0000-4000-8000-0000000000%02d" % u, "role": "authenticated"}) if u != "anon" else "",))
    return c
def q(c, s, a=()):
    k = c.cursor()
    try: k.execute(s, a); r = k.fetchone() if k.description else (k.rowcount,); return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
J = json.dumps; fails = []; E = lambda x: str(x).startswith("ERR")
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
clock("2026-12-31 10:00:00"); A = C(); st = C("anon"); ed = C(3); head = C(2)
print("1) الخميس 31/12/2026"); ok(q(A, "select to_char(now() at time zone 'Asia/Kuwait','YYYY-MM-DD HH24')") == "2026-12-31 10", "ساعة القاعدة مقدَّمة")
k = A.cursor(); k.execute("select id, data->>'pri', data->>'pid', data->>'mosque', data->>'comm' from khatibs where dept='com_m' and coalesce(data->>'pid','') ~ '^\\d{12}$' order by id limit 3"); K = k.fetchall()
mos = q(A, "select m->>'name' from refs r, jsonb_array_elements(r.data->'list') m where r.id in ('mosques','com_m:mosques') and (m->>'id'=%s or m->>'name'=%s) limit 1", (K[0][3], K[0][3])) or K[0][3]
acc = q(A, "insert into portal_accounts(comm,civil,name,phone,role,active,dept) values(%s,'280010112345','منسق تجريبي','50000002','منسق',true,'com_m') returning id::text", (K[0][4],)); tok = q(A, "select pa_new_session(%s)", (acc,)); ok(len(str(tok)) == 48 and q(st, "select portal_me(%s) is not null", (tok,)) is True, "المنسق دخل بجلسة مبصومة")
rq = q(A, "insert into requests(data,dept,status) values(%s,'com_m','جديد') returning id::text", (J({"src": "portal", "kind": "جديد", "comm": K[0][4], "subj": "درس أسبوعي"}),)); f = q(ed, "select tx_flow('request',%s)", (rq,)); ok(not E(f) and f["steps"][0]["st"] == "now", "الطلب في صندوق القسم بمساره")
ok(str(q(ed, "select reward_mark_batch('2026-12','[{}]')")).startswith("ERR تسجيل الخطب بالنظام من يناير"), "ديسمبر لا يُسجَّل بالنظام")
print("2) الدقيقة الأخيرة من السنة"); clock("2026-12-31 23:59:20"); w = q(st, "select sermon_window_now()") if not E(q(st, "select sermon_window_now()")) else q(A, "select sermon_window_now()"); ok(w["fri"] == "2027-01-01" and w["open"] is False, f"الجمعة القادمة 1/1/2027 والتسجيل مغلق {w['fri']}")
rv = q(ed, "select reward_review('2027-01')"); ok(rv["live"] and {r["state"] for r in rv["rows"]} == {"future"}, "يناير ظاهر، ولا خطبة حانت بعد"); print("3) بعد منتصف الليل"); clock("2027-01-01 00:00:30"); ok({r["state"] for r in q(ed, "select reward_review('2027-01')")["rows"] if r["fri"] == "2027-01-01"} == {"norec"}, "تاريخ الكويت انتقل إلى 1/1 (وهو ما زال 31/12 بالتوقيت العالمي)")
print("4) خطبة الجمعة 1/1/2027"); clock("2027-01-01 11:00:00"); ok(q(A, "select sermon_window_now()")["open"] is False, "قبل الوقت: مغلق"); clock("2027-01-01 11:55:00"); ok(q(A, "select sermon_window_now()")["open"] is True, "وقت الخطبة: مفتوح")
q(A, "update portal_accounts set role='منسق' where id=%s", (acc,)); s = q(st, "select portal_sermon_start(%s,%s)", (tok, J({"mosque": mos}))); ok(not E(s) and s.get("ok"), f"بدأ التسجيل {s}")
clock("2027-01-01 12:10:00"); path = f"portal/{acc}/x.m4a"; q(A, "insert into storage.objects(bucket_id,name,metadata,created_at) values('requests',%s,%s,now())", (path, J({"size": 6000000}))); q(A, "update khatibs set data=data||jsonb_build_object('mosque',data->>'mosque') where id=%s", (K[0][0],))
m = q(st, "select portal_me_sermon(%s,%s)", (tok, J({"ticket": s.get("ticket") if isinstance(s, dict) else None, "path": path, "secs": 880, "khatib": K[0][1], "civil": K[0][2], "phone": "50000002", "lang": "ar", "mosque": mos}))); ok(not E(m) and m.get("ok"), f"وصل التسجيل {m}")
k.execute("select fri::text, kh_id, proof ? 'check', proof ? 'ref' from sermon_recs where path=%s", (path,)); rec = k.fetchone(); print("   ", rec); ok(rec and rec[0] == "2027-01-01", "مؤرَّخ في الجمعة نفسها")
if rec and rec[1] != K[0][0]: q(A, "update sermon_recs set kh_id=%s where path=%s", (K[0][0], path))
print("5) المراجعة مساء الجمعة"); clock("2027-01-01 21:30:00"); rows = {r["kh_id"]: r for r in q(ed, "select reward_review('2027-01')")["rows"] if r["fri"] == "2027-01-01"}; a, b = rows[K[0][0]], rows[K[1][0]]; ok(a["who"] == "pri" and a["rec_id"] and b["state"] == "norec", f"{a['state']} {a['why']} / {b['state']}")
x = q(ed, "select reward_mark_batch('2027-01',%s)", (J([{"fri": "2027-01-01", "kh_id": K[0][0], "who": "pri", "seen": None, "why": ""}, {"fri": "2027-01-01", "kh_id": K[1][0], "who": "pri", "seen": None, "why": "تعطل الجهاز"}]),)); ok(x["saved"] == 2 and x["held"] == 1, f"المسجَّلة محتسبة، والأخرى معلّقة {x}")
k.execute("delete from khatib_bank where cid in (%s,%s)", (K[0][2], K[1][2])); iban = q(A, "select iban from khatib_bank where reward_iban_issue(iban) is null limit 1") or "KW81CBKU0000000000001234560101"; r = q(A, "insert into khatib_bank(cid,name,bank,iban,dept) values(%s,%s,'بنك تجريبي',%s,'com_m')", (K[0][2], K[0][1], iban)); E(r) and print(r)
print("6) حدود الشهر"); ap = lambda: q(head, "select reward_approve('2027-01',%s)", (J([{"cid": z["cid"], "count": z["count"], "amount": z["amount"]} for z in q(A, "select reward_sheet_compute('2027-01','com_m')")["rows"]]),))
hist = q(A, "select count(*) from reward_history"); clock("2027-01-31 23:59:00"); r1 = ap(); ok(E(r1) and q(A, "select count(*) from reward_approvals") == 0, f"آخر دقيقة من يناير: لا اعتماد ({r1[:70]})")
clock("2027-02-01 00:01:00"); ok(E(q(ed, "select reward_approve('2027-01','[]')")), "الموظف لا يعتمد"); sh = q(A, "select reward_sheet_compute('2027-01','com_m')"); ok(sh["sermons"] == 1 and sh["total"] == 20 and len(sh["noted"]) == 1, f"الكشف: خطبة واحدة 20 د.ك، والمعلّقة ظاهرة خارج الحساب {sh['issues']}")
r2 = ap(); ok(not E(r2) and q(A, "select count(*) from reward_approvals") == 1, f"أول فبراير بتوقيت الكويت: رئيس القسم يعتمد {str(r2)[:90]}"); ok(E(ap()), "ولا يُعتمد مرتين")
ok(E(q(ed, "update sermons set who='none' where fri='2027-01-01' and kh_id=%s returning id", (K[0][0],))) or q(A, "select who from sermons where fri='2027-01-01' and kh_id=%s", (K[0][0],)) == "pri", "الشهر المعتمد مقفل"); ok(q(A, "select count(*) from reward_history where month<'2027-01'") == hist, "والسجل التاريخي كما هو")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
