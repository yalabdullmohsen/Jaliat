# يُستدعى في أول كل run.sh: . "$D/../pg.sh" <اسم>. لكل تشغيل مجلده ومنفذه، فلا يمسح تشغيل قاعدة تشغيل آخر (وقع 29/12/2026: مجلد ومنفذ ثابتان، وخمسة منافذ مشتركة بين اختبارات).
set -o pipefail   # بدونه كان فشل psql داخل أنبوب يُعد نجاحًا (اختباران فشلا صامتين حتى 29/12/2026)
find /tmp -maxdepth 1 -name "$1_pg.*" -mmin +120 -exec rm -rf {} + 2>/dev/null || true
W=$(mktemp -d "/tmp/$1_pg.XXXXXX"); chmod 755 "$W"
PORT=$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
