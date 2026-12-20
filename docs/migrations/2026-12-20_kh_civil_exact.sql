-- Exact-identity and department preflight for Friday preacher civil-number correction.
begin;
set local lock_timeout = '3s';
do $$ begin
 if md5(pg_get_functiondef('private.kh_sync()'::regprocedure)) <> '8e42bc9d43bbfa9ec09a34196fcc0745' and strpos(pg_get_functiondef('private.kh_sync()'::regprocedure),'perform private.kh_civil_check')=0 then
  raise exception 'unexpected kh_sync baseline; review before applying';
 end if;
end $$;
create or replace function private.kh_civil_exact(a text,b text) returns boolean
language sql stable set search_path = pg_catalog, public as $f$
 select nullif(replace(public.norm_ar(coalesce(a,'')),' ',''),'')
      = nullif(replace(public.norm_ar(coalesce(b,'')),' ',''),'')
$f$;
revoke all on function private.kh_civil_exact(text,text) from public,anon,authenticated;
-- Reusing a known number for an assignment is allowed only under the same exact identity.
create or replace function private.kh_civil_target(n text,nm text,d text,source_id text,t date)
returns void language plpgsql set search_path=pg_catalog,public as $f$
begin
 if private.kh_civil_exact(nm,nm) is not true then
   raise exception 'اكتب اسم الخطيب قبل ربط الرقم المدني.' using errcode='22023';
 end if;
 if exists(select 1 from public.khatibs k where k.id is distinct from source_id and
       ((btrim(k.data->>'pid')=n and (k.dept is distinct from d or private.kh_civil_exact(k.data->>'pri',nm) is not true))
        or (btrim(k.data->>'bid')=n and (k.dept is distinct from d or private.kh_civil_exact(k.data->>'bak',nm) is not true))))
    or exists(select 1 from public.portal_accounts a where btrim(a.civil)=n and
       (a.dept is distinct from d or coalesce(a.role,'') not in ('منسق','نائب','شيخ') or private.kh_civil_exact(a.name,nm) is not true))
    or exists(select 1 from public.khatib_bank b where btrim(b.cid)=n and
       (b.dept is distinct from d or private.kh_civil_exact(b.name,nm) is not true))
    or exists(select 1 from public.khatib_reserve b where btrim(b.cid)=n and
       (b.dept is distinct from d or private.kh_civil_exact(b.name,nm) is not true))
    or exists(select 1 from public.khatib_temp b where btrim(b.cid)=n and b.d_to>=t and
       (b.dept is distinct from d or private.kh_civil_exact(b.name,nm) is not true))
    or exists(select 1 from public.khatib_swaps b where btrim(b.sub_cid)=n and b.fri>=t and
       (b.dept is distinct from d or private.kh_civil_exact(b.sub_name,nm) is not true))
 then raise exception 'الرقم المدني مرتبط بهوية مختلفة أو بقسم آخر؛ لم يُحفظ أي تغيير.' using errcode='23505'; end if;
end
$f$;
revoke all on function private.kh_civil_target(text,text,text,text,date) from public,anon,authenticated;

create or replace function private.kh_civil_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog,public as $f$
declare s record; t date := (now() at time zone 'Asia/Kuwait')::date;
begin
 if pg_trigger_depth()>1 then return new; end if;
 for s in select btrim(coalesce(new.data->>x.cid,'')) num, new.data->>x.nm nm,
                 case when tg_op='UPDATE' then btrim(coalesce(old.data->>x.cid,'')) else '' end old_num,
                 btrim(coalesce(new.data->>x.other_cid,'')) other
          from (values ('pid','pri','bid'),('bid','bak','pid')) x(cid,nm,other_cid) loop
   if s.num ~ '^[0-9]{12}$' and s.num <> s.old_num then
     if s.num=s.other then
       raise exception 'الرقم المدني الجديد مدخل في خانة أخرى من سجل المسجد.' using errcode='23505';
     end if;
     perform private.kh_civil_target(s.num,s.nm,new.dept,new.id,t);
   end if;
 end loop;
 return new;
end
$f$;
revoke all on function private.kh_civil_guard() from public,anon,authenticated;
drop trigger if exists kh_civil_guard on public.khatibs;
create trigger kh_civil_guard before insert or update of data on public.khatibs
for each row execute function private.kh_civil_guard();

create or replace function private.kh_civil_check(o text,n text,nm text,d text,source_id text,t date)
returns void language plpgsql set search_path=pg_catalog,public as $f$
begin
 perform pg_advisory_xact_lock(hashtext('kh_civil:' || least(o,n)));
 perform pg_advisory_xact_lock(hashtext('kh_civil:' || greatest(o,n)));
 if exists(select 1 from public.khatibs k where k.id<>source_id and (btrim(k.data->>'pid')=n or btrim(k.data->>'bid')=n))
    or exists(select 1 from public.portal_accounts a where btrim(a.civil)=n)
    or exists(select 1 from public.khatib_bank b where btrim(b.cid)=n)
    or exists(select 1 from public.khatib_reserve b where btrim(b.cid)=n)
    or exists(select 1 from public.khatib_temp b where btrim(b.cid)=n and b.d_to>=t)
    or exists(select 1 from public.khatib_swaps b where btrim(b.sub_cid)=n and b.fri>=t)
 then raise exception 'الرقم المدني الجديد مرتبط بسجل آخر؛ لم يُحفظ أي تغيير.' using errcode='23505'; end if;

 -- رقم مدني سابق + اسم موثق مطابق؛ المعرف وحده لا يكفي إذا تعارضت بيانات الربط.
 if exists(select 1 from public.khatibs k where k.id<>source_id and
      ((btrim(k.data->>'pid')=o and (k.dept is distinct from d or private.kh_civil_exact(k.data->>'pri',nm) is not true))
       or (btrim(k.data->>'bid')=o and (k.dept is distinct from d or private.kh_civil_exact(k.data->>'bak',nm) is not true))))
    or exists(select 1 from public.portal_accounts a where btrim(a.civil)=o and a.role='شيخ' and
      (a.dept is distinct from d or private.kh_civil_exact(a.name,nm) is not true))
    or exists(select 1 from public.khatib_bank b where btrim(b.cid)=o and
      (b.dept is distinct from d or private.kh_civil_exact(b.name,nm) is not true))
    or exists(select 1 from public.khatib_reserve b where btrim(b.cid)=o and
      (b.dept is distinct from d or private.kh_civil_exact(b.name,nm) is not true))
    or exists(select 1 from public.khatib_temp b where btrim(b.cid)=o and b.d_to>=t and
      (b.dept is distinct from d or private.kh_civil_exact(b.name,nm) is not true))
    or exists(select 1 from public.khatib_swaps b where btrim(b.sub_cid)=o and b.fri>=t and
      (b.dept is distinct from d or private.kh_civil_exact(b.sub_name,nm) is not true))
 then raise exception 'بيانات الربط الحالية مختلفة أو تتبع قسمًا آخر؛ راجع السجل قبل تصحيح الرقم.' using errcode='22023'; end if;
end
$f$;
revoke all on function private.kh_civil_check(text,text,text,text,text,date) from public,anon,authenticated;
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
      if private.kh_civil_exact(s.o_n,s.n_n) is not true then
        raise exception 'صحّح الاسم في خطوة مستقلة قبل تصحيح الرقم المدني.' using errcode='22023';
      end if;
      if btrim(coalesce(new.data->>(case when s.who='pri' then 'bid' else 'pid' end),''))=s.n_c then
        raise exception 'الرقم المدني الجديد مدخل في خانة أخرى من سجل المسجد.' using errcode='23505';
      end if;
      perform private.kh_civil_check(s.o_c,s.n_c,s.n_n,new.dept,new.id,t);
      update khatibs set data = data || jsonb_build_object('pid', s.n_c) where id <> new.id and dept = new.dept and btrim(data->>'pid') = s.o_c and private.kh_civil_exact(data->>'pri', s.n_n);
      update khatibs set data = data || jsonb_build_object('bid', s.n_c) where id <> new.id and dept = new.dept and btrim(data->>'bid') = s.o_c and private.kh_civil_exact(data->>'bak', s.n_n);
      update sermons set pid = s.n_c where dept = new.dept and btrim(pid) = s.o_c and coalesce(src,'') not in ('auto','swap','temp') and private.kh_civil_exact(name, s.n_n) and public.reward_month_locked(to_char(fri, 'YYYY-MM'), dept) is false;
      update khatib_bank set cid = s.n_c where btrim(cid) = s.o_c and dept = new.dept and private.kh_civil_exact(name, s.n_n);
      if exists(select 1 from public.portal_accounts a where btrim(a.civil)=s.o_c and a.role is distinct from 'شيخ') then
        perform set_config('jaliyat.kh_civil_link_review','yes',true);
      end if;
      update portal_accounts set civil = s.n_c where btrim(civil) = s.o_c and dept = new.dept and role='شيخ' and private.kh_civil_exact(name, s.n_n);
      update khatib_reserve set cid = s.n_c where btrim(cid) = s.o_c and dept = new.dept and private.kh_civil_exact(name, s.n_n);
      update khatib_swaps set sub_cid = s.n_c where btrim(sub_cid) = s.o_c and dept = new.dept and fri >= t and private.kh_civil_exact(sub_name, s.n_n);
      update khatib_temp set cid = s.n_c where btrim(cid) = s.o_c and dept = new.dept and d_to >= t and private.kh_civil_exact(name, s.n_n);
    end if;
    /* الشخص نفسه: اسمه وهاتفه في كل مكان. اسم مختلف تمامًا بالرقم المدني القديم التباس فلا يُنقل */
    if s.n_c ~ ok and same then
      update khatibs set data = data || jsonb_build_object('pri', s.n_n, 'pph', s.n_p) where id <> new.id and dept = new.dept and btrim(data->>'pid') = s.n_c and (keep or private.kh_like(data->>'pri', s.n_n));
      update khatibs set data = data || jsonb_build_object('bak', s.n_n, 'bph', s.n_p) where id <> new.id and dept = new.dept and btrim(data->>'bid') = s.n_c and (keep or private.kh_like(data->>'bak', s.n_n));
      update portal_accounts set name = left(s.n_n, 80), phone = coalesce(nullif(s.n_p, ''), phone) where civil = s.n_c and dept = new.dept and role='شيخ' and private.kh_civil_exact(name, s.o_n) and (name is distinct from s.n_n or phone is distinct from s.n_p);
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
-- Save authorized edits on the source row and bank changes in the same transaction.
create or replace function public.kh_staff_save(p_id text,p_data jsonb,p_bank jsonb,p_rev timestamptz default null)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public
as $fn$
declare
  d text := public.cur_dept_strict();
  k public.khatibs%rowtype;
  fields constant text[] := array['n','mosque','area','gov','comm','label','note','pri','pph','pid','bak','bph','bid'];
  patch jsonb;
  next_data jsonb;
  c1 text;
  c2 text;
  b jsonb;
  cid text;
  nm text;
  prev_bank_cid text;
  bank_rows jsonb := '[]'::jsonb;
begin
  if auth.uid() is null or d is distinct from 'com_m'
     or not coalesce(public.dept_ok(d),false)
     or coalesce(public.my_role(),'') not in ('admin','editor')
     or not coalesce(public.perm_area_can('khatibs',case when p_id is null then 'add' else 'edit' end),false)
  then raise exception 'لا تملك صلاحية حفظ بيانات الخطيب.' using errcode='42501'; end if;

  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>30000
     or jsonb_typeof(p_bank) is distinct from 'array' or octet_length(p_bank::text)>4000
     or (p_id is not null and (p_id='' or length(p_id)>100))
  then raise exception 'بيانات الحفظ غير صالحة.' using errcode='22023'; end if;
  if jsonb_array_length(p_bank)>2
  then raise exception 'بيانات الحفظ غير صالحة.' using errcode='22023'; end if;
  if jsonb_array_length(p_bank)>0 and not coalesce(public.has_perm('iban_edit'),false)
  then raise exception 'لا تملك صلاحية تعديل الحساب البنكي.' using errcode='42501'; end if;

  select coalesce(jsonb_object_agg(e.key,e.value),'{}'::jsonb) into patch
    from jsonb_each(p_data) e where e.key=any(fields);
  if exists(select 1 from jsonb_each(patch) e where e.key<>'n' and jsonb_typeof(e.value)<>'string')
  then raise exception 'بيانات الخطيب غير صالحة.' using errcode='22023'; end if;
  if p_id is not null then
    select * into k from public.khatibs where id=p_id and dept=d for update;
    if not found then raise exception 'سجل الخطيب غير متاح.' using errcode='P0002'; end if;
    if p_rev is null or k.updated_at is distinct from p_rev
    then raise exception 'تغيّر سجل الخطيب. أعد فتحه.' using errcode='40001'; end if;
  end if;
  next_data := coalesce(k.data,'{}'::jsonb) || patch;
  if p_id is not null then
    next_data := (next_data - 'n') || case when k.data ? 'n' then jsonb_build_object('n',k.data->'n') else '{}'::jsonb end;
  end if;
  c1 := btrim(coalesce(next_data->>'pid',''));
  c2 := btrim(coalesce(next_data->>'bid',''));
  if btrim(coalesce(next_data->>'mosque',''))='' or btrim(coalesce(next_data->>'pri',''))=''
     or (c1<>'' and c1 !~ '^[0-9]{12}$') or (c2<>'' and c2 !~ '^[0-9]{12}$')
     or (c2<>'' and btrim(coalesce(next_data->>'bak',''))='')
  then raise exception 'راجع الاسم والمسجد والرقم المدني.' using errcode='22023'; end if;
  if c1<>'' and c1=c2
  then raise exception 'لا تستخدم الرقم المدني نفسه للخطيبين.' using errcode='23505'; end if;

  for b in select * from jsonb_array_elements(p_bank) loop
    if jsonb_typeof(b) is distinct from 'object' or jsonb_typeof(b->'iban') is distinct from 'string'
       or nullif(btrim(b->>'iban'),'') is null
    then raise exception 'بيانات الحساب البنكي غير صالحة.' using errcode='22023'; end if;
    cid := coalesce(b->>'cid','');
    if cid='' or (cid<>c1 and cid<>c2) or cid=prev_bank_cid
    then raise exception 'بيانات الحساب البنكي غير صالحة.' using errcode='22023'; end if;
    prev_bank_cid := cid;
    nm := case when cid=c1 then next_data->>'pri' else next_data->>'bak' end;
    bank_rows := bank_rows || jsonb_build_array(jsonb_build_object('cid',cid,'name',nm,'iban',b->>'iban','bank',b->>'bank'));
  end loop;

  perform set_config('jaliyat.kh_civil_link_review','no',true);
  if p_id is null then
    insert into public.khatibs(data,dept) values(next_data,d) returning * into k;
  elsif k.data is distinct from next_data then
    update public.khatibs set data=next_data where id=p_id and dept=d and updated_at=p_rev returning * into k;
    if not found then raise exception 'تغيّر سجل الخطيب. أعد فتحه.' using errcode='40001'; end if;
  end if;
  if jsonb_array_length(bank_rows)>0 then
    if coalesce(public.bank_upsert(bank_rows),0)<>jsonb_array_length(bank_rows) then
      raise exception 'تعذّر ربط البيانات البنكية بالسجل.' using errcode='42501';
    end if;
  end if;

  return jsonb_build_object('id',k.id,'data',k.data,'dept',k.dept,'updated_at',k.updated_at,'updated_by',k.updated_by,
    'link_review',current_setting('jaliyat.kh_civil_link_review',true)='yes');
end
$fn$;
revoke all on function public.kh_staff_save(text,jsonb,jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.kh_staff_save(text,jsonb,jsonb,timestamptz) to authenticated;
commit;
