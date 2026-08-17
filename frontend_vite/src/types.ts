export interface Question {
  id: string;
  text: string;
  answer: string;
}

export interface Subsection {
  id: string;
  name: string;
  order: number;
  theory?: string;
  hands_on?: string;
  reading_guide?: string;
  expectations?: string;
  debate_history?: string;
  mistakes_analysis?: string;
  questions: Question[];
}

export interface Topic {
  id: string;
  name: string;
  order: number;
  subsections: Subsection[];
}

export interface ChapterExamQuestion {
  id: string;
  title: string;
  prompt: string;
  sample_answer: string;
}

export interface Chapter {
  id: string;
  name: string;
  order: number;
  chapter_exam?: string;
  topics: Topic[];
}

export interface Subject {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  chapters_count?: number;
  topics_count?: number;
  chapters?: Chapter[];
}

export interface MistakeLog {
  id: string;
  question_id: string;
  user_id: string;
  stability: number;
  difficulty: number;
  due_date: string;
  mistakes_count: number;
  question: {
    id: string;
    text: string;
    answer: string;
    topic_name?: string;
    chapter_name?: string;
    subject_name?: string;
  };
}

export interface ChatMessage {
  id: string;
  subject_id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface AITutor {
  id: string;
  name: string;
  personality: string;
  prompt: string;
  avatar: string;
}

export interface TodoItem {
  id: string;
  subject_id: string;
  text: string;
  completed: number;
  created_at: string;
}

export interface Scratchpad {
  id?: string;
  content: string;
  subject_id?: string;
  subsection_id?: string;
  updated_at?: string;
}

export interface ExamSubmission {
  id: string;
  chapter_id: string;
  score: number;
  grade: string;
  feedback: string;
  submitted_at: string;
}
