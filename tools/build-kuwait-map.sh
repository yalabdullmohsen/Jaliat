#!/usr/bin/env bash
# يبني vendor/kuwait-map/kuwait.topo.json من مصادر مفتوحة منزَّلة مسبقًا (لا يتصل بالشبكة). التفاصيل والمصادر: vendor/kuwait-map/SOURCE.md
# الاستعمال: tools/build-kuwait-map.sh <مجلد geoBoundaries> <مجلد geojson من Natural Earth> <مسار mapshaper> [ملف الناتج]
set -euo pipefail
GB="$1"; NE="$2"; MS="$3"; OUT="${4:-$(cd "$(dirname "$0")/.." && pwd)/vendor/kuwait-map/kuwait.topo.json}"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
BB=45.4,27.6,49.9,31.0
# 1) المحافظات الست (geoBoundaries ADM1، من OpenStreetMap) بمفتاح ISO، والدول المجاورة مقصوصة على النطاق
"$MS" "$GB/ADM1.geojson" -each 'k=shapeISO' -filter-fields k -o "$T/gov.geojson"
"$MS" "$GB/SAU-ADM0.geojson" -clip bbox=$BB -each 'k="SA"' -filter-fields k -o "$T/sa.geojson"
"$MS" "$NE/ne_10m_admin_0_countries.geojson" -filter '["IRQ","IRN"].includes(ADM0_A3)' -clip bbox=$BB -each 'k=ISO_A2' -filter-fields k -o "$T/nb.geojson"
# 2) طبقة يابسة واحدة بطوبولوجيا مشتركة: حدود الكويت الدقيقة تُقدَّم على الجوار، وتُسدّ الفجوات بين المصدرين
"$MS" -i "$T/sa.geojson" "$T/nb.geojson" combine-files -merge-layers -erase "$T/gov.geojson" -o "$T/nb2.geojson"
"$MS" -i "$T/gov.geojson" "$T/nb2.geojson" combine-files -merge-layers -clean gap-fill-area=400km2 -dissolve k \
  -simplify visvalingam weighted interval=20 keep-shapes -clean -filter-islands min-area=0.02km2 -o "$T/land.geojson"
# 3) حدود المناطق الداخلية (geoBoundaries ADM2) خطوطًا فقط، والعمران والطرق الرئيسية (Natural Earth) مقصوصة على يابسة الكويت
"$MS" "$T/land.geojson" -filter 'k.indexOf("KW-")==0' -dissolve -o "$T/kw.geojson"
"$MS" "$GB/ADM2.geojson" -clean -innerlines -clip "$T/kw.geojson" -simplify visvalingam weighted interval=20 -filter-fields -dissolve -o "$T/areas.geojson"
"$MS" "$NE/ne_10m_urban_areas.geojson" -clip bbox=46.4,28.4,48.9,30.2 -clip "$T/kw.geojson" -dissolve -simplify visvalingam weighted interval=60 -filter-fields -o "$T/urban.geojson"
"$MS" "$NE/ne_10m_roads.geojson" -clip bbox=46.4,28.4,48.9,30.2 -clip "$T/kw.geojson" -each 't=(type=="Major Highway"?1:2)' -filter-fields t -dissolve t -o "$T/roads.geojson"
# 4) ملف TopoJSON واحد مضغوط (إحداثيات مكمّمة)
"$MS" -i "$T/land.geojson" "$T/areas.geojson" "$T/urban.geojson" "$T/roads.geojson" combine-files -o "$OUT" format=topojson quantization=200000
ls -l "$OUT"; gzip -9 -c "$OUT" | wc -c
