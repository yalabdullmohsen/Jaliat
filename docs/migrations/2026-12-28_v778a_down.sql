-- تراجع v778a: لا بيانات تُحذف، سطور audit المضافة تبقى
drop trigger if exists zz_deed_audit on public.permits;
drop trigger if exists zz_deed_audit on public.bookings;
drop function if exists private.deed_audit();
drop function if exists public.staff_deeds(date, date);
