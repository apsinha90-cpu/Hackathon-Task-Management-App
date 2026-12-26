-- Microsoft To Do features: categories & sub-categories, urgent flag,
-- per-task reminders, and per-user Outlook/Gmail email connections.

-- 1. Categories & sub-categories -------------------------------------------

create table public.task_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  parent_id uuid references public.task_categories (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null default '#4b5563' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);

create index task_categories_org_idx on public.task_categories (organization_id, parent_id, sort_order, name);

alter table public.task_categories enable row level security;
create policy "Members manage categories" on public.task_categories
  for all to authenticated
  using (private.is_org_member(organization_id))
  with check (private.is_org_member(organization_id));

revoke all on public.task_categories from anon, authenticated;
grant select, insert, update, delete on public.task_categories to authenticated;

-- Seeds starter categories (Work, Personal -> Home repairs, Kids) once.
create function public.seed_default_categories(p_organization_id uuid)
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  v_work uuid;
  v_personal uuid;
begin
  if exists (select 1 from public.task_categories where organization_id = p_organization_id) then
    return;
  end if;

  insert into public.task_categories (organization_id, name, color, sort_order)
    values (p_organization_id, 'Work', '#2563eb', 10)
    returning id into v_work;

  insert into public.task_categories (organization_id, parent_id, name, color, sort_order)
    values
      (p_organization_id, v_work, 'Projects', '#3b82f6', 11),
      (p_organization_id, v_work, 'Follow-ups', '#0ea5e9', 12);

  insert into public.task_categories (organization_id, name, color, sort_order)
    values (p_organization_id, 'Personal', '#16a34a', 20)
    returning id into v_personal;

  insert into public.task_categories (organization_id, parent_id, name, color, sort_order)
    values
      (p_organization_id, v_personal, 'Home repairs', '#f59e0b', 21),
      (p_organization_id, v_personal, 'Kids', '#ec4899', 22);
end;
$$;
revoke all on function public.seed_default_categories(uuid) from public, anon;
grant execute on function public.seed_default_categories(uuid) to authenticated;

-- 2. Urgent flag, category, and custom reminder time on tasks ---------------

alter table public.action_items
  add column is_urgent boolean not null default false,
  add column reminder_at timestamptz,
  add column category_id uuid references public.task_categories (id) on delete set null;

create index action_items_category_idx on public.action_items (category_id);
create index action_items_urgent_idx on public.action_items (organization_id, is_urgent) where is_urgent = true;

grant update (is_urgent, reminder_at, category_id) on public.action_items to authenticated;

-- Allow logging urgent/category/reminder changes in task_events.
alter table public.task_events drop constraint if exists task_events_field_check;
alter table public.task_events add constraint task_events_field_check
  check (field in ('created', 'status', 'due_date', 'priority', 'title', 'owner', 'is_urgent', 'category', 'reminder'));

-- 3. Outlook & Gmail connections per user -----------------------------------

create table public.user_email_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('outlook', 'gmail')),
  account_email text not null check (char_length(btrim(account_email)) between 3 and 254),
  status text not null default 'pending_oauth' check (status in ('connected', 'pending_oauth')),
  reminders_enabled boolean not null default true,
  daily_digest_enabled boolean not null default true,
  daily_digest_time text not null default '07:00' check (daily_digest_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  weekly_recap_enabled boolean not null default true,
  weekly_recap_day text not null default 'friday' check (weekly_recap_day in ('friday', 'sunday', 'monday')),
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, organization_id, provider)
);

create index user_email_connections_user_idx on public.user_email_connections (user_id, organization_id);

create trigger user_email_connections_touch before update on public.user_email_connections
  for each row execute function private.touch_updated_at();

alter table public.user_email_connections enable row level security;
create policy "Users manage their own email connections" on public.user_email_connections
  for all to authenticated
  using (user_id = (select auth.uid()) and private.is_org_member(organization_id))
  with check (user_id = (select auth.uid()) and private.is_org_member(organization_id));

revoke all on public.user_email_connections from anon, authenticated;
grant select, insert, update, delete on public.user_email_connections to authenticated;
