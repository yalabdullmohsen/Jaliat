// موقوفة بقرار أمني (10/12/2026): لا إرسال لأي خدمة ذكاء خارجية. الكود السابق: index.legacy.ts (للتراجع بقرار المالك فقط).
const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json; charset=utf-8" };
Deno.serve((req: Request) => req.method === "OPTIONS" ? new Response("ok", { headers: H }) : new Response(JSON.stringify({ error: "القراءة الآلية للمستندات موقوفة بقرار أمني؛ أدخل البيانات يدويًا", disabled: true }), { status: 410, headers: H }));
