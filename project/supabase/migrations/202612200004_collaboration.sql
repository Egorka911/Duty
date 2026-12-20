begin;
alter table public.duty_access_v21 add column if not exists last_seen timestamptz;
alter table public.duty_history add column if not exists author text;
alter table public.duty_sync add column if not exists editor_label text;
create or replace function public.duty_capture() returns trigger language plpgsql
set search_path = '' as $$
begin
 insert into public.duty_history(room_code,summary,snapshot,author)
 values(new.room_code,coalesce(new.state_json #>> '{logs,0,action}','Изменение графика'),new.state_json::jsonb-'backups',left(new.editor_label,80));
 return new;
end $$;
drop trigger if exists duty_capture on public.duty_sync;
create trigger duty_capture after update of state_json on public.duty_sync
 for each row execute function public.duty_capture();
commit;
