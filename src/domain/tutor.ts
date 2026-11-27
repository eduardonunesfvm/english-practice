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
