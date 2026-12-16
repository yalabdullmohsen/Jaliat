-- بيانات فقط (أمر يوسف 16/12/2026): تصاريح الدروس ذات الموافقة السارية بلا تصريح، من أول درس بعد بداية الموافقة حتى نهايتها بالضبط.
-- كل تصريح موسوم data.batch = 'appr-20261216' ليسهل إلغاؤها دفعة واحدة. سقف 6 أشهر باقٍ (permits_max6).
-- المستثنى: ap35347b005a29 محاضرة ليوم مضى؛ a089 الرد: المسجد غير موجود؛ a109 وa119 وقتهما المسجل يخالف الموافقة (بعد المغرب)؛
-- a169 a182 a193 a195 a197 a209 بعد العشاء بلا رد مكتوب يجيزه.
-- ثم صدرت هذه الستة بالصيغة نفسها بقرار يوسف (16/12/2026، 6:28 م): «اقبل بعد صلاة العشاء».
with td as (select (now() at time zone 'Asia/Kuwait')::date d),
docs as (select x->>'no' no, max(nullif(x->>'end', ''))::date e, min(nullif(x->>'start', ''))::date s from refs r, jsonb_array_elements(r.data->'list') x where r.id = 'docs' group by 1),
mos as (select distinct on (m->>'id') m->>'id' id, m->>'name' nm, m->>'area' ar, m->>'gov' gv from refs r, jsonb_array_elements(r.data->'list') m where r.id = 'mosques'),
cm as (select distinct on (c->>'name') c->>'name' nm, c->>'lang' lg from refs r, jsonb_array_elements(r.data->'list') c where r.id = 'comms'),
a as (select a.id, a.data d, docs.no, docs.e, docs.s, btrim(a.data->>'time') tm, case when a.data->>'daily' = 'true' then '[0,1,2,3,4,5,6]'::jsonb else a.data->'days' end dd, mos.nm, mos.ar, coalesce(nullif(a.data->>'gov', ''), mos.gv) gv, cm.lg
  from acts a join docs on docs.no = a.data->>'doc' join mos on mos.id = a.data->>'mosque' left join cm on cm.nm = a.data->>'comm' cross join td
  where a.dept = 'com_m' and coalesce(a.data->>'status', '') not in ('ملغى', 'مؤجل', 'مكتمل') and docs.e >= td.d and (coalesce(a.data->>'end', '') = '' or (a.data->>'end')::date >= td.d) and a.id not in ('ap35347b005a29', 'a089', 'a109', 'a119', 'a169', 'a182', 'a193', 'a195', 'a197', 'a209')
    and not exists (select 1 from permits p where p.act_id = a.id and not coalesce(p.revoked, false) and p.until >= td.d)),
b as (select a.*, (select min(g)::date from generate_series(a.s, a.s + 6, interval '1 day') g where a.dd @> to_jsonb(extract(dow from g)::int)) f from a),
c as (select b.*, least(b.e, (b.f + interval '6 months')::date) u, case when jsonb_array_length(dd) = 7 then 'يوميًا' else 'كل ' || (select string_agg((array['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'])[v::int + 1], ' و' order by (v::int + 1) % 7) from jsonb_array_elements_text(dd) v) end dt from b)
insert into permits (act_id, dept, until, issued_by, data)
select id, 'com_m', u, 'd9633e3f-90f6-4b31-8ea9-3cece14e2583', jsonb_build_object('batch', 'appr-20261216', 'rep', 'weekly', 'comm', d->>'comm', 'date', f::text, 'days', dd, 'head', 'فايز رزقان الرشيدي', 'kind', coalesce(nullif(d->>'type', ''), 'درس ديني'),
  'lang', coalesce(nullif(d->>'lang', ''), case when lg !~ 'متعدد' then lg end, substring(d->>'comm' from '^الهندية\s*–\s*(.+)$'), ''), 'topic', coalesce(nullif(d->>'title', ''), nullif(d->>'type', ''), 'درس ديني'), 'sheikh', regexp_replace(d->>'lect', '\s+/\s+', ' و ', 'g'),
  'mosque', concat_ws('، ', 'مسجد ' || regexp_replace(nm, '^مسجد\s+', ''), nullif(ar, ''), case when ar <> 'شرق' then 'محافظة ' || nullif(gv, '') end), 'note', 'موافقة ' || no || ' سارية حتى ' || to_char(e, 'DD/MM/YYYY'), 'dur', 'من ' || to_char(f, 'DD/MM/YYYY') || ' إلى ' || to_char(u, 'DD/MM/YYYY'))
  || case when tm = 'من 8 الى 11 صباحا' then jsonb_build_object('time_mode', 'clock', 't_from', '08:00', 't_to', '11:00', 'prayer', '', 'time', dt || '، من 8:00 ص إلى 11:00 ص')
     else jsonb_build_object('t_from', '', 't_to', '', 'time', dt || '، ' || tm, 'prayer', case when tm ~ '^بعد صلاة (الفجر|الظهر|العصر|المغرب|العشاء|الجمعة)$' then tm else '' end, 'time_mode', case when tm ~ '^بعد صلاة (الفجر|الظهر|العصر|المغرب|العشاء|الجمعة)$' then tm else 'none' end) end
from c order by f, id;
