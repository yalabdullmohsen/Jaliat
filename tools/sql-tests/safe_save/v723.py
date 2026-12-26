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
note = lambda p, etag="e1", size=100, sha=H, file="خ.m4a": q("select rec_audio_saved(%s::jsonb)", (json.dumps([{"path": p, "etag": etag, "size": size, "sha256": sha, "file": file}]),))
due = lambda p: q("select exists(select 1 from rec_audio_due(200) where path=%s)", (p,)) is True
p = rec(); ok(not due(p), "قديم بلا إثبات: لا يُحذف"); ok(note(p) == 1 and due(p), "قديم ومثبت: يُحذف")
p = rec(200); ok(not due(p), "ولو مضت أشهر بلا إثبات: لا يُحذف")
p = rec(); ok(note(p, etag="zz") == 0 and not due(p), "بصمة مختلفة: الإثبات مرفوض"); ok(note(p, size=99) == 0 and not due(p), "حجم مختلف: مرفوض"); ok(note(p, sha="x") == 0, "بصمة ناقصة: مرفوضة")
p = rec(); ok(note(p, file="") == 0 and not due(p), "بلا اسم ملف: مرفوض"); note(p); ok(due(p), "بإثبات كامل: يُحذف")
q("update storage.objects set metadata=%s::jsonb where name=%s", (json.dumps({"eTag": '"e2"', "size": 100}), p)); ok(not due(p), "تغيّر الملف بعد إثباته: لا يُحذف")
p = rec(); note(p); q("update private.audio_archive set verified_at=now()-interval '25 hours' where path=%s", (p,)); ok(not due(p), "إثبات أقدم من 24 ساعة: لا يُحذف")
p = rec(13); note(p); ok(not due(p), "أحدث من 14 يومًا: لا يُحذف")
p = rec(proof={"ref": "out"}); note(p); ok(not due(p), "مُحال ينتظر قرارًا: لا يُحذف"); q("update sermon_recs set proof=proof||'{\"ref_dec\":{\"ok\":true}}' where path=%s", (p,)); ok(due(p), "وبعد القرار: يُحذف")
p = rec(st="error"); note(p); ok(not due(p), "تعذّر تفريغه: لا يُحذف")
p = rec(); note(p); ok(q("select rec_audio_done(array[%s])", (p,)) == 0, "لا يُسجَّل حذف والملف موجود"); q("delete from storage.objects where name=%s", (p,)); ok(q("select rec_audio_done(array[%s])", (p,)) == 1 and q("select proof ? 'audio_gone' from sermon_recs where path=%s", (p,)) is True, "ويُسجَّل بعد غيابه")
p = rec(); note(p); L = q("select rec_audio_list()"); x = [i for i in L if i["path"] == p]; ok(len(x) == 1 and x[0]["saved"] and x[0]["file"] == "خ.m4a", "القائمة تعرض المحفوظ"); ok(q("select count(*) from rec_audio_kept() k where k=%s", (p,)) == 1, "والماك لا ينسخه")
p = rec(); ok(q("select count(*) from rec_audio_kept() k where k=%s", (p,)) == 0, "وغير المحفوظ يبقى في نسخة الماك")
# v731a: الاستعادة
BK = lambda p: q("select rec_audio_back(%s)", (p,)); OKB = lambda p: q("select rec_audio_back_ok(%s)", (p,))
p = rec(); note(p); ok(OKB(p) is False and BK(p) is False, "موجود لم يُحذف: لا استعادة"); q("delete from storage.objects where name=%s", (p,)); ok(OKB(p) is False, "غاب بلا تسجيل حذف: لا رفع"); q("select rec_audio_done(array[%s])", (p,))
ok(OKB(p) is True and any(i["path"] == p and i["sha256"] == H for i in q("select rec_audio_gone()")), "المحذوف المثبت يظهر ويُسمح برفعه"); ok(BK(p) is False, "بلا ملف مرفوع: لا تُسجل استعادة")
ob = lambda sz: q("insert into storage.objects(bucket_id,name,metadata) values ('requests',%s,%s::jsonb) returning name", (p, json.dumps({"eTag": '"e9"', "size": sz})))
ob(99); ok(BK(p) is False, "حجم مختلف: لا تُسجل"); q("delete from storage.objects where name=%s", (p,)); ob(100); ok(BK(p) is True and q("select proof ? 'audio_gone' from sermon_recs where path=%s", (p,)) is False, "وصل كاملًا: يعود التسجيل"); ok(OKB(p) is False and not due(p), "ولا يُحذف ثانية قبل 14 يومًا وإثبات جديد")
q("select set_config('request.jwt.claims',%s,false)", (json.dumps({"sub": str(uuid.uuid4()), "role": "authenticated"}),)); ok(str(note(p)).startswith("ERR") and str(q("select rec_audio_list()")).startswith("ERR") and not due(p), "غير المالك لا يثبت ولا يقرأ")
for r in ("anon", "authenticated"): ok(q("select has_function_privilege(%s,'public.rec_audio_kept()','execute') or has_function_privilege(%s,'public.rec_audio_due(int)','execute') or has_table_privilege(%s,'private.audio_archive','select')", (r,) * 3) is False, f"{r} بلا صلاحية داخلية")
ok(q("select has_function_privilege('anon','public.rec_audio_saved(jsonb)','execute') or has_function_privilege('anon','public.rec_audio_list()','execute')") is False, "الزائر بلا صلاحية")
F = "select string_agg(md5(prosrc)||coalesce(proacl::text,''),'|' order by proname) from pg_proc where proname like 'rec_audio_%%' or proname='audio_archive_note'"
M = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../docs/migrations/"); rd = lambda f: open(M + f, encoding="utf8").read()
a = q(F); k.execute(rd("2026-12-26_v724a_down.sql")); ok(q("select count(*) from rec_audio_due(200)") == 0, "بعد التراجع لا يُحذف شيء"); b = q(F); k.execute(rd("2026-12-26_v724a_audio_windows.sql")); ok(a != b and q(F) == a, "التراجع ثم إعادة التطبيق مطابقان")
ok(q("select has_function_privilege('anon','public.rec_audio_gone()','execute') or has_function_privilege('anon','public.rec_audio_back(text)','execute')") is False and str(BK(p)).startswith("ERR") and OKB(p) is False and str(q("select rec_audio_gone()")).startswith("ERR"), "الاستعادة للمالك وحده")
k.execute(rd("2026-12-26_v731a_down.sql")); ok(q("select count(*) from pg_proc where proname in ('rec_audio_gone','rec_audio_back','rec_audio_back_ok')") == 0, "تراجع v731a كامل"); k.execute(rd("2026-12-26_v731a_audio_restore.sql"))
print("\n" + ("فشل: " + " | ".join(fails) if fails else "نجحت كل الفحوص")); raise SystemExit(1 if fails else 0)
