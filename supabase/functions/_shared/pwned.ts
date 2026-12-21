// فحص كلمات المرور المسرّبة مجانًا عبر Pwned Passwords (k-anonymity): يُرسل أول 5 خانات من SHA-1 فقط ولا تُرسل الكلمة ولا بصمتها كاملة.
// يفشل مفتوحًا عند تعذّر الاتصال (لا يمنع إنشاء حساب بسبب انقطاع خدمة خارجية) ويرجع null.
export async function pwnedCount(pw: string, f: typeof fetch = fetch): Promise<number | null> {
  try {
    const d = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(pw)));
    const h = [...d].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const r = await f(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`, { headers: { "Add-Padding": "true" }, signal: AbortSignal.timeout(2500) });
    if (!r.ok) return null;
    for (const line of (await r.text()).split(/\r?\n/)) { const [s, c] = line.split(":"); if (s && s.trim() === h.slice(5)) return Number(c) || 0; }
    return 0;
  } catch (_) { return null; }
}
