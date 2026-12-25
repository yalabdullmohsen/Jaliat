"""جلسات البوابة مبصومة: الرمز يعمل لصاحبه، والبصمة نفسها لا تدخل، والخروج والإيقاف ساريان، والجلسات السابقة للترحيل باقية. نسخة محلية فقط."""
import hashlib, os, psycopg2
c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True; k = c.cursor(); fails = []
def q(s, a=()):
    try: k.execute(s, a); return k.fetchone()[0] if k.description else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
acc = q("insert into portal_accounts(comm,civil,name,phone,role,active,dept) values('الجالية 1','280010112345','منسق تجريبي','50000002','منسق',true,'com_m') returning id")
who = lambda s: q("select (public.pa_acc(%s,false)).id::text", (s,))
t = q("select public.pa_new_session(%s)", (acc,)); h = hashlib.sha256(t.encode()).hexdigest(); ok(len(t) == 48 and q("select count(*) from portal_sessions where token=%s", (h,)) == 1 and q("select count(*) from portal_sessions where token=%s", (t,)) == 0, "المحفوظ بصمة لا نص")
ok(who(t) == acc, "الرمز يعمل لصاحبه"); ok(who(h) != acc, "من يقرأ الجدول لا يدخل بما فيه"); ok(q("select public.jl_acc_dept(%s)", (t,)) == "com_m", "القسم يُعرف")
k.execute("alter table portal_sessions disable trigger portal_session_hash"); old = "ab" * 24; q("insert into portal_sessions(token,account_id,expires) values(%s,%s,now()+interval '1 day')", (old, acc)); k.execute("alter table portal_sessions enable trigger portal_session_hash")
m = open(os.path.join(os.path.dirname(__file__), "../../../docs/migrations/2026-12-25_v714a_session_hash.sql"), encoding="utf8").read(); up = next(l for l in m.split("\n") if l.startswith("update public.portal_sessions")); r = [q(up), q(up)]; ok(r == [None, None], f"تحويل القائم يُعاد بأمان {r}"); ok(who(old) == acc and who(t) == acc, "جلسة قديمة تبقى تعمل بعد الترحيل، ولا تُبصم بصمة مرتين")
q("select public.portal_logout(%s)", (t,)); ok(who(t) != acc and who(old) == acc, "الخروج ينهي جلسته وحدها")
q("update portal_accounts set active=false where id=%s", (acc,)); ok(who(old) != acc, "الحساب الموقوف لا يدخل"); q("delete from portal_sessions where account_id=%s", (acc,)); q("delete from portal_accounts where id=%s", (acc,))
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
