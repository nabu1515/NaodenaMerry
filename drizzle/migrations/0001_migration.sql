create table public.photos (
  id uuid primary key default gen_random_uuid(),
  slot text not null default 'gallery',
  storage_path text not null unique,
  created_at timestamptz not null default now()
);
create index photos_slot_created_at_idx on public.photos (slot, created_at);
grant select on public.photos to anon;
grant select on public.photos to authenticated;
grant all on public.photos to service_role;
alter table public.photos enable row level security;
create policy "Anyone can see the photos" on public.photos
  for select to anon, authenticated using (true);

create or replace function public.validate_photo_slot()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.slot not in ('hero', 'gallery') then
    raise exception 'Unknown photo slot';
  end if;
  return new;
end $$;
create trigger photos_validate_slot before insert or update on public.photos
  for each row execute function public.validate_photo_slot();