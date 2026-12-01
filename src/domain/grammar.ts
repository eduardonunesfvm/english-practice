export type EnglishLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export type GrammarTopic = {
  id: string;
  name: string;
  description: string;
  pattern: string;
  example: string;
};

export const ENGLISH_LEVELS: Array<{ id: EnglishLevel; label: string }> = [
  { id: 'A1', label: 'A1 · Iniciante' },
  { id: 'A2', label: 'A2 · Básico' },
  { id: 'B1', label: 'B1 · Intermediário' },
  { id: 'B2', label: 'B2 · Intermediário avançado' },
  { id: 'C1', label: 'C1 · Avançado' },
  { id: 'C2', label: 'C2 · Proficiente' },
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
  {
    id: 'present-simple',
    name: 'Present Simple',
    description: 'Fale sobre hábitos, rotinas, fatos e preferências.',
    pattern: 'subject + base verb (add -s/-es for he/she/it)',
    example: 'She works at a café near the station.',
  },
  {
    id: 'present-continuous',
    name: 'Present Continuous',
    description: 'Descreva ações em andamento e situações temporárias.',
    pattern: 'am / is / are + verb-ing',
    example: 'I am reading a book about Brazil.',
  },
  {
    id: 'past-simple',
    name: 'Past Simple',
    description: 'Conte sobre ações concluídas em um momento passado.',
    pattern: 'subject + past form of the verb',
    example: 'We visited the museum yesterday.',
  },
  {
    id: 'past-continuous',
    name: 'Past Continuous',
    description: 'Mostre uma ação que estava acontecendo em determinado momento do passado.',
    pattern: 'was / were + verb-ing',
    example: 'I was cooking when you called.',
  },
  {
    id: 'future-will',
    name: 'Future with Will',
    description: 'Pratique previsões, decisões espontâneas e promessas.',
    pattern: 'will + base verb',
    example: 'I think our team will win.',
  },
  {
    id: 'future-going-to',
    name: 'Future with Going To',
    description: 'Fale sobre planos e previsões baseadas em evidências.',
    pattern: 'am / is / are going to + base verb',
    example: 'They are going to move next month.',
  },
  {
    id: 'present-perfect-continuous',
    name: 'Present Perfect Continuous',
    description: 'Destaque a duração de uma ação que começou no passado e continua ou acabou há pouco.',
    pattern: 'have / has been + verb-ing',
    example: 'She has been learning English for two years.',
  },
  {
    id: 'past-perfect-continuous',
    name: 'Past Perfect Continuous',
    description: 'Explique por quanto tempo uma ação acontecia antes de outro momento passado.',
    pattern: 'had been + verb-ing',
    example: 'They had been waiting for an hour before the bus arrived.',
  },
  {
    id: 'zero-conditional',
    name: 'Zero Conditional',
    description: 'Descreva fatos gerais, regras e situações que sempre produzem o mesmo resultado.',
    pattern: 'if + present simple, present simple',
    example: 'If you heat ice, it melts.',
  },
  {
    id: 'second-conditional',
    name: 'Second Conditional',
    description: 'Explore situações hipotéticas no presente ou no futuro.',
    pattern: 'if + past simple, would + base verb',
    example: 'If I had more time, I would learn Italian.',
  },
  {
    id: 'third-conditional',
    name: 'Third Conditional',
    description: 'Imagine resultados diferentes para situações que não aconteceram no passado.',
    pattern: 'if + past perfect, would have + past participle',
    example: 'If we had left earlier, we would have caught the train.',
  },
  {
    id: 'mixed-conditionals',
    name: 'Mixed Conditionals',
    description: 'Conecte uma condição passada a um resultado presente ou futuro.',
    pattern: 'if + past perfect, would + base verb',
    example: 'If I had taken that job, I would live in Berlin now.',
  },
  {
    id: 'comparatives-superlatives',
    name: 'Comparatives and Superlatives',
    description: 'Compare pessoas, lugares e experiências usando diferentes adjetivos.',
    pattern: 'adjective-er / more + than; the adjective-est / most',
    example: 'This route is faster than the highway.',
  },
  {
    id: 'modal-verbs',
    name: 'Modal Verbs',
    description: 'Expresse habilidade, conselho, obrigação e possibilidade.',
    pattern: 'can / could / should / must + base verb',
    example: 'You should take a short break.',
  },
  {
    id: 'gerunds-infinitives',
    name: 'Gerunds and Infinitives',
    description: 'Pratique quando usar um verbo terminado em -ing ou com to.',
    pattern: 'verb + verb-ing / to + base verb',
    example: 'She enjoys painting and hopes to exhibit her work.',
  },
  {
    id: 'passive-voice',
    name: 'Passive Voice',
    description: 'Dê destaque a quem recebe a ação ou ao resultado, em vez de quem a realiza.',
    pattern: 'be + past participle',
    example: 'The final report was approved yesterday.',
  },
  {
    id: 'reported-speech',
    name: 'Reported Speech',
    description: 'Conte o que outra pessoa disse sem repetir suas palavras exatas.',
    pattern: 'said / told + (that) + reported clause',
    example: 'Maya said that she needed more time.',
  },
  {
    id: 'relative-clauses',
    name: 'Relative Clauses',
    description: 'Acrescente informações sobre pessoas, lugares e coisas em uma frase.',
    pattern: 'noun + who / which / that + clause',
    example: 'The book that you lent me is fascinating.',
  },
  {
    id: 'used-to',
    name: 'Used To',
    description: 'Compare hábitos ou situações do passado com a vida de hoje.',
    pattern: 'used to + base verb',
    example: 'We used to walk to school together.',
  },
  {
    id: 'wish-if-only',
    name: 'Wish and If Only',
    description: 'Fale sobre desejos, arrependimentos e situações que gostaria de mudar.',
    pattern: 'wish / if only + past simple or past perfect',
    example: 'I wish I had more time to read.',
  },
  {
    id: 'question-forms',
    name: 'Question Forms',
    description: 'Formule perguntas com auxiliares, palavras interrogativas e ordem natural.',
    pattern: 'question word + auxiliary + subject + base verb?',
    example: 'How often do you listen to podcasts?',
  },
  {
    id: 'articles-determiners',
    name: 'Articles and Determiners',
    description: 'Escolha artigos e determinantes para apresentar ou especificar substantivos.',
    pattern: 'a / an + singular noun; the + specific noun; some / any + noun',
    example: 'She bought an umbrella and left the book on the table.',
  },
  {
    id: 'countable-uncountable-nouns',
    name: 'Countable and Uncountable Nouns',
    description: 'Diferencie substantivos contáveis e incontáveis e escolha quantificadores adequados.',
    pattern: 'many / few + countable; much / little + uncountable',
    example: 'We do not have much time, but we have a few options.',
  },
  {
    id: 'modal-perfect',
    name: 'Modal Perfect',
    description: 'Use modais para falar de possibilidades, críticas e deduções sobre o passado.',
    pattern: 'modal + have + past participle',
    example: 'She might have taken the wrong train.',
  },
  {
    id: 'future-perfect',
    name: 'Future Perfect',
    description: 'Fale sobre algo que estará concluído antes de um momento futuro.',
    pattern: 'will have + past participle',
    example: 'By Friday, we will have finished the project.',
  },
];
