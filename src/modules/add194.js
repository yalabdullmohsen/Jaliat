/* v194: أنواع ما يصل من البوابة وعدد الجديد في كل نوع. الصفحة تفتح على أول نوع فيه جديد، وإلا على طلبات البوابة */
const pvInbox194 = () => { const n = (f, d) => { try { return f() || 0; } catch (_) { return d || 0; } };
  return [
    { k:"inbox", n:n(() => (S.pin || []).length) },
    { k:"sign", n:n(() => (S.psign || []).filter(g => g.status === "pending").length) },
    { k:"upd", n:n(() => (S.pupd || []).filter(q => q.status === "pending").length) },
    { k:"srec", n:n(() => (S.srecs || []).filter(r => !r.reviewed_at).length) },
  ]; };
