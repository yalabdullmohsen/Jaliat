/* ================= v715 (أمر يوسف 25/12/2026): ما كُتب ولم يُحفظ يعود بعد التحديث كاملًا =================
   خزنة لهذه الصفحة وحدها (sessionStorage): كل حقول النموذج المفتوح، ومنها الحساسة التي لا تُحفظ في مسودة الجهاز، فلا يُطلب من الموظف نسخها.
   مشفّرة بمفتاح لا يُستخرج من المتصفح، ولصاحبها وحده، وتزول بالحفظ أو التجاهل أو الخروج أو إغلاق الصفحة أو بعد 30 دقيقة. كلمات المرور ورموز الدخول لا تدخلها. */
const TabVault = (() => {
  const PRE = "tv1:", TTL = 18e5, mine = k => PRE + (S.me?.id || "") + ":" + (S.me ? jlSec() || "" : "") + ":" + k; let key0 = null;
  const vkey = () => key0 ||= new Promise((ok, no) => { const q = indexedDB.open("enjaz-vault", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onerror = () => no(q.error);
    q.onsuccess = async () => { try { const db = q.result, rd = db.transaction("k").objectStore("k").get("k"); rd.onerror = () => no(rd.error); rd.onsuccess = async () => { if (rd.result) return ok(rd.result);
      const k = await crypto.subtle.generateKey({ name:"AES-GCM", length:256 }, false, ["encrypt", "decrypt"]), tx = db.transaction("k", "readwrite"); tx.objectStore("k").put(k, "k"); tx.oncomplete = () => ok(k); tx.onerror = () => no(tx.error); }; } catch (e) { no(e); } }; }).catch(() => (key0 = null));
  const b64 = u => btoa(String.fromCharCode(...u)), un64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const vaultAll = () => Object.keys(sessionStorage).filter(k => k.startsWith(PRE));
  return {
    async put(k, title, d){ try { const id = S.me?.id, at0 = mine(k), vk = id && await vkey(); if (!vk || S.me?.id !== id || mine(k) !== at0) return; const at = Date.now(), body = new TextEncoder().encode(JSON.stringify({ at, title, ...d })); if (body.length > 6e4) return;
      const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name:"AES-GCM", iv, additionalData:new TextEncoder().encode(mine(k)) }, vk, body)); sessionStorage.setItem(mine(k), at + "." + b64(iv) + "." + b64(ct)); } catch (_) { /* التخزين غير متاح: تبقى مسودة الجهاز */ } },
    async open(full){ try { const [at, iv, ct] = sessionStorage.getItem(full).split("."), vk = await vkey(); if (!vk || Date.now() - at > TTL) { sessionStorage.removeItem(full); return null; }
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name:"AES-GCM", iv:un64(iv), additionalData:new TextEncoder().encode(full) }, vk, un64(ct)))); } catch (_) { try { sessionStorage.removeItem(full); } catch (e) { /* التخزين غير متاح */ } return null; } },
    async get(k){ try { return sessionStorage.getItem(mine(k)) ? await this.open(mine(k)) : null; } catch (_) { return null; } },
    del(k){ try { sessionStorage.removeItem(mine(k)); } catch (_) { /* التخزين غير متاح */ } },
    async waiting(){ try { const L = await Promise.all(vaultAll().filter(k => k.startsWith(mine(""))).map(k => this.open(k))); return L.filter(Boolean).sort((a, b) => b.at - a.at); } catch (_) { return []; } },
    expire(){ try { vaultAll().forEach(k => { if (Date.now() - parseInt(sessionStorage.getItem(k), 10) > TTL) sessionStorage.removeItem(k); }); } catch (_) { /* التخزين غير متاح */ } },
    wipe(){ try { vaultAll().forEach(k => sessionStorage.removeItem(k)); } catch (_) { /* التخزين غير متاح */ } } }; })();
hookOn("authReady", () => { void TabVault.waiting().then(L => { if (L[0]?.title) toast(`ما كتبته في «${L[0].title}» محفوظ. افتحه واضغط «استعادة»`); }); }, "add455:waiting");
setInterval(() => TabVault.expire(), 6e4);
/* خروج أو تبديل قسم: لا يبقى مما كُتب شيء، في الصفحة ولا على الجهاز */
function draftsWipe(){ TabVault.wipe(); try { Object.keys(localStorage).filter(k => /^jl8:d:/.test(k) || /tx240:d:/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (_) { /* التخزين غير متاح */ } }
/* الخروج يتم على هذا الجهاز ولو تعذّر الخادم: كانت الجلسة تبقى مفتوحة بصمت عند انقطاع الشبكة */
async function leaveDevice(){ draftsWipe(); const r = await sb.auth.signOut().catch(error => ({ error })); if (r?.error) { logErr("signout", r.error); try { Object.keys(localStorage).filter(k => /^jaliyat-auth/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (_) { /* التخزين غير متاح */ } } showLogin(""); }
/* صفحتان مفتوحتان: من بدّل القسم في إحداهما تنتقل الأخرى معه، فلا يُحفظ سجل في غير قسمه */
const secTabs = typeof BroadcastChannel === "function" ? new BroadcastChannel("enjaz-sec") : null;
if (secTabs) secTabs.onmessage = ev => { if (!S.me || ev.data?.uid !== S.me.id || ev.data.sec === jlSec()) return; if ($("#drawer").hidden) return location.reload(); toast("بدّلت القسم في صفحة أخرى. أكمل أو أغلق النموذج ثم حدّث هذه الصفحة"); };
function secMoved(sec){ draftsWipe(); secTabs?.postMessage({ uid:S.me?.id, sec }); }
