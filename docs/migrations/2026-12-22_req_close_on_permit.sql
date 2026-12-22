-- الطلب المفتوح في البوابة يكتمل وحده حين يصدر تصريحه، يدويًا كان الإصدار أو آليًا لنشاط مسجّل (حالة ط-30: صدر تصريحه وبقي «بانتظار الموافقة»).
-- المطابقة تامة: الجالية والشيخ والمسجد والأيام والوقت. أكثر من طلب مطابق = لا شيء، ويبقى للموظف. ولا يضع «معتمد»: ذلك قرار رئيس القسم.
create or replace function private.req_act_is(p jsonb, x jsonb) returns boolean language sql stable set search_path to 'pg_catalog', 'public' as $f$
  select private.pa_cmp(p->>'sheikh') <> '' and private.pa_cmp(p->>'sheikh') = private.pa_cmp(x->>'lect')
    and private.pa_cmp(regexp_replace(btrim(split_part(p->>'mosque', '،', 1)), '^(مسجد|جامع)\s+', '')) = private.pa_cmp(regexp_replace(btrim(coalesce(x->>'mosRaw', '')), '^(مسجد|جامع)\s+', ''))
    and cardinality(private.pa_int_days(x)) > 0 and private.pa_int_days(p) = private.pa_int_days(x)
    and private.pa_cmp(p->>'time_mode') <> '' and private.pa_cmp(p->>'time_mode') = private.pa_cmp(x->>'time') $f$;

create or replace function private.req_close_on_permit() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r public.requests; ids uuid[]; full_ boolean; cm text;
begin
  if coalesce(new.act_id, '') = '' or coalesce(new.revoked, false) then return new; end if;
  -- المحرك يغلق بنفسه الطلب الذي أنشأ نشاطه منه
  if current_setting('permit.batch', true) = 'on' and exists (select 1 from public.acts a where a.id = new.act_id and a.data->>'notes' like '%على الطلب ط-%') then return new; end if;
  cm := coalesce(nullif(new.data->>'comm', ''), (select a.data->>'comm' from public.acts a where a.id = new.act_id)); if coalesce(cm, '') = '' then return new; end if;
  begin
    select array_agg(z.id) into ids from public.requests z where z.dept = new.dept and z.status in ('جديد', 'قيد المراجعة', 'بانتظار الموافقة') and z.data->>'kind' in ('جديد', 'نشاط غير مسجل') and z.data->>'comm' = cm and z.created_at < new.issued_at
      and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(z.data->'acts') = 'array' then z.data->'acts' else '[]' end) q(x) where private.req_act_is(new.data, q.x));
    if coalesce(cardinality(ids), 0) <> 1 then return new; end if;
    select * into r from public.requests where id = ids[1] for update;
    if not coalesce(r.data->'permits' ? new.id::text, false) then
      r.data := r.data || jsonb_build_object('permits', (case when jsonb_typeof(r.data->'permits') = 'array' then r.data->'permits' else '[]' end) || to_jsonb(new.id::text)); end if;
    select bool_and(exists (select 1 from public.permits p where r.data->'permits' ? p.id::text and not coalesce(p.revoked, false) and private.req_act_is(p.data, q.x))) into full_ from jsonb_array_elements(r.data->'acts') q(x);
    if full_ then r.data := r.data || jsonb_build_object('reply', 'صدرت الموافقة والتصريح، وهو متاح في «التصاريح» بالبوابة.', 'reply_at', now()); end if;
    update public.requests set data = r.data, status = case when full_ then 'مكتمل' else status end, updated_at = now() where id = r.id;
  exception when others then raise warning 'req_close_on_permit: %', sqlerrm; end;   -- لا يتعطل إصدار التصريح بسبب الطلب
  return new;
end $f$;
revoke all on function private.req_act_is(jsonb, jsonb), private.req_close_on_permit() from public, anon, authenticated;
drop trigger if exists permits_req_close on public.permits;
create trigger permits_req_close after insert on public.permits for each row execute function private.req_close_on_permit();

-- اسم المسجد نفسه في قسمي الدعوة والجاليات كما في السجل الرئيسي
update public.refs f set data = jsonb_set(f.data, '{list}', (select jsonb_agg(case when x->>'id' = 'm145' and x->>'name' = 'محمود اللوسي' then x || '{"name":"محمود شكري الألوسي","gov":"مبارك الكبير"}' else x end order by o) from jsonb_array_elements(f.data->'list') with ordinality q(x, o))), updated_at = now()
  where f.id in ('daw_w:mosques', 'com_w:mosques') and exists (select 1 from jsonb_array_elements(f.data->'list') x where x->>'id' = 'm145' and x->>'name' = 'محمود اللوسي');
