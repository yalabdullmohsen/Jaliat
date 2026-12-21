// مقارنة أسرار بزمن ثابت: تجزئة SHA-256 للطرفين ثم XOR على كل البايتات، فلا يكشف الزمن طول السر ولا موضع الاختلاف.
export async function safeEq(a: string | null | undefined, b: string | null | undefined): Promise<boolean> {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) return false;
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(a)), crypto.subtle.digest("SHA-256", enc.encode(b))]);
  const p = new Uint8Array(x), q = new Uint8Array(y); let d = 0;
  for (let i = 0; i < p.length; i++) d |= p[i] ^ q[i];
  return d === 0;
}
