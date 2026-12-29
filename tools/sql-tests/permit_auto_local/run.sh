#!/bin/bash
# اختبار معزول (بيانات اصطناعية): من وصول الموافقة إلى صدور التصريح. كاملة وجزئية ومشروطة ومكررة وناقصة ومتعارضة، والتزامن والصلاحيات.
set -e; D=$(cd "$(dirname "$0")" && pwd); . "$D/../pg.sh" pauto; M=$D/../../../docs/migrations/2026-12-22_permit_auto
rm -rf $W; mkdir -p $W; cat $M.sql $D/../../../docs/migrations/2026-12-22_permit_partial.sql $D/../../../docs/migrations/2026-12-22_permit_deliver.sql $D/../../../docs/migrations/2026-12-22_req_close_on_permit.sql > $W/up.sql; cp $D/match.sql $D/notes.sql $D/letters.sql $D/base.sql $D/checks.sql $D/phrases.sql $D/full.sql $W/; cp $D/../../../docs/migrations/2026-12-23_v693_permit_auto_full.sql $W/v693.sql; cp $D/../../../docs/migrations/2026-12-23_v693_permit_auto_full_down.sql $W/v693d.sql; cat $D/kind.sql $D/../../../docs/migrations/2026-12-25_v712c_permit_mixed.sql > $W/v712c.sql; cp $D/../../../docs/migrations/2026-12-27_v750a_permit_match.sql $W/v750.sql; cp $D/../../../docs/migrations/2026-12-27_v750a_down.sql $W/v750d.sql; awk '1;/end \$do\$;/{exit}' $D/../../../docs/migrations/2026-12-27_v755a_permit_own_time.sql > $W/v755.sql; awk '1;/end \$do\$;/{exit}' $D/../../../docs/migrations/2026-12-27_v755a_down.sql > $W/v755d.sql; cp $D/../../../docs/migrations/2026-12-27_v756a_note_replies.sql $W/v756.sql; cp $D/../../../docs/migrations/2026-12-27_v756a_down.sql $W/v756d.sql; python3 - $D/../../../docs/migrations/2026-12-27_v757a_req_letters.sql $W/v757.sql <<'P'
import sys,re
s=open(sys.argv[1]).read(); i=s.index('do $do$'); b=re.split(r'(?=^do \$do\$)',s[i:],flags=re.M)
open(sys.argv[2],'w').write(s[:i]+''.join(x for x in b if 'permit_auto_reply(' in x))   # tx_rows والمهام والإشعارات ليست في هذه القاعدة
P
cp $D/kin.sql $D/../../../docs/migrations/2026-12-27_v759a_mosque_kin.sql $W/; mv $W/2026-12-27_v759a_mosque_kin.sql $W/v759.sql; cp $D/../../../docs/migrations/2026-12-27_v759a_down.sql $W/v759d.sql; cp $D/../../../docs/migrations/2026-12-28_v769a_tick_fast.sql $W/v769.sql; cp $D/../../../docs/migrations/2026-12-28_v769a_down.sql $W/v769d.sql
cp $D/../../../docs/migrations/2026-12-28_v790a_permit_after_return.sql $W/v790.sql; cp $D/../../../docs/migrations/2026-12-28_v790a_down.sql $W/v790d.sql; cp $D/returned.sql $D/exact.sql $W/
cp $D/../../../docs/migrations/2026-12-29_v808a_match_wait.sql $W/v807.sql; cp $D/../../../docs/migrations/2026-12-29_v808a_down.sql $W/v807d.sql
cp $D/../../../docs/migrations/2026-12-29_v810a_row_read.sql $W/v810.sql; cp $D/../../../docs/migrations/2026-12-29_v810a_down.sql $W/v810d.sql
cp $D/../../../docs/migrations/2026-12-29_v811a_dated_letter.sql $W/v811.sql; cp $D/../../../docs/migrations/2026-12-29_v811a_down.sql $W/v811d.sql
cp $D/../../../docs/migrations/2026-12-29_v816a_mosque_aka.sql $W/v816.sql; cp $D/../../../docs/migrations/2026-12-29_v816a_down.sql $W/v816d.sql
cp $D/../../../docs/migrations/2026-12-29_v817a_reply_end.sql $W/v817.sql; cp $D/../../../docs/migrations/2026-12-29_v817a_down.sql $W/v817d.sql
cp $D/../../../docs/migrations/2026-12-29_v818a_written_reply.sql $W/v818.sql; cp $D/../../../docs/migrations/2026-12-29_v818a_down.sql $W/v818d.sql
cp $D/../../../docs/migrations/2026-12-29_v818b_usual_terms.sql $W/v818b.sql; cp $D/../../../docs/migrations/2026-12-29_v818b_down.sql $W/v818bd.sql
python3 - $D/../../../docs/migrations/2026-12-28_v768a_radar_fast.sql $W/v768.sql <<'P'
import sys,re
s=open(sys.argv[1]).read(); i=s.index('create or replace function private.permit_late_replies'); t=s[i:]; q=re.search(r'\$\w*\$',t).group(0); j=t.index(q,t.index(q)+len(q))+len(q)
open(sys.argv[2],'w').write(t[:j]+';')   # الدالة وحدها، وبقية الترحيل ليست في هذه القاعدة
P
cp $D/../../../docs/migrations/2026-12-29_v818c_late_note.sql $W/v818c.sql; cp $D/../../../docs/migrations/2026-12-29_v818c_down.sql $W/v818cd.sql
cp $D/../../../docs/migrations/2026-12-29_v820a_note_approval.sql $W/v820.sql; cp $D/../../../docs/migrations/2026-12-29_v820a_down.sql $W/v820d.sql
cp $D/../../../docs/migrations/2026-12-29_v821a_many_prayers.sql $W/v821.sql; cp $D/../../../docs/migrations/2026-12-29_v821a_down.sql $W/v821d.sql
cp $D/../../../docs/migrations/2026-12-29_v822a_row_ready.sql $W/v822.sql; cp $D/../../../docs/migrations/2026-12-29_v822a_down.sql $W/v822d.sql
cp $D/../../../docs/migrations/2026-12-29_v823a_split_rows.sql $W/v823.sql; cp $D/../../../docs/migrations/2026-12-29_v823a_down.sql $W/v823d.sql
cp $D/../../../docs/migrations/2026-12-29_v823b_late_fast.sql $W/v823b.sql; cp $D/../../../docs/migrations/2026-12-29_v823b_down.sql $W/v823bd.sql
cp $D/../../../docs/migrations/2026-12-29_v824a_start_daily.sql $W/v824.sql; cp $D/../../../docs/migrations/2026-12-29_v824a_down.sql $W/v824d.sql
cp $D/../../../docs/migrations/2026-12-29_v826a_circle_row.sql $W/v826.sql; cp $D/../../../docs/migrations/2026-12-29_v826a_down.sql $W/v826d.sql
cp $D/../../../docs/migrations/2026-12-29_v827b_title_not_term.sql $W/v827.sql; cp $D/../../../docs/migrations/2026-12-29_v827b_down.sql $W/v827d.sql
python3 $D/../temp_defs.py $D/../../../docs/migrations/2026-12-29_v829a_load.sql $W/v829.sql private.pa_match private.permit_late_replies; python3 - $D/../../../docs/migrations/2026-12-29_v829b_light.sql $W/v829.sql <<"P"
import sys
s=open(sys.argv[1]).read(); i=s.index("create or replace function private.pa_cmp"); j=s.index("$b$);",i)+5
open(sys.argv[2],"a").write(s[i:j]+"\n")   # pa_cmp وpa_cell
open(sys.argv[2],"a").write(open(sys.argv[1].replace("v829b_light","v830a_aka_match")).read())
P
for x in late_memo:v831 down:v831d; do python3 - $D/../../../docs/migrations/2026-12-29_v831a_${x%%:*}.sql $W/${x##*:}.sql <<'P'
import sys,re
s=open(sys.argv[1]).read(); open(sys.argv[2],'w').write(re.sub(r"do \$\$ begin\n  if strpos\(pg_get_functiondef\('private\.minute_tick.*?end \$\$;\n", '', s, flags=re.S))   # مهمة الدقيقة ليست في هذه القاعدة
P
done; for x in hold_dates:v831b down:v831bd; do cp $D/../../../docs/migrations/2026-12-29_v831b_${x%%:*}.sql $W/${x##*:}.sql; done; cp $D/memo.sql $D/hold.sql $W/
chown -R postgres $W
su postgres -c "/usr/lib/postgresql/16/bin/initdb -D $W/data -A trust >/dev/null && /usr/lib/postgresql/16/bin/pg_ctl -D $W/data -o '-p $PORT -k /tmp' -l $W/log -w start >/dev/null"
trap 'su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D $W/data -m immediate stop >/dev/null"' EXIT
export PGOPTIONS="-c client_min_messages=warning"; Q="psql -h /tmp -p $PORT -U postgres -q -t -A -v ON_ERROR_STOP=1"
su postgres -c "$Q -f $W/base.sql"; su postgres -c "$Q -1 -f $W/up.sql"; su postgres -c "$Q -1 -f $W/up.sql"; su postgres -c "$Q -1 -f $W/v693.sql"; su postgres -c "$Q -1 -f $W/v693d.sql"; su postgres -c "$Q -1 -f $W/v693.sql"; su postgres -c "$Q -1 -f $W/v693.sql"; su postgres -c "$Q -1 -f $W/v712c.sql" || exit 1; su postgres -c "$Q -1 -f $W/v750.sql" || exit 1; su postgres -c "$Q -1 -f $W/v750d.sql" || exit 1; su postgres -c "$Q -1 -f $W/v750.sql" || exit 1; for f in v755 v755d v755 v756 v756d v756 v757 v759 v759d v759 v769 v769d v769 v769 v790 v790d v790 v790 v807 v807d v807 v810 v810d v810 v811 v811d v811 v816 v816d v816 v817 v817d v817 v818 v818d v818 v818b v818bd v818b v768 v818c v818cd v818c v820 v820d v820 v821 v821d v821 v822 v822d v822 v823 v823d v823 v823b v823bd v823b v824 v824d v824 v826 v826d v826 v827 v827d v827 v829; do su postgres -c "$Q -1 -f $W/$f.sql" || exit 1; done; su postgres -c "$Q -f $W/checks.sql" | grep -v '^$' || true
su postgres -c "$Q -c \"select 1 from done\"" >/dev/null
su postgres -c "$Q -1 -f $W/returned.sql" >/dev/null || exit 1
su postgres -c "$Q -1 -f $W/exact.sql" >/dev/null || exit 1
for f in v831 v831d v831 memo v831b v831bd v831b hold memo; do su postgres -c "$Q -1 -f $W/$f.sql" >/dev/null || exit 1; done   # حفظ نتيجة «رد يخالف التصريح» ببصمة مصادرها
# التزامن: 8 دورات معًا على رد جديد لا تصدر إلا تصريحًا واحدًا
su postgres -c "$Q -c \"insert into watheqa_docs(id,no,subj,body,parent,parent_by,dept,dir,kind,doc_date) select 'R9','2600-0009-02','رد','تمت الموافقة',id,'thread','com_m','in','موافقة',to_char(current_date,'DD/MM/YYYY') from watheqa_docs where id='L9'; insert into wq_att_queue values('R9','none_verified',null)\""
for i in 1 2 3 4 5 6 7 8; do su postgres -c "$Q -c \"select private.permit_auto_reply('R9')\"" >/dev/null & done; wait
n=$(su postgres -c "$Q -c \"select count(*) from permits where data->'book'->>'no'='2600-0009'\""); [ "$n" = 1 ] || { echo "FAIL تزامن: $n"; exit 1; }
echo "OK: رحلة الموافقة إلى التصريح سليمة، والملتبس يعود إلى الموظف، ولا تكرار"
