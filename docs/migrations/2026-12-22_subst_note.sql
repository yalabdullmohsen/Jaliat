-- subst_note (22/12/2026، سؤال يوسف عن ملاحظة ط-68): الملاحظة تقول السبب والنتيجة والاحتياط المعتمد للمسجد، بدل صياغة القاعدة وحدها. القاعدة نفسها لم تتغير.
select private.fn_patch('private.subst_match(public.requests)'::regprocedure,
  $a$('الخطيب لا يخطب في غير مسجده، والبديل خطيب أساسي في: ' || t)$a$,
  $a$('البديل هو الخطيب الأساسي في مسجد ' || t || '، ولو خطب هنا بقي مسجده بلا خطيب' || case when coalesce(btrim(k.data->>'bak'), '') <> '' and btrim(coalesce(k.data->>'bid', '')) <> c then '. الاحتياط المسجل لهذا المسجد: ' || btrim(k.data->>'bak') else '' end)$a$);
