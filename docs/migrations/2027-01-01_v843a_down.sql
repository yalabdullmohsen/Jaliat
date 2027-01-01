-- تراجع v843a: الدالتان فقط. الجدول سجل لما أُزيل وما بقي فلا يُحذف
drop function if exists public.rec_dup_due(integer);
drop function if exists public.rec_dup_mark(text, text, boolean);
