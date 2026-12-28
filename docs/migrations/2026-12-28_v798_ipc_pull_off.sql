-- أمر يوسف 28/12/2026 (8:23 م): إيقاف التحديث التلقائي لطلبات «علمني الإسلام»؛ يحدّثها بنفسه من زر «تحديث الآن» في صفحة سهل (سكربت v15).
-- إيقاف لا حذف. الإعادة: active := true. نُفّذ على القاعدة مباشرة في وقته.
select cron.alter_job((select jobid from cron.job where jobname = 'ipc-pull'), active := false);
