do $$ declare j jsonb; begin
  j := public.act_edit_preview('00000000-0000-0000-0000-000000000001');
  if j->'changes' <> '[{"k":"المحاضر","from":"محاضر أ","to":"محاضر ب"},{"k":"المسجد","from":"مسجد أول","to":"مسجد ثان"},{"k":"الأيام","days":true,"from":"يوميًا","to":"[4]"}]'::jsonb or j->>'done_at' is null then raise exception 'المعتمد: %', j; end if;
  j := public.act_edit_preview('00000000-0000-0000-0000-000000000002'); if j ? 'done_at' or j->'changes' <> '[]' then raise exception 'غير المعتمد: %', j; end if;
  j := public.act_edit_preview('00000000-0000-0000-0000-000000000003'); if j ? 'done_at' then raise exception 'بلا سجل: %', j; end if;
  if has_function_privilege('authenticated', 'private.act_edit_done(public.requests)', 'execute') then raise exception 'صلاحية زائدة'; end if;
end $$;
