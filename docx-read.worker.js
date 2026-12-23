/* v672: قراءة ملفات Word المرفوعة داخل عامل معزول (كقارئ الإكسل): المكتبة تولّد دوال وقت التشغيل، وسياسة الصفحة (CSP) تمنع ذلك فيها. لا يخرج من العامل إلا نص. */
"use strict";
self.window = self;
importScripts("vendor/mammoth@1.6.0/mammoth.browser.min.js");
self.onmessage = async e => {
  try { self.postMessage({ ok: true, text: String((await mammoth.extractRawText({ arrayBuffer: e.data })).value) }); }
  catch (err) { self.postMessage({ ok: false, msg: String(err && err.message || err).slice(0, 200) }); }
};
