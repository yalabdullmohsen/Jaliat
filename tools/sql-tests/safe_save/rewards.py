"""محاكاة شهر مالي كامل (يناير 2027) ببيانات وهمية على النسخة المحلية: 79 مسجدًا × 5 جمع = 395 خطبة. لا يعمل على الإنتاج."""
import json, os, random, threading, time, psycopg2
def C(who=None):
    c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True
    if who: c.cursor().execute("select set_config('request.jwt.claim.sub',%s,false); set role authenticated", ("00000000-0000-4000-8000-0000000000%02d" % who,))
    return c
def q(c, s, a=()):
    k = c.cursor()
    try: k.execute(s, a); return k.fetchall() if k.description else k.rowcount
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
one = lambda c, s, a=(): (lambda r: r if isinstance(r, str) else r[0][0])(q(c, s, a)); J = json.dumps; fails = []; random.seed(7)
def ok(c, t): print(("  ✓ " if c else "  ✗ ") + t); c or fails.append(t)
A = C(); clock = lambda t: q(A, f"create or replace function public.reward_clock() returns timestamptz language sql stable set search_path to 'pg_catalog' as $$ select timestamptz '{t}+03' $$")
def iban(i):
    b = "KFHO" + str(i).zfill(22); n = "".join(str(ord(x) - 55) if x.isalpha() else x for x in b + "KW00"); return f"KW{98 - int(n) % 97:02d}{b}"
K = q(A, "select id,data from khatibs order by id"); q(A, "delete from khatib_bank"); q(A, "set session_replication_role=replica")   # آيبان خاطئ قديم لا يقبله الحارس اليوم
for i, (k, d) in enumerate(K):
    for j, (p, n) in enumerate([("pid", "pri"), ("bid", "bak")]): q(A, "insert into khatib_bank(cid,name,iban,bank,dept) values(%s,%s,%s,'بنك تجريبي','com_m')", (d[p], d[n], iban(i * 2 + j + 1) if not (i == 5 and j == 0) else "KW00KFHO" + "0" * 22))
q(A, "delete from khatib_bank where cid=%s", (K[6][1]["pid"],)); q(A, "set session_replication_role=origin"); F = ["2027-01-01", "2027-01-08", "2027-01-15", "2027-01-22", "2027-01-29"]; M = "2027-01"
def rec(k, fri, name, cid, secs=900, proof={}): q(A, "insert into sermon_recs(comm,khatib,mosque,fri,path,secs,status,kind,dept,kh_id,proof,tries) values('الجالية 1',%s,'م',%s,%s,%s,'done','sermon','com_m',%s,%s,0)", (name, fri, f"portal/x/{random.random()}.m4a", secs, k, J({"civil": cid, "bytes": 9000, "uploaded": fri, **proof})))
sub = {}; none = set(); bak = set(); q(A, "set session_replication_role=replica")
for i, (k, d) in enumerate(K):
    for w, f in enumerate(F):
        x = (i * 5 + w) % 40
        if x == 3: none.add((k, f)); continue                                   # بلا تسجيل
        if x == 7: bak.add((k, f)); rec(k, f, d["bak"], d["bid"]); continue      # الاحتياط خطب
        if x == 11:                                                             # بديل معتمد
            cid = "290010" + str(100000 + i * 10 + w); sub[(k, f)] = cid; q(A, "insert into khatib_swaps(fri,kh_id,orig_name,sub_name,sub_phone,reason,note,dept,sub_cid) values(%s,%s,%s,%s,'50000003','سفر','','com_m',%s)", (f, k, d["pri"], f"بديل {i} {w}", cid))
            q(A, "insert into khatib_bank(cid,name,iban,bank,dept) values(%s,%s,%s,'بنك تجريبي','com_m')", (cid, f"بديل {i} {w}", iban(5000 + i * 10 + w))); rec(k, f, f"بديل {i} {w}", cid); continue
        rec(k, f, d["pri"], d["pid"], 300 if x == 19 else 1700 if x == 23 else 900, {"check": 1} if x == 29 else {})
rec(K[12][0], F[2], K[12][1]["bak"], K[12][1]["bid"]); q(A, "set session_replication_role=origin")
print("1) أثناء الشهر"); clock("2027-01-16 10:00"); e = C(3); R = one(e, "select public.reward_review(%s)", (M,)); rows = R["rows"]; ok(len(rows) == 395 and R["live"] and sum(r["state"] == "future" for r in rows) == 79 * 2, f"395 خطبة، والجمع القادمة مغلقة")
print("2) بعد نهاية الشهر"); clock("2027-02-02 10:00"); t0 = time.time(); R = one(e, "select public.reward_review(%s)", (M,)); ms = (time.time() - t0) * 1000; rows = R["rows"]; B = {(r["kh_id"], r["fri"]): r for r in rows}; S = {s: sum(r["state"] == s for r in rows) for s in ("ready", "look", "norec")}
ok(ms < 1500, f"المراجعة كاملة في {ms:.0f} مللي ثانية: {S}")
ok(all(B[x]["state"] == "norec" for x in none), f"{len(none)} خطبة بلا تسجيل ظهرت كلها"); ok(all(B[x]["who"] == "bak" and B[x]["state"] == "ready" for x in bak if x[0] not in (K[5][0], K[6][0])), "الاحتياط الذي خطب هو المقترح")
ok(all(B[x]["who"] == "other" and B[x]["pid"] == c and B[x]["state"] == "ready" for x, c in sub.items()), f"{len(sub)} بديلًا معتمدًا: كلٌّ لجمعته")
ok(any("شخصين" in w for w in B[(K[12][0], F[2])]["why"]) and any("الآيبان" in w for r in rows if r["kh_id"] == K[5][0] for w in r["why"]) and any("بنكية" in w for r in rows if r["kh_id"] == K[6][0] for w in r["why"]), "التعارض ونقص البنك يظهران بسببهما")
ok(q(A, "select count(*) from sermons")[0][0] == 0, "العرض لا يكتب شيئًا")
print("3) المراجعة الجماعية"); it = lambda r, **x: {"fri": r["fri"], "kh_id": r["kh_id"], "who": r["who"] or "pri", "seen": (r["saved"] or {}).get("at"), **x}; rd = [r for r in rows if r["state"] == "ready"]
t0 = time.time(); x = one(e, "select public.reward_mark_batch(%s,%s)", (M, J([it(r) for r in rd]))); ms = (time.time() - t0) * 1000; ok(x["saved"] == len(rd) and not x["left"], f"{len(rd)} خطبة جاهزة بتأكيد واحد في {ms:.0f} مللي ثانية")
nr = [B[x] for x in sorted(none)]; x = one(e, "select public.reward_mark_batch(%s,%s)", (M, J([it(r) for r in nr]))); ok(x["saved"] == 0 and len(x["left"]) == len(nr), "بلا تسجيل وبلا سبب: لا تُحتسب")
x = one(e, "select public.reward_mark_batch(%s,%s)", (M, J([it(r, why="شهد المنسق وإمام المسجد") for r in nr[:4]] + [it(r, who="none") for r in nr[4:]]))); ok(x["saved"] == len(nr) and x["held"] == 4, f"السبب المكتوب لا يمنح استحقاقًا: تُحفظ معلّقة {x['left'][:2]}"); hs = one(A, "select public.reward_sheet_compute(%s,'com_m')", (M,)); ok(hs["sermons"] == q(A, "select count(*) from sermons where who<>'none' and src is null")[0][0] and sum(z["held"] for z in hs["noted"]) == 4, "المعلّق خارج الكشف والإجمالي، وظاهر لرئيس القسم")
z = q(e, "insert into sermons(fri,kh_id,who,name,pid,amount,note) values(%s,%s,'pri','س','280010112345',20,'')", (F[0], "k999")); ok(isinstance(z, str) and "تسجيل صوتي" in z, "ومن أي طريق آخر: السبب مطلوب")
lk = [r for r in rows if r["state"] == "look" and r["kh_id"] not in (K[5][0], K[6][0])]; x = one(e, "select public.reward_mark_batch(%s,%s)", (M, J([it(r, why="سمعت التسجيل وتأكدت") for r in lk]))); ok(x["saved"] == len(lk), f"{len(lk)} حالة تحتاج نظرًا حُسمت واحدة واحدة {x['left'][:2]}")
print("4) موظفان معًا"); r0 = one(e, "select public.reward_review(%s)", (M,))["rows"][0]; a, b = C(3), C(4); one(a, "select public.reward_mark_batch(%s,%s)", (M, J([it(r0, who="none")]))); x = one(b, "select public.reward_mark_batch(%s,%s)", (M, J([it(r0)]))); ok(x["saved"] == 0 and "زميلك" in x["left"][0]["why"], "من عرض القديم لا يكتب فوق زميله")
r0 = one(e, "select public.reward_review(%s)", (M,))["rows"][0]; one(b, "select public.reward_mark_batch(%s,%s)", (M, J([it(r0, who="pri")])))
q(e, "update sermons set amount=500 where kh_id=%s", (K[0][0],)); ok(q(A, "select max(amount) from sermons")[0][0] == 20, "المبلغ 20 د.ك دائمًا، ولو غيّره المتصفح")
print("4ب) ثغرات المراجعة المستقلة"); X = K[30][0]; xp = K[30][1]["pid"]; q(A, "set session_replication_role=replica"); q(A, "delete from sermon_recs where kh_id=%s and fri='2027-01-22'", (X,)); q(A, "delete from sermons where kh_id=%s and fri='2027-01-22'", (X,)); q(A, "set session_replication_role=origin")
q(e, "insert into sermons(fri,kh_id,who,name,pid,amount,note,src) values('2027-01-22',%s,'pri',%s,%s,20,'','khatib')", (X, K[30][1]["pri"], xp)); z = q(e, "update sermons set src=null where kh_id=%s and fri='2027-01-22'", (X,)); ok("ERR" in str(z), "إفادة الخطيب لا تتحول احتسابًا بلا دليل")
z = q(e, "update sermons set src=null, note='شهد الإمام' where kh_id=%s and fri='2027-01-22'", (X,)); hr = q(A, "select note,src,id,to_jsonb(updated_at) from sermons where kh_id=%s and fri='2027-01-22'", (X,))[0]; ok(hr[0].startswith("بلا تسجيل:") and hr[1] == "held", "ومن أي شاشة: معلّقة لا محتسبة")
z = q(e, "update sermons set src=null, note='استثناء معتمد: من عندي' where id=%s", (hr[2],)); ok(q(A, "select src from sermons where id=%s", (hr[2],))[0][0] == "held", "الموظف لا يكتب لنفسه استثناءً")
hr = q(A, "select note,src,id,to_jsonb(updated_at) from sermons where id=%s", (hr[2],))[0]; ok("ERR" in str(q(e, "select public.reward_hold_decide(%s,true,'سبب كاف للقبول',%s)", (hr[2], hr[3]))), "ولا يقرر فيها")
z = one(C(2), "select public.reward_hold_decide(%s,true,'تعطل جهاز التسجيل وحضر المراقب',%s)", (hr[2], hr[3])); ok(not isinstance(z, str) and z["src"] is None and z["note"].startswith("استثناء معتمد:"), "رئيس القسم وحده يقبلها استثناءً بسببه"); ok("ERR" in str(one(C(2), "select public.reward_hold_decide(%s,false,'قرار مكرر بعد الأول',%s)", (hr[2], hr[3]))), "وقرار على نسخة قديمة مرفوض")
Y = K[31]; one(e, "select public.reward_mark_batch(%s,%s)", (M, J([{"fri": "2027-01-15", "kh_id": Y[0], "who": "bak", "seen": one(A, "select to_jsonb(updated_at) from sermons where kh_id=%s and fri='2027-01-15'", (Y[0],)), "why": "تبديل بعد التسجيل"}]))); ok(q(A, "select note from sermons where kh_id=%s and fri='2027-01-15'", (Y[0],))[0][0].startswith("بخلاف التسجيل:"), "احتساب يخالف التسجيل ظاهر لرئيس القسم")
W = K[32][0]; q(A, "set session_replication_role=replica"); q(A, "delete from sermons where kh_id=%s and fri='2027-01-15'", (W,)); q(A, "set session_replication_role=origin"); c1, c2 = C(3), C(4); c1.autocommit = False; k = c1.cursor(); k.execute("select public.reward_mark_batch(%s,%s)", (M, J([{"fri": "2027-01-15", "kh_id": W, "who": "pri", "seen": None}]))); got = []
t = threading.Thread(target=lambda: got.append(one(c2, "select public.reward_mark_batch(%s,%s)", (M, J([{"fri": "2027-01-15", "kh_id": W, "who": "bak", "seen": None, "why": "سبب"}]))))); t.start(); time.sleep(.4); c1.commit(); t.join(); ok(got[0]["saved"] == 0 and q(A, "select who from sermons where kh_id=%s and fri='2027-01-15'", (W,))[0][0] == "pri", f"تأكيدان في اللحظة نفسها: الأول يثبت والثاني يُبلَّغ {got}")
print("5) الاعتماد"); sh = lambda: one(A, "select public.reward_sheet_compute(%s,'com_m')", (M,));
rest = [r for r in one(e, "select public.reward_review(%s)", (M,))["rows"] if not r["saved"]]; h = C(2); one(e, "select public.reward_mark_batch(%s,%s)", (M, J([it(r, why="تأكدت") for r in rest]))); c = sh(); ok(any("آيبان" in i for i in c["issues"]) and any("بنكي" in i for i in c["issues"]), "الكشف يعدّد نواقص البنك"); P = lambda c: J([{k: r[k] for k in ("cid", "name", "count", "amount")} for r in c["rows"]])
z = one(h, "select public.reward_approve(%s,%s)", (M, P(c))); ok(isinstance(z, str) and ("آيبان" in z or "بنكي" in z), "بيانات بنكية ناقصة: الاعتماد يتوقف ويذكر السبب")
q(A, "update khatib_bank set iban=%s where cid=%s", (iban(9001), K[5][1]["pid"])); q(A, "insert into khatib_bank(cid,name,iban,bank,dept) values(%s,%s,%s,'بنك تجريبي','com_m')", (K[6][1]["pid"], K[6][1]["pri"], iban(9002))); c = sh(); ok(c["issues"] == [], f"الكشف سليم {c['issues'][:3]}")
n = q(A, "select count(*) from sermons where who<>'none' and src is null")[0][0]; ok(c["sermons"] == n and c["total"] == n * 20, f"{n} خطبة مستحقة × 20 = {c['total']} د.ك، والمعلّق {sum(z['held'] for z in c['noted'])} خارج الإجمالي")
ok("ERR" in str(one(e, "select public.reward_approve(%s,%s)", (M, P(c)))), "الموظف لا يعتمد"); bad = json.loads(P(c)); bad[0]["amount"] += 20; ok("ERR" in str(one(h, "select public.reward_approve(%s,%s)", (M, J(bad)))), "مبلغ معدَّل في المتصفح: مرفوض")
out = []; T = [threading.Thread(target=lambda: out.append(one(C(2), "select public.reward_approve(%s,%s)", (M, P(c))))) for _ in range(4)]; [t.start() for t in T]; [t.join() for t in T]; good = [o for o in out if not isinstance(o, str)]
ok(len(good) == 1 and q(A, "select count(*),sum(amount) from reward_history where month=%s", (M,))[0] == (len(c["rows"]), c["total"]), f"أربع ضغطات معًا: اعتماد واحد {[o for o in out if isinstance(o, str)][:1]}")
print("6) بعد الإقفال"); ok("ERR" in str(q(e, "update sermons set who='none' where fri='2027-01-08' and kh_id=%s", (K[20][0],))) and "ERR" in str(one(e, "select public.reward_mark_batch(%s,%s)", (M, J([it(r0)])))), "لا تعديل على شهر معتمد")
ok("ERR" in str(q(e, "delete from reward_history where month=%s", (M,))) or q(A, "select count(*) from reward_history where month=%s", (M,))[0][0] == len(c["rows"]), "ولا على سجله"); ok("ERR" in str(one(h, "select public.reward_approve('2026-12',%s)", (P(c),))), "ديسمبر 2026 لا يُعتمد بالنظام"); ok("ERR" in str(one(C(6), "select public.reward_review(%s)", (M,))), "قسم آخر لا يرى الكشف")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
