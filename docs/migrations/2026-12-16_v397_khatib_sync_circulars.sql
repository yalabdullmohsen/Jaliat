-- طُبّق على الإنتاج 16/12/2026 (أمر يوسف 13:01 و13:09).
-- 1) تعديل الخطيب من أي شاشة يسري على المنصة كلها. 2) التعاميم: رئيس القسم وحده يعمم.

/* الاسمان لشخص واحد إذا تطابقا أو اشتركا في كلمتين على الأقل */
create or replace function private.kh_like(a text, b text) returns boolean language sql stable set search_path to 'pg_catalog', 'public' as $f$
  with x as (select public.norm_ar(coalesce(a, '')) a, public.norm_ar(coalesce(b, '')) b)
  select replace(a, ' ', '') <> '' and (replace(a, ' ', '') = replace(b, ' ', '')
    or (select count(*) from (select distinct w from regexp_split_to_table(a, '\s+') w where length(w) > 2 intersect select distinct w from regexp_split_to_table(b, '\s+') w) z) >= 2) from x $f$;
revoke all on function private.kh_like(text, text) from public, anon, authenticated;
create or replace function private.kh_sync() returns trigger language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare s record; t date := (now() at time zone 'Asia/Kuwait')::date; ok constant text := '^\d{12}$'; same boolean; keep boolean;
begin
  if pg_trigger_depth() > 1 or new.data is not distinct from old.data then return null; end if;
  for s in select z.who, btrim(coalesce(old.data->>z.nk, '')) o_n, btrim(coalesce(new.data->>z.nk, '')) n_n, btrim(coalesce(old.data->>z.pk, '')) o_p, btrim(coalesce(new.data->>z.pk, '')) n_p, btrim(coalesce(old.data->>z.ck, '')) o_c, btrim(coalesce(new.data->>z.ck, '')) n_c
             from (values ('pri', 'pri', 'pph', 'pid'), ('bak', 'bak', 'bph', 'bid')) z(who, nk, pk, ck) loop
    continue when s.o_n = s.n_n and s.o_p = s.n_p and s.o_c = s.n_c or s.n_n = '';
    same := private.kh_like(s.o_n, s.n_n); keep := s.o_c = s.n_c;
    /* تصحيح الرقم المدني للشخص نفسه، ولا يُمس سجل باسم شخص آخر */
    if s.o_c ~ ok and s.n_c ~ ok and not keep and same then
      update khatibs set data = data || jsonb_build_object('pid', s.n_c) where id <> new.id and dept = new.dept and btrim(data->>'pid') = s.o_c and private.kh_like(data->>'pri', s.n_n);
      update khatibs set data = data || jsonb_build_object('bid', s.n_c) where id <> new.id and dept = new.dept and btrim(data->>'bid') = s.o_c and private.kh_like(data->>'bak', s.n_n);
      update sermons set pid = s.n_c where dept = new.dept and pid = s.o_c and private.kh_like(name, s.n_n) and public.reward_month_locked(to_char(fri, 'YYYY-MM'), dept) is false;
      if not exists (select 1 from khatib_bank where cid = s.n_c) then update khatib_bank set cid = s.n_c where cid = s.o_c and dept = new.dept and private.kh_like(name, s.n_n); end if;
      if not exists (select 1 from portal_accounts where civil = s.n_c) then update portal_accounts set civil = s.n_c where civil = s.o_c and private.kh_like(name, s.n_n); end if;
      update khatib_reserve set cid = s.n_c where cid = s.o_c and dept = new.dept and private.kh_like(name, s.n_n);
      update khatib_swaps set sub_cid = s.n_c where sub_cid = s.o_c and dept = new.dept and private.kh_like(sub_name, s.n_n);
    end if;
    /* الشخص نفسه: اسمه وهاتفه في كل مكان. اسم مختلف تمامًا بالرقم المدني القديم التباس فلا يُنقل */
    if s.n_c ~ ok and same then
      update khatibs set data = data || jsonb_build_object('pri', s.n_n, 'pph', s.n_p) where id <> new.id and dept = new.dept and btrim(data->>'pid') = s.n_c and (keep or private.kh_like(data->>'pri', s.n_n));
      update khatibs set data = data || jsonb_build_object('bak', s.n_n, 'bph', s.n_p) where id <> new.id and dept = new.dept and btrim(data->>'bid') = s.n_c and (keep or private.kh_like(data->>'bak', s.n_n));
      update portal_accounts set name = left(s.n_n, 80), phone = coalesce(nullif(s.n_p, ''), phone) where civil = s.n_c and (keep or private.kh_like(name, s.n_n)) and (name is distinct from s.n_n or phone is distinct from s.n_p);
      update khatib_reserve set name = s.n_n, phone = coalesce(nullif(s.n_p, ''), phone) where cid = s.n_c and dept = new.dept and (keep or private.kh_like(name, s.n_n));
      if s.o_n <> s.n_n then
        update khatib_bank set name = s.n_n where cid = s.n_c and dept = new.dept and (keep or private.kh_like(name, s.n_n));
        update sermons set name = s.n_n where dept = new.dept and pid = s.n_c and name is distinct from s.n_n and (keep or private.kh_like(name, s.n_n)) and public.reward_month_locked(to_char(fri, 'YYYY-MM'), dept) is false;
        update khatib_swaps set sub_name = s.n_n where sub_cid = s.n_c and dept = new.dept and fri >= t and (keep or private.kh_like(sub_name, s.n_n));
      end if;
    elsif not same then
      /* خطيب جديد مكان السابق: ما سبق يبقى لمن خطب، والجمع القادمة للجديد */
      update sermons set name = s.n_n, pid = nullif(s.n_c, '') where kh_id = new.id and who = s.who and fri >= t and public.reward_month_locked(to_char(fri, 'YYYY-MM'), dept) is false;
    end if;
    if s.who = 'pri' and s.o_n <> s.n_n then update khatib_swaps set orig_name = s.n_n where kh_id = new.id and fri >= t; end if;
  end loop;
  if btrim(coalesce(old.data->>'mosque', '')) <> '' and btrim(coalesce(new.data->>'mosque', '')) <> '' and old.data->>'mosque' is distinct from new.data->>'mosque'
     and not exists (select 1 from khatibs k where k.id <> new.id and k.dept = new.dept and k.data->>'mosque' = old.data->>'mosque') then
    update sermon_recs set mosque = new.data->>'mosque' where dept = new.dept and kind = 'sermon' and mosque = old.data->>'mosque';
    update rec_links set mosque = new.data->>'mosque' where kind = 'sermon' and mosque = old.data->>'mosque';
    if not exists (select 1 from mosque_geo where dept = new.dept and mosque = new.data->>'mosque') then update mosque_geo set mosque = new.data->>'mosque' where dept = new.dept and mosque = old.data->>'mosque'; end if;
  end if;
  return null; end $f$;
revoke all on function private.kh_sync() from public, anon, authenticated;
create or replace trigger t_kh_sync after update of data on public.khatibs for each row execute function private.kh_sync();

/* ===== التعاميم ===== */
alter table public.decisions add column if not exists aud text not null default 'all' check (aud in ('all', 'staff', 'portal'));
drop policy if exists "decisions: admin issue" on public.decisions;
drop policy if exists "decisions: admin edit" on public.decisions;
drop policy if exists "decisions: head issue" on public.decisions;
drop policy if exists "decisions: head edit" on public.decisions;
create policy "decisions: head issue" on public.decisions for insert to authenticated with check ((select public.is_section_head()) and issued_by = (select auth.uid()));
create policy "decisions: head edit" on public.decisions for update to authenticated using ((select public.is_section_head())) with check ((select public.is_section_head()));
alter table public.kb_items drop constraint if exists kb_items_no_circular;
alter table public.kb_items add constraint kb_items_no_circular check (kind <> 'تعميم');

create or replace function public.circ_add(p_title text, p_body text, p_aud text default 'all') returns jsonb language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
declare r public.decisions; begin
  if not public.is_section_head() then raise exception 'التعميم لرئيس القسم فقط' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_title, ''))) not between 2 and 200 then raise exception 'اكتب عنوان التعميم' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 2 and 6000 then raise exception 'اكتب نص التعميم' using errcode = '22023'; end if;
  if coalesce(p_aud, '') not in ('all', 'staff', 'portal') then raise exception 'اختر لمن يصل التعميم' using errcode = '22023'; end if;
  insert into public.decisions(title, body, kind, aud, issued_by) values (btrim(p_title), btrim(p_body), 'تعميم', p_aud, auth.uid()) returning * into r;
  return to_jsonb(r); end $f$;
create or replace function public.circ_cancel(p_id uuid) returns void language plpgsql security definer set search_path to 'pg_catalog', 'public' as $f$
begin
  if not public.is_section_head() then raise exception 'سحب التعميم لرئيس القسم فقط' using errcode = '42501'; end if;
  update public.decisions set cancelled = true where id = p_id and dept = public.cur_dept();
  if not found then raise exception 'التعميم غير موجود' using errcode = 'P0002'; end if;
  update public.notifications set archived_at = now() where link = '#circ:' || p_id and archived_at is null; end $f$;
revoke all on function public.circ_add(text, text, text), public.circ_cancel(uuid) from public, anon;
grant execute on function public.circ_add(text, text, text), public.circ_cancel(uuid) to authenticated;

create or replace function public.ev_decision() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare a record; c text; circ boolean := new.kind in ('تعميم', 'توجيه'); begin perform public.jl_row_dept(to_jsonb(new));
  if not (circ and new.aud = 'portal') then
    for a in select id from profiles where active and public.jl_rcpt(dept) and id <> new.issued_by loop
      if circ then perform notify(a.id, 'decision_new', 'تعميم جديد من ' || who(new.issued_by), new.title, '#circ:' || new.id);
      else perform notify(a.id, 'decision_new', '📜 قرار جديد من ' || who(new.issued_by) || ' (ق-' || new.no || ')', new.title, '#dec:' || new.id); end if;
    end loop; end if;
  if circ and new.aud <> 'staff' then
    for c in select distinct p.comm from portal_accounts p where p.active and p.dept = new.dept and p.comm is not null loop perform portal_notify(c, 'تعميم جديد من القسم', new.title); end loop; end if;
  if new.rec_id is not null then update recommendations set decision_id = new.id where id = new.rec_id; end if;
  return null; end $f$;
revoke all on function public.ev_decision() from public, anon;
select private.fn_patch('public.portal_info(text)'::regprocedure, $a$kind in ('تعميم','توجيه')$a$, $a$aud <> 'staff' and kind in ('تعميم','توجيه')$a$);
