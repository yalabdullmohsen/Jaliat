"""v721a: الموظف يحسم جواب التجديد المختلف بين جاليتين، ويقرر إبلاغ المنسق عند تغيير بديل طلبه، والتراجع مطابق حرفيًا. نسخة محلية فقط."""
import os, psycopg2, json, uuid
def conn(u=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if u: c.cursor().execute("select set_config('request.jwt.claims',%s,false); set role authenticated", (json.dumps({"sub": u, "role": "authenticated"}),))
    return c
k = conn().cursor()
def q(s, a=(), cur=None):
    cur = cur or k
    try: cur.execute(s, a); r = cur.fetchone() if cur.description else None; return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
A, B, DOC = "الغربية - ألف", "الغربية - باء", "721-1"
q("update refs set data=jsonb_set(data,'{list}',(data->'list')||%s::jsonb) where id=jl_ref('docs')", (json.dumps([{"no": DOC, "comm": "الغربية", "start": q("select (current_date-170)::text"), "end": q("select (current_date+5)::text")}]),))
S = {}
for c, civ in ((A, "280010112345"), (B, "290010112345")):
    if not q("select 1 from coord_links where comm=%s and active", (c,)): q("insert into coord_links(comm,token,active) values (%s,%s,true)", (c, uuid.uuid4().hex))
    q("delete from portal_accounts where civil=%s", (civ,)); aid = q("insert into portal_accounts(comm,civil,name,phone,role,pin_hash,active,dept) values (%s,%s,'منسق تجريبي','50000001','منسق','x',true,'com_m') returning id::text", (c, civ))
    S[c] = "s721-" + uuid.uuid4().hex; q("insert into portal_sessions(token,account_id,expires) values (%s,%s,now()+interval '1 hour')", (S[c], aid))
ren = lambda c, a: q("select portal_me_renew(%s,%s,%s)", (S[c], DOC, a)); can = lambda c: q("select portal_me_renew_cancel(%s,%s)", (S[c], DOC))
row = lambda: q("select jsonb_build_object('c',comm,'a',answer,'alt',alt->>'answer','ac',alt->>'comm','d',decided->>'answer','no',no) from renew_answers where doc_no=%s", (DOC,)) or {}
app = lambda c: next((x for x in (q("select portal_me(%s)", (S[c],)) or {}).get("approvals", []) if x["no"] == DOC), {})
U = "00000000-0000-4000-8000-00000000000%d"; E, V, W = (conn(U % n).cursor() for n in (3, 8, 6))  # موظف القسم، مطّلع، موظفة قسم آخر
dec = lambda a, cur=None: q("select renew_decide(%s,%s)", (DOC, a), cur or E)
inbox = lambda: next((x for x in q("select staff_portal_inbox()", (), E) if x["k"] == "renew" and x["id"] == DOC), None)
q("delete from renew_answers where doc_no=%s", (DOC,))
r = ren(A, "لا"); ok(isinstance(r, dict) and inbox() is None, f"«لا» وحده لا يظهر للموظف {r}")
ok(app(B).get("mine") is False and app(A).get("mine") is True, f"المنسق الثاني يعرف أن الجواب ليس جوابه {app(B)}")
n0 = q("select count(*) from notifications where title like 'جوابان%%'"); r = ren(B, "نعم"); w = row()
ok(isinstance(r, dict) and r.get("clash") and w.get("a") == "لا" and w.get("alt") == "نعم" and w.get("ac") == B, f"الجواب المخالف محفوظ والأول لم يتغير {r} {w}")
ok((q("select count(*) from notifications where title like 'جوابان%%'") or 0) > (n0 or 0), "الموظف وصله إشعار"); ren(B, "نعم")
i = inbox(); ok(i and len(i["sum"].get("two", [])) == 2, f"التعارض في قائمة الموظف {i}"); ok(app(A).get("clash") and app(B).get("clash"), "المنسقان يريان أنه عند القسم")
ok("ERR" in str(dec("نعم", V)) and "ERR" in str(dec("نعم", W)) and row().get("d") is None, "غير المخوّل لا يحسم")
can(B); ok(row().get("alt") is None and row().get("a") == "لا", "إلغاء الثاني يبقي جواب الأول"); ok("ERR" in str(can(B)), "إلغاء جواب الغير لا يقول تم")
ren(B, "نعم"); can(A); w = row(); ok(w.get("c") == B and w.get("a") == "نعم" and w.get("alt") is None and w.get("no"), f"إلغاء الأول يبقي جواب الثاني برقمه {w}")
ren(A, "لا"); ren(A, "نعم"); ok(row().get("alt") is None or row().get("a") == row().get("alt"), f"اتفاقهما يرفع التعارض {row()}")
q("delete from renew_answers where doc_no=%s", (DOC,)); ren(A, "لا"); ren(B, "نعم"); ren(A, "نعم"); ok(row().get("alt") is None and row().get("a") == "نعم", f"رجوع الأول إلى جواب الثاني يرفع التعارض {row()}")
q("delete from renew_answers where doc_no=%s", (DOC,)); ren(A, "لا"); ren(B, "نعم"); d = dec("نعم"); w = row()
ok(isinstance(d, dict) and w.get("a") == "نعم" and w.get("c") == B and w.get("d") == "نعم" and w.get("alt") is None and w.get("no"), f"الموظف يحسم بالتجديد {str(d)[:90]} {w}")
ok("ERR" in str(ren(A, "لا")) and "ERR" in str(can(B)) and app(A).get("decided"), "بعد الحسم لا يغيّره المنسق"); q("update renew_answers set decided=null where doc_no=%s", (DOC,)); ok("ERR" in str(dec("لا")), "لا حسم بلا تعارض قائم")
# البديل
kh = q("select id::text from khatibs where dept='com_m' limit 1"); fri = q("select (current_date+((5-extract(dow from current_date)::int+7)%%7)+7)::text"); c0 = A
req = q("insert into requests(data,status,dept) values (%s::jsonb,'جديد','com_m') returning id::text", (json.dumps({"src": "portal", "kind": "استبدال خطيب", "comm": c0}),)); no = q("select no from requests where id=%s", (req,))
q("delete from khatib_swaps where kh_id=%s and fri=%s", (kh, fri)); x = q("insert into khatib_swaps(fri,kh_id,orig_name,sub_name,reason,note,dept) values (%s,%s,'أ','بديل تجريبي','اعتذار',%s,'com_m')", (fri, kh, f"بدل البديل المعتمد بالطلب ط-{no}"))
tell = lambda cur=None: q("select swap_tell_coord(%s,%s,%s)", (req, kh, fri), cur or E); calls = lambda: q("select count(*) from net.http_calls where body->>'title'='تغيّر خطيب الجمعة'")
c1 = calls(); r = tell(); ok(r == {"ok": False} and calls() == c1, f"بلا جهاز مسجّل لا يدّعي الإبلاغ {r} {x or ''}")
q("insert into portal_push(account_id,endpoint,p256dh,auth) select id,'https://example.invalid/721','x','x' from portal_accounts where civil='280010112345'")
r = tell(); ok(r == {"ok": True} and calls() == c1 + 1, f"الموظف أبلغ المنسق مرة {r}"); r = tell(); ok(isinstance(r, dict) and r.get("again") and calls() == c1 + 1, "لا إبلاغ مكرر"); ok("ERR" in str(tell(V)), "غير المخوّل لا يبلّغ")
q("update khatib_swaps set note='' where kh_id=%s and fri=%s", (kh, fri)); ok("ERR" in str(tell()), "لا إبلاغ عن استبدال لا يخص الطلب")
FN = "select string_agg(md5(p.prosrc)||coalesce(p.proacl::text,'')||p.proowner::regrole, '|' order by p.oid::regprocedure::text) from pg_proc p where proname in ('portal_renew','portal_me_renew_cancel','jlm_staff_portal_inbox','portal_info','jlm_staff_comm_rename','renew_decide','swap_tell_coord')"
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/"); rd = lambda f: open(M + f, encoding="utf8").read()
k.execute(rd("2026-12-26_v722b_down.sql")); now = q(FN); k.execute(rd("2026-12-26_v721a_down.sql")); down = q(FN); k.execute(rd("2026-12-26_v721a_staff_decides.sql")); ok(down != now and q(FN) == now, "التراجع ثم إعادة التطبيق مطابقان (الأحدث أولًا: v722b)"); k.execute(rd("2026-12-26_v722b_flow_fixes.sql"))
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
