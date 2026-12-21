#!/bin/bash
# D-10: يستخرج نصوص الترحيلات المسجّلة في الإنتاج (366) التي لا ملف لها في docs/migrations، ليُدخلها المالك للمستودع بعد مراجعتها.
# قراءة فقط. التشغيل: DB_URL='postgresql://...' bash tools/export_migrations.sh  (يكتب إلى docs/migrations/recovered/)
set -e; : "${DB_URL:?ضع DB_URL (قراءة فقط)}"; OUT=docs/migrations/recovered; mkdir -p $OUT
psql "$DB_URL" -At -F $'\t' -c "select version, name from supabase_migrations.schema_migrations order by version" | while IFS=$'\t' read -r v n; do
  grep -qx "$n" <(sed 's/\r//' docs/migrations/REGISTERED_NAMES.txt) || true
  f="$OUT/${v}_${n}.sql"; [ -s "$f" ] && continue
  psql "$DB_URL" -At -c "select array_to_string(statements, E';\n') from supabase_migrations.schema_migrations where version='$v'" > "$f"
done
echo "تم: $(ls $OUT | wc -l) ملفًا. راجعها (أسرار/بيانات) ثم شغّل python3 tools/migration_parity.py"
