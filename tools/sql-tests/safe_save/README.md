# اختبارات القاعدة على نسخة محلية
## رأس السنة بساعة مقدَّمة (`year.py`)

ثبّت `faketime`، ثم شغّل خادم النسخة المحلية بهذه البيئة: `TZ=Asia/Kuwait LD_PRELOAD=…/libfaketimeMT.so.1 FAKETIME_TIMESTAMP_FILE=/tmp/ft FAKETIME_NO_CACHE=1 FAKETIME_DONT_FAKE_MONOTONIC=1`، وفي `/tmp/ft` السطر `@2026-12-31 10:00:00`. الاختبار يقدّم الساعة بنفسه من 31/12 إلى 1/2: طلب، ثم خطبة من البوابة، ثم مراجعة، ثم كشف، ثم اعتماد. يحتاج `v715e`.
