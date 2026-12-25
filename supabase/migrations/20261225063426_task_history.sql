-- Task history for the meeting timeline and activity screens: the sentence a
-- task came from, when it was finished, and who changed what.

alter table public.action_items
  add column source_quote text check (char_length(source_quote) <= 1000),
  add column done_at timestamptz;

create function private.set_done_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status <> 'done' then
    new.done_at = null;
  elsif tg_op = 'INSERT' or old.status <> 'done' then
    new.done_at = now();
  else
    new.done_at = old.done_at;
  end if;
  return new;
end;
$$;

-- Best known finish time for tasks that were finished before this column existed.
update public.action_items set done_at = updated_at where status = 'done';

create trigger action_items_done_at before insert or update on public.action_items
  for each row execute function private.set_done_at();

-- Written only by the trigger below. Members can read it; nobody can edit it.
create table public.task_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  action_item_id uuid not null references public.action_items (id) on delete cascade,
  actor_name text not null,
  field text not null check (field in ('created', 'status', 'due_date', 'priority', 'title', 'owner')),
  old_value text,
  new_value text,
  created_at timestamptz not null default now()
);
create index task_events_item_idx on public.task_events (action_item_id, id);
create index task_events_org_idx on public.task_events (organization_id, id desc);

alter table public.task_events enable row level security;
create policy "Members read task events" on public.task_events
  for select to authenticated using (private.is_org_member(organization_id));
revoke all on public.task_events from anon, authenticated;
grant select on public.task_events to authenticated;

create function private.log_task_event()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_actor text;
begin
  select coalesce(m.name, split_part(m.email, '@', 1)) into v_actor
    from public.organization_members m
    where m.organization_id = new.organization_id and m.user_id = auth.uid();
  v_actor := coalesce(v_actor, 'Someone');

  if tg_op = 'INSERT' then
    insert into public.task_events (organization_id, action_item_id, actor_name, field, new_value)
      values (new.organization_id, new.id, v_actor, 'created', new.title);
    return null;
  end if;

  insert into public.task_events
    (organization_id, action_item_id, actor_name, field, old_value, new_value)
  select new.organization_id, new.id, v_actor, c.field, c.old_value, c.new_value
  from (values
    ('status', old.status::text, new.status::text),
    ('due_date', old.due_date::text, new.due_date::text),
    ('priority', old.priority::text, new.priority::text),
    ('title', old.title, new.title),
    ('owner',
      (select a.name from public.attendees a where a.id = old.owner_attendee_id),
      (select a.name from public.attendees a where a.id = new.owner_attendee_id))
  ) as c (field, old_value, new_value)
  where c.old_value is distinct from c.new_value;
  return null;
end;
$$;
revoke all on function private.log_task_event() from public;
create trigger action_items_log after insert or update on public.action_items
  for each row execute function private.log_task_event();

-- save_meeting() can now also add notes and tasks to a meeting that was created
-- ahead of time. Attendees with an id are updated; the others are added.
drop function public.save_meeting(uuid, text, date, text, jsonb, jsonb);
create function public.save_meeting(
  p_organization_id uuid,
  p_title text,
  p_meeting_date date,
  p_notes text,
  p_attendees jsonb,
  p_items jsonb,
  p_meeting_id uuid default null
)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_meeting uuid;
  v_attendee uuid;
  v_ids uuid[] := '{}';
  v_row jsonb;
  v_owner uuid;
begin
  if p_meeting_id is null then
    insert into public.meetings (organization_id, title, meeting_date, notes)
      values (p_organization_id, btrim(p_title), p_meeting_date, p_notes)
      returning id into v_meeting;
  else
    -- Only while the meeting has no notes, so two people cannot overwrite each other.
    update public.meetings set notes = p_notes
      where id = p_meeting_id and organization_id = p_organization_id and notes = ''
      returning id into v_meeting;
    if v_meeting is null then
      raise exception 'Meeting not found or already has notes' using errcode = 'P0002';
    end if;
  end if;

  for v_row in select value from jsonb_array_elements(p_attendees) with ordinality order by ordinality
  loop
    if v_row ->> 'id' is not null then
      update public.attendees
        set name = btrim(v_row ->> 'name'), email = nullif(btrim(v_row ->> 'email'), '')
        where id = (v_row ->> 'id')::uuid and meeting_id = v_meeting
        returning id into v_attendee;
      if v_attendee is null then
        raise exception 'Attendee not found' using errcode = 'P0002';
      end if;
    else
      insert into public.attendees (organization_id, meeting_id, name, email)
        values (p_organization_id, v_meeting, btrim(v_row ->> 'name'), nullif(btrim(v_row ->> 'email'), ''))
        returning id into v_attendee;
    end if;
    v_ids := v_ids || v_attendee;
  end loop;

  for v_row in select value from jsonb_array_elements(p_items)
  loop
    v_owner := v_ids[(v_row ->> 'owner_index')::int + 1];
    if v_owner is null then
      raise exception 'Every action item needs an owner' using errcode = '22023';
    end if;
    insert into public.action_items
      (organization_id, meeting_id, owner_attendee_id, title, due_date, priority, source_quote)
      values (p_organization_id, v_meeting, v_owner, btrim(v_row ->> 'title'),
        (v_row ->> 'due_date')::date, (v_row ->> 'priority')::public.task_priority,
        nullif(btrim(v_row ->> 'quote'), ''));
  end loop;

  return v_meeting;
end;
$$;
revoke all on function public.save_meeting(uuid, text, date, text, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_meeting(uuid, text, date, text, jsonb, jsonb, uuid) to authenticated;
