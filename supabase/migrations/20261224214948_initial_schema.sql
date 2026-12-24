-- Task Manager: organizations, meetings, attendees and action items.
-- Every table is protected by row level security: a signed-in user only sees
-- data belonging to organizations they are a member of.

create type public.member_role as enum ('owner', 'member');
create type public.task_priority as enum ('low', 'medium', 'high');
create type public.task_status as enum ('todo', 'in_progress', 'done');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Links users to organizations. Row level security depends on it.
create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  meeting_date date not null,
  notes text not null default '',
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);

create table public.attendees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  meeting_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text check (email is null or char_length(email) <= 254),
  created_at timestamptz not null default now(),
  unique (id, meeting_id),
  foreign key (meeting_id, organization_id)
    references public.meetings (id, organization_id) on delete cascade
);

create table public.action_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  meeting_id uuid not null,
  -- Null only if the attendee is removed after the item was saved.
  owner_attendee_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 500),
  due_date date not null, -- PRD requirement 8: every saved task has a due date
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'todo',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (meeting_id, organization_id)
    references public.meetings (id, organization_id) on delete cascade,
  -- The owner must be an attendee of the same meeting.
  foreign key (owner_attendee_id, meeting_id)
    references public.attendees (id, meeting_id) on delete set null (owner_attendee_id)
);

create index organization_members_user_idx on public.organization_members (user_id);
create index meetings_org_date_idx on public.meetings (organization_id, meeting_date desc);
create index attendees_meeting_idx on public.attendees (meeting_id);
create index action_items_meeting_idx on public.action_items (meeting_id);
create index action_items_owner_idx on public.action_items (owner_attendee_id);
create index action_items_org_status_due_idx
  on public.action_items (organization_id, status, due_date);

-- Helpers live outside the API-exposed "public" schema.
create schema if not exists private;
grant usage on schema private to authenticated;

-- Security definer avoids recursive policies on organization_members.
create function private.is_org_member(org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_org_member(uuid) from public;
grant execute on function private.is_org_member(uuid) to authenticated;

create function private.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger action_items_touch before update on public.action_items
  for each row execute function private.touch_updated_at();

-- Row level security -------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.meetings enable row level security;
alter table public.attendees enable row level security;
alter table public.action_items enable row level security;

-- Organizations and memberships are only created through create_organization().
create policy "Members read their organizations" on public.organizations
  for select to authenticated using (private.is_org_member(id));
create policy "Members read memberships" on public.organization_members
  for select to authenticated using (private.is_org_member(organization_id));

create policy "Members read meetings" on public.meetings
  for select to authenticated using (private.is_org_member(organization_id));
create policy "Members create meetings" on public.meetings
  for insert to authenticated
  with check (private.is_org_member(organization_id) and created_by = (select auth.uid()));
create policy "Members update meetings" on public.meetings
  for update to authenticated
  using (private.is_org_member(organization_id))
  with check (private.is_org_member(organization_id));
create policy "Members delete meetings" on public.meetings
  for delete to authenticated using (private.is_org_member(organization_id));

create policy "Members manage attendees" on public.attendees
  for all to authenticated
  using (private.is_org_member(organization_id))
  with check (private.is_org_member(organization_id));
create policy "Members manage action items" on public.action_items
  for all to authenticated
  using (private.is_org_member(organization_id))
  with check (private.is_org_member(organization_id));

-- Explicit grants: signed-in users only, nothing for anonymous visitors.
revoke all on public.organizations, public.organization_members, public.meetings,
  public.attendees, public.action_items from anon, authenticated;
grant select on public.organizations, public.organization_members to authenticated;
grant select, insert, delete on public.meetings, public.attendees, public.action_items
  to authenticated;
grant update (title, meeting_date, notes) on public.meetings to authenticated;
grant update (name, email) on public.attendees to authenticated;
grant update (title, owner_attendee_id, due_date, priority, status)
  on public.action_items to authenticated;

-- RPCs ---------------------------------------------------------------------

-- Creates an organization and makes the caller its owner.
create function public.create_organization(p_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_org uuid;
begin
  if v_user is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  insert into public.organizations (name, created_by)
    values (btrim(p_name), v_user) returning id into v_org;
  insert into public.organization_members (organization_id, user_id, role)
    values (v_org, v_user, 'owner');
  return v_org;
end;
$$;

-- Saves a meeting, its attendees and reviewed action items in one transaction.
-- Runs as the caller, so row level security applies. Each item points to its
-- owner by zero-based position in p_attendees.
create function public.save_meeting(
  p_organization_id uuid,
  p_title text,
  p_meeting_date date,
  p_notes text,
  p_attendees jsonb,
  p_items jsonb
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
  insert into public.meetings (organization_id, title, meeting_date, notes)
    values (p_organization_id, btrim(p_title), p_meeting_date, p_notes)
    returning id into v_meeting;

  for v_row in select value from jsonb_array_elements(p_attendees) with ordinality order by ordinality
  loop
    insert into public.attendees (organization_id, meeting_id, name, email)
      values (p_organization_id, v_meeting, btrim(v_row ->> 'name'), nullif(btrim(v_row ->> 'email'), ''))
      returning id into v_attendee;
    v_ids := v_ids || v_attendee;
  end loop;

  for v_row in select value from jsonb_array_elements(p_items)
  loop
    v_owner := v_ids[(v_row ->> 'owner_index')::int + 1];
    if v_owner is null then
      raise exception 'Every action item needs an owner' using errcode = '22023';
    end if;
    insert into public.action_items
      (organization_id, meeting_id, owner_attendee_id, title, due_date, priority)
      values (p_organization_id, v_meeting, v_owner, btrim(v_row ->> 'title'),
        (v_row ->> 'due_date')::date, (v_row ->> 'priority')::public.task_priority);
  end loop;

  return v_meeting;
end;
$$;

revoke all on function public.create_organization(text) from public, anon;
revoke all on function public.save_meeting(uuid, text, date, text, jsonb, jsonb) from public, anon;
grant execute on function public.create_organization(text) to authenticated;
grant execute on function public.save_meeting(uuid, text, date, text, jsonb, jsonb) to authenticated;
