-- لا يُطبَّق إلا بموافقة صريحة من المالك. لا يفرض شيئًا على حساب قبل أن يربط صاحبه جهازه، ويدخل به، ويحفظ رموز الاستعادة، ويثبت أحدها (private.mfa_ready). ومن لم يفعل يعمل كالمعتاد.
-- الإطفاء الفوري: update public.settings set value='{"on":false}' where key='mfa';
select private.fn_patch('public.my_role()'::regprocedure, 'where id = auth.uid() and active', 'where id = auth.uid() and active and private.mfa_pass()');
select private.fn_patch('public.is_owner()'::regprocedure, 'id = private.owner_id() and active', 'id = private.owner_id() and active and private.mfa_pass()');
select private.fn_patch('public.is_section_head()'::regprocedure, 'auth.uid() = private.com_head_id()', 'auth.uid() = private.com_head_id() and private.mfa_pass()');
select private.fn_patch('public.my_head_dept()'::regprocedure, 'where h.user_id = auth.uid() and h.ended_at is null', 'where h.user_id = auth.uid() and h.ended_at is null and private.mfa_pass()');
select private.fn_patch('private.injaz_assigned_head(text)'::regprocedure, 'auth.uid() is not null and p_dept is not null', 'auth.uid() is not null and private.mfa_pass() and p_dept is not null');
insert into public.settings(key, value) values ('mfa', '{"on":true}') on conflict (key) do update set value = excluded.value;
