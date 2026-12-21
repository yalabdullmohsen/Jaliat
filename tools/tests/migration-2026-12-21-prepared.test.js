// الترحيلات المجهّزة (لم تُطبَّق على الإنتاج): D-09 وD-17. كل ترحيل له تراجع، وD-09 يزيل التضمين من الدوال الست ويعيده التراجع.
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "..", "docs", "migrations", f), "utf8");
test("D-09: لا عنوان مضمّن في دوال الترحيل، وست دوال تستعمل edge_fn_url", () => { const up = R("2026-12-21_edge_url_central.sql"), body = up.slice(up.indexOf("create or replace function public.") > 0 ? up.indexOf("create or replace function public.") : 0);
  assert.ok(!/functions\/v1\/[a-z-]+'/.test(body.replace(/insert into[^\n]*\n/, "")), "بقي عنوان مضمّن");
  assert.equal((up.match(/private\.edge_fn_url\('/g) || []).length, 6); });
test("D-09: التراجع يعيد العناوين الستة", () => { const d = R("2026-12-21_edge_url_central.down.sql"); assert.equal((d.match(/nybuospfwbbtejvjivhd\.supabase\.co\/functions\/v1\//g) || []).length, 6); assert.match(d, /drop function if exists private\.edge_fn_url/); });
test("D-17: قيد منع المفتاح وتراجعه", () => { assert.match(R("2026-12-21_ai_secrets_no_anthropic_key.sql"), /check \(anthropic_key is null\)/); assert.match(R("2026-12-21_ai_secrets_no_anthropic_key.down.sql"), /drop constraint/); });
