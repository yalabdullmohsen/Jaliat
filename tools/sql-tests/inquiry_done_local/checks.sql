create function ok(c boolean,m text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAIL %',m; end if; end $$;
select ok((select status='مكتمل' from requests where id=1) and not exists(select 1 from pushes),'السابق يُغلق بلا إشعار مكرر');
update requests set data=data||'{"reply":"تم استلام طلبكم، وجاري عمل اللازم."}' where id=2; select ok((select status='جديد' from requests where id=2),'الاستلام ليس ردًا'); delete from pushes;
update requests set data=data||'{"reply":"جواب"}' where id in (2,3); select ok((select status from requests where id=2)='مكتمل' and (select status from requests where id=3)='جديد','الاستفسار وحده يكتمل بالرد');
select ok((select count(*)=2 and bool_and(b like '%جواب') from pushes),'يصل نص الرد مرة: '||(select string_agg(b,';') from pushes));
update requests set status='قيد المراجعة' where id=2; select ok((select status='قيد المراجعة' from requests where id=2),'إعادة الفتح ممكنة');
