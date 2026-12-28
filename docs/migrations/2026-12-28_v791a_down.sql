-- تراجع v791a: تعود الرؤية كما كانت. عمود aud يبقى بلا أثر (لا حذف أعمدة إلا بقرار)
alter policy dept_jl on public.watheqa_docs using ((dept = (select public.cur_dept())) and ((select public.dept_ok((select public.cur_dept()))) or current_user = 'jl_portal'::name));
drop trigger if exists zz_wq_aud on public.watheqa_docs; drop trigger if exists zz_wq_aud_kids on public.watheqa_docs;
drop function if exists private.wq_aud_set(); drop function if exists private.wq_aud_kids(); drop function if exists private.wq_women(text, text);
