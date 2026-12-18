begin;
alter table public.duty_access_v21 add column if not exists notify_room text;

-- Preserve existing cursors only when the legacy room is unambiguous.
with legacy as (
 select case when count(*)=1 then min(room_code) end as room from public.duty_sync
)
update public.duty_access_v21 a
set notify_room=legacy.room, notify=(legacy.room is not null)
from legacy where a.notify and a.notify_room is null;

create or replace function public.duty_revoke_mobile() returns trigger
 language plpgsql set search_path='' as $$
begin
 if new.status='denied' and to_regclass('public.duty_mobile_v22') is not null then
  delete from public.duty_mobile_v22 where telegram_id=new.telegram_id;
 end if;
 if not new.notify or new.notify_room is null or new.status<>'approved'
    or new.member_id is null or new.member_id is distinct from old.member_id then
  new.notify=false;
  new.notify_room=null;
  new.last_history_id=null;
 elsif not old.notify or new.notify_room is distinct from old.notify_room then
  select max(id) into new.last_history_id from public.duty_history
   where room_code=new.notify_room;
 end if;
 return new;
end $$;
commit;
