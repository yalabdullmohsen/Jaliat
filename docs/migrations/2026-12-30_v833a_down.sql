-- تراجع v833a: دالتان جديدتان فقط، ولا بيانات تتغير
drop function if exists public.wq_hall_pending();
drop function if exists public.wq_hall_decide(bigint[], boolean);
