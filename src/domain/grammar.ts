export type EnglishLevel = 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type GrammarTopic = {
  id: string;
  name: string;
  description: string;
  pattern: string;
  example: string;
};

export const ENGLISH_LEVELS: Array<{ id: EnglishLevel; label: string }> = [
  { id: 'A2', label: 'A2 · Básico' },
  { id: 'B1', label: 'B1 · Intermediário' },
  { id: 'B2', label: 'B2 · Intermediário avançado' },
  { id: 'C1', label: 'C1 · Avançado' },
  { id: 'C2', label: 'C2 · Avançado' },
];

export const GRAMMAR_TOPICS: GrammarTopic[] = [
  {
    id: 'past-perfect',
    name: 'Past Perfect',
    description: 'Fale sobre o que já tinha acontecido antes de outro momento no passado.',
    pattern: 'had + past participle',
    example: 'The train had left before I arrived.',
  },
  {
    id: 'present-perfect',
    name: 'Present Perfect',
    description: 'Conecte experiências ou acontecimentos passados ao presente.',
    pattern: 'have / has + past participle',
    example: 'I have visited London twice.',
  },
  {
    id: 'first-conditional',
    name: 'First Conditional',
    description: 'Explore situações futuras possíveis e suas consequências.',
    pattern: 'if + present, will + verb',
    example: 'If it rains, we will stay home.',
  },
];
