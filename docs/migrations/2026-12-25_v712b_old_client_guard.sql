-- v712b: يُطبَّق بالتزامن مع نشر الواجهة 713 لا بعده (شرط المالك 25/12/2026). يمنع الأجهزة ذات النسخة القديمة من كتابة السجل كله فوق تعديلات زملائها.
-- ref_save وrow_save يرفعان علامة داخل المعاملة نفسها، والدوال ذات صلاحية المالك لا تمر من هنا.
create or replace function private.safe_save_guard() returns trigger language plpgsql set search_path to 'pg_catalog' as $$
begin
  if current_user = 'authenticated' and new.data is distinct from old.data and coalesce(current_setting('enjaz.safe_save', true), '') <> '1' then
    raise exception 'هذه الصفحة بنسخة قديمة. حدّثها ثم احفظ، حتى لا يضيع تعديل زميلك' using errcode = '23503', hint = 'enjaz_old_client'; end if;
  return new;
end $$;
revoke all on function private.safe_save_guard() from public, anon;
do $m$ declare t text; begin
  foreach t in array array['refs', 'acts', 'khatibs', 'notes'] loop
    execute format('drop trigger if exists a00_safe_save on public.%I', t);
    execute format('create trigger a00_safe_save before update on public.%I for each row execute function private.safe_save_guard()', t);
  end loop; end $m$;
