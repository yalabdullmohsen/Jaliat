-- Restore prior Friday preacher trigger implementation. Does not reverse previously verified changes.
begin;
drop function if exists public.kh_staff_save(text,jsonb,jsonb,timestamptz);
CREATE OR REPLACE FUNCTION private.kh_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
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
  return null; end $function$;
drop trigger if exists kh_civil_guard on public.khatibs;
drop function if exists private.kh_civil_guard();
drop function if exists private.kh_civil_target(text,text,text,text,date);
drop function if exists private.kh_civil_check(text,text,text,text,text,date);
drop function if exists private.kh_civil_exact(text,text);
commit;
