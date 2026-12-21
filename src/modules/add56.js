/* ===== v69: light sidebar flag (light theme only) + «جديد» list capped ===== */
(function(){ const set = () => { const t = document.documentElement.dataset.theme, dark = t === "dark" || (!t || t === "auto") && matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("side-lt", !dark); document.documentElement.classList.toggle("side-dk", dark); };
  set(); try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", set); } catch (_) { /* ميزة متصفح غير مدعومة أو ألغاها المستخدم: لا أثر على البيانات */ }
  new MutationObserver(set).observe(document.documentElement, { attributes:true, attributeFilter:["data-theme"] }); })();
