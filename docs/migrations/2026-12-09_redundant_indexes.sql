-- 9/12/2026: إزالة فهرسين مكررين (مطبّقة ومتحقَّق منها: 0 مفاتيح خارجية بلا فهرس بعدها)
-- كل منهما مغطّى بقيد UNIQUE يبدأ بالعمود نفسه (fri, kh_id).
drop index if exists public.sermons_fri;
drop index if exists public.khatib_swaps_fri;
-- استرجاع:
-- create index sermons_fri on public.sermons using btree (fri);
-- create index khatib_swaps_fri on public.khatib_swaps using btree (fri);
