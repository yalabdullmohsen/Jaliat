-- Disable the feature without deleting uploaded copies or evidence. Restore the prior UI first.
begin;
revoke execute on function public.sermon_ref_get(date,uuid) from authenticated;
revoke execute on function public.sermon_ref_save(date,text,text,text,text) from authenticated;
revoke execute on function public.sermon_ref_attachment(uuid) from authenticated;
revoke execute on function public.sermon_ref_review_save(uuid,uuid,text,text,text,text) from authenticated;
commit;
