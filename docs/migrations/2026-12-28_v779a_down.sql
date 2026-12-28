-- تراجع v779a (المراجعات المحسومة تبقى void، ويعيدها قسم المراجعة عند الحاجة)
do $do$ declare d text := pg_get_functiondef('public.wqx_rules()'::regprocedure);
begin d := replace(replace(d, '|تاريخ الحجز [0-9/ ]{6,16}م? ?متاح)', ')'), '|الحجز [0-9/ ]{0,16}م? ?غير متاح)', ')'); execute d; end $do$;
