create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can read own roles" on public.user_roles
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.date_plans (
  id uuid primary key default gen_random_uuid(),
  plan_date date not null,
  plan_time text not null,
  place text not null,
  food text not null,
  note text,
  created_at timestamptz not null default now()
);
create index date_plans_created_at_idx on public.date_plans (created_at desc);
grant select, delete on public.date_plans to authenticated;
grant all on public.date_plans to service_role;
alter table public.date_plans enable row level security;
create policy "Admins can read date plans" on public.date_plans
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins can delete date plans" on public.date_plans
  for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

insert into public.user_roles (user_id, role)
values ('77fb3e40-096b-42f9-b0e2-7a3eeb87df20', 'admin')
on conflict (user_id, role) do nothing;