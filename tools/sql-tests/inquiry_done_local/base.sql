create role anon; create role authenticated; create schema private; create table pushes(c text,t text,b text); create table permits(id uuid,act_id text); create table acts(id text,data jsonb);
create table requests(id int primary key,no int,status text,data jsonb,updated_at timestamptz);
create function portal_notify(text,text,text) returns void language sql as $$ insert into pushes values($1,$2,$3) $$;
insert into requests values(1,1,'قيد المراجعة','{"src":"portal","kind":"استفسار","comm":"ج","reply":"شكرا"}'),(2,2,'جديد','{"src":"portal","kind":"استفسار","comm":"ج"}'),(3,3,'جديد','{"src":"portal","kind":"حجز قاعة","comm":"ج"}'),(4,4,'جديد','{"src":"portal","kind":"استفسار","comm":"ج"}');
CREATE OR REPLACE FUNCTION public.req_portal_push_trg()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c text := new.data->>'comm'; n text := 'طلب رقم ط-' || new.no; pm int;
begin
  if coalesce(new.data->>'src','') <> 'portal' or c is null then return new; end if;
  if new.status is distinct from old.status then
    select count(*) into pm from permits p join acts a on a.id = p.act_id where (nullif(new.data->>'doc','') is not null and a.data->>'doc' = new.data->>'doc') or coalesce(new.data->'permits' ? p.id::text, false);
    perform portal_notify(c,
      case new.status when 'معتمد' then 'تمت الموافقة على طلبكم' when 'مرفوض' then 'لم يُعتمد طلبكم' when 'بانتظار الموافقة' then 'جارٍ اتخاذ اللازم' else 'تحديث على طلبكم' end,
      case when new.data->>'kind' in ('تعديل', 'إيقاف') and new.status = 'معتمد' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) when new.data->>'kind' = 'استبدال خطيب' and new.status = 'معتمد' then n || ': تم اعتماد استبدال الخطيب للجمع المطلوبة.' when new.data->>'kind' = 'حجز قاعة' and coalesce(new.data->>'reply','') <> '' then n || ': ' || left(new.data->>'reply', 200) else case new.status when 'بانتظار الموافقة' then n || ': اتخذ القسم اللازم ورفع الطلب للموافقة، ويصلكم إشعار عند صدورها.'
        when 'معتمد' then n || ': تمت الموافقة' || case when pm > 0 then '، والتصريح متاح في «التصاريح» بالبوابة.' else '، ويصلكم التصريح فور إصداره.' end
        else n || '، الحالة: ' || new.status end end);
  elsif coalesce(new.data->>'reply','') <> '' and new.data->>'reply' is distinct from old.data->>'reply' then
    perform portal_notify(c, 'ردّ جديد من قسم الجاليات', n || ': ' || left(new.data->>'reply', 120));
  end if;
  return new; end $function$;
create trigger req_portal_push after update on requests for each row execute function req_portal_push_trg();
