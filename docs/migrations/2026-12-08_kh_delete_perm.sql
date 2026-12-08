-- 2026-12-08 طلب يوسف: إبراهيم فرغلي يحذف مساجد وخطباء الجمعة (الصلاحية kh_delete في settings.perms)
create policy "kh_delete perm" on public.khatibs for delete to authenticated using ((select has_perm('kh_delete')));
update settings set value = jsonb_set(value, '{kh_delete}', '["522438db-f174-434e-8397-1fea4316b459"]'::jsonb, true) where key = 'perms';
