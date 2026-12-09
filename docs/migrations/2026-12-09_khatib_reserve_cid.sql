-- 2026-12-09 طلب يوسف: «قاعدة الخطباء»؛ الخطيب «المعتمد بلا مسجد» يُحفظ في khatib_reserve مع رقمه المدني (يربطه بآيبانه ويُختار خطيبًا مؤقتًا)
alter table public.khatib_reserve add column if not exists cid text;
create unique index if not exists khatib_reserve_comm_cid_uq on public.khatib_reserve (dept, comm, cid) where cid is not null and cid <> '';
