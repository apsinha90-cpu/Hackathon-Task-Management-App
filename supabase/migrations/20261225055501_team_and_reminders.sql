-- Team members and invitations, a required email for every task owner, and
-- reminder emails about 24 hours before a task is due.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Organization time zone: decides when "9:00 the day before" is ------------

alter table public.organizations add column timezone text not null default 'UTC';

create function private.check_timezone()
returns trigger language plpgsql set search_path = ''
as $$
begin
  perform now() at time zone new.timezone; -- Raises an error if the zone is unknown.
  return new;
end;
$$;
create trigger organizations_check_timezone
  before insert or update of timezone on public.organizations
  for each row execute function private.check_timezone();

-- Members --------------------------------------------------------------------

alter table public.organization_members
  add column email text,
  add column name text check (char_length(btrim(name)) between 1 and 120);
update public.organization_members m
  set email = u.email from auth.users u where u.id = m.user_id;
alter table public.organization_members alter column email set not null;

create function private.is_org_owner(org uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = org and m.user_id = (select auth.uid()) and m.role = 'owner'
  );
$$;
revoke all on function private.is_org_owner(uuid) from public;
grant execute on function private.is_org_owner(uuid) to authenticated;

create policy "Owners update their organization" on public.organizations
  for update to authenticated
  using (private.is_org_owner(id)) with check (private.is_org_owner(id));
grant update (timezone) on public.organizations to authenticated;

create policy "Members update their own name" on public.organization_members
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant update (name) on public.organization_members to authenticated;

-- Owners cannot remove themselves, so an organization always keeps one.
create policy "Owners remove other members" on public.organization_members
  for delete to authenticated
  using (private.is_org_owner(organization_id) and user_id <> (select auth.uid()));
grant delete on public.organization_members to authenticated;

-- Invitations: the invited person joins after signing in with that address ---

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(email) between 3 and 254),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);
create index organization_invitations_email_idx on public.organization_invitations (email);

alter table public.organization_invitations enable row level security;
create policy "Members read invitations" on public.organization_invitations
  for select to authenticated using (private.is_org_member(organization_id));
create policy "Owners create invitations" on public.organization_invitations
  for insert to authenticated
  with check (private.is_org_owner(organization_id) and created_by = (select auth.uid()));
create policy "Owners delete invitations" on public.organization_invitations
  for delete to authenticated using (private.is_org_owner(organization_id));
revoke all on public.organization_invitations from anon, authenticated;
grant select, insert, delete on public.organization_invitations to authenticated;

-- Invitations sent to the caller's own confirmed email address.
create function public.my_invitations()
returns table (id uuid, organization_name text)
language sql stable security definer set search_path = ''
as $$
  select i.id, o.name
  from public.organization_invitations i
  join public.organizations o on o.id = i.organization_id
  join auth.users u on u.id = (select auth.uid())
    and u.email_confirmed_at is not null and lower(u.email) = i.email
  order by i.created_at;
$$;

create function public.accept_invitation(p_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_org uuid;
  v_name text;
begin
  -- Deleting first means an invitation can only be used once.
  delete from public.organization_invitations i using auth.users u
    where i.id = p_id and u.id = auth.uid()
      and u.email_confirmed_at is not null and lower(u.email) = i.email
    returning i.organization_id, i.name into v_org, v_name;
  if v_org is null then
    raise exception 'Invitation not found' using errcode = 'P0002';
  end if;
  insert into public.organization_members (organization_id, user_id, email, name)
    select v_org, u.id, u.email, v_name from auth.users u where u.id = auth.uid()
    on conflict do nothing;
  return v_org;
end;
$$;

drop function public.create_organization(text);
create function public.create_organization(p_name text, p_user_name text, p_timezone text)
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
  insert into public.organizations (name, created_by, timezone)
    values (btrim(p_name), v_user, p_timezone) returning id into v_org;
  insert into public.organization_members (organization_id, user_id, role, email, name)
    select v_org, u.id, 'owner', u.email, btrim(p_user_name) from auth.users u where u.id = v_user;
  return v_org;
end;
$$;

revoke all on function public.my_invitations() from public, anon;
revoke all on function public.accept_invitation(uuid) from public, anon;
revoke all on function public.create_organization(text, text, text) from public, anon;
grant execute on function public.my_invitations() to authenticated;
grant execute on function public.accept_invitation(uuid) to authenticated;
grant execute on function public.create_organization(text, text, text) to authenticated;

-- Every task owner needs an email address (PRD requirement 14). Tasks saved
-- before this rule keep their owner until someone adds the address.

create function private.require_owner_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.attendees a where a.id = new.owner_attendee_id and a.email is null
  ) then
    raise exception 'A task owner needs an email address' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger action_items_owner_email
  before insert or update of owner_attendee_id on public.action_items
  for each row execute function private.require_owner_email();

create function private.keep_owner_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.action_items i where i.owner_attendee_id = new.id) then
    raise exception 'A task owner needs an email address' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger attendees_keep_owner_email
  before update of email on public.attendees
  for each row when (new.email is null and old.email is not null)
  execute function private.keep_owner_email();

-- Reminders ------------------------------------------------------------------

-- One row per task, due date and address, so rescheduling or reassigning a task
-- leads to a new reminder and nothing is sent twice.
create table public.task_reminders (
  action_item_id uuid not null references public.action_items (id) on delete cascade,
  due_date date not null,
  email text not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  attempts int not null default 1,
  request_id bigint,
  error text,
  updated_at timestamptz not null default now(),
  primary key (action_item_id, due_date, email)
);
create index task_reminders_org_idx on public.task_reminders (organization_id);

alter table public.task_reminders enable row level security;
create policy "Members read reminders" on public.task_reminders
  for select to authenticated using (private.is_org_member(organization_id));
revoke all on public.task_reminders from anon, authenticated;
grant select on public.task_reminders to authenticated;

-- Runs every 5 minutes. Does nothing until the Vault secret resend_api_key
-- exists. Optional secrets: reminder_from (sender) and app_url (link).
create function private.send_due_reminders()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_key text;
  v_from text;
  v_url text;
  v_task record;
  v_count int := 0;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'resend_api_key';
  if v_key is null then
    return 0;
  end if;
  select decrypted_secret into v_from from vault.decrypted_secrets where name = 'reminder_from';
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'app_url';

  -- Record how earlier requests ended. Requests go out after this function
  -- commits, so their results are only visible to a later run.
  update public.task_reminders r
    set status = case when h.status_code between 200 and 299 then 'sent' else 'failed' end,
      error = case when h.status_code between 200 and 299 then null
        else left(coalesce(h.error_msg, h.status_code || ' ' || h.content, 'No response'), 500) end,
      updated_at = now()
    from net._http_response h
    where h.id = r.request_id and r.status = 'queued';
  update public.task_reminders
    set status = 'failed', error = 'No response', updated_at = now()
    where status = 'queued' and updated_at < now() - interval '30 minutes';

  for v_task in
    select i.id, i.organization_id, i.due_date, i.priority, a.email, a.name as owner_name,
      regexp_replace(i.title, '[[:cntrl:]]+', ' ', 'g') as title,
      regexp_replace(m.title, '[[:cntrl:]]+', ' ', 'g') as meeting_title
    from public.action_items i
    join public.organizations o on o.id = i.organization_id
    join public.attendees a on a.id = i.owner_attendee_id
    join public.meetings m on m.id = i.meeting_id
    left join public.task_reminders r
      on r.action_item_id = i.id and r.due_date = i.due_date and r.email = a.email
    where i.status <> 'done'
      and a.email is not null
      and i.due_date = (now() at time zone o.timezone)::date + 1
      and (now() at time zone o.timezone)::time >= time '09:00'
      and (r.status is null
        or (r.status = 'failed' and r.attempts < 5 and r.updated_at < now() - interval '30 minutes'))
    order by coalesce(r.attempts, 0), i.due_date, i.id
    limit 2 -- Stays under Resend's requests-per-second limit.
  loop
    insert into public.task_reminders as r
      (action_item_id, due_date, email, organization_id, request_id)
      values (v_task.id, v_task.due_date, v_task.email, v_task.organization_id,
        net.http_post(
          url := 'https://api.resend.com/emails',
          headers := jsonb_build_object(
            'Authorization', 'Bearer ' || v_key,
            'Content-Type', 'application/json',
            -- Resend drops a repeated key, so a retry cannot send a second copy.
            'Idempotency-Key', v_task.id || '/' || v_task.due_date || '/' || md5(v_task.email)),
          body := jsonb_build_object(
            'from', coalesce(v_from, 'Task Manager <onboarding@resend.dev>'),
            'to', jsonb_build_array(v_task.email),
            'subject', 'Due tomorrow: ' || left(v_task.title, 150),
            'text', concat_ws(E'\n',
              'Hi ' || v_task.owner_name || ',', '',
              'This task is due tomorrow, ' || to_char(v_task.due_date, 'FMDay, FMDD FMMonth YYYY') || '.', '',
              'Task: ' || v_task.title,
              'Priority: ' || v_task.priority,
              'From the meeting: ' || v_task.meeting_title,
              case when v_url is not null then E'\nSee all tasks: ' || v_url end)),
          timeout_milliseconds := 15000))
      on conflict (action_item_id, due_date, email) do update
        set status = 'queued', attempts = r.attempts + 1, error = null,
          request_id = excluded.request_id, updated_at = now();
    v_count := v_count + 1;
  end loop;

  delete from cron.job_run_details d using cron.job j
    where j.jobid = d.jobid and j.jobname = 'send-due-reminders'
      and d.end_time < now() - interval '7 days';
  return v_count;
end;
$$;
revoke all on function private.send_due_reminders() from public;

select cron.schedule('send-due-reminders', '*/5 * * * *', 'select private.send_due_reminders()');
