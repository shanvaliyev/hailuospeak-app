export type Difficulty = 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Tint = 'blue' | 'green' | 'pink' | 'gray';

export interface User {
    id: number;
    name: string;
    phone_number: string;
    level: Level;
    is_admin: boolean;
    has_full_access: boolean;
}

export interface TopicTag {
    id: number;
    name: string;
    icon: string;
    tint: Tint;
}

export interface Subtopic {
    id: number;
    topic_id: number;
    name: string;
    position: number;
}

export interface Topic extends TopicTag {
    description: string | null;
    position: number;
    lessons_count: number;
    subtopics: Subtopic[];
}

export type LessonProgress =
    | { status: 'new' }
    | { status: 'in_progress'; recorded: number }
    | { status: 'done'; score: number | null };

export interface LessonCard {
    id: number;
    title: string;
    chinese_title: string | null;
    difficulty: Difficulty;
    duration_minutes: number | null;
    sentence_count: number;
    topic: TopicTag;
    subtopic_id: number;
    tags: string[];
    collections: { id: number; name: string }[];
    preview: string | null;
    progress: LessonProgress;
    is_locked: boolean;
    added_at: string;
}

export interface CollectionTile {
    id: number;
    name: string;
    description: string | null;
    icon: string;
    tint: Tint;
    levels: [Difficulty, Difficulty] | null;
    lessons_count: number;
    sentences_count: number;
    minutes: number;
    done_count: number;
    average_score: number | null;
}

export interface ResumeCard {
    lesson_id: number;
    title: string;
    difficulty: Difficulty;
    topic: TopicTag;
    sentence_count: number;
    recorded: number;
    next_position: number | null;
    next_sentence: string | null;
}

export interface Lesson {
    id: number;
    topic_id: number;
    subtopic_id: number;
    title: string;
    chinese_title: string | null;
    description: string | null;
    difficulty: Difficulty;
    duration_minutes: number | null;
    sentence_count: number;
    tags: string[];
    highlighted: boolean;
    status: 'draft' | 'published';
    position: number;
    updated_at: string;
}

export interface Sentence {
    id: number;
    lesson_id: number;
    position: number;
    english_text: string;
    chinese_text: string | null;
    featured_words: string[];
    speaker_name: string | null;
    start_seconds: number | null;
    end_seconds: number | null;
}

export interface WordScore {
    text: string;
    status: 'correct' | 'weak' | 'wrong' | 'missed';
    score: number | null;
}

export interface Recording {
    id: number;
    attempt_id: number;
    sentence_id: number;
    duration_ms: number;
    score: number | null;
    word_scores: WordScore[];
    updated_at: string;
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: { user: User | null };
            topics: Topic[];
        };
        flashDataType: {
            toast?: string;
            code?: string;
        };
    }
}
