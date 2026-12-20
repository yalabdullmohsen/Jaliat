-- المنسق أو نائبه يغيّر وصف طلبه أو يسحبه قبل استلامه. لا حذف للسجل، ولا تعديل للحجوزات أو الأطراف أو المرفقات.
begin;
create or replace function public.portal_request_unstarted(d jsonb, s text)
returns boolean language sql immutable set search_path to pg_catalog as $f$
 select s is not distinct from 'جديد' and not exists (
   select 1 from jsonb_each(coalesce(d,'{}'::jsonb)) e(k,v)
   where k in ('ack','owner','done','reply','doc','out','decision','decided','cancel','permit','permits','assigned')
     and v not in ('null'::jsonb,'false'::jsonb,'""'::jsonb,'{}'::jsonb,'[]'::jsonb)
 );
$f$;

create or replace function public.portal_me_request_draft(p_s text, p_no bigint)
returns jsonb language plpgsql security definer set search_path to pg_catalog, public as $f$
declare a public.portal_accounts; r public.requests; l jsonb := '[]';
begin
 a := public.pa_acc(p_s);
 if a.id is null or coalesce(a.role,'') not in ('منسق','نائب') then return jsonb_build_object('ok',false); end if;
 select q.* into r from public.requests q
 where q.no=p_no and q.dept=a.dept and q.data->>'src'='portal'
 and q.data->>'comm'=a.comm and q.data#>>'{by,id}'=a.id::text;
 if not found or not public.portal_request_unstarted(r.data,r.status) then return jsonb_build_object('ok',false); end if;
 if r.data->>'kind' in ('جديد','نشاط غير مسجل','تجديد') and jsonb_typeof(r.data->'acts')='array' then
   select coalesce(jsonb_agg(jsonb_build_object('title',coalesce(v->>'title',''),'summary',coalesce(v->>'summary','')) order by n),'[]')
   into l from jsonb_array_elements(r.data->'acts') with ordinality e(v,n);
 end if;
 return jsonb_build_object('ok',true,'rev',r.updated_at,'notes',coalesce(r.data->>'notes',''),'acts',l,
   'notes_required',r.data->>'kind'='استفسار');
end $f$;

create or replace function public.portal_me_request_update(p_s text, p_no bigint, p_rev timestamptz, p jsonb)
returns jsonb language plpgsql security definer set search_path to pg_catalog, public as $f$
declare a public.portal_accounts; r public.requests; d jsonb; i int; item jsonb; old_item jsonb; k text; txt text;
 msg constant text := 'تعذّر حفظ التعديلات';
begin
 a := public.pa_acc(p_s);
 if a.id is null or coalesce(a.role,'') not in ('منسق','نائب') then return jsonb_build_object('ok',false,'msg','انتهت الجلسة'); end if;
 if p is null or jsonb_typeof(p) <> 'object' or pg_column_size(p) > 262144 then return jsonb_build_object('ok',false,'msg',msg); end if;
 if p - 'notes' - 'acts' <> '{}' or not p ? 'notes' or jsonb_typeof(p->'notes') <> 'string' or length(p->>'notes') > 3000 then
   return jsonb_build_object('ok',false,'msg',msg);
 end if;
 select q.* into r from public.requests q
 where q.no=p_no and q.dept=a.dept and q.data->>'src'='portal'
 and q.data->>'comm'=a.comm and q.data#>>'{by,id}'=a.id::text for update;
 if not found or not public.portal_request_unstarted(r.data,r.status) then return jsonb_build_object('ok',false,'msg','لم يعد الطلب قابلًا للتعديل أو الإلغاء'); end if;
 if p_rev is null or r.updated_at is distinct from p_rev then return jsonb_build_object('ok',false,'msg','تغيّر الطلب. افتحه من جديد.'); end if;
 d := r.data;
 txt := btrim(p->>'notes', E' \t\r\n');
 if d->>'kind'='استفسار' then
   if txt='' then return jsonb_build_object('ok',false,'msg','اكتب رسالتك'); end if;
   d := jsonb_set(d,'{subj}',to_jsonb(left(txt,80)),true);
 end if;
 d := jsonb_set(d,'{notes}',to_jsonb(txt),true);
 if p ? 'acts' then
   if coalesce(d->>'kind','') not in ('جديد','نشاط غير مسجل','تجديد') or jsonb_typeof(d->'acts') is distinct from 'array'
      or jsonb_typeof(p->'acts') is distinct from 'array' then return jsonb_build_object('ok',false,'msg',msg); end if;
   if jsonb_array_length(p->'acts') <> jsonb_array_length(d->'acts') then return jsonb_build_object('ok',false,'msg',msg); end if;
   for i in 0..jsonb_array_length(p->'acts')-1 loop
     item := p->'acts'->i; old_item := d->'acts'->i;
     if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(old_item) is distinct from 'object' or item - 'title' - 'summary' <> '{}' then
       return jsonb_build_object('ok',false,'msg',msg);
     end if;
     foreach k in array array['title','summary'] loop
       if item ? k then
         txt := btrim(item->>k, E' \t\r\n');
         if jsonb_typeof(item->k) is distinct from 'string' or length(txt) > (case k when 'title' then 200 else 4000 end)
            or (txt='' and coalesce(old_item->>k,'')<>'') then return jsonb_build_object('ok',false,'msg',msg); end if;
         if txt is distinct from coalesce(old_item->>k,'') then d := jsonb_set(d,array['acts',i::text,k],to_jsonb(txt),true); end if;
       end if;
     end loop;
   end loop;
 end if;
 if d is distinct from r.data then
   update public.requests set data=d||jsonb_build_object('portal_edit_at',clock_timestamp()),updated_at=clock_timestamp()
   where id=r.id and dept=r.dept;
 end if;
 return jsonb_build_object('ok',true);
end $f$;

create or replace function public.portal_me_request_cancel(p_s text, p_no bigint, p_reason text default null)
returns jsonb language plpgsql security definer set search_path to pg_catalog, public as $f$
declare a public.portal_accounts; r public.requests; reason text := btrim(coalesce(p_reason,''), E' \t\r\n');
begin
 a := public.pa_acc(p_s);
 if a.id is null or coalesce(a.role,'') not in ('منسق','نائب') then return jsonb_build_object('ok',false,'msg','انتهت الجلسة'); end if;
 if length(reason)>500 then return jsonb_build_object('ok',false,'msg','تعذّر إلغاء الطلب'); end if;
 select q.* into r from public.requests q
 where q.no=p_no and q.dept=a.dept and q.data->>'src'='portal'
 and q.data->>'comm'=a.comm and q.data#>>'{by,id}'=a.id::text for update;
 if not found or not public.portal_request_unstarted(r.data,r.status) then return jsonb_build_object('ok',false,'msg','لم يعد الطلب قابلًا للتعديل أو الإلغاء'); end if;
 -- hall_req_sync يلغي الحجز المعلق المطابق في القسم نفسه؛ لا يمس الحجز المعتمد.
 update public.requests set status='ملغى',updated_at=clock_timestamp(),
 data=r.data||jsonb_build_object('cancel',jsonb_build_object('at',clock_timestamp(),'by',a.name,'role',a.role,'reason',reason))
 where id=r.id and dept=r.dept;
 perform public.notify_team('coord_report','ألغى المنسق طلبًا','ط-'||p_no::text,'#inbox',null);
 return jsonb_build_object('ok',true);
end $f$;

revoke all on function public.portal_request_unstarted(jsonb,text) from public, anon, authenticated;
revoke all on function public.portal_me_request_draft(text,bigint), public.portal_me_request_update(text,bigint,timestamptz,jsonb), public.portal_me_request_cancel(text,bigint,text) from public, anon, authenticated;
alter function public.portal_me_request_draft(text,bigint) owner to jl_portal;
alter function public.portal_me_request_update(text,bigint,timestamptz,jsonb) owner to jl_portal;
alter function public.portal_me_request_cancel(text,bigint,text) owner to jl_portal;
grant execute on function public.portal_request_unstarted(jsonb,text) to jl_portal;
grant execute on function public.portal_me_request_draft(text,bigint), public.portal_me_request_update(text,bigint,timestamptz,jsonb), public.portal_me_request_cancel(text,bigint,text) to anon, authenticated, service_role;
notify pgrst, 'reload schema';
commit;
