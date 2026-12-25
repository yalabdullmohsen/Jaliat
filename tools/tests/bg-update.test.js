// النافذة المنسية في الخلفية تنتقل للإصدار الجديد وحدها، ولا تضيّع عملًا مفتوحًا
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const js = fs.readFileSync(path.join(__dirname, "../../src/modules/add17.js"), "utf8"), i = js.indexOf('if ("serviceWorker" in navigator) {'), body = js.slice(i);
async function run(o){ let now = 1e9, vis = null, every = null, change = null, reloads = 0; const D = { hidden:false, activeElement:null, body:{ appendChild(){} }, createElement:() => ({ addEventListener(){} }),
    addEventListener:(k, f) => { if (k === "visibilitychange") vis = f; }, querySelector:() => o.dialog || null, querySelectorAll:q => /audio/.test(q) ? o.media || [] : o.fields || [] };
  const worker = { controller:{}, addEventListener:(k, f) => { if (k === "controllerchange") change = f; }, getRegistration:async () => ({ update:async () => {}, addEventListener(){} }) };
  new Function("navigator", "document", "location", "Date", "$", "toast", "setTimeout", "clearTimeout", "setInterval", body)({ serviceWorker:worker }, D, { reload:() => reloads++ }, { now:() => now }, q => q === "#drawer" ? { hidden:!o.drawer } : null, () => {}, () => 0, () => {}, f => { every = f; });
  D.hidden = o.hidden !== false; vis(); if (o.update !== false) change(); now += (o.min || 20) * 60_000; await every(); return reloads; }
test("مخفية ربع ساعة ومعها إصدار جديد: تُحدَّث", async () => assert.equal(await run({}), 1));
test("لا تُحدَّث وفيها عمل أو هي ظاهرة أو بلا إصدار جديد", async () => {
  for (const o of [{ hidden:false }, { update:false }, { min:5 }, { drawer:true }, { dialog:{} }, { fields:[{ value:"نص", defaultValue:"" }] }, { media:[{ paused:false }] }]) assert.equal(await run(o), 0, JSON.stringify(o));
});
