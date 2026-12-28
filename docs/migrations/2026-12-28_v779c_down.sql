-- تراجع v779c
do $do$ declare d text := pg_get_functiondef('public.wqx_rules()'::regprocedure);
begin execute replace(replace(replace(d, 'ليس لدي(نا|ها|هم|ه) (اي )?مانع', 'ليس لدي[^ ]* (اي )?مانع'), '|غير متاح)', '|الحجز [0-9/ ]{0,16}م? ?غير متاح)'), '|بعد التنسيق|بعد استكمال|بعد استيفاء)', '|بعد التنسيق)'); end $do$;
