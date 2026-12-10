#!/bin/bash
# تمرين استعادة معزول: نسخة pg_dump بصيغة injaz.dump نفسها (custom) من قاعدة مصدر، ثم استعادتها إلى قاعدة جديدة فارغة،
# وقياس الزمن، ومقارنة الأعداد (manifest) والبنية والصلاحيات (catalog) بين المصدر والمستعاد. لا يتصل بالإنتاج ولا يحوي أسرارًا.
# الاستعادة تحفظ المالكين (بلا --no-owner): 53 دالة SECURITY DEFINER في الإنتاج مملوكة للدور jl_portal؛ --no-owner يجعلها لـ postgres
# فتتجاوز قيود jl_portal وتفقد jl_portal صلاحية تنفيذها (اكتُشف في تمرين 10/12/2026). لذا roles.sql أولًا ثم الاستعادة بالمالكين.
# الصلاحيات تُقارن بعد فكّها (aclexplode) لأن pg_restore قد يعيد ترتيب المصفوفة أو يكتب صلاحية المالك صراحة؛ المعنى واحد.
# الاستعمال: restore-drill.sh <قاعدة المصدر> [مجلد النتائج]   (المتغيرات PGHOST وPGPORT وPGUSER من البيئة)
set -u
SRC=${1:?اسم قاعدة المصدر}; OUT=${2:-/tmp/restore-drill}; DST=${SRC}_restored_$$; mkdir -p "$OUT"
now(){ date +%s.%N; }
MANI="select n.nspname||'.'||c.relname, (xpath('/row/c/text()', query_to_xml(format('select count(*) c from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
      from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname in ('public','private','auth','storage') order by 1"
CAT="select 'fn', md5(string_agg(p.oid::regprocedure::text || md5(pg_get_functiondef(p.oid)) || p.proowner::regrole::text || (select coalesce(string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end || ':' || a.privilege_type, ',' order by a.grantee::regrole::text, a.privilege_type), '') from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a), '|' order by p.oid::regprocedure::text)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prokind in ('f','p')
 union all select 'pol', md5(string_agg(schemaname||tablename||policyname||coalesce(qual,'')||coalesce(with_check,'')||roles::text, '|' order by schemaname, tablename, policyname)) from pg_policies where schemaname in ('public','private','storage')
 union all select 'idx', md5(string_agg(indexdef, '|' order by indexdef)) from pg_indexes where schemaname in ('public','private')
 union all select 'acl', md5(string_agg(c.oid::regclass::text || (select coalesce(string_agg(case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end || ':' || a.privilege_type, ',' order by a.grantee::regrole::text, a.privilege_type), '') from aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) a) || c.relrowsecurity::text, '|' order by c.oid::regclass::text)) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and c.relkind in ('r','v','m','S')
 union all select 'trg', md5(string_agg(tgrelid::regclass::text||tgname||md5(pg_get_triggerdef(oid)), '|' order by tgrelid::regclass::text, tgname)) from pg_trigger where not tgisinternal"
psql -X -At -d "$SRC" -c "$MANI" > "$OUT/manifest.src.tsv"; psql -X -At -d "$SRC" -c "$CAT" > "$OUT/catalog.src.tsv"
t0=$(now); pg_dump -Fc -d "$SRC" -n public -n private -n auth -n storage -f "$OUT/injaz.dump" 2> "$OUT/dump.err"; t1=$(now)
createdb "$DST"; t2=$(now)
# الخطوة 3 من DISASTER_RECOVERY.md: الإضافات في مخططاتها نفسها قبل pg_restore (في Supabase من Database ← Extensions)
psql -X -At -d "$SRC" -c "select format('create schema if not exists %I; create extension if not exists %I with schema %I;', n.nspname, e.extname, n.nspname) from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname <> 'plpgsql'" \
  | psql -X -q -d "$DST" 2> "$OUT/ext.err"
pg_restore -d "$DST" "$OUT/injaz.dump" 2> "$OUT/restore.err"; rc=$?; t3=$(now)
psql -X -At -d "$DST" -c "$MANI" > "$OUT/manifest.dst.tsv"; psql -X -At -d "$DST" -c "$CAT" > "$OUT/catalog.dst.tsv"; t4=$(now)
TAB=$(wc -l < "$OUT/manifest.src.tsv"); MIS=$(diff "$OUT/manifest.src.tsv" "$OUT/manifest.dst.tsv" | grep -c '^>'); CD=$(diff "$OUT/catalog.src.tsv" "$OUT/catalog.dst.tsv" | grep -c '^>')
ROWS=$(awk -F'|' '{s+=$2} END {print s}' "$OUT/manifest.src.tsv"); ERR=$(grep -c 'ERROR' "$OUT/restore.err")
printf 'source=%s tables=%s rows=%s dump_bytes=%s\n' "$SRC" "$TAB" "$ROWS" "$(stat -c %s "$OUT/injaz.dump")"
printf 'dump_s=%.2f restore_s=%.2f verify_s=%.2f total_s=%.2f pg_restore_rc=%s restore_errors=%s\n' "$(echo "$t1-$t0"|bc)" "$(echo "$t3-$t2"|bc)" "$(echo "$t4-$t3"|bc)" "$(echo "$t4-$t0"|bc)" "$rc" "$ERR"
printf 'manifest_mismatched=%s catalog_diff=%s\n' "$MIS" "$CD"
[ "$MIS" = 0 ] && [ "$CD" = 0 ] && echo "RESTORE DRILL: PASS" || echo "RESTORE DRILL: FAIL"
dropdb "$DST"
