
-- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  avatar_url text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles read all authed" on public.profiles for select to authenticated using (true);
create policy "profiles update own" on public.profiles for update to authenticated using (auth.uid() = id);
create policy "profiles insert own" on public.profiles for insert to authenticated with check (auth.uid() = id);

-- trigger to create profile
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- rooms
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  video_url text,
  video_title text,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.rooms enable row level security;

-- room_members
create table public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
alter table public.room_members enable row level security;

-- helper function: is member?
create or replace function public.is_room_member(_room_id uuid, _user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.room_members where room_id = _room_id and user_id = _user_id);
$$;

-- rooms policies
create policy "rooms select if member or owner" on public.rooms
  for select to authenticated
  using (owner_id = auth.uid() or public.is_room_member(id, auth.uid()));
create policy "rooms insert own" on public.rooms
  for insert to authenticated with check (owner_id = auth.uid());
create policy "rooms update owner" on public.rooms
  for update to authenticated using (owner_id = auth.uid());
create policy "rooms delete owner" on public.rooms
  for delete to authenticated using (owner_id = auth.uid());

-- auto-add owner as member
create or replace function public.add_owner_as_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.room_members (room_id, user_id) values (new.id, new.owner_id);
  return new;
end;
$$;
create trigger on_room_created
  after insert on public.rooms
  for each row execute function public.add_owner_as_member();

-- room_members policies
create policy "room_members select if member" on public.room_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_room_member(room_id, auth.uid()));
create policy "room_members insert self" on public.room_members
  for insert to authenticated with check (user_id = auth.uid());
create policy "room_members delete self or owner" on public.room_members
  for delete to authenticated using (
    user_id = auth.uid() or
    exists(select 1 from public.rooms where id = room_id and owner_id = auth.uid())
  );

-- messages
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
create index messages_room_idx on public.messages(room_id, created_at);

create policy "messages select if member" on public.messages
  for select to authenticated using (public.is_room_member(room_id, auth.uid()));
create policy "messages insert if member" on public.messages
  for insert to authenticated with check (
    user_id = auth.uid() and public.is_room_member(room_id, auth.uid())
  );

-- realtime
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.room_members;
