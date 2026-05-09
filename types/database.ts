// Hand-written DB types that mirror migrations 0001 + 0002.
// Replace with `supabase gen types typescript --project-id <id>` output once
// the schema stabilises. Kept flat (no self-references) so Supabase's inference
// doesn't collapse Insert/Update payloads to `never`.

// ---------- Row types ----------

export type DietPreference = 'veg' | 'eggetarian' | 'pescetarian' | 'non_veg';

export type Motivation =
  | 'lose_weight'
  | 'build_muscle'
  | 'eat_healthier'
  | 'track_macros'
  | 'sports_performance'
  | 'manage_condition'
  | 'just_curious';

// ---------- Expanded onboarding Q&A (migration 0009) ----------
// These are kept as short text enums so downstream personalisation code
// (and future LLM prompt assembly) never has to defend against unexpected
// values. All nullable — each screen is skip-safe.

export type MealsPerDay = '2' | '3' | '4' | '5_plus' | 'irregular';

export type CuisinePreference =
  | 'north_indian'
  | 'south_indian'
  | 'east_indian'
  | 'west_indian'
  | 'pan_indian'
  | 'international'
  | 'no_preference';

export type CookingTime = 'under_15' | '15_30' | '30_60' | 'love_cooking' | 'dont_cook';

export type EatOutFrequency = 'rarely' | 'weekly' | 'multiple_weekly' | 'daily';

export type WorkoutFrequency = 'none' | '1_2' | '3_4' | '5_plus';

export type SleepHours = 'under_6' | '6_7' | '7_8' | '8_plus';

export type StressLevel = 'low' | 'moderate' | 'high' | 'very_high';

export type BiggestChallenge =
  | 'snacking'
  | 'portion_control'
  | 'emotional_eating'
  | 'eating_out'
  | 'no_time_to_cook'
  | 'inconsistency'
  | 'lack_of_knowledge';

// ---------- Fasting (migration 0011) ----------
// Pillar 4 / India moat. Many users practice intermittent fasting; we use
// this enum to drive the eating-window banner on the Nutrition tab and to
// suppress the "you haven't logged anything today" nudge during fast blocks.
// 'none' = user explicitly disabled fasting; NULL = never set.
export type FastingMode = 'none' | '16_8' | '18_6' | '20_4' | 'omad';

export type ProfileRow = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  sex: 'male' | 'female' | 'other' | null;
  height_cm: number | null;
  activity_level: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active' | null;
  goal: 'lose' | 'maintain' | 'gain' | null;
  daily_calorie_goal: number | null;
  protein_goal_g: number | null;
  carbs_goal_g: number | null;
  fat_goal_g: number | null;
  // Added in migration 0008. Drives the default food-search filter and the
  // personalised onboarding copy. Nullable — existing profiles predate it.
  diet_preference: DietPreference | null;
  motivation: Motivation | null;
  // Added in migration 0009. Expanded Q&A so custom-plan logic has enough
  // context to generate meaningful recommendations. All nullable / skip-safe.
  meals_per_day: MealsPerDay | null;
  cuisine_preference: CuisinePreference | null;
  cooking_time: CookingTime | null;
  eat_out_frequency: EatOutFrequency | null;
  workout_frequency: WorkoutFrequency | null;
  sleep_hours: SleepHours | null;
  stress_level: StressLevel | null;
  biggest_challenge: BiggestChallenge | null;
  // Added in migration 0011. NULL = never set; 'none' = explicitly off; the
  // four fasting protocols drive the Nutrition tab eating-window banner.
  fasting_mode: FastingMode | null;
  // Optional override for eating-window start hour (0-23). NULL = derive
  // from `fasting_mode` defaults (see lib/fitness/fasting.ts).
  eating_window_start_hour: number | null;
  // Added in migration 0018. Expo push token (form: ExponentPushToken[xxx]).
  // Read access revoked from `authenticated` at the column-grant level —
  // even friends can't see each other's tokens. Only SECURITY DEFINER
  // trigger functions read it server-side. Written by the user themselves
  // via lib/push.ts on auth-state change.
  expo_push_token: string | null;
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type DietTag = 'veg' | 'egg' | 'fish' | 'nonveg';

export type FoodRow = {
  id: string;
  // 'ifct' added in migration 0006 (Indian Food Composition Tables seed).
  // 'ai' will be added in a later migration when the plate-photo feature lands.
  source: 'custom' | 'usda' | 'off' | 'branded' | 'ifct';
  source_id: string | null;
  name: string;
  brand: string | null;
  barcode: string | null;
  serving_size_g: number;
  serving_description: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
  sugar_g: number | null;
  sodium_mg: number | null;
  // Added in migration 0007 (full IFCT import). food_group mirrors the IFCT
  // taxonomy, diet_tag drives the veg/non-veg filter, aliases holds local-
  // language names for trigram search. All nullable to keep pre-0007 rows
  // (custom uploads, OFF scans) valid.
  food_group: string | null;
  diet_tag: DietTag | null;
  aliases: string | null;
  created_by: string | null;
  is_verified: boolean;
  created_at: string;
};

export type FoodLogRow = {
  id: string;
  user_id: string;
  food_id: string;
  log_date: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  servings: number;
  notes: string | null;
  created_at: string;
};

export type ExerciseRow = {
  id: string;
  name: string;
  category: 'strength' | 'cardio' | 'mobility' | 'sport' | 'other';
  muscle_groups: string[];
  equipment: string | null;
  instructions: string | null;
  created_by: string | null;
  is_public: boolean;
  created_at: string;
};

export type WorkoutRow = {
  id: string;
  user_id: string;
  name: string;
  notes: string | null;
  started_at: string;
  ended_at: string | null;
  created_at: string;
};

export type WorkoutSetRow = {
  id: string;
  workout_id: string;
  exercise_id: string;
  set_index: number;
  reps: number | null;
  weight_kg: number | null;
  duration_s: number | null;
  distance_m: number | null;
  rpe: number | null;
  notes: string | null;
  created_at: string;
};

// ---------- Workout templates (migration 0013) ----------
// Saved named plans the user picks from a rail to start a pre-populated session.
// Mirrors workouts ↔ workout_sets parent/child shape. Targets (sets/reps/weight)
// are *suggestions* shown when starting from a template — they are NOT pre-filled
// into actual workout_sets, since pre-filling actuals would corrupt analytics.
export type WorkoutTemplateRow = {
  id: string;
  user_id: string;
  name: string;
  notes: string | null;
  position: number;
  created_at: string;
  updated_at: string;
};

export type WorkoutTemplateExerciseRow = {
  id: string;
  template_id: string;
  exercise_id: string;
  position: number;
  target_sets: number | null;
  target_reps: number | null;
  target_weight_kg: number | null;
  notes: string | null;
  created_at: string;
};

export type MeasurementRow = {
  id: string;
  user_id: string;
  measured_at: string;
  weight_kg: number | null;
  body_fat_pct: number | null;
  waist_cm: number | null;
  chest_cm: number | null;
  hips_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  notes: string | null;
  created_at: string;
};

export type ProgressPhotoRow = {
  id: string;
  user_id: string;
  storage_path: string;
  taken_at: string;
  pose: 'front' | 'side' | 'back' | null;
  created_at: string;
};

export type FriendshipRow = {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted' | 'blocked';
  created_at: string;
  updated_at: string;
};

export type PostRow = {
  id: string;
  user_id: string;
  body: string;
  image_path: string | null;
  kind: 'update' | 'workout' | 'meal' | 'milestone';
  ref_id: string | null;
  created_at: string;
};

export type PostLikeRow = {
  post_id: string;
  user_id: string;
  created_at: string;
};

// ---------- Post comments (migration 0017 — Phase 2c.5) ----------
// Reply primitive on posts. Visibility inherits from parent post (self
// or accepted friend); insert binds author to caller; delete by author
// only. Comments are immutable in v1 (no updated_at, no edit RLS) —
// edit is Phase 4 ergonomics polish; for now users delete + repost.
export type PostCommentRow = {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
};

// ---------- Helpers ----------

// Columns that Postgres fills automatically (default or generated) — optional on insert.
type AutoCols = 'id' | 'created_at' | 'updated_at';

type Insertable<Row, Required extends keyof Row> = Partial<Row> & Pick<Row, Required>;

// ---------- Database shape (what supabase-js consumes) ----------

export type Database = {
  // Marker that newer versions of supabase-js look for in order to pick the
  // correct typed-builder overloads. Without it, Insert/Update payloads
  // collapse to `never`. This is what `supabase gen types` emits.
  __InternalSupabase: {
    PostgrestVersion: '12';
  };
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: Insertable<ProfileRow, 'id'>;
        Update: Partial<ProfileRow>;
        Relationships: [];
      };
      foods: {
        Row: FoodRow;
        Insert: Insertable<FoodRow, 'source' | 'name' | 'serving_size_g' | 'calories' | 'protein_g' | 'carbs_g' | 'fat_g'>;
        Update: Partial<FoodRow>;
        Relationships: [];
      };
      food_logs: {
        Row: FoodLogRow;
        Insert: Insertable<FoodLogRow, 'user_id' | 'food_id' | 'log_date' | 'meal_type'>;
        Update: Partial<FoodLogRow>;
        Relationships: [];
      };
      exercises: {
        Row: ExerciseRow;
        Insert: Insertable<ExerciseRow, 'name' | 'category'>;
        Update: Partial<ExerciseRow>;
        Relationships: [];
      };
      workouts: {
        Row: WorkoutRow;
        Insert: Insertable<WorkoutRow, 'user_id' | 'name'>;
        Update: Partial<WorkoutRow>;
        Relationships: [];
      };
      workout_sets: {
        Row: WorkoutSetRow;
        Insert: Insertable<WorkoutSetRow, 'workout_id' | 'exercise_id' | 'set_index'>;
        Update: Partial<WorkoutSetRow>;
        Relationships: [];
      };
      workout_templates: {
        Row: WorkoutTemplateRow;
        Insert: Insertable<WorkoutTemplateRow, 'user_id' | 'name'>;
        Update: Partial<WorkoutTemplateRow>;
        Relationships: [];
      };
      workout_template_exercises: {
        Row: WorkoutTemplateExerciseRow;
        Insert: Insertable<WorkoutTemplateExerciseRow, 'template_id' | 'exercise_id'>;
        Update: Partial<WorkoutTemplateExerciseRow>;
        Relationships: [];
      };
      measurements: {
        Row: MeasurementRow;
        Insert: Insertable<MeasurementRow, 'user_id'>;
        Update: Partial<MeasurementRow>;
        Relationships: [];
      };
      progress_photos: {
        Row: ProgressPhotoRow;
        Insert: Insertable<ProgressPhotoRow, 'user_id' | 'storage_path'>;
        Update: Partial<ProgressPhotoRow>;
        Relationships: [];
      };
      friendships: {
        Row: FriendshipRow;
        Insert: Insertable<FriendshipRow, 'requester_id' | 'addressee_id' | 'status'>;
        Update: Partial<FriendshipRow>;
        Relationships: [];
      };
      posts: {
        Row: PostRow;
        Insert: Insertable<PostRow, 'user_id' | 'body'>;
        Update: Partial<PostRow>;
        Relationships: [];
      };
      post_likes: {
        Row: PostLikeRow;
        Insert: Insertable<PostLikeRow, 'post_id' | 'user_id'>;
        Update: Partial<PostLikeRow>;
        Relationships: [];
      };
      post_comments: {
        Row: PostCommentRow;
        Insert: Insertable<PostCommentRow, 'post_id' | 'user_id' | 'body'>;
        Update: Partial<PostCommentRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      /**
       * Hard-deletes the calling user's auth row. Cascades to every
       * user-owned table and purges their files from the progress-photos
       * storage bucket. Callable only by authenticated users; affects
       * only the caller. Defined in migration 0003_delete_account.sql.
       */
      delete_current_user: {
        Args: Record<string, never>;
        Returns: void;
      };
      /**
       * Searches `profiles` by display_name (case-insensitive ilike,
       * minimum 2 chars). SECURITY DEFINER bypass over the tightened
       * profiles RLS — exposes ONLY (id, display_name, avatar_url) for
       * non-friend strangers. Excludes self + anyone with an existing
       * friendship row. Limit 20 results. Defined in migration
       * 0015_friend_search.sql.
       */
      search_profiles_by_name: {
        Args: { query: string };
        Returns: {
          id: string;
          display_name: string | null;
          avatar_url: string | null;
        }[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

// Suppress unused helper warning
export type _AutoCols = AutoCols;
