-- v412 (18/12/2026): ترجمة الخطب عادت بـGemini المجاني. إرسال 6 تسجيلات معًا أوقع الحد المجاني والمهلات.
-- الآن: تسجيلان في كل دورة، الأقدم أولًا، و12 محاولة قبل «تعذّرت»، ولا يُعاد تسجيل نبض خلال 5 دقائق.
-- التراجع: limit 5 بلا ترتيب، والحد 6.
create or replace function public.sermon_watch() returns void language plpgsql security definer set search_path to 'public','net' as $function$
declare r record;
begin
  for r in select id, tries from sermon_recs where status in ('new','working') and comm <> '__test__' and coalesce(touched_at, created_at) < now() - interval '5 minutes'
           order by created_at limit 2 loop
    if r.tries >= 12 then
      update sermon_recs set status = 'error', err = coalesce(err, 'تعذّرت الترجمة بعد عدة محاولات، اضغطوا «إعادة الترجمة»'), seg = 0 where id = r.id;
    else
      update sermon_recs set tries = tries + 1, touched_at = now() where id = r.id;
      perform sermon_call(jsonb_build_object('id', r.id));
    end if;
  end loop;
end $function$;
revoke all on function public.sermon_watch() from public, anon, authenticated;
