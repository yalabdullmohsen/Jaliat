-- تراجع بلا إعادة إرسال الرسائل المحفوظة إذا أُعيد تفعيل الميزة.
begin;
do $f$
begin
  if exists (select 1 from cron.job where jobname = 'jaliyat-substitution-expiry') then
    perform cron.unschedule('jaliyat-substitution-expiry');
  end if;
end
$f$;
drop function if exists public.portal_me_substitution_expiry(text);
drop function if exists private.substitution_expiry_sweep(timestamptz);
drop function if exists private.substitution_expiry_date(text);
-- يُبقى جدول الرسائل وتاريخ التفعيل محميين، للتدقيق ومنع التكرار بعد إعادة التطبيق.
commit;
