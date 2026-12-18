begin;
alter table public.duty_access_v21
 add column if not exists member_id text,
 add column if not exists duty_role text not null default 'cadet' check (duty_role in ('cadet','leader','deputy')),
 add column if not exists notify boolean not null default false;
create unique index if not exists duty_one_profile on public.duty_access_v21(member_id)
 where member_id is not null and status='approved';
create table if not exists public.duty_history (
 id bigint generated always as identity primary key,
 room_code text not null, created_at timestamptz not null default now(),
 daily date, summary text, snapshot jsonb not null,unique(room_code,daily)
);
create table if not exists public.duty_delivery (
 telegram_id text not null, event_key text not null, created_at timestamptz default now(),
 primary key(telegram_id,event_key)
);
alter table public.duty_history enable row level security;
alter table public.duty_delivery enable row level security;
revoke all on public.duty_history, public.duty_delivery from public, anon, authenticated;
revoke insert,update,delete on public.duty_access_v21 from public,anon,authenticated;
grant all on public.duty_history,public.duty_delivery to service_role;
create or replace function public.duty_capture() returns trigger language plpgsql
set search_path = '' as $$
begin
 insert into public.duty_history(room_code,summary,snapshot)
 values(new.room_code,coalesce(new.state_json #>> '{logs,0,action}','Изменение графика'),new.state_json::jsonb-'backups');
 return new;
end $$;
drop trigger if exists duty_capture on public.duty_sync;
create trigger duty_capture after update of state_json on public.duty_sync
 for each row execute function public.duty_capture();
create extension if not exists pg_cron;
select cron.schedule('duty-daily','5 21 * * *',$$
 insert into public.duty_history(room_code,daily,summary,snapshot)
 select room_code,(now() at time zone 'Europe/Moscow')::date,'Ежедневная копия',state_json::jsonb-'backups'
 from public.duty_sync where room_code='demo_room' on conflict do nothing;
 delete from public.duty_history where created_at<now()-interval '30 days';
 delete from public.duty_delivery where created_at<now()-interval '32 days';
$$);
insert into public.duty_history(room_code,daily,summary,snapshot)
 select room_code,(now() at time zone 'Europe/Moscow')::date,'До обновления',state_json::jsonb-'backups'
 from public.duty_sync where room_code='demo_room' on conflict do nothing;
commit;
