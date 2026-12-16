-- v401: صفحة التحقق تعرض نوع النشاط ولغته كالتصريح الرسمي (مطبّق على القاعدة 16/12/2026)
select private.fn_patch('public.verify_permit(uuid,text)'::regprocedure, $a$'topic', p.data->>'topic',$a$, $b$'topic', p.data->>'topic', 'kind', p.data->>'kind', 'lang', p.data->>'lang',$b$)
where pg_get_functiondef('public.verify_permit(uuid,text)'::regprocedure) not like '%''kind''%';
