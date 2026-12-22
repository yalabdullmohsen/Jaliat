-- تراجع finance_gaps_from_2027
select private.fn_patch('public.finance_gaps()'::regprocedure, $a$where m.ym >= '2027-01' and dept_ok(cur_dept())$a$, $a$where dept_ok(cur_dept())$a$);
select private.fn_patch('public.health_check()'::regprocedure, $a$select 1 from m where m.ym >= '2027-01' and not exists (select 1 from reward_history h where h.month = m.ym)$a$, $a$select 1 from m where not exists (select 1 from reward_history h where h.month = m.ym)$a$);
