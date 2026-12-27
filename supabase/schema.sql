-- Dati personali di My Travel Quest.
-- Si può eseguire più volte: non cancella nulla di ciò che esiste già.

create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  place_key text not null check (char_length(place_key) between 1 and 80),
  destination_id text not null,
  place_id text not null,
  -- Etichette di riserva, usate solo se il luogo sparisce dal catalogo.
  place_name text not null,
  destination_name text not null,
  priority smallint not null default 2 check (priority between 1 and 3),
  created_at timestamptz not null default now(),
  primary key (user_id, place_key)
);

create table if not exists public.visits (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  place_key text not null check (char_length(place_key) between 1 and 80),
  destination_id text not null,
  place_id text not null,
  place_name text not null,
  destination_name text not null,
  -- Non più usata: gli anni si segnano per destinazione, in trips.
  visited_on date,
  rating smallint check (rating between 1 and 5),
  comment text,
  notes text,
  created_at timestamptz not null default now(),
  primary key (user_id, place_key)
);

create table if not exists public.drive_links (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  destination_id text not null,
  destination_name text not null,
  url text not null check (url ~ '^https://drive\.google\.com/'),
  primary key (user_id, destination_id)
);

-- Anni dei viaggi in ogni destinazione; un anno ripetuto vale due viaggi.
create table if not exists public.trips (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  destination_id text not null,
  destination_name text not null,
  years smallint[] not null check (cardinality(years) between 1 and 200 and 1900 <= all (years) and 2200 >= all (years)),
  primary key (user_id, destination_id)
);

create table if not exists public.custom_places (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  place_id text not null check (place_id ~ '^C'),
  destination_id text not null,
  destination_name text not null,
  name text not null check (char_length(name) between 1 and 200),
  category text not null,
  description text,
  lat double precision check (lat between -90 and 90),
  lon double precision check (lon between -180 and 180),
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);

-- Ogni persona vede e modifica soltanto le proprie righe.
do $$
declare
  name text;
begin
  foreach name in array array['favorites', 'visits', 'drive_links', 'trips', 'custom_places'] loop
    execute format('alter table public.%I enable row level security', name);
    execute format('revoke all on public.%I from anon', name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', name);
    execute format('drop policy if exists "Solo le proprie righe" on public.%I', name);
    execute format(
      'create policy "Solo le proprie righe" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', name);
  end loop;
end $$;
