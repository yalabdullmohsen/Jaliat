-- v401 (قرار يوسف 16/12/2026): من يضغط «تم الاستلام» يصير مسؤول الطلب ولا يحوّله إلا المدير،
-- وأسئلة قرار بخيارات جاهزة في صفحة «الأسئلة» تُوجّه لأكثر من موظف ويُعتمد جوابهم.
create or replace function private.req_owner_keep() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if coalesce(old.data->'ack'->>'by', '') = '' and coalesce(new.data->'ack'->>'by', '') <> '' and coalesce(new.data->'owner'->>'id', '') = '' then
    new.data := new.data || jsonb_build_object('owner', jsonb_build_object('id', new.data->'ack'->>'by', 'by', new.data->'ack'->>'by', 'at', new.data->'ack'->>'at'));
  elsif coalesce(old.data->'owner'->>'id', '') <> '' and new.data->'owner' is distinct from old.data->'owner' and auth.uid() is not null and coalesce(public.my_role(), '') <> 'admin' then
    new.data := new.data || jsonb_build_object('owner', old.data->'owner');
  end if; return new; end $f$;
drop trigger if exists req_owner_keep on public.requests;
create trigger req_owner_keep before update of data on public.requests for each row execute function private.req_owner_keep();
-- الطلبات المفتوحة التي استُلمت قبل هذا القرار
update public.requests set data = data || jsonb_build_object('owner', jsonb_build_object('id', data->'ack'->>'by', 'by', data->'ack'->>'by', 'at', data->'ack'->>'at'))
 where status in ('جديد', 'قيد المراجعة', 'بانتظار الموافقة') and coalesce(data->'ack'->>'by', '') <> '' and coalesce(data->'owner'->>'id', '') = '';

alter table public.questions add column if not exists grp uuid, add column if not exists dkey text, add column if not exists opts jsonb, add column if not exists outcome text, add column if not exists decided_at timestamptz;
comment on column public.questions.opts is 'خيارات القرار [{k,t}]؛ answer يساوي t لأحدها. لا تُكتب إلا من الخادم';

create or replace function private.questions_ins() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin if auth.uid() is not null then new.grp := null; new.dkey := null; new.opts := null; new.outcome := null; new.decided_at := null; end if; return new; end $f$;
drop trigger if exists questions_ins on public.questions;
create trigger questions_ins before insert on public.questions for each row execute function private.questions_ins();

create or replace function public.questions_guard() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if auth.uid() = old.to_id and auth.uid() is distinct from old.from_id and my_role() is distinct from 'admin' then
    if new.body is distinct from old.body or new.to_id is distinct from old.to_id or new.from_id is distinct from old.from_id then raise exception 'only the answer can be changed'; end if;
  end if;
  if auth.uid() is not null and coalesce(current_setting('enjaz.qdec', true), '') <> '1' then
    new.grp := old.grp; new.dkey := old.dkey; new.opts := old.opts; new.outcome := old.outcome; new.decided_at := old.decided_at;
    if old.opts is not null then
      new.body := old.body; new.to_id := old.to_id; new.from_id := old.from_id;
      if new.answer is distinct from old.answer then
        if auth.uid() is distinct from old.to_id then raise exception 'الإجابة لمن وُجّه إليه السؤال فقط' using errcode = '42501'; end if;
        if old.outcome is not null then raise exception 'اعتُمد القرار ولا تُعدّل الإجابة' using errcode = '22023'; end if;
        if not exists (select 1 from jsonb_array_elements(old.opts) o where o->>'t' = new.answer) then raise exception 'اختر أحد الخيارات' using errcode = '22023'; end if;
      end if;
    end if;
  end if;
  if coalesce(new.answer,'') <> '' and coalesce(old.answer,'') = '' then new.answered_at := now(); end if;
  if new.seen_at is null and old.seen_at is not null then new.seen_at := old.seen_at; end if;
  return new;
end $f$;

create table if not exists private.backup_bak_20261216 (id text, data jsonb, at timestamptz default now(), by_user uuid);
-- ما ينفّذه الخادم تلقائيًا عند اعتماد خيار؛ ما ليس هنا يُسجَّل قراره فقط
create or replace function private.q_apply(p_key text, p_opt text) returns void language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if p_key = 'bak_elsewhere' and p_opt = 'clear' then
    create temp table if not exists _qb on commit drop as select k.id, k.data from public.khatibs k where k.id in ('k012', 'k005', 'k009') and btrim(k.data->>'bid') ~ '^\d{12}$'
      and exists (select 1 from public.khatibs p where p.dept = k.dept and p.id <> k.id and btrim(p.data->>'pid') = btrim(k.data->>'bid'));
    insert into private.backup_bak_20261216(id, data, by_user) select id, data, auth.uid() from _qb;
    update public.khatibs k set data = k.data || jsonb_build_object('bak', 'لا يوجد', 'bid', 'لا يوجد', 'bph', 'لا يوجد') from _qb where _qb.id = k.id;
  end if; end $f$;

-- يُعتمد القرار بعد إجابة الجميع: إن اتفقوا فجوابهم، وإن اختلفوا فجواب رئيس القسم
create or replace function private.q_decide() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare fin text; r record;
begin
  if new.opts is null or new.grp is null or new.outcome is not null or coalesce(new.answer, '') = '' then return null; end if;
  perform pg_advisory_xact_lock(hashtext(new.grp::text));
  if exists (select 1 from public.questions where grp = new.grp and coalesce(answer, '') = '') or exists (select 1 from public.questions where grp = new.grp and outcome is not null) then return null; end if;
  select case when count(distinct answer) = 1 then min(answer) end into fin from public.questions where grp = new.grp;
  if fin is null then select q.answer into fin from public.questions q join public.dept_heads h on h.user_id = q.to_id and h.dept = q.dept and h.ended_at is null where q.grp = new.grp limit 1; end if;
  if fin is null then return null; end if;
  perform set_config('enjaz.qdec', '1', true);
  update public.questions set outcome = fin, decided_at = now() where grp = new.grp;
  perform set_config('enjaz.qdec', '', true);
  perform private.q_apply(new.dkey, (select o->>'k' from jsonb_array_elements(new.opts) o where o->>'t' = fin));
  for r in select id, from_id, to_id from public.questions where grp = new.grp loop perform public.notify(r.to_id, 'question', 'اعتُمد القرار', left(fin, 160), '#q:' || r.id); end loop;
  perform public.notify(new.from_id, 'question', 'اعتُمد القرار', left(fin, 160), '#q:' || new.id);
  return null; end $f$;
drop trigger if exists questions_zdecide on public.questions;
create trigger questions_zdecide after update of answer on public.questions for each row execute function private.q_decide();
revoke all on function private.req_owner_keep(), private.questions_ins(), private.q_apply(text, text), private.q_decide() from public, anon, authenticated;
revoke all on private.backup_bak_20261216 from public, anon, authenticated;
