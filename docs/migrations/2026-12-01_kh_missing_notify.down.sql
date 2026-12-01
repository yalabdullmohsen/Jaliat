-- تراجع JL-KHT: إزالة إشعار النقص في جدول خطباء الجاليات (الإشعارات المرسلة سابقًا تبقى كما هي)
begin;
drop trigger if exists t_kh_missing on public.khatibs;
drop function if exists public.kh_missing_notify();
drop function if exists public.kh_missing_label(text);
drop function if exists public.kh_missing_keys(jsonb);
commit;
