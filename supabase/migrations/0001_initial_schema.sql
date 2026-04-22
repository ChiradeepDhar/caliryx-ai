-- Calify AI initial schema
-- Run in Supabase SQL editor, or via `supabase db push` if using the CLI.

create extension if not exists "uuid-ossp";
create extension if not exists citext;
create extension if not exists pg_trgm;

-- ============================================================
-- profiles — one row per auth.users, created automatically
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username citext unique,
  display_name text,
  avatar_url text,
  date_of_birth date,
  sex text check (sex in ('male', 'female', 'other')),
  height_cm numeric(5, 2),
  activity_level text check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  goal text check (goal in ('lose', 'maintain', 'gain')),
  daily_calorie_goal integer,
  protein_goal_g integer,
  carbs_goal_g integer,
  fat_goal_g integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ============================================================
-- foods — catalog (custom user entries + imported USDA/OFF rows)
-- ============================================================
create table if not exists public.foods (
  id uuid primary key default uuid_generate_v4(),
  source text not null check (source in ('custom', 'usda', 'off', 'branded')),
  source_id text,
  name text not null,
  brand text,
  barcode text,
  serving_size_g numeric(8, 2) not null,
  serving_description text,
  calories numeric(8, 2) not null,
  protein_g numeric(8, 2) not null default 0,
  carbs_g numeric(8, 2) not null default 0,
  fat_g numeric(8, 2) not null default 0,
  fiber_g numeric(8, 2),
  sugar_g numeric(8, 2),
  sodium_mg numeric(8, 2),
  created_by uuid references auth.users(id) on delete set null,
  is_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists foods_barcode_idx on public.foods (barcode) where barcode is not null;
create index if not exists foods_source_source_id_idx on public.foods (source, source_id);
create index if not exists foods_name_trgm_idx on public.foods using gin (name gin_trgm_ops);

-- ============================================================
-- food_logs — one row per food eaten by a user on a given day
-- ============================================================
create table if not exists public.food_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  food_id uuid not null references public.foods(id) on delete restrict,
  log_date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  servings numeric(6, 3) not null default 1,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists food_logs_user_date_idx on public.food_logs (user_id, log_date desc);

-- ============================================================
-- exercises — library + user-created
-- ============================================================
create table if not exists public.exercises (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  category text not null check (category in ('strength', 'cardio', 'mobility', 'sport', 'other')),
  muscle_groups text[] not null default '{}',
  equipment text,
  instructions text,
  created_by uuid references auth.users(id) on delete set null,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists exercises_name_trgm_idx on public.exercises using gin (name gin_trgm_ops);

-- ============================================================
-- workouts + sets
-- ============================================================
create table if not exists public.workouts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  notes text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists workouts_user_started_idx on public.workouts (user_id, started_at desc);

create table if not exists public.workout_sets (
  id uuid primary key default uuid_generate_v4(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete restrict,
  set_index integer not null,
  reps integer,
  weight_kg numeric(7, 2),
  duration_s integer,
  distance_m numeric(10, 2),
  rpe numeric(3, 1),
  notes text,
  created_at timestamptz not null default now(),
  unique (workout_id, exercise_id, set_index)
);

create index if not exists workout_sets_workout_idx on public.workout_sets (workout_id);

-- ============================================================
-- measurements
-- ============================================================
create table if not exists public.measurements (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  measured_at timestamptz not null default now(),
  weight_kg numeric(6, 2),
  body_fat_pct numeric(5, 2),
  waist_cm numeric(5, 2),
  chest_cm numeric(5, 2),
  hips_cm numeric(5, 2),
  arm_cm numeric(5, 2),
  thigh_cm numeric(5, 2),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists measurements_user_measured_idx on public.measurements (user_id, measured_at desc);

-- ============================================================
-- progress_photos — metadata; actual image in Supabase Storage bucket 'progress-photos'
-- ============================================================
create table if not exists public.progress_photos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  taken_at timestamptz not null default now(),
  pose text check (pose in ('front', 'side', 'back')),
  created_at timestamptz not null default now()
);

create index if not exists progress_photos_user_taken_idx on public.progress_photos (user_id, taken_at desc);

-- ============================================================
-- friendships + social
-- ============================================================
create table if not exists public.friendships (
  id uuid primary key default uuid_generate_v4(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

drop trigger if exists friendships_touch_updated_at on public.friendships;
create trigger friendships_touch_updated_at
  before update on public.friendships
  for each row execute function public.touch_updated_at();

create table if not exists public.posts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  image_path text,
  kind text not null default 'update' check (kind in ('update', 'workout', 'meal', 'milestone')),
  ref_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists posts_user_created_idx on public.posts (user_id, created_at desc);
create index if not exists posts_created_idx on public.posts (created_at desc);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ============================================================
-- Row Level Security
-- ============================================================
alter table public.profiles enable row level security;
alter table public.foods enable row level security;
alter table public.food_logs enable row level security;
alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_sets enable row level security;
alter table public.measurements enable row level security;
alter table public.progress_photos enable row level security;
alter table public.friendships enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;

-- profiles: users read all (for social), write only their own
drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable" on public.profiles for select using (true);
drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles for update using (auth.uid() = id);
drop policy if exists "profiles self insert" on public.profiles;
create policy "profiles self insert" on public.profiles for insert with check (auth.uid() = id);

-- foods: read any verified food or your own; insert your own custom entries
drop policy if exists "foods readable" on public.foods;
create policy "foods readable" on public.foods for select using (is_verified or created_by = auth.uid() or source <> 'custom');
drop policy if exists "foods insert own" on public.foods;
create policy "foods insert own" on public.foods for insert with check (created_by = auth.uid());
drop policy if exists "foods update own" on public.foods;
create policy "foods update own" on public.foods for update using (created_by = auth.uid());
drop policy if exists "foods delete own" on public.foods;
create policy "foods delete own" on public.foods for delete using (created_by = auth.uid());

-- food_logs: fully private to the user
drop policy if exists "food_logs own" on public.food_logs;
create policy "food_logs own" on public.food_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- exercises: read public or own; write own
drop policy if exists "exercises readable" on public.exercises;
create policy "exercises readable" on public.exercises for select using (is_public or created_by = auth.uid());
drop policy if exists "exercises insert own" on public.exercises;
create policy "exercises insert own" on public.exercises for insert with check (created_by = auth.uid());
drop policy if exists "exercises update own" on public.exercises;
create policy "exercises update own" on public.exercises for update using (created_by = auth.uid());
drop policy if exists "exercises delete own" on public.exercises;
create policy "exercises delete own" on public.exercises for delete using (created_by = auth.uid());

-- workouts & sets: private to user
drop policy if exists "workouts own" on public.workouts;
create policy "workouts own" on public.workouts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "workout_sets own" on public.workout_sets;
create policy "workout_sets own" on public.workout_sets for all using (
  exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid())
) with check (
  exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = auth.uid())
);

-- measurements & photos: private
drop policy if exists "measurements own" on public.measurements;
create policy "measurements own" on public.measurements for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "progress_photos own" on public.progress_photos;
create policy "progress_photos own" on public.progress_photos for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- friendships: visible to either party; writable only by requester initially, either on update
drop policy if exists "friendships read" on public.friendships;
create policy "friendships read" on public.friendships for select using (requester_id = auth.uid() or addressee_id = auth.uid());
drop policy if exists "friendships insert" on public.friendships;
create policy "friendships insert" on public.friendships for insert with check (requester_id = auth.uid());
drop policy if exists "friendships update" on public.friendships;
create policy "friendships update" on public.friendships for update using (requester_id = auth.uid() or addressee_id = auth.uid());
drop policy if exists "friendships delete" on public.friendships;
create policy "friendships delete" on public.friendships for delete using (requester_id = auth.uid() or addressee_id = auth.uid());

-- posts: readable by friends-or-self; writable by author
drop policy if exists "posts read" on public.posts;
create policy "posts read"
  on public.posts for select
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = posts.user_id)
          or (f.addressee_id = auth.uid() and f.requester_id = posts.user_id))
    )
  );
drop policy if exists "posts insert own" on public.posts;
create policy "posts insert own" on public.posts for insert with check (user_id = auth.uid());
drop policy if exists "posts update own" on public.posts;
create policy "posts update own" on public.posts for update using (user_id = auth.uid());
drop policy if exists "posts delete own" on public.posts;
create policy "posts delete own" on public.posts for delete using (user_id = auth.uid());

-- post_likes: readable by whoever can read the post; writable by self
drop policy if exists "post_likes read" on public.post_likes;
create policy "post_likes read" on public.post_likes for select using (true);
drop policy if exists "post_likes insert" on public.post_likes;
create policy "post_likes insert" on public.post_likes for insert with check (user_id = auth.uid());
drop policy if exists "post_likes delete" on public.post_likes;
create policy "post_likes delete" on public.post_likes for delete using (user_id = auth.uid());
