-- v362 (طُبّق 15/12/2026): حالة يضعها الموظف على رد التجديد ويراها المنسق.
alter table public.renew_answers add column if not exists staff_state text, add column if not exists staff_at timestamptz;
-- portal_info و portal_me_requests: أُضيف 'staff', ra.staff_state بجانب 'answer', ra.answer (استبدال نصي على تعريف الدالة).
