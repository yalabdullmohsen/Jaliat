// هويات الأجهزة التي يُجرَّب عليها الفتح (boot-hang) ويُقاس بها الإقلاع (tools/perf/cold.js)
const V = " AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1", C = " AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0";
module.exports = { iphone:"Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)" + V, ipad:"Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X)" + V,
  android:"Mozilla/5.0 (Linux; Android 15)" + C + " Mobile Safari/537.36", mac:"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Safari/605.1.15", windows:"Mozilla/5.0 (Windows NT 10.0; Win64; x64)" + C + " Safari/537.36" };
