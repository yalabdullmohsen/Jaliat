-- v727a (برنامج السرعة، يوسف 26/12/2026): لا انتظار مفتوح لجلسات الإدارة والترحيل: الاستعلام يُقطع بعد دقيقتين (قائم)، وانتظار القفل بعد 15 ثانية، والمعاملة المتروكة بعد دقيقة.
alter role postgres set lock_timeout = '15s';
alter role postgres set idle_in_transaction_session_timeout = '60s';
