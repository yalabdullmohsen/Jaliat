-- تراجع v798: إعادة تشغيل السحب التلقائي لحالات «علمني الإسلام». لا يُنفّذ إلا بأمر يوسف.
select cron.alter_job((select jobid from cron.job where jobname = 'ipc-pull'), active := true);
