-- استبدال الخطباء تنظيم للجدول لا يثبت الإلقاء. لا تعديل لسجل خطبة أو كشف قائم.
begin;
set local lock_timeout = '3s';

-- استبدال المسار القديم بحاجز مؤقت آمن؛ قد توجد استدعاءات قديمة له في مُشغّل طلبات الاستبدال.
create or replace function public.subst_sermons_sync()
returns integer
language sql
set search_path = pg_catalog
as $$ select 0 $$;

-- أوقف المجدول بدلاً من تركه يستدعي الدالة بلا فائدة.
do $$
declare j bigint;
begin
  for j in select jobid from cron.job where jobname = 'jaliyat-subst-sermons' and command = 'select public.subst_sermons_sync()' loop
    perform cron.alter_job(j, active := false);
  end loop;
end;
$$;

-- متصفح بإصدار قديم قد يحاول ما زال تحويل تكليف مؤقت إلى خطبة. امنع الإضافة الآلية الجديدة فقط.
create or replace function private.sermon_forbid_planned_credit()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if new.src in ('swap', 'temp', 'auto') then
    if tg_op = 'INSERT' then
      raise exception 'التعبئة الآلية متوقفة. سجّل الإلقاء بعد التحقق.';
    end if;
    if old.src is distinct from new.src or old.fri is distinct from new.fri
      or old.kh_id is distinct from new.kh_id or old.name is distinct from new.name
      or old.pid is distinct from new.pid or old.who is distinct from new.who then
      raise exception 'لا يُستبدل الخطيب من الجدول تلقائيًا. سجّل الإلقاء بعد التحقق.';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.sermon_forbid_planned_credit() from public, anon, authenticated;
drop trigger if exists sermon_forbid_planned_credit on public.sermons;
create trigger sermon_forbid_planned_credit before insert or update
on public.sermons for each row execute function private.sermon_forbid_planned_credit();
-- إفادة رابط الخطيب والملء القديم مقترحات حتى يحفظ الموظف الإلقاء.
-- لا تغيير على reward_history أو على سجل خطبة موجود.
do $$
declare
  f text := pg_get_functiondef('public.reward_sheet_compute(text,text)'::regprocedure);
  old_src text := 'from public.sermons s';
  new_src text := $filter$from (select * from public.sermons where coalesce(src, '') not in ('swap', 'temp', 'auto', 'khatib')) s$filter$;
begin
  if strpos(f, new_src) > 0 then return; end if;
  if (length(f) - length(replace(f, old_src, ''))) / length(old_src) <> 6 then
    raise exception 'reward_sheet_compute changed; review source filters before applying';
  end if;
  execute replace(f, old_src, new_src);
end;
$$;
commit;
