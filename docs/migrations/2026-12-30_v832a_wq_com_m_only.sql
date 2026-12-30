-- v832a (أمر يوسف 30/12/2026): مزامنة وثيقة لقسم الجاليات رجال وحده. موظف أي قسم آخر لا يطلب مزامنة ولا يلتقطها ولا يقرأ كتبها.
-- لا حذف: الكتب الـ835 كلها لقسم الجاليات أصلًا.
create or replace function private.wq_sync_mine() returns void language plpgsql stable security definer set search_path to 'pg_catalog', 'public'
as $function$ begin
  if not public.dept_ok('com_m') or public.cur_dept() <> 'com_m' then raise exception 'مزامنة وثيقة لقسم الجاليات فقط' using errcode = '42501'; end if; end $function$;
revoke all on function private.wq_sync_mine() from public, anon, authenticated;
select private.fn_patch('public.wq_sync_now()', $a$using errcode = '42501'; end if;
$a$, $b$using errcode = '42501'; end if;
  perform private.wq_sync_mine();
$b$);
select private.fn_patch('public.wq_sync_claim_me(bigint,text)', $a$raise exception 'غير مصرّح' using errcode = '42501'; end if;
$a$, $b$raise exception 'غير مصرّح' using errcode = '42501'; end if;
  perform private.wq_sync_mine();
$b$);
select private.fn_patch('public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$if not (p_dept = any (public.jl_secs())) then$a$, $b$if p_dept is distinct from 'com_m' then$b$);
select private.fn_patch('public.wq_docs_merge(jsonb,text,text,bigint)', $a$if p_dept is null or not (p_dept = any (public.jl_secs())) then$a$, $b$if p_dept is distinct from 'com_m' then$b$);
-- كتب النساء (aud = w، v791a) لا تُقرأ من قسمهن بعد الآن، ومنها «مركز المعاملات». العلامة ومشغّلاتها باقية
alter policy dept_jl on public.watheqa_docs using ((dept = (select public.cur_dept())) and ((select public.dept_ok((select public.cur_dept()))) or current_user = 'jl_portal'::name));
