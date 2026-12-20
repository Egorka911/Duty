alter table public.duty_access_v21 add column if not exists last_history_id bigint, add column if not exists notify_room text, add column if not exists last_seen timestamptz;
alter table public.duty_history add column if not exists author text;
alter table public.duty_sync add column if not exists editor_label text;
create index if not exists duty_room_history on public.duty_history(room_code,id desc);
create or replace function public.duty_capture() returns trigger language plpgsql
set search_path = '' as $$
begin
 insert into public.duty_history(room_code,summary,snapshot,author)
 values(new.room_code,coalesce(new.state_json #>> '{logs,0,action}','Изменение графика'),new.state_json::jsonb-'backups',left(new.editor_label,80));
 return new;
end $$;
create or replace function public.duty_profile_cursor_410() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='denied' and old.status is distinct from new.status then
   update public.duty_mobile_v22 set expires_at=now() where telegram_id=new.telegram_id and expires_at>now();
 end if;
 if not new.notify or new.notify_room is null or new.status<>'approved' or new.member_id is null or new.member_id is distinct from old.member_id then
   new.last_history_id=null;
   new.notify_room=null;
   new.notify=false;
 elsif not old.notify or new.notify_room is distinct from old.notify_room then
   select max(id) into new.last_history_id from public.duty_history where room_code=new.notify_room;
 end if;
 return new;
end $$;
create or replace trigger duty_profile_cursor_410 before update of status,member_id,notify,notify_room on public.duty_access_v21 for each row execute function public.duty_profile_cursor_410();