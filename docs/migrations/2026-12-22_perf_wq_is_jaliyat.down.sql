create or replace function public.wq_is_jaliyat(p_subj text, p_body text) returns boolean language sql stable set search_path to 'public' as $function$
  select public.wq_is_jaliyat_kw(p_subj, p_body) or public.wq_refs_known(coalesce(p_subj,'')||' '||coalesce(p_body,''))
$function$;
