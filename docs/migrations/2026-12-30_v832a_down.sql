-- تراجع v832a: تعود المزامنة لأقسام jl_secs كلها كما كانت (نص الدوال يعود حرفيًا)
do $do$ declare r record; s text; begin
  for r in select * from (values
    ('public.wq_sync_now()', E'  perform private.wq_sync_mine();\n', ''),
    ('public.wq_sync_claim_me(bigint,text)', E'  perform private.wq_sync_mine();\n', ''),
    ('public.wqx_ingest_raw(jsonb,text,text,uuid,text,timestamptz)', $a$if p_dept is distinct from 'com_m' then$a$, $a$if not (p_dept = any (public.jl_secs())) then$a$),
    ('public.wq_docs_merge(jsonb,text,text,bigint)', $a$if p_dept is distinct from 'com_m' then$a$, $a$if p_dept is null or not (p_dept = any (public.jl_secs())) then$a$)) v(f, a, b) loop
    s := pg_get_functiondef(r.f::regprocedure);
    if strpos(s, r.a) > 0 then execute replace(s, r.a, r.b); elsif r.b = '' or strpos(s, r.b) = 0 then raise notice 'v832a: % بلا تغيير', r.f; end if; end loop; end $do$;
drop function if exists private.wq_sync_mine();
alter policy dept_jl on public.watheqa_docs using (((dept = (select public.cur_dept())) or (aud = 'w' and dept = 'com_m' and (select public.cur_dept()) = 'com_w')) and ((select public.dept_ok((select public.cur_dept()))) or current_user = 'jl_portal'::name));
