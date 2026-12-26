"""v722a: مهمة الدقيقة الواحدة تعزل التعثر وتنبه عند تكراره، وتنبيه التخزين، وتنظيف المرفقات مطفأ حتى يُؤذن به، والتراجع مطابق حرفيًا. نسخة محلية فقط."""
import os, psycopg2
c = psycopg2.connect(host=os.environ.get("PGHOST", "/tmp"), port=int(os.environ.get("PGPORT", "5460")), user="postgres", dbname="postgres"); c.autocommit = True; k = c.cursor()
def q(s, a=()):
    try: k.execute(s, a); r = k.fetchone() if k.description else None; return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
ev = lambda key: q("select jsonb_build_object('s',status,'v',severity,'h',hits) from health_events where key=%s", (key,)) or {}
q("delete from health_events"); r = q("select private.minute_tick()"); ok(not str(r).startswith("ERR") and q("select count(*) from health_events where key like 'tick:%%'") == 0, f"الدورة السليمة بلا تنبيه {r} {q('select string_agg(message, chr(10)) from health_events')}")
src = q("select pg_get_functiondef('public.permit_auto_run()'::regprocedure)")
q("create or replace function public.permit_auto_run() returns jsonb language plpgsql security definer as $$ begin raise exception 'عطل مقصود'; end $$"); q("create table if not exists private.t722(n int)")
pdf = q("select pg_get_functiondef('private.permit_pdf_tick()'::regprocedure)"); q("create or replace function private.permit_pdf_tick() returns integer language plpgsql security definer as $$ begin insert into private.t722 values (1); return 1; end $$")
q("select private.minute_tick()"); e1 = ev("tick:permit_auto_run"); ok(e1.get("v") == "تحذير" and q("select count(*) from private.t722") == 1, f"تعثر مهمة لا يوقف التي بعدها {e1}")
q("select health_check()"); ok(ev("tick:permit_auto_run").get("s") == "مفتوح", "فحص الصحة لا يغلق التعثر القائم")
q("select private.minute_tick()"); q("select private.minute_tick()"); ok(ev("tick:permit_auto_run").get("v") == "حرج", f"ثلاث مرات = حرج {ev('tick:permit_auto_run')}")
n0 = q("select count(*) from notifications where kind='health'"); q("select health_check()"); ok(q("select count(*) from notifications where kind='health'") > n0, "المدير يصله تنبيه واحد"); n1 = q("select count(*) from notifications where kind='health'"); q("select health_check()"); ok(q("select count(*) from notifications where kind='health'") == n1, "بلا تكرار")
k.execute(src); k.execute(pdf); q("drop table private.t722"); q("update health_events set last_seen=now()-interval '3 hours' where key like 'tick:%%'"); q("select health_check()"); ok(ev("tick:permit_auto_run").get("s") == "مغلق", "يُغلق بعد ساعتين من السلامة")
# التخزين والمرفقات
q("insert into watheqa_docs(id,no,subj,body,dir,dept,att_text) values ('722722','7220-7220','درس ديني للجاليات','درس ديني للجاليات','in','com_m',repeat('نص ',20)) on conflict (id) do update set att_text=excluded.att_text")
cols = q("select string_agg(column_name,',') from information_schema.columns where table_schema='storage' and table_name='objects'")
q("delete from storage.objects where name like '722722/%%'"); x = q("insert into storage.objects(bucket_id,name,metadata) values ('wq-att','722722/1.pdf','{\"size\":1000000000,\"eTag\":\"\\\"abc722\\\"\"}')")
y = q("insert into private.wq_att_files(path,doc_id,name,type,size,md5,first_seen) values ('722722/1.pdf','722722','م','application/pdf',1000000000,'abc722',now()-interval '3 days')")
q("select health_check()"); ok(ev("storage:near").get("v") == "حرج", f"قرب امتلاء التخزين يُنبَّه عنه {ev('storage:near')} {x or ''} {y or ''} {cols if x else ''}")
nx = lambda: q("select count(*) from wq_att_purge_next(100) where path='722722/1.pdf'")
q("update private.wq_att_files set origin_verified_at=now() where doc_id='722722'"); ok(nx() == 0, f"التنظيف مطفأ أصلًا {nx()}")
q("insert into settings(key,value) values ('wq_att_store','{\"clean_verified\":true}') on conflict (key) do update set value=excluded.value"); ok(nx() == 1, f"بعد الإذن يُختار المطابق {nx()}")
q("update private.wq_att_files set origin_verified_at=null where doc_id='722722'"); ok(nx() == 0, "غير المطابق لا يُمس"); q("update private.wq_att_files set origin_verified_at=now(), keep=true where doc_id='722722'"); ok(nx() == 0, "المحفوظ لا يُمس")
q("update private.wq_att_files set keep=false where doc_id='722722'"); q("update watheqa_docs set att_text='' where id='722722'"); ok(nx() == 0, "ما لم يُقرأ نصه لا يُمس")
ok(q("select wq_att_purge_done(array['722722/1.pdf'])") == 0, "لا يُعد محذوفًا وهو موجود"); q("delete from storage.objects where name='722722/1.pdf'"); ok(q("select wq_att_purge_done(array['722722/1.pdf'])") == 1, "يُسجَّل بعد غيابه")
q("delete from settings where key='wq_att_store'"); q("select health_check()"); ok(ev("storage:near").get("s") == "مغلق", "ينطفئ تنبيه التخزين بعد التنظيف")
FN = "select string_agg(md5(p.prosrc)||coalesce(p.proacl::text,'')||p.proowner::regrole, '|' order by p.oid::regprocedure::text) from pg_proc p where proname in ('minute_tick','health_check','health_more','wq_att_purge_next','wq_att_purge_done','storage_mb','wq_att_clean_on')"
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/"); rd = lambda f: open(M + f, encoding="utf8").read()
now = q(FN); k.execute(rd("2026-12-26_v722a_down.sql")); down = q(FN); k.execute(rd("2026-12-26_v722a_calm_server.sql")); ok(down != now and q(FN) == now, "التراجع ثم إعادة التطبيق مطابقان")
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
