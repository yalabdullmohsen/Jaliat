"""v736a: إلغاء تصريح صدر من طلب في البوابة يرسل إشعارًا واحدًا لا اثنين. نسخة محلية، وكل شيء يُتراجع عنه."""
import os, json, psycopg2
J = json.dumps; c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); k = c.cursor(); fails = []; U = "00000000-0000-4000-8000-000000000001"
def q(s, a=()): k.execute(s, a or None); r = k.fetchall() if k.description else []; return r[0][0] if r else None
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
def sent():
    k.execute("select t, b from sent_t order by n"); r = k.fetchall(); k.execute("truncate sent_t"); return r
k.execute("create table sent_t(n serial, t text, b text)")
for f, n in (("public", "portal_notify"), ("private", "portal_permit_push")): k.execute(f"create or replace function {f}.{n}(p_comm text, p_title text, p_body text) returns void language plpgsql security definer as 'begin insert into public.sent_t(t, b) values (p_title, p_body); end'")
C = "الجالية 1"; D = q("select (current_date+90)::text"); R = "صدرت الموافقة والتصريح، وهو متاح في «التصاريح» بالبوابة."
def mk(i, n, until=None):
    q("insert into acts(id,data,dept) values(%s,%s,'com_m') on conflict do nothing", (i, J({"n": 736, "type": "درس ديني", "comm": C, "status": "مجدول"})))
    P = [q("insert into permits(data,until,act_id,dept,issued_by) values(%s,%s,%s,'com_m',%s) returning id::text", (J({"sheikh": f"محاضر {i} {x}", "mosque": f"مسجد {x}", "date": D, "time": f"كل اثنين {x}"}), until or D, i, U)) for x in range(n)]
    r = q("insert into requests(data,status,dept) values(%s,'جديد','com_m') returning id::text", (J({"kind": "جديد", "src": "portal", "comm": C, "permits": P, "reply": R}),)); k.execute("truncate sent_t"); return P, r
def revoke(p): q("select set_config('request.jwt.claims',%s,true),set_config('request.jwt.claim.sub',%s,true)", (J({"sub": U, "role": "authenticated"}), U)); q("update permits set revoked=true where id=%s", (p,))
rep = lambda r: q("select data->>'reply' from requests where id=%s", (r,))
P, r = mk("a736", 1); revoke(P[0]); s = sent(); ok(len(s) == 1 and s[0][0] == "أُلغي تصريح نشاطكم", f"إشعار واحد عند الإلغاء ({len(s)})"); ok("أُلغي التصريح رقم" in rep(r), "ورد الطلب تصحّح")
P, r = mk("b736", 2); revoke(P[0]); s = sent(); ok(len(s) == 1 and "وبقية" in rep(r), f"طلب بتصريحين: إشعار واحد والبقية متاحة ({len(s)})"); revoke(P[1]); s = sent(); ok(len(s) == 1 and "تواصل مع القسم" in rep(r), f"ثم الثاني: إشعار واحد ({len(s)})")
q("update requests set data = data || '{\"reply\":\"نحتاج رقم الكتاب\"}' where id=%s", (r,)); s = sent(); ok(len(s) == 1 and s[0][0].startswith("ردّ جديد"), "رد الموظف العادي يصل كما كان")
P, r = mk("c736", 1); q("update acts set data = data || '{\"comm\":\"جالية أخرى\"}' where id='c736'"); k.execute("truncate sent_t"); revoke(P[0]); s = sent(); ok(len(s) == 2, f"انتقل النشاط إلى منسق آخر: يصل صاحب الطلب خبره أيضًا ({len(s)})")
c.rollback(); print("النتيجة:", "ناجح" if not fails else f"{len(fails)} فشل"); raise SystemExit(bool(fails))
