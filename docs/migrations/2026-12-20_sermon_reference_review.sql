-- مرجع خطبة الجمعة ومقارنة بشرية؛ لا نداء للترجمة أو Push أو خدمة خارجية.
begin;
create table private.sermon_ref_version (
 id uuid primary key default gen_random_uuid(), dept text not null, fri date not null,
 title text not null, body text not null, mime text, file_data bytea,
 added_by uuid not null, added_at timestamptz not null default clock_timestamp()
);
create index sermon_ref_version_day on private.sermon_ref_version(dept,fri,added_at desc);
create table private.sermon_ref_review (
 id uuid primary key default gen_random_uuid(), rec_id uuid not null,
 ref_id uuid not null references private.sermon_ref_version(id), source text not null,
 ref_quote text not null, rec_quote text not null, note text not null,
 reviewer uuid not null, reviewed_at timestamptz not null default clock_timestamp()
);
create index sermon_ref_review_rec on private.sermon_ref_review(rec_id,reviewed_at desc);
alter table private.sermon_ref_version enable row level security;
alter table private.sermon_ref_review enable row level security;
revoke all on private.sermon_ref_version,private.sermon_ref_review from public,anon,authenticated;

create function private.sermon_ref_scope() returns text language sql stable set search_path to 'pg_catalog','public' as $$
 select d from (select public.cur_dept_strict() d) x
 where auth.uid() is not null and public.my_role() is not null and d = 'com_m' and public.dept_ok(d)
$$;
revoke execute on function private.sermon_ref_scope() from public,anon,authenticated;

create function public.sermon_ref_get(p_fri date,p_rec uuid default null) returns jsonb
language plpgsql stable security definer set search_path to 'pg_catalog','public' as $$
declare d text:=private.sermon_ref_scope(); t private.sermon_ref_version; c public.sermon_recs; q private.sermon_ref_review; prev private.sermon_ref_version;
begin
 if d is null then raise exception 'غير مصرح' using errcode='42501'; end if;
 if p_rec is not null then
   select * into c from public.sermon_recs r where r.id=p_rec and r.dept=d and r.fri=p_fri and r.kind='sermon' and not coalesce(r.proof ? 'withdrawn',false);
   if c.id is null then raise exception 'التسجيل غير متاح' using errcode='42501'; end if;
   select * into q from private.sermon_ref_review z where z.rec_id=p_rec order by z.reviewed_at desc,z.id desc limit 1;
   if q.id is not null then select * into prev from private.sermon_ref_version v where v.id=q.ref_id and v.dept=d and v.fri=p_fri;
      if prev.id is null then q:=null; end if;
   end if;
 end if;
 select * into t from private.sermon_ref_version v where v.dept=d and v.fri=p_fri order by v.added_at desc,v.id desc limit 1;
 return jsonb_build_object('dept',d,'can_write',coalesce(private.injaz_can_officially_approve(d),false),
   'can_review',coalesce(public.my_role() in ('admin','editor') or private.injaz_can_officially_approve(d),false),
   'ref',case when t.id is not null then jsonb_build_object('id',t.id,'title',t.title,'body',t.body,'mime',t.mime,'added_at',t.added_at) end,
   'transcript',c.transcript,'translation',c.translation,
   'review',case when q.id is not null then jsonb_build_object('id',q.id,'title',prev.title,'ref_id',q.ref_id,'source',q.source,'ref_quote',q.ref_quote,'rec_quote',q.rec_quote,'note',q.note,'at',q.reviewed_at) end);
end $$;

create function public.sermon_ref_save(p_fri date,p_title text,p_body text,p_mime text default null,p_file text default null) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog','public' as $$
declare d text:=private.sermon_ref_scope(); b bytea; k uuid;
begin
 if d is null or not coalesce(private.injaz_can_officially_approve(d),false) then raise exception 'لا تملك صلاحية اعتماد المرجع' using errcode='42501'; end if;
 if p_fri is null or extract(isodow from p_fri)<>5 or length(btrim(coalesce(p_title,''))) not between 2 and 200 or length(btrim(coalesce(p_body,''))) not between 15 and 60000 then
   raise exception 'اختر جمعة واكتب العنوان والنص الكامل' using errcode='22023'; end if;
 if p_file is not null then
   if p_mime is distinct from 'application/pdf' or length(p_file)>2800000 or p_file !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'أرفق PDF لا يتجاوز 2 ميغابايت' using errcode='22023'; end if;
   b:=decode(p_file,'base64');
   if octet_length(b)>2097152 or substring(b from 1 for 5)<>convert_to('%PDF-','UTF8') then raise exception 'ملف PDF غير صالح' using errcode='22023'; end if;
 end if;
 insert into private.sermon_ref_version(dept,fri,title,body,mime,file_data,added_by)
 values(d,p_fri,btrim(p_title),btrim(p_body),case when b is not null then 'application/pdf' end,b,auth.uid()) returning id into k;
 return jsonb_build_object('id',k);
end $$;

create function public.sermon_ref_attachment(p_id uuid) returns text language plpgsql stable security definer set search_path to 'pg_catalog','public' as $$
declare d text:=private.sermon_ref_scope(); b bytea;
begin
 if d is null then raise exception 'غير مصرح' using errcode='42501'; end if;
 select v.file_data into b from private.sermon_ref_version v where v.id=p_id and v.dept=d;
 if b is null then raise exception 'المرفق غير متاح' using errcode='42501'; end if;
 return encode(b,'base64');
end $$;

create function public.sermon_ref_review_save(p_rec uuid,p_ref uuid,p_source text,p_ref_quote text,p_rec_quote text,p_note text) returns jsonb
language plpgsql security definer set search_path to 'pg_catalog','public' as $$
declare d text:=private.sermon_ref_scope(); c public.sermon_recs; t private.sermon_ref_version; k uuid;
begin
 if d is null or not (coalesce(public.my_role() in ('admin','editor'),false) or coalesce(private.injaz_can_officially_approve(d),false)) then raise exception 'غير مصرح' using errcode='42501'; end if;
 select * into c from public.sermon_recs r where r.id=p_rec and r.dept=d and r.kind='sermon' and not coalesce(r.proof ? 'withdrawn',false) for share;
 select * into t from private.sermon_ref_version v where v.id=p_ref and v.dept=d and v.fri=c.fri;
 if c.id is null or t.id is null then raise exception 'المرجع والتسجيل غير متطابقين' using errcode='42501'; end if;
 if p_source is null or p_source not in ('transcript','translation') or length(btrim(coalesce(p_ref_quote,''))) not between 8 and 1200
 or length(btrim(coalesce(p_rec_quote,''))) not between 8 and 1200 or length(btrim(coalesce(p_note,''))) not between 5 and 1400
 or strpos(t.body,btrim(p_ref_quote))=0
 or strpos(coalesce(case when p_source='transcript' then c.transcript else c.translation end,''),btrim(p_rec_quote))=0
 then raise exception 'راجع مطابقة الاقتباسين حرفيًا للنصين واكتب ملاحظتك' using errcode='22023'; end if;
 insert into private.sermon_ref_review(rec_id,ref_id,source,ref_quote,rec_quote,note,reviewer)
 values(p_rec,p_ref,p_source,btrim(p_ref_quote),btrim(p_rec_quote),btrim(p_note),auth.uid()) returning id into k;
 return jsonb_build_object('id',k);
end $$;
revoke all on function public.sermon_ref_get(date,uuid), public.sermon_ref_save(date,text,text,text,text),
 public.sermon_ref_attachment(uuid), public.sermon_ref_review_save(uuid,uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.sermon_ref_get(date,uuid), public.sermon_ref_save(date,text,text,text,text),
 public.sermon_ref_attachment(uuid), public.sermon_ref_review_save(uuid,uuid,text,text,text,text) to authenticated;
commit;
