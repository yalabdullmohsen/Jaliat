-- تراجع v778b: الحارسان كما كانا قبله، وسجل الإنجاز يبقى (اختلافه عنوان فقط)
CREATE OR REPLACE FUNCTION public.permits_nodup() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public', 'pg_temp' AS $function$
begin
  if new.revoked is not true and exists (
    select 1 from public.permits p
    where p.revoked is not true
      and p.data->>'sheikh' = new.data->>'sheikh'
      and split_part(p.data->>'mosque','،',1) = split_part(new.data->>'mosque','،',1)
      and p.data->>'date' = new.data->>'date'
      and p.data->>'time' = new.data->>'time'
  ) then raise exception 'تصريح مطابق تماماً موجود مسبقاً' using errcode='23505'; end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION private.permit_header_guard() RETURNS trigger LANGUAGE plpgsql SET search_path TO 'pg_catalog', 'public' AS $function$
begin
  if coalesce(new.revoked, false) or (tg_op = 'UPDATE' and new.data->>'sheikh' is not distinct from old.data->>'sheikh' and new.data->>'mosque' is not distinct from old.data->>'mosque') then return new; end if;
  if concat_ws(' | ', new.data->>'sheikh', new.data->>'mosque') ~ '(البرنامج|المنطق[ةه]\s*المحافظ|المحافظ[ةه]\s*اليوم|المنطق[ةه]\s*اليوم|اليوم\s*(الوقت|التوقيت|والتاريخ)|اسم الشيخ|الشيخ\s*المسجد)' then
    raise exception 'اسم المحاضر أو المسجد رأس جدول وليس اسمًا، صحّحه قبل الإصدار' using errcode = '22023'; end if;
  return new; end $function$;
