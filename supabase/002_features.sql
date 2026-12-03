-- Nuestro Día · v2: mascota, notas, súper, gastos, mimos, fechas, recordatorios, reacciones,
-- hábitos nuevos y personalización. Solo agrega; no borra datos. Se puede ejecutar varias veces.

-- ---------- Hábitos nuevos ----------
alter table public.habits drop constraint if exists habits_kind_check;
alter table public.habits add constraint habits_kind_check check (kind in
  ('water','pill','vitamin','exercise','walk','sleep','fruit','read','meditate','skin','other'));
alter table public.habits drop constraint if exists habits_goal_check;
alter table public.habits add constraint habits_goal_check check (goal between 1 and 1000);
alter table public.habits add column if not exists step int not null default 1;
alter table public.habits drop constraint if exists habits_step_check;
alter table public.habits add constraint habits_step_check check (step between 1 and 240);
alter table public.habits add column if not exists insist boolean not null default false;

alter table public.taps add column if not exists amount int not null default 1;
alter table public.taps drop constraint if exists taps_amount_check;
alter table public.taps add constraint taps_amount_check check (amount between 1 and 240);

-- ---------- Personalización ----------
alter table public.profiles add column if not exists color text not null default '';
grant update (nick, tz, color) on public.profiles to authenticated;

alter table public.couples add column if not exists settings jsonb not null default '{}'::jsonb;
drop policy if exists couples_update on public.couples;
create policy couples_update on public.couples for update to authenticated
  using (id = public.my_couple()) with check (id = public.my_couple());
revoke update on public.couples from anon, authenticated;
grant update (settings) on public.couples to authenticated;

-- ---------- Mascota ----------
create table if not exists public.pets (
  couple_id uuid primary key references public.couples on delete cascade,
  name text not null default '' check (char_length(name) <= 24),
  photo text check (photo is null or char_length(photo) <= 400000),
  pats int not null default 0,
  born_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.pat_pet() returns int
language plpgsql security definer set search_path = public as $$
declare v int;
begin
  if public.my_couple() is null then raise exception 'no_couple'; end if;
  insert into pets (couple_id, pats) values (public.my_couple(), 1)
    on conflict (couple_id) do update set pats = pets.pats + 1
    returning pats into v;
  return v;
end $$;

-- ---------- Notas compartidas ----------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  title text not null default '' check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 20000),
  pinned boolean not null default false,
  updated_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Supermercado ----------
create table if not exists public.shop_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  qty text not null default '' check (char_length(qty) <= 20),
  done boolean not null default false,
  added_by uuid default auth.uid() references auth.users on delete set null,
  done_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now(),
  done_at timestamptz
);

-- ---------- Gastos ----------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  kind text not null default 'expense' check (kind in ('expense','settle')),
  paid_by uuid not null references auth.users on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  description text not null default '' check (char_length(description) <= 80),
  category text not null default 'otros',
  split text not null default 'half' check (split in ('half','payer','other')),
  spent_on date not null default current_date,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists expenses_couple_day on public.expenses (couple_id, spent_on);

-- ---------- Mimos ----------
create table if not exists public.mimos (
  id bigint generated always as identity primary key,
  couple_id uuid not null references public.couples on delete cascade,
  from_user uuid not null default auth.uid() references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  kind text not null check (char_length(kind) <= 20),
  at timestamptz not null default now()
);
create index if not exists mimos_couple_at on public.mimos (couple_id, at);

create or replace function public.pet_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'taps',  (select count(*) from taps   where couple_id = public.my_couple()),
    'mimos', (select count(*) from mimos  where couple_id = public.my_couple()),
    'pats',  coalesce((select pats from pets where couple_id = public.my_couple()), 0),
    'days',  (select count(distinct day) from taps where couple_id = public.my_couple())
  )
$$;

-- ---------- Fechas especiales ----------
create table if not exists public.special_dates (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  date date not null,
  kind text not null default 'plan' check (kind in ('anniversary','birthday','plan','other')),
  yearly boolean not null default false,
  created_by uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Recordatorios ----------
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  created_by uuid default auth.uid() references auth.users on delete set null,
  for_user uuid references auth.users on delete cascade,
  text text not null check (char_length(text) between 1 and 120),
  due_at timestamptz not null,
  repeat text not null default 'none' check (repeat in ('none','daily','weekly','monthly')),
  done boolean not null default false,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Reacciones ----------
create table if not exists public.reactions (
  id bigint generated always as identity primary key,
  couple_id uuid not null references public.couples on delete cascade,
  from_user uuid not null default auth.uid() references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  habit_id uuid not null references public.habits on delete cascade,
  day date not null,
  emoji text not null check (char_length(emoji) <= 8),
  at timestamptz not null default now(),
  unique (from_user, habit_id, day)
);

-- ---------- Seguridad ----------
do $$
declare t text;
begin
  foreach t in array array['pets','notes','shop_items','expenses','special_dates','reminders'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_all', t);
    execute format('create policy %I on public.%I for all to authenticated using (couple_id = public.my_couple()) with check (couple_id = public.my_couple())', t || '_all', t);
  end loop;
end $$;

alter table public.mimos enable row level security;
drop policy if exists mimos_read on public.mimos;
create policy mimos_read on public.mimos for select to authenticated using (couple_id = public.my_couple());
drop policy if exists mimos_insert on public.mimos;
create policy mimos_insert on public.mimos for insert to authenticated
  with check (couple_id = public.my_couple() and from_user = auth.uid());

alter table public.reactions enable row level security;
drop policy if exists reactions_read on public.reactions;
create policy reactions_read on public.reactions for select to authenticated using (couple_id = public.my_couple());
drop policy if exists reactions_write on public.reactions;
create policy reactions_write on public.reactions for all to authenticated
  using (from_user = auth.uid()) with check (couple_id = public.my_couple() and from_user = auth.uid());

revoke execute on function public.pat_pet() from anon;
revoke execute on function public.pet_stats() from anon;
grant execute on function public.pat_pet() to authenticated;
grant execute on function public.pet_stats() to authenticated;

-- ---------- Tiempo real ----------
do $$
declare t text;
begin
  foreach t in array array['couples','pets','notes','shop_items','expenses','mimos','special_dates','reminders','reactions'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
