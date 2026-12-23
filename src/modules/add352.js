/* v382: طلب حجز القاعة يفتح على بطاقة القرار أولًا (بيانات الطلب كاملة وزرّا التأكيد والإلغاء)، وبقية أقسام الطلب بعدها */
hookOn("reqForm", async id => { if (S.form?.id !== id) return; const b = $(".drawer-b"), c = b?.querySelector(":scope > .rn2-hall"); if (c) { b.prepend(c); b.scrollTop = 0; } }, "add352");
