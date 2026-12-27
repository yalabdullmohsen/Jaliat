# v723a وv724a: لا حذف لصوت إلا بإثبات حفظه على الويندوز، حديث ومطابق لبصمة الملف نفسه
import os, json, uuid, psycopg2
c = psycopg2.connect(host="/tmp", port=5460, user="postgres", dbname="postgres"); c.autocommit = True; k = c.cursor()
def q(s, a=()):
    try: k.execute(s, a); r = k.fetchone() if k.description else None; return r[0] if r else None
    except psycopg2.Error as e: return "ERR " + str(e).split("\n")[0]
fails = []
def ok(x, t): print(("  ✓ " if x else "  ✗ ") + t); x or fails.append(t)
H = "a" * 64; q("select private.owner_id()"); OWN = q("select private.owner_id()::text"); q("select set_config('request.jwt.claims',%s,false)", (json.dumps({"sub": OWN, "role": "authenticated"}),)); q("update profiles set active=true where id=%s", (OWN,)); q("set session_replication_role=replica")
def rec(days=20, st="done", proof={}, etag='"e1"'):
    p = f"portal/{uuid.uuid4()}/{uuid.uuid4()}.m4a"
    r = q("insert into storage.objects(bucket_id,name,metadata,created_at,updated_at) values ('requests',%s,%s::jsonb,now()-%s*interval '1 day',now()-%s*interval '1 day') returning name", (p, json.dumps({"eTag": etag, "size": 100}), days, days))
    r2 = q("insert into sermon_recs(comm,khatib,mosque,fri,path,secs,status,kind,proof,created_at,recorded_at,dept) values ('الغربية','خ','م',current_date,%s,60,%s,'sermon',%s::jsonb,now()-%s*interval '1 day',now()-%s*interval '1 day','com_m') returning path", (p, st, json.dumps(proof), days, days))
    if r != p or r2 != p: print("  !", r, r2)
    return p
DEV = lambda: q("update private.audio_device set purge_ok=true,key_hash='k',paired_at=now()-interval '1 day',seen_at=now(),lost=0 where id=1"); DEV()
dnote = lambda p, sha=H: q("select rec_arch_saved(%s::jsonb)", (json.dumps([{"path": p, "etag": "e1", "size": 100, "sha256": sha}]),))
proved = lambda p, sha=H: q("select rec_arch_proved(%s,%s)", (p, sha))
note = lambda p, etag="e1", size=100, sha=H, file="خ.m4a": q("select rec_audio_saved(%s::jsonb)", (json.dumps([{"path": p, "etag": etag, "size": size, "sha256": sha, "file": file}]),))
due = lambda p: q("select exists(select 1 from rec_audio_due(200) where path=%s)", (p,)) is True
p = rec(); ok(not due(p), "قديم بلا إثبات: لا يُحذف"); ok(note(p) == 1 and not due(p), "محفوظ ولم تُجرَّب استعادته: لا يُحذف"); ok(proved(p, "b" * 64) is False and not due(p), "تجربة ببصمة مختلفة: لا تُثبت"); ok(proved(p) is True and due(p), "محفوظ ونجحت استعادته: يُحذف"); dnote(p); ok(due(p), "ومطابقة الجهاز التالية لا تلغي التجربة"); note(p); ok(not due(p), "وحفظ من المتصفح يلغيها: لا يكفي للحذف"); proved(p); dnote(p, sha="c" * 64); ok(not due(p), "تغيّرت البصمة: تُعاد التجربة")
p = rec(); dnote(p); proved(p); ok(due(p), "أساس: مستوفٍ")
for w, t in (("purge_ok=false", "بلا أمر المالك"), ("seen_at=now()-interval '1 hour'", "الجهاز غير متصل الآن"), ("key_hash=null", "بلا جهاز مربوط"), ("lost=1", "ملف مفقود في الأرشيف"), ("paired_at=now()+interval '1 second'", "الإثبات أقدم من الربط")): q("update private.audio_device set " + w); ok(not due(p), t + ": لا يُحذف"); DEV()
q("select rec_arch_bad(%s)", (p,)); ok(not due(p), "الجهاز أبلغ بتلف نسخته: يسقط الإثبات"); dnote(p); ok(not due(p), "وبعد الإصلاح تلزم تجربة جديدة"); proved(p); ok(due(p), "ثم يُحذف"); q("select rec_arch_bad()"); ok(not due(p), "غياب المجلد يُسقط الكل"); dnote(p); proved(p)
z = rec(); dnote(z); q("delete from storage.objects where name=%s", (z,)); q("select rec_arch_kept(%s,false)", (z,)); ok(not due(p) and q("select (rec_audio_state()->>'lost')::int") == 1, "تلف في نسخة لا أصل لها: يظهر ويوقف كل حذف"); q("select rec_arch_kept(%s,true)", (z,)); ok(due(p) and q("select (rec_audio_state()->>'lost')::int") == 0, "وبسلامتها يعود")
z = rec(); dnote(z); q("select rec_arch_bad(%s,true)", (z,)); ok(q("select count(*) from private.audio_archive where path=%s", (z,)) == 0, "بصمة سُجلت خطأ: يُعاد الحفظ من الأصل")
p = rec(200); ok(not due(p), "ولو مضت أشهر بلا إثبات: لا يُحذف")
p = rec(); ok(note(p, etag="zz") == 0 and not due(p), "بصمة مختلفة: الإثبات مرفوض"); ok(note(p, size=99) == 0 and not due(p), "حجم مختلف: مرفوض"); ok(note(p, sha="x") == 0, "بصمة ناقصة: مرفوضة")
p = rec(); note(p, file="../../x"); ok(q("select file from private.audio_archive where path=%s", (p,)).startswith("20"), "المسار من الخادم لا من المرسل"); note(p); proved(p); ok(due(p), "بإثبات كامل: يُحذف")
q("update storage.objects set metadata=%s::jsonb where name=%s", (json.dumps({"eTag": '"e2"', "size": 100}), p)); ok(not due(p), "تغيّر الملف بعد إثباته: لا يُحذف")
p = rec(); note(p); proved(p); q("update private.audio_archive set verified_at=now()-interval '3 hours' where path=%s", (p,)); ok(not due(p), "إثبات أقدم من ساعتين: لا يُحذف")
p = rec(13); note(p); proved(p); ok(not due(p), "أحدث من 14 يومًا: لا يُحذف")
p = rec(proof={"ref": "out"}); note(p); proved(p); ok(not due(p), "مُحال ينتظر قرارًا: لا يُحذف"); q("update sermon_recs set proof=proof||'{\"ref_dec\":{\"ok\":true}}' where path=%s", (p,)); ok(due(p), "وبعد القرار: يُحذف")
p = rec(st="error"); note(p); proved(p); ok(not due(p), "تعذّر تفريغه: لا يُحذف")
p = rec(); note(p); ok(q("select rec_audio_done(array[%s])", (p,)) == 0, "لا يُسجَّل حذف والملف موجود"); q("delete from storage.objects where name=%s", (p,)); ok(q("select rec_audio_done(array[%s])", (p,)) == 1 and q("select proof ? 'audio_gone' from sermon_recs where path=%s", (p,)) is True, "ويُسجَّل بعد غيابه")
p = rec(); note(p); L = q("select rec_audio_list()"); x = [i for i in L if i["path"] == p]; ok(len(x) == 1 and x[0]["saved"] and x[0]["file"].count("/") == 4, "القائمة تعرض المحفوظ"); ok(q("select count(*) from rec_audio_kept() k where k=%s", (p,)) == 1, "والماك لا ينسخه")
p = rec(); ok(q("select count(*) from rec_audio_kept() k where k=%s", (p,)) == 0, "وغير المحفوظ يبقى في نسخة الماك")
# v731a: الاستعادة
BK = lambda p: q("select rec_audio_back(%s)", (p,)); OKB = lambda p: q("select rec_audio_back_ok(%s)", (p,))
p = rec(); note(p); ok(OKB(p) is False and BK(p) is False, "موجود لم يُحذف: لا استعادة"); q("delete from storage.objects where name=%s", (p,)); ok(OKB(p) is False, "غاب بلا تسجيل حذف: لا رفع"); q("select rec_audio_done(array[%s])", (p,))
ok(OKB(p) is True and any(i["path"] == p and i["sha256"] == H for i in q("select rec_audio_gone()")), "المحذوف المثبت يظهر ويُسمح برفعه"); ok(BK(p) is False, "بلا ملف مرفوع: لا تُسجل استعادة")
ob = lambda sz: q("insert into storage.objects(bucket_id,name,metadata) values ('requests',%s,%s::jsonb) returning name", (p, json.dumps({"eTag": '"e9"', "size": sz})))
ob(99); ok(BK(p) is False, "حجم مختلف: لا تُسجل"); q("delete from storage.objects where name=%s", (p,)); ob(100); ok(BK(p) is True and q("select proof ? 'audio_gone' from sermon_recs where path=%s", (p,)) is False, "وصل كاملًا: يعود التسجيل"); ok(OKB(p) is False and not due(p), "ولا يُحذف ثانية قبل 14 يومًا وإثبات جديد")
# v732a: الجهاز
import hashlib; h = lambda x: hashlib.sha256(x.encode()).hexdigest(); PAIR = lambda c, k_: q("select rec_arch_pair(%s,%s,'PC')", (h(c), h(k_))); AU = lambda k_: q("select rec_arch_auth(%s)", (h(k_),))
ok(PAIR("c1", "k1") is False and AU("k1") is False, "بلا إعداد من المالك: لا جهاز"); q("select rec_audio_pair(%s)", (h("c1"),)); ok(PAIR("zz", "k1") is False and PAIR("c1", "k1") is True and AU("k1") is True and AU("k2") is False, "الرمز الصحيح يربط الجهاز بمفتاحه"); ok(PAIR("c1", "k2") is False and AU("k1") is True, "الرمز لا يُستعمل مرتين")
q("select rec_audio_pair(%s)", (h("c2"),)); q("update private.audio_device set code_until=now()-interval '1 minute'"); ok(PAIR("c2", "k2") is False, "رمز منتهٍ"); ok(str(q("select rec_audio_pair('x')")).startswith("ERR"), "رمز بصيغة أخرى")
p = rec(proof={}); L = q("select rec_arch_list()"); night = L.get("pause"); x = next((i for i in (L.get("items") or []) if i["path"] == p), None); ok(night or (x and not x["saved"] and x["file"].count("/") == 4 and x["file"].endswith(".m4a")), "القائمة والمسار: السنة والشهر والتاريخ والمسجد والخطيب")
ok(q("select private.audio_part(%s,'بلا')", (' مسجد: "النور"/أ\n. ',)) == "مسجد النور أ" and q("select private.audio_part('..','بلا')") == "بلا", "اسم صالح لويندوز ولا يخرج من المجلد")
ok(q("select rec_arch_saved(%s::jsonb)", (json.dumps([{"path": p, "etag": "e1", "size": 100, "sha256": H}]),)) == 1 and proved(p) and due(p), "حفظ الجهاز وتجربته يكفيان للحذف بعد المدة")
ok(q("select rec_audio_want(%s)", (p,)) is False, "موجود: لا طلب استعادة"); q("delete from storage.objects where name=%s", (p,)); q("select rec_audio_done(array[%s])", (p,)); ok(q("select rec_audio_want(%s)", (p,)) is True and q("select (rec_arch_item(%s)->>'want')::boolean", (p,)) is True, "محذوف: يُطلب من الجهاز")
ok(q("select rec_arch_back(%s,'لا تطابق')", (p,)) is False and q("select rec_audio_state()->'want'->>%s", (p,)) == "لا تطابق", "تعذّر الاستعادة يظهر"); q("select rec_audio_want(%s)", (p,)); q("insert into storage.objects(bucket_id,name,metadata) values ('requests',%s,%s::jsonb)", (p, json.dumps({"eTag": '"e1"', "size": 100}))); ok(q("select rec_arch_back(%s)", (p,)) is True and q("select proof ? 'audio_gone' from sermon_recs where path=%s", (p,)) is False and q("select count(*) from private.audio_want") == 0, "وصل: يعود السجل ويُغلق الطلب")
q("select rec_arch_beat(true,0,0,50,1,'')"); z = q("select rec_audio_state()"); ok(z["linked"] and z["ok_at"] and "k1" not in json.dumps(z) and h("k1") not in json.dumps(z), "الحالة بلا مفتاح"); p = rec(); dnote(p); proved(p); ok(due(p), "أساس قبل الفصل"); q("insert into private.audio_want(path) values (%s)", (p,)); q("select rec_audio_unpair()"); DEV(); ok(AU("k1") is False and not due(p) and q("select count(*) from private.audio_want") == 0, "الفصل يلغي المفتاح والإثبات والطلبات المعلقة")
dnote(p); proved(p); q("select rec_audio_pair(%s)", (h("c3"),)); PAIR("c3", "k3"); ok(not due(p), "جهاز جديد: الإثبات القديم لا يُحسب له"); DEV()
for f in ("rec_arch_pair(text,text,text)", "rec_arch_auth(text)", "rec_arch_list()", "rec_arch_saved(jsonb)", "rec_arch_item(text)", "rec_arch_bad(text,boolean)", "rec_arch_kept(text,boolean)", "rec_arch_proved(text,text)", "rec_arch_back(text,text)", "rec_arch_beat(boolean,int,int,int,int,text)"): ok(q("select has_function_privilege('anon',%s,'execute') or has_function_privilege('authenticated',%s,'execute')", ("public." + f,) * 2) is False, f + " للخادم وحده")
q("select set_config('request.jwt.claims',%s,false)", (json.dumps({"sub": str(uuid.uuid4()), "role": "authenticated"}),)); ok(all(str(q(x)).startswith("ERR") for x in ("select rec_audio_state()", "select rec_audio_pair(repeat('a',64))", "select rec_audio_unpair()")), "الإعداد والحالة للمالك وحده"); p = rec(); ok(str(note(p)).startswith("ERR") and str(q("select rec_audio_list()")).startswith("ERR") and not due(p), "غير المالك لا يثبت ولا يقرأ")
for r in ("anon", "authenticated"): ok(q("select has_function_privilege(%s,'public.rec_audio_kept()','execute') or has_function_privilege(%s,'public.rec_audio_due(int)','execute') or has_table_privilege(%s,'private.audio_archive','select')", (r,) * 3) is False, f"{r} بلا صلاحية داخلية")
ok(q("select has_function_privilege('anon','public.rec_audio_saved(jsonb)','execute') or has_function_privilege('anon','public.rec_audio_list()','execute')") is False, "الزائر بلا صلاحية")
F = "select string_agg(md5(prosrc)||coalesce(proacl::text,''),'|' order by proname) from pg_proc where proname like 'rec_audio_%%' or proname='audio_archive_note'"
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/"); rd = lambda f: open(M + f, encoding="utf8").read()
a7 = q(F); k.execute(rd("2026-12-26_v732a_down.sql")); ok(q("select count(*) from rec_audio_due(200)") == 0 and q("select count(*) from pg_proc where proname like 'rec_arch_%%'") == 0, "تراجع v732a: لا حذف ولا جهاز"); k.execute(rd("2026-12-26_v732a_local_archive.sql")); ok(q(F) == a7, "وإعادة تطبيقه مطابقة"); k.execute(rd("2026-12-26_v732a_down.sql")); k.execute(rd("2026-12-26_v724a_audio_windows.sql"))
a = q(F); k.execute(rd("2026-12-26_v724a_down.sql")); ok(q("select count(*) from rec_audio_due(200)") == 0, "بعد التراجع لا يُحذف شيء"); b = q(F); k.execute(rd("2026-12-26_v724a_audio_windows.sql")); ok(a != b and q(F) == a, "التراجع ثم إعادة التطبيق مطابقان")
ok(q("select has_function_privilege('anon','public.rec_audio_gone()','execute') or has_function_privilege('anon','public.rec_audio_back(text)','execute')") is False and str(BK(p)).startswith("ERR") and OKB(p) is False and str(q("select rec_audio_gone()")).startswith("ERR"), "الاستعادة للمالك وحده")
k.execute(rd("2026-12-26_v731a_down.sql")); ok(q("select count(*) from pg_proc where proname in ('rec_audio_gone','rec_audio_back','rec_audio_back_ok')") == 0, "تراجع v731a كامل"); k.execute(rd("2026-12-26_v731a_audio_restore.sql"))
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
