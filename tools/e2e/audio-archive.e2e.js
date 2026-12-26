// v724: أرشيف صوت الخطب على الويندوز: يُكتب ويُقرأ من القرص ويطابق، والتالف والمحذوف يُعادان، ولا يعمل على الماك ولا لغير المالك
const path = require("node:path"), http = require("node:http"), fs = require("node:fs"), crypto = require("node:crypto");
const { chromium } = require(process.env.PW || "/opt/npm-tools/node_modules/playwright");
const ROOT = path.join(__dirname, "..", ".."), SHOTS = process.env.SHOTS || "", errs = [], ok = (c, m) => { if (!c) errs.push(m); };
const TYPES = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json" }, UA = o => `Mozilla/5.0 (${o}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36`;
const U = n => `00000000-0000-4000-8000-00000000000${n}`, F = [1, 2, 3].map(n => ({ path:`portal/${U(n)}/${U(n)}.m4a`, body:crypto.randomBytes(5000 + n), etag:"etag" + n + "abcdefgh" }));
(async () => {
  const srv = http.createServer((q, r) => { const u = q.url.split("?")[0], a = F.find(x => u.endsWith("/" + x.path)); if (a) { r.writeHead(200); return r.end(a.cut ? a.body.subarray(0, 10) : a.body); }
    const f = path.join(ROOT, decodeURIComponent(u).replace(/^\/+/, "") || "index.html"); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type":TYPES[path.extname(f)] || "application/octet-stream" }); r.end(/index\.html$/.test(f) ? String(b).replace(/ integrity="[^"]*"/g, "") : b); }); }).listen(0);
  await new Promise(r => srv.on("listening", r)); const base = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  for (const [w, os, owner] of [[1280, "Windows NT 10.0; Win64; x64", true], [390, "Windows NT 10.0; Win64; x64", true], [1280, "Macintosh; Intel Mac OS X 10_15_7", true], [1280, "Windows NT 10.0; Win64; x64", false]]) {
    const win = /Windows/.test(os), t = `${w} ${win ? "ويندوز" : "ماك"}${owner ? "" : " موظف"}`, ctx = await b.newContext({ bypassCSP:true, viewport:{ width:w, height:900 }, serviceWorkers:"block", locale:"ar", timezoneId:"Asia/Kuwait", userAgent:UA(os) });
    await ctx.route(u => !u.href.startsWith(base), rt => rt.fulfill({ status:200, contentType:/\.css|fonts\.g/.test(rt.request().url()) ? "text/css" : "text/javascript", body:"" }));
    await ctx.addInitScript(() => { localStorage.setItem("uid", "u1"); localStorage.setItem("vd", "com_m"); localStorage.setItem("jl-last-seen:u1", "2026-12-01T00:00:00Z"); sessionStorage.setItem("sri-retry", "1");
      FileSystemDirectoryHandle.prototype.queryPermission = FileSystemDirectoryHandle.prototype.requestPermission = async () => "granted"; window.showDirectoryPicker = async () => navigator.storage.getDirectory(); });
    await ctx.addInitScript({ path:path.join(__dirname, "seed.js") });
    await ctx.addInitScript(L => { const D = window.__DB, P = window.__P = {}; D.rpcFns = Object.assign(D.rpcFns || {}, { rec_audio_list:() => L.map((x, i) => ({ ...x, day:"2026-12-18", khatib:i === 2 ? null : `خطيب ${i + 1}`, mosque:i === 2 ? null : 'مسجد: "النور"', saved:P[x.path]?.etag === x.etag, sha256:P[x.path]?.sha256, file:P[x.path]?.file })), rec_audio_gone:() => window.__G || [], rec_audio_back:a => { window.__BACK = a.p_path; window.__G = []; return true; }, rec_audio_saved:a => { for (const x of a.p) P[x.path] = x; return a.p.length; } }); }, F.map(x => ({ path:x.path, etag:x.etag, size:x.body.length })));
    await ctx.addInitScript({ path:path.join(__dirname, "fake.js") });
    const p = await ctx.newPage(); p.on("pageerror", e => errs.push(`${t}: ${e.message}`)); await p.goto(`${base}/index.html`); await p.waitForFunction(() => typeof S === "object" && S.me && document.querySelector("#nav .ng230"), null, { timeout:20000 });
    await p.evaluate(([o, base]) => { S.auth.owner = o; const from = sb.storage.from.bind(sb.storage); sb.storage.from = n => ({ ...from(n), createSignedUrl:async x => ({ data:{ signedUrl:`${base}/f/${x}` } }) }); go("odsave"); }, [owner, base]); await p.waitForTimeout(900);
    if (!owner) { ok(!(await p.$("#au-p")), `${t}: لا يظهر`); await ctx.close(); continue; }
    ok(/3 تسجيلات|3/.test(await p.$eval("#au-p", x => x.innerText)), `${t}: القائمة`);
    if (!win) { ok(!(await p.$("[data-au]")) && /جهاز الويندوز/.test(await p.$eval("#au-p", x => x.innerText)), `${t}: لا زر`); await ctx.close(); continue; }
    const run = async () => { await p.click("[data-au]"); await p.waitForFunction(() => !AU.busy, null, { timeout:15000 }); await p.waitForTimeout(100); }, files = () => p.evaluate(async () => { const out = [], walk = async (d, n) => { for await (const [k, h] of d.entries()) h.kind === "file" ? out.push(n + k) : await walk(h, n + k + "/"); }; await walk(await navigator.storage.getDirectory(), ""); return out.sort(); });
    if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `au-before-${w}.png`) });
    F[2].cut = true; await run(); ok(/2 من 3/.test(await p.$eval("#au-p", x => x.innerText)) && /ناقصًا/.test(await p.$eval("#au-p", x => x.innerText)), `${t}: الناقص لا يُثبت`); F[2].cut = false;
    await run(); const L = await files(); ok(L.length === 3 && L.every(x => x.startsWith("صوت الخطب/2026-12/") && !/[":]/.test(x)), `${t}: الملفات ${JSON.stringify(L)}`);
    const sum = F.map(x => crypto.createHash("sha256").update(x.body).digest("hex")).join(), got = await p.evaluate(P => P.map(x => __P[x]?.sha256).join(), F.map(x => x.path)); ok(sum === got, `${t}: البصمات`);
    ok(/كل التسجيلات محفوظة/.test(await p.$eval("#au-p", x => x.innerText)), `${t}: الحالة`); if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `au-after-${w}.png`) });
    let gets = 0; p.on("request", r => { if (/\/f\/portal/.test(r.url())) gets++; }); await run(); ok(gets === 0, `${t}: لا إعادة تنزيل ${gets}`);
    await p.evaluate(async () => { const d = await (await (await navigator.storage.getDirectory()).getDirectoryHandle("صوت الخطب")).getDirectoryHandle("2026-12"), n = []; for await (const k of d.keys()) n.push(k); await d.removeEntry(n[0]); const f = await (await d.getFileHandle(n[1])).createWritable({ keepExistingData:true }); await f.write({ type:"write", position:9, data:"xxxx" }); await f.close(); });
    await run(); ok(gets === 2 && (await files()).length === 3, `${t}: المحذوف والتالف يعادان ${gets}`);
    /* الاستعادة: السليم يعود بعد مطابقته، والمتغيّر لا يُرفع */
    await p.evaluate(async ([a, b]) => { window.__UP = []; const from = sb.storage.from.bind(sb.storage); sb.storage.from = n => ({ ...from(n), upload:async (x, bl) => { __UP.push([x, bl.size, bl.type]); return { error:null }; } });
      window.__G = [{ path:a, file:__P[a].file, size:__P[a].size, sha256:__P[a].sha256, khatib:"خطيب 1", mosque:"مسجد النور", day:"2026-11-18" }, { path:b, file:__P[b].file, size:1, sha256:"0".repeat(64), khatib:"خطيب 2", mosque:"مسجد البر", day:"2026-12-18" }]; await auLoad(); auPaint(); document.querySelector("#au-g").open = true; }, [F[0].path, F[1].path]);
    if (SHOTS) await p.screenshot({ path:path.join(SHOTS, `au-back-${w}.png`), fullPage:true });
    await p.fill("#au-q", "البر"); ok(await p.$$eval(".au-r", L => L.length) === 1, `${t}: البحث في المحذوف`); await p.click("[data-auback]"); await p.waitForFunction(() => !AU.back && AU.err); ok(await p.evaluate(() => __UP.length === 0 && /تغيّر/.test(AU.err)), `${t}: المتغيّر لا يُرفع`);
    await p.fill("#au-q", "النور"); await p.click("[data-auback]"); await p.waitForFunction(() => !AU.back); const z = await p.evaluate(() => [__UP, window.__BACK, AU.err]); ok(z[0].length === 1 && z[0][0][2] === "audio/mp4" && z[1] === F[0].path && !z[2], `${t}: الاستعادة ${JSON.stringify(z)}`); await ctx.close(); }
  await b.close(); srv.close(); console.log(errs.length ? "FAIL audio-archive\n" + errs.join("\n") : "PASS audio-archive"); process.exit(errs.length ? 1 : 0); })();
