-- Run in an isolated test database after all migrations.
begin;
do $$
declare
 expected bigint;
 actual bigint;
begin
 insert into public.duty_history(room_code,snapshot) values ('test-a','{}') returning id into expected;
 insert into public.duty_history(room_code,snapshot) values ('test-b','{}');
 if not exists (select 1 from public.duty_access_v21 where status='approved' and member_id is not null) then
  raise exception 'An approved fixture with a profile is required';
 end if;
 update public.duty_access_v21 set notify=false;
 update public.duty_access_v21 set notify=true,notify_room='test-a'
 where status='approved' and member_id is not null;
 select min(last_history_id) into actual from public.duty_access_v21 where notify;
 if actual is distinct from expected then raise exception 'Wrong room cursor'; end if;
end $$;
rollback;
