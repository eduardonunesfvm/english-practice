import type { EnglishLevel, GrammarTopic } from './grammar.js';

export type CorrectionKind = 'grammar_error' | 'more_natural';

export type TutorCorrection = {
  original: string;
  corrected: string;
  explanationPtBr: string;
  kind: CorrectionKind;
};

export type TutorTurn = {
  feedback: string;
  nextQuestion: string;
  correction: TutorCorrection | null;
  scope?: 'in_scope' | 'out_of_scope';
  paused?: boolean;
};

export type SessionConfig = {
  topic: GrammarTopic;
  level: EnglishLevel;
};

export type SessionSummary = {
  practiced: string[];
  strength: string;
  nextFocus: string;
};

export type TutorMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type ConversationStatus = 'active' | 'paused';

export type StoredTranslation = {
  id: string;
  sourceField: string;
  sourceText: string;
  translation: string;
};

export type StoredConversationMessage = {
  id: string;
  sequence: number;
  role: 'learner' | 'tutor';
  content: string | TutorTurn;
  isInScope: boolean | null;
  translations: StoredTranslation[];
};

export type ConversationRecord = {
  id: string;
  topicId: string;
  level: EnglishLevel;
  title: string;
  status: ConversationStatus;
  summary: SessionSummary | null;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ConversationDetail = ConversationRecord & {
  messages: StoredConversationMessage[];
};
