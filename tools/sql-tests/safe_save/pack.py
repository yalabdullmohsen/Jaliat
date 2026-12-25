"""read_pack يعيد لكل عنصر ما يعيده وحده: الصفوف والأنواع والترتيب والعدد والمنع نفسه، لكل دور وقسم. نسخة محلية فقط."""
import json, os, re, psycopg2
def C(who=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if who: c.cursor().execute("select set_config('request.jwt.claim.sub',%s,false); set role authenticated", ("00000000-0000-4000-8000-0000000000%02d" % who,))
    return c
def one(c, s, a=()):
    k = c.cursor()
    try: k.execute(s, a); return k.fetchone()[0]
    except psycopg2.Error as e: return ("ERR", e.pgcode)
fails = []; J = json.dumps
def strip(d): return {k: v for k, v in d.items() if k != "now"} if isinstance(d, dict) else d   # ختم اللحظة وحده يختلف بين طلبين
def ok(c, t): print(("  ✓ " if c else "  ✗ ") + t); c or fails.append(t)
A = C(); src = one(A, "select prosrc from pg_proc where proname='read_pack'"); RPC = re.findall(r"'(\w+)'", src[src.index("array["):src.index("];")])
T = [r for r in one(A, "select json_agg(relname) from pg_class where relnamespace='public'::regnamespace and relkind='r'")]
A.cursor().execute("insert into notes(id,data,dept) values('pk1','{\"title\":\"أ\"}','com_m'),('pk2','{\"title\":null}','com_m') on conflict do nothing")
bad = []; n = 0
for u in (1, 2, 3, 6, 7, 8, 10):
    c = C(u); items = [{"t": t, "sel": "*", "cnt": True} for t in T] + [{"rpc": f} for f in RPC]
    for i in range(0, len(items), 40):
        B = items[i:i + 40]; R = one(c, "select public.read_pack(%s)", (J(B),))
        for it, r in zip(B, R):
            n += 1
            if "rpc" in it:
                srf = one(A, "select proretset from pg_proc where proname=%s and pronargs=0 and pronamespace='public'::regnamespace", (it["rpc"],)); d = one(c, f"select coalesce(json_agg(row_to_json(t)),'[]') from public.{it['rpc']}() t" if srf else f"select to_json(public.{it['rpc']}())")
            else: d = one(c, f"select coalesce(json_agg(row_to_json(t)),'[]') from (select * from public.\"{it['t']}\" limit 1000) t")
            if isinstance(d, tuple): same = r.get("e", {}).get("code") == d[1]
            else: same = "e" not in r and (sorted(map(J, r["d"])) == sorted(map(J, d)) if isinstance(d, list) else strip(r["d"]) == strip(d)) and ("rpc" in it or r["n"] == one(c, f"select count(*) from public.\"{it['t']}\""))
            if not same: bad.append((u, it, str(r)[:90], str(d)[:90]))
ok(not bad, f"{n} قراءة لسبعة أدوار مطابقة تمامًا لنتيجتها وحدها {bad[:3]}")
c = C(3); R = one(c, "select public.read_pack(%s)", (J([{"t": "acts", "f": [["id", "gte", "a005"]], "o": [["id", "desc"]], "lim": 3, "off": 1, "cnt": True}, {"t": "notes; drop table acts", "sel": "*"}, {"t": "acts", "sel": "id,data->>x"}, {"t": "acts", "f": [["id", "like", "a"]]}, {"rpc": "team_backup"}, {"t": "acts", "f": [["id", "eq", "a' or '1'='1"]]}, {"t": "acts", "sel": "id", "lim": 1}]),))
ok([x["id"] for x in R[0]["d"]] == [r for r in one(A, "select json_agg(id) from (select id from acts where id>='a005' and dept='com_m' order by id desc limit 3 offset 1) z")] and R[0]["n"] == one(A, "select count(*) from acts where id>='a005' and dept='com_m'"), "المرشّح والترتيب والصفحات والعدد")
ok(all("e" in R[k] for k in (1, 2, 3, 4)) and R[5]["d"] == [] and len(R[6]["d"]) == 1, "الأسماء المصطنعة والدوال غير المسموحة مرفوضة، وخطأ عنصر لا يُسقط غيره")
z = C(); z.cursor().execute("set role anon"); ok(isinstance(one(z, "select public.read_pack('[]')"), tuple), "الزائر ممنوع")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
