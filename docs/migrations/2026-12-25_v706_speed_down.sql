-- تراجع v706: الكلفة الافتراضية. تعريفا health_summary_full_v0 وcontrol_room_full_v0 السابقان في آخر ترحيل عرّفهما، والنتيجة نفسها في الحالتين
alter function private.name_same(text, text) cost 100;
alter function private.name_close(text, text) cost 100;
