"""v720a: طلب القاعة لا يتكرر بعد انقطاع، والحجز والندوة المتناقضان يظهران للمراجعة، والتراجع مطابق حرفيًا. نسخة محلية فقط."""
import os, psycopg2, json, uuid
c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True; k = c.cursor()
def q(s, a=()):
    try: k.execute(s, a); r = k.fetchone() if k.description else None; return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/"); rd = lambda f: open(M + f, encoding="utf8").read()
s = "s720-" + uuid.uuid4().hex; comm = q("select comm from coord_links limit 1") or "الجالية 1"
aid = q("select id::text from portal_accounts where civil='280010112345'") or q("insert into portal_accounts(comm,civil,name,phone,role,pin_hash,active,dept) values (%s,'280010112345','منسق تجريبي','50000001','منسق','x',true,'com_m') returning id::text", (comm,))
q("insert into portal_sessions(token,account_id,expires) values (%s,%s,now()+interval '1 hour')", (s, aid)); q("delete from requests where data->>'kind'='حجز قاعة'")
day = q("select ((now() at time zone 'Asia/Kuwait')::date + 40)::text"); p = lambda t="ندوة": json.dumps({"hall": "thunayan", "day": day, "from": "18:00", "to": "20:00", "title": t, "type": "ندوة"})
a, b = (q("select portal_me_hall(%s,%s::jsonb)", (s, p())) for _ in "ab"); d = q("select portal_me_hall(%s,%s::jsonb)", (s, p("أخرى")))
ok(isinstance(a, dict) and isinstance(b, dict) and a["no"] == b["no"] and q("select count(*) from requests where data->>'kind'='حجز قاعة'") == (2 if isinstance(d, dict) else 1), f"طلب القاعة المكرر يعيد رقم الأول {a if not isinstance(a, dict) else ''}")
ok(isinstance(d, dict) and isinstance(a, dict) and d["no"] != a["no"], "طلب بعنوان آخر يُنشأ")
q("delete from bookings where data->>'title' in ('ت720','ت720ب')")
b1 = q("insert into bookings(hall,day,t_from,t_to,status,data,dept) values ('thunayan',%s,'08:00','09:00','ملغى','{\"src\":\"act\",\"title\":\"ت720\"}','com_m') returning id::text", (day,))
b2 = q("insert into bookings(hall,day,t_from,t_to,status,data,dept,created_at) values ('thunayan',%s,'10:00','11:00','مؤكد','{\"src\":\"act\",\"title\":\"ت720ب\"}','com_m',now()-interval '1 hour') returning id::text", (day,))
q("delete from acts where id='t720'"); x = q("insert into acts(id,data,dept) values ('t720',%s::jsonb,'com_m')", (json.dumps({"n": 9720, "type": "ندوة", "comm": comm, "mosque": "hall:thunayan", "days": [0], "time": "من 8:00 ص إلى 9:00 ص", "status": "مجدول", "bk": b1, "title": "ت720"}),))
K = q("select string_agg(kind,',') from source_conflicts() where kind in ('act_hall','hall_act') and ref in ('t720',%s)", (b2,))
ok(sorted((K or "").split(",")) == ["act_hall", "hall_act"], f"التناقض بين الندوة وحجزها يظهر للمراجعة ({K}) {x or ''}")
FN = "select string_agg(md5(p.prosrc)||coalesce(p.proacl::text,'')||p.proowner::regrole, '|' order by p.oid::regprocedure::text) from pg_proc p where proname in ('portal_me_hall','source_conflicts')"
now = q(FN); k.execute(rd("2026-12-26_v720a_down.sql")); down = q(FN); k.execute(rd("2026-12-26_v720a_hall_links.sql")); ok(down != now and q(FN) == now, "التراجع ثم إعادة التطبيق مطابقان")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
