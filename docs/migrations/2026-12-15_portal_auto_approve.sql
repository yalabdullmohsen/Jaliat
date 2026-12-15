-- v381 (15/12/2026، تفويض صريح من يوسف: «إذا كل طلب بياناته صحيحة وكاملة وجاهزة وافق تلقائيا»)
-- يُعتمد طلب حساب البوابة تلقائيًا فقط حين تطابق بياناته سجل القسم، وما عداه يبقى معلّقًا للموظف بسببه:
--   شيخ/خطيب: الرقم المدني والهاتف معًا مطابقان للخطيب نفسه في khatibs، والجالية معلومة (اختارها وتوافق لغته في الكشف، أو هي الجالية الوحيدة لزملائه في مسجده وتوافق لغته).
--   منسق/نائب: الاسم والهاتف والجالية مطابقة لقائمة المنسقين، ولا يعارضها كشف الخطباء.
--   لا يُعتمد تلقائيًا أبدًا: جالية جديدة، هاتف غير مسجّل، أو رقم مدني له حساب مفعّل سابق (حماية من استبدال رمزه).
-- التعريف بالإسلام (نساء) بلا بوابة: رابط قديم يحمل sec=daw_w كان يرسل الطلب لقسم لا يراه أحد، فصار لقسم الرجال.
create or replace function public.jl_sec_of(p jsonb) returns text language sql immutable set search_path to 'public' as $f$
  select case when coalesce(p->>'sec', '') = any(public.jl_secs()) and p->>'sec' <> 'daw_w' then p->>'sec' else 'com_m' end $f$;

create or replace function public.portal_auto_decide(p_id uuid) returns text
language plpgsql security definer set search_path to 'public' as $f$
declare g portal_signups; ph text; k record; cm text; cms text[]; rec jsonb; rl text; nm text;
  norm constant text := 'أإآةى'; nto constant text := 'اااهي';
begin
  select * into g from portal_signups where id = p_id and status = 'pending' for update;
  if not found then return 'ليس معلّقًا'; end if;
  ph := right(pa_digits(g.phone), 8);
  if length(coalesce(g.civil, '')) <> 12 or length(ph) < 8 or g.pin_hash is null then return 'بيانات ناقصة'; end if;
  if exists (select 1 from portal_accounts a where a.civil = g.civil and a.active and a.pin_hash is not null and a.created_at < now()) then return 'له حساب مفعّل سابق'; end if;
  if g.kind = 'sheikh' then
    select max(q.nm) nm, max(q.cm) cm, count(distinct q.cm) n into k from (
      select case when x.data->>'pid' = g.civil then x.data->>'pri' else x.data->>'bak' end nm, x.data->>'comm' cm from khatibs x
       where (x.data->>'pid' = g.civil and right(pa_digits(x.data->>'pph'), 8) = ph) or (x.data->>'bid' = g.civil and right(pa_digits(x.data->>'bph'), 8) = ph)) q;
    if coalesce(k.nm, '') = '' or coalesce(k.cm, '') = '' then return 'الرقم المدني والهاتف لا يطابقان كشف الخطباء معًا'; end if;
    if k.n > 1 then return 'أكثر من جالية في كشف الخطباء'; end if;
    cm := nullif(trim(coalesce(g.comm, '')), '');
    if cm is null then
      select array_agg(distinct a.comm) into cms from khatibs x join portal_accounts a on a.active and a.role <> 'القسم' and a.civil <> g.civil and length(a.civil) = 12 and a.civil in (x.data->>'pid', x.data->>'bid')
       where g.civil in (x.data->>'pid', x.data->>'bid');
      if coalesce(array_length(cms, 1), 0) <> 1 then return 'الجالية غير محددة'; end if;
      cm := cms[1];
    end if;
    if not exists (select 1 from coord_links where comm = cm and active) then return 'لا بوابة لهذه الجالية'; end if;
    if cm <> k.cm and position(trim(split_part(cm, ' - ', 1)) in k.cm) = 0 and not (cm ~ 'مالايالم|مليبار|كيرلا' and k.cm ~ 'مالايالم|مليبار|كيرلا') then return 'الجالية لا توافق كشف الخطباء'; end if;
    rl := 'شيخ'; nm := k.nm;
  elsif g.kind = 'coord' then
    cm := g.comm; nm := g.name;
    select x into rec from refs r, jsonb_array_elements(r.data->'list') x where r.id = case when g.dept = 'com_m' then 'coords' else g.dept || ':coords' end
       and x->>'comm' = cm and x->>'name' = g.name and coalesce(x->>'status', '') <> 'سابق' and right(pa_digits(x->>'phone'), 8) = ph limit 1;
    if rec is null or not exists (select 1 from coord_links where comm = cm and active) then return 'لا يطابق قائمة المنسقين'; end if;
    if exists (select 1 from khatibs x, lateral (select case when x.data->>'pid' = g.civil then x.data->>'pri' else x.data->>'bak' end n) y
                where g.civil in (x.data->>'pid', x.data->>'bid') and translate(split_part(trim(y.n), ' ', 1), norm, nto) <> translate(split_part(trim(g.name), ' ', 1), norm, nto)) then return 'الرقم المدني مسجّل باسم آخر'; end if;
    rl := case when coalesce(rec->>'role', '') like 'نائب%' then 'نائب' else 'منسق' end;
  else return 'يحتاج قرار الموظف'; end if;

  insert into portal_accounts(comm, civil, name, phone, role, pin_hash, email, dept) values (cm, g.civil, left(nm, 80), g.phone, rl, g.pin_hash, g.email, case when g.kind = 'sheikh' then 'com_m' else g.dept end)
    on conflict (civil, comm) do update set active = true, phone = excluded.phone, pin_hash = excluded.pin_hash, fails = 0;
  update portal_signups set status = 'approved', comm = cm, dept = case when g.kind = 'sheikh' then 'com_m' else dept end, decided_at = now(),
    notes = left(concat_ws(' · ', nullif(notes, ''), 'اعتُمد تلقائيًا: البيانات مطابقة لسجل القسم'), 300) where id = g.id;
  return 'ok';
end $f$;
revoke all on function public.portal_auto_decide(uuid) from public, anon, authenticated;

-- بعد إرسال أي طلب: قرار فوري، ويُبلَّغ المتقدم هل فُتح حسابه (pending=false فيدخل مباشرة)
create or replace function public.portal_auto_after(p_civil text, r jsonb) returns jsonb
language plpgsql security definer set search_path to 'public' as $f$
declare c text := pa_digits(p_civil); s record; n int := 0; nm text;
begin
  if not coalesce((r->>'ok')::boolean, false) or length(c) <> 12 then return r; end if;
  for s in select id, name from portal_signups where civil = c and status = 'pending' loop
    begin if portal_auto_decide(s.id) = 'ok' then n := n + 1; nm := s.name; end if;
    exception when others then raise warning 'portal_auto_decide: %', sqlstate; end;
  end loop;
  if n = 0 then return r; end if;
  perform notify_team('portal_signup', 'فُتح حساب في بوابة إنجاز تلقائيًا', nm || '، بياناته مطابقة لسجل القسم', '#portal', null);
  return r || jsonb_build_object('pending', exists (select 1 from portal_signups where civil = c and status = 'pending'));
end $f$;
revoke all on function public.portal_auto_after(text, jsonb) from public, anon, authenticated;

create or replace function public.portal_coord_signup(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin perform set_config('app.dept', public.jl_sec_of(p), true); return public.portal_auto_after(p->>'civil', public.jlp_portal_coord_signup(p)); end $f$;

create or replace function public.portal_self_signup(p jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
begin
  if public.jl_sec_of(p) <> 'com_m' and coalesce(p->>'kind', '') = 'sheikh' then return jsonb_build_object('ok', false); end if;
  perform set_config('app.dept', public.jl_sec_of(p), true);
  if coalesce(p->>'kind', '') = 'sheikh' then return public.portal_auto_after(p->>'civil', public.jlp_portal_self_signup(p)); end if;
  return public.jlp_portal_self_signup(p);   -- طلبات المنسق تُقرَّر مرة واحدة في portal_coord_signup
end $f$;

-- مراجعة كل ساعة: طلب كان ناقص الجالية قد يكتمل بعد فتح حساب منسقه أو تصحيح سجله
create or replace function public.portal_auto_sweep() returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare s record; t text; o jsonb := '[]';
begin
  for s in select id, name from portal_signups where status = 'pending' order by created_at loop
    begin t := portal_auto_decide(s.id); exception when others then t := 'خطأ ' || sqlstate; end;
    o := o || jsonb_build_object('name', s.name, 'r', t);
  end loop;
  return o; end $f$;
revoke all on function public.portal_auto_sweep() from public, anon, authenticated;
select cron.schedule('jaliyat-portal-auto-approve', '7 * * * *', 'select public.portal_auto_sweep()');
-- التراجع: select cron.unschedule('jaliyat-portal-auto-approve'); وأعد portal_coord_signup وportal_self_signup بلا portal_auto_after.
-- portal_auto_malayalam_synonym: مالايالم والمليبارية والكيرلاوية لغة واحدة في المطابقة.
