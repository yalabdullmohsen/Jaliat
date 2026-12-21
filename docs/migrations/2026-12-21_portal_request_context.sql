-- Add context only to requests already returned to this coordinator.
-- No new public endpoint or grants; retain the existing function and its ACL.
begin;
select private.fn_patch('public.jlp_portal_me(text)',
$old$(select q.data->'by' from requests q where q.no = (r->>'no')::bigint)$old$,
$new$(select q.data->'by' from requests q where q.no = (r->>'no')::bigint),
      'activity_context', (select coalesce(jsonb_agg(jsonb_build_object(
        'mosque', coalesce(nullif(btrim(x.item->>'mosRaw'), ''),
          (select nullif(btrim(m.item->>'name'), '')
           from public.refs f cross join lateral jsonb_array_elements(
             case when jsonb_typeof(f.data->'list') = 'array' then f.data->'list' else '[]'::jsonb end
           ) m(item)
           where f.id = public.jl_ref('mosques') and m.item->>'id' = x.item->>'mosque' limit 1)),
        'lecturer', coalesce(nullif(btrim(x.item->>'lect'), ''),
          case when q.data->>'kind' = 'استبدال خطيب' then nullif(btrim(x.item->>'sub'), '') end),
        'title', nullif(btrim(x.item->>'title'), '')
      ) order by x.ord), '[]'::jsonb)
      from public.requests q cross join lateral jsonb_array_elements(
        case when jsonb_typeof(q.data->'acts') = 'array' then q.data->'acts' else '[]'::jsonb end
      ) with ordinality x(item, ord)
      where q.no = (r->>'no')::bigint and q.dept = a.dept and q.data->>'comm' = a.comm
        and jsonb_typeof(x.item) = 'object')$new$);
commit;
