// JL-PORTAL-FIX (06/12/2026): البوابة توقفت عند الدخول لأن متغيرات تتغيّر (kind, acts, team, mode…) صارت ضمن تعريف const،
// فيرمي المتصفح «Assignment to constant variable» قبل تحميل بيانات المنسق أو الموظف. هذا الفحص يمنع تكرارها:
// الفحص الكامل في المتصفح: node tools/e2e/portal-enter.e2e.js (يدخل البوابة ويفشل عند أي خطأ JS). التشغيل: node --test tools/tests/
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const ROOT = path.join(__dirname, "..", "..");

const scripts = () => {
  const L = [];
  const html = fs.readFileSync(path.join(ROOT, "portal.html"), "utf8");
  for (const m of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) L.push(["portal.html", m[1]]);
  for (const f of fs.readdirSync(ROOT).filter(f => /^portal-.*\.js$/.test(f))) L.push([f, fs.readFileSync(path.join(ROOT, f), "utf8")]);
  return L;
};

test("سكربتات البوابة سليمة الصياغة", () => {
  for (const [f, src] of scripts()) assert.doesNotThrow(() => new Function(src), f);
});

test("متغيرات حالة البوابة let لا const (kind, acts, team, view, mode)", () => {
  const html = fs.readFileSync(path.join(ROOT, "portal.html"), "utf8");
  assert.match(html, /let kind="جديد",acts=\[\{\}\],ref="",team=\[\],view=null,mode="in";/);
});
