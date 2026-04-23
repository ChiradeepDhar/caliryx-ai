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
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

// Suppress unused helper warning
export type _AutoCols = AutoCols;
