-- تراجع v703: يزيل الاقتراح وتسجيله. ما نُقل بقرار الموظف وسجله في link_changes يبقى
drop trigger if exists t_kh_coord_log on public.khatibs;
drop trigger if exists t_mcp_coord_log on private.mosque_comm_primary;
drop function if exists public.coord_move_decide(text, text, text, boolean);
drop function if exists public.coord_move_list();
drop function if exists private.coord_moves(text);
drop function if exists private.mosque_coord_log();
