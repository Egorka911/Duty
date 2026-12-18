begin;
-- One access list per installation. The existing functions use service_role.
alter table public.duty_access_v21 add column if not exists last_history_id bigint;
create index if not exists duty_room_history on public.duty_history(room_code,id desc);
create index if not exists duty_history_age on public.duty_history(created_at);
do $$
declare t text;
begin
 foreach t in array array['duty_access_v21','duty_auth_config_v21','duty_mobile_v22','duty_sync','duty_history','duty_delivery'] loop
  if to_regclass('public.'||t) is not null then
   execute format('alter table public.%I enable row level security',t);
   execute format('revoke all on public.%I from public, anon, authenticated',t);
  end if;
 end loop;
end $$;

create or replace function public.duty_revoke_mobile() returns trigger
 language plpgsql set search_path='' as $$
begin
 if new.status='denied' and to_regclass('public.duty_mobile_v22') is not null then
  delete from public.duty_mobile_v22 where telegram_id=new.telegram_id;
 end if;
 if not new.notify or new.member_id is distinct from old.member_id then
  new.last_history_id=null;
 elsif new.notify and not old.notify then
  select max(id) into new.last_history_id from public.duty_history;
 end if;
 return new;
end $$;
drop trigger if exists duty_revoke_mobile on public.duty_access_v21;
create trigger duty_revoke_mobile before update on public.duty_access_v21
 for each row execute function public.duty_revoke_mobile();
do $$ begin
 if to_regclass('public.duty_mobile_v22') is not null then
 delete from public.duty_mobile_v22 m using public.duty_access_v21 a
 where m.telegram_id=a.telegram_id and a.status='denied';
 end if;
end $$;
-- Bound ordinary revisions to 200 per room. Keep daily snapshots for 30 days.
select cron.schedule('duty-daily','5 21 * * *',$$
 insert into public.duty_history(room_code,daily,summary,snapshot)
 select room_code,(now() at time zone 'Europe/Moscow')::date,'Ежедневная копия',state_json::jsonb-'backups'
 from public.duty_sync on conflict do nothing;
 delete from public.duty_history where created_at<now()-interval '30 days';
 delete from public.duty_delivery where created_at<now()-interval '32 days';
$$);
select cron.schedule('duty-bound-history','17 * * * *',$$
 delete from public.duty_history where id in (
 select id from (select id,row_number() over(partition by room_code order by id desc) as n
 from public.duty_history where daily is null) ranked where n>200);
$$);
insert into public.duty_history(room_code,daily,summary,snapshot)
 select room_code,(now() at time zone 'Europe/Moscow')::date,'До обновления',state_json::jsonb-'backups'
 from public.duty_sync on conflict do nothing;
commit;
