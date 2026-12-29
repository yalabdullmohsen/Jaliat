-- الدوال كما هي حيّة (29/12/2026)
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION private.name_key(t text)
 RETURNS text[]
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select coalesce(array_remove(regexp_split_to_array(btrim(translate(coalesce(public.norm_ar(t), ''), 'فڤ', 'وو')), '\s+'), ''), '{}') $function$
;
CREATE OR REPLACE FUNCTION public.pa_blocked(p_phone text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  with c as (select x->>'status' st from public.refs r, jsonb_array_elements(r.data->'list') x where r.id ~ '(^|:)coords$' and length(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 8)) = 8
              and right(regexp_replace(coalesce(x->>'phone', ''), '\D', '', 'g'), 8) = right(regexp_replace(p_phone, '\D', '', 'g'), 8))
  select coalesce(bool_or(st = 'موقوف') and not bool_or(coalesce(st, '') not in ('موقوف', 'سابق')), false) from c $function$
;
CREATE OR REPLACE FUNCTION public.pa_digits(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$ select regexp_replace(translate(coalesce(t,''), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '\D', '', 'g') $function$
;
CREATE OR REPLACE FUNCTION public.pa_iban_ok(t text)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare i text := upper(regexp_replace(coalesce(t, ''), '\s', '', 'g')); r text; m int := 0; ch text;
begin
  if i !~ '^KW[0-9]{2}[A-Z]{4}[A-Z0-9]{22}$' then return false; end if;
  r := substr(i, 5) || substr(i, 1, 4);
  foreach ch in array regexp_split_to_array(r, '') loop
    if ch ~ '[A-Z]' then m := (m * 100 + ascii(ch) - 55) % 97; else m := (m * 10 + ch::int) % 97; end if;
  end loop;
  return m = 1;
end $function$
;
CREATE OR REPLACE FUNCTION public.pa_person_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare nm boolean; ph boolean; cv boolean; L jsonb; o8 text; cms text[];
begin
  if tg_op = 'INSERT' then
    if coalesce(new.civil, '') <> '' and coalesce(new.phone, '') <> '' then
      update khatibs set data = data || jsonb_build_object('pph', new.phone) where data->>'pid' = new.civil and coalesce(data->>'pph', '') = '';
      update khatibs set data = data || jsonb_build_object('bph', new.phone) where data->>'bid' = new.civil and coalesce(data->>'bph', '') = '';
    end if;
    return null;
  end if;
  nm := new.name is distinct from old.name; ph := new.phone is distinct from old.phone; cv := new.civil is distinct from old.civil;
  if pg_trigger_depth() > 1 or not (nm or ph or cv) or coalesce(old.civil, '') = '' then return null; end if;
  update portal_accounts set name = case when nm then new.name else name end, phone = case when ph then new.phone else phone end, civil = new.civil
    where civil = old.civil and id <> new.id;
  update khatibs set data = data || jsonb_strip_nulls(jsonb_build_object('pid', new.civil, 'pri', case when nm then new.name end, 'pph', case when ph then new.phone end)) where data->>'pid' = old.civil;
  update khatibs set data = data || jsonb_strip_nulls(jsonb_build_object('bid', new.civil, 'bak', case when nm then new.name end, 'bph', case when ph then new.phone end)) where data->>'bid' = old.civil;
  if cv or nm then
    if cv and exists (select 1 from khatib_bank where cid = new.civil) and exists (select 1 from khatib_bank where cid = old.civil) then
      raise exception 'الرقم المدني الجديد له سجل آيبان آخر، راجع سجل الآيبان'; end if;
    update khatib_bank set cid = new.civil, name = case when nm then new.name else name end, updated_at = now(), updated_by = auth.uid() where cid = old.civil;
  end if;
  if nm or ph then
    o8 := right(pa_digits(old.phone), 8);
    select coalesce(array_agg(distinct comm), '{}') into cms from portal_accounts where civil = new.civil;
    select data->'list' into L from refs where id = public.jl_ref('coords');
    if L is not null and o8 <> '' and exists (select 1 from jsonb_array_elements(L) x where x->>'comm' = any(cms) and right(pa_digits(x->>'phone'), 8) = o8) then
      select jsonb_agg(case when x->>'comm' = any(cms) and right(pa_digits(x->>'phone'), 8) = o8
        then x || jsonb_strip_nulls(jsonb_build_object('name', case when nm then new.name end, 'phone', case when ph then new.phone end)) else x end order by i)
        into L from jsonb_array_elements(L) with ordinality t(x, i);
      update refs set data = jsonb_set(data, '{list}', L) where id = public.jl_ref('coords');
    end if;
  end if;
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION public.pa_profile_check(n jsonb, p_khatib boolean)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if n ? 'name' and (length(n->>'name') < 5 or length(n->>'name') > 80 or n->>'name' !~ '^[؀-ۿA-Za-z .''-]+$' or n->>'name' ~ '[0-9٠-٩۰-۹]' or n->>'name' !~ '[ء-يA-Za-z]') then return 'اكتب الاسم كاملاً بحروف عربية أو لاتينية'; end if;
  if n ? 'phone' and n->>'phone' !~ '^[24569][0-9]{7}$' then return 'رقم الهاتف الكويتي 8 أرقام'; end if;
  if n ? 'civil' and n->>'civil' !~ '^[0-9]{12}$' then return 'الرقم المدني 12 رقماً'; end if;
  if n ? 'iban' and not p_khatib then return 'الآيبان للخطيب فقط'; end if;
  if n ? 'iban' and not pa_iban_ok(n->>'iban') then return 'الآيبان غير صحيح: KW ثم 28 خانة (30 خانة)'; end if;
  return null;
end $function$
;
create trigger pa_person_sync after insert or update of name, phone, civil on public.portal_accounts for each row execute function pa_person_sync();
