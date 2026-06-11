export type Language = "en" | "es" | "pt" | "sw" | "chk" | "zh";
export type FlashcardMode =
  | "image-audio"
  | "image-text"
  | "audio-text"
  | "text-translation";

export type Lesson = {
  id: string;
  course: string;
  level: number;
  unit: number;
  lesson_number: number;
  sequence_number: number;
  sort_order: number;
  title_en: string;
  title_es: string;
  title_pt: string;
  description_en: string | null;
  description_es: string | null;
  description_pt: string | null;
};

export type VocabularyItem = {
  id: string;
  lesson_id: string;
  source_row_id: number | null;
  item_type: string;
  sort_order?: number | null;
  english_text: string;
  english_sentence: string | null;
  spanish_text: string;
  portuguese_text: string;
  swahili_text?: string | null;
  chuukese_text?: string | null;
  chinese_text?: string | null;
  conversation_points?: number;
  spanish_transliteration: string | null;
  portuguese_transliteration: string | null;
  ipa: string | null;
  part_of_speech: string | null;
  definition: string | null;
  image_url: string | null;
  audio_url: string | null;
  difficulty_level: number;
};

export type LessonPattern = {
  id: string;
  lesson_id: string;
  english_image_url: string | null;
  spanish_image_url: string | null;
  portuguese_image_url: string | null;
  en_pattern_1_question_image_url: string | null;
  en_pattern_1_answer_image_url: string | null;
  en_pattern_2_question_image_url: string | null;
  en_pattern_2_answer_image_url: string | null;
  es_pattern_1_question_image_url: string | null;
  es_pattern_1_answer_image_url: string | null;
  es_pattern_2_question_image_url: string | null;
  es_pattern_2_answer_image_url: string | null;
  pt_pattern_1_question_image_url: string | null;
  pt_pattern_1_answer_image_url: string | null;
  pt_pattern_2_question_image_url: string | null;
  pt_pattern_2_answer_image_url: string | null;
  created_at: string;
  updated_at: string;
};

export type UserProgress = {
  id: string;
  user_id: string;
  vocab_id: string;
  confidence: number;
  mastered: boolean;
  last_seen_at: string;
};

export type Profile = {
  id: string;
  display_name: string | null;
  real_name: string | null;
  last_name: string | null;
  nickname: string | null;
  selected_course: string;
  native_language: Language | null;
  is_admin: boolean;
  is_volunteer: boolean;
  ordinals_perfect_streak: number;
  has_ordinals_medal: boolean;
  ordinals_medal_awarded_at: string | null;
};

export type FlashcardProgress = {
  id: string;
  user_id: string;
  vocab_id: string;
  streak_count: number;
  review_count: number;
  mastered: boolean;
  due_at: string;
  last_reviewed_at: string | null;
};

export type QuizSessionStatus = "waiting" | "active" | "finished";

export type QuizSession = {
  id: string;
  host_user_id: string;
  lesson_id: string;
  lesson_ids: string[];
  join_code: string;
  status: QuizSessionStatus;
  question_duration_seconds: number;
  current_question_index: number;
  question_started_at: string | null;
  question_ends_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
};

export type QuizQuestion = {
  id: string;
  session_id: string;
  question_order: number;
  prompt_vocab_id: string;
  correct_vocab_id: string;
  option_vocab_ids: string[];
  prompt_image_url: string | null;
  created_at: string;
};

export type QuizParticipant = {
  id: string;
  session_id: string;
  user_id: string | null;
  guest_token: string | null;
  nickname: string;
  real_name: string | null;
  is_guest: boolean;
  is_removed: boolean;
  score: number;
  joined_at: string;
  last_seen_at: string;
};

export type QuizAnswer = {
  id: string;
  session_id: string;
  question_id: string;
  participant_id: string;
  selected_vocab_id: string;
  is_correct: boolean;
  points: number;
  answered_at: string;
};

export type WordQuizLanguage = Exclude<Language, "en">;

export type WordQuizSessionStatus =
  | "waiting_for_volunteer"
  | "ready"
  | "active"
  | "finished"
  | "cancelled";

export type WordQuizSession = {
  id: string;
  student_user_id: string;
  student_name: string;
  volunteer_user_id: string | null;
  volunteer_name: string | null;
  lesson_id: string;
  selected_language: WordQuizLanguage;
  word_ids: string[];
  responses: boolean[];
  current_word_index: number;
  mastered_count: number;
  score: number | null;
  status: WordQuizSessionStatus;
  approved_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
};

export type VolunteerSlot = {
  id: string;
  starts_at: string;
  seats_available: number;
  details: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type VolunteerSignup = {
  id: string;
  slot_id: string;
  volunteer_name: string;
  created_at: string;
};

export type LessonConfidencePoll = {
  id: string;
  user_id: string;
  lesson_id: string;
  confidence: number;
  created_at: string;
  updated_at: string;
};

export type UserStreak = {
  user_id: string;
  current_streak: number;
  longest_streak: number;
  last_qualified_day: string | null;
};
