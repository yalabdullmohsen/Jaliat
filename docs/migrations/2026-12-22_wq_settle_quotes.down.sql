-- الروابط والقرارات المسجلة تبقى، ويُعاد فتح ما يلزم من wqx_review
select private.fn_patch('public.wqx_review_settle()', '
  q := private.wqx_settle_quotes();', '
  q := 0;');
