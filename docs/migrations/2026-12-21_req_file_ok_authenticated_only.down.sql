-- تراجع SEC-REQFILE-01: يعيد السياسات إلى roles=public ويعيد تنفيذ الدالة لـanon.
alter policy "members upload visit photos" on storage.objects to public;
alter policy "members read request files" on storage.objects to public;
alter policy "editors upload request files" on storage.objects to public;
grant execute on function public.req_file_ok(text, text, boolean) to anon;
