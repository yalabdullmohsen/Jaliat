/* ================= v9.5: Microsoft 365 Copilot INSIDE the system (Microsoft sign-in) ================= */
const MS = {
  clientId:"217623bd-10f8-4c6d-8bcf-98d9c01f6842", tenant:"9cf4a75d-773e-479d-8dce-6ba02350810d",
  base:["User.Read", "Files.Read"],
  scopes:["Sites.Read.All", "Mail.Read", "People.Read.All", "OnlineMeetingTranscript.Read.All", "Chat.Read", "ChannelMessage.Read.All", "ExternalItem.Read.All", "Files.Read", "Files.ReadWrite"],
  app:null, account:null, consentUrl:"",
};
const msReady = () => !/^__/.test(MS.clientId);
function loadMsal(){
  if (window.msal) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/@azure/msal-browser@3.27.0/lib/msal-browser.min.js"; sriApply(s); s.onload = () => window.msal ? res() : (s.remove(), rej(new Error("msal"))); s.onerror = () => { s.remove(); rej(new Error("msal")); };   /* v252: نص فارغ أو صفحة بوابة شبكة بدل المكتبة */ document.head.appendChild(s); });
}
async function msInit(){
  if (MS.app) { msPick(); return MS.app; }
  await loadMsal();
  if (!window.msal) throw new Error("msal");
  MS.app = new msal.PublicClientApplication({ auth:{ clientId:MS.clientId, authority:`https://login.microsoftonline.com/${MS.tenant}`, redirectUri:new URL("auth.html", location.href).href, navigateToLoginRequestUrl:false },
    cache:{ cacheLocation:"localStorage" } });
  await MS.app.initialize();
  MS.account = MS.app.getActiveAccount() || MS.app.getAllAccounts()[0] || null;
  MS.consentUrl = `https://login.microsoftonline.com/${MS.tenant}/v2.0/adminconsent?client_id=${MS.clientId}&scope=${encodeURIComponent(MS.scopes.map(x => "https://graph.microsoft.com/" + x).join(" "))}&redirect_uri=${encodeURIComponent(new URL("auth.html", location.href).href)}`;
  msPick();
  return MS.app;
}
async function msToken(interactive, scopes){
  scopes = scopes || MS.base;
  await msInit();
  if (MS.account) { let t0; try { t0 = (await MS.app.acquireTokenSilent({ scopes, account:MS.account })).accessToken; } catch (e) { if (!interactive) throw e; } if (t0 !== undefined) { LS.set(msKey(), MS.account.homeAccountId); return t0; } }
  else if (!interactive) throw new Error("signin");
  const r = await MS.app.acquireTokenPopup({ scopes, prompt:MS.account ? undefined : "select_account", loginHint:MS.account?.username });
  MS.account = r.account; MS.app.setActiveAccount(r.account); LS.set(msKey(), MS.account.homeAccountId); return r.accessToken;
}
function msErr(e){
  const m = String(e?.errorMessage || e?.message || e || "");
  if (/AADSTS65001|AADSTS90094|AADSTS90008|consent|admin/i.test(m) || e?.errorCode === "consent_required") return { t:"تحتاج صلاحيات Copilot موافقة مدير تقنية المعلومات في الوزارة مرة واحدة. أرسل له رابط الموافقة أدناه، وإلى أن يوافق استخدم «فتح في Copilot».", consent:true };
  if (/AADSTS50105|AADSTS50020|not assigned|blocked|AADSTS53/i.test(m)) return { t:"سياسة الوزارة تمنع هذا التطبيق حاليًا. يحتاج موافقة تقنية المعلومات (الرابط أدناه).", consent:true };
  if (/license|copilot/i.test(m) || e?.status === 403) return { t:"حسابك لا يملك ترخيص Microsoft 365 Copilot لهذه الخدمة، أو أن الوزارة لم تفعّلها." };
  if (/popup_window_error|empty_window|popup/i.test(m)) return { t:"المتصفح منع نافذة الدخول. اسمح بالنوافذ المنبثقة لهذا الموقع ثم حاول مجددًا." };
  if (/user_cancelled|cancel/i.test(m)) return { t:"أُغلقت نافذة الدخول قبل الإكمال." };
  if (/^msal$|msal is not defined/i.test(m)) return { t:"تعذّر تحميل مكتبة الدخول من Microsoft. تحقق من الاتصال ثم أعد المحاولة." };   /* v252 */
  if (/fetch|network/i.test(m)) return { t:"لا يوجد اتصال بالإنترنت." };
  return { t:"تعذّر الاتصال بـ Copilot: " + m.slice(0, 180) };
}

