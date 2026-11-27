import type { EnglishLevel, GrammarTopic } from '../domain/grammar';
import type { SessionSummary, TutorMessage, TutorTurn } from '../domain/tutor';

type TutorClientOptions = {
  topic: GrammarTopic;
  level: EnglishLevel;
};

type ApiErrorPayload = { error?: { code?: string; message?: string } };

export class TutorClient {
  private readonly topic: GrammarTopic;
  private readonly level: EnglishLevel;
  private history: TutorMessage[] = [];

  constructor({ topic, level }: TutorClientOptions) {
    this.topic = topic;
    this.level = level;
  }

  async start(): Promise<TutorTurn> {
    return this.requestTurn(true);
  }

  async reply(learnerText: string): Promise<TutorTurn> {
    const content = learnerText.trim();
    if (!content) throw new Error('Escreva uma resposta antes de enviar.');
    return this.requestTurn(false, content);
  }

  async summarize(): Promise<SessionSummary> {
    if (this.history.length < 4) {
      return {
        practiced: [],
        strength: 'Você iniciou uma sessão de prática.',
        nextFocus: 'Continue a conversa para receber uma síntese mais útil.',
      };
    }

    const result = await postJson<SessionSummary>('/api/tutor/summary', {
      topicId: this.topic.id,
      level: this.level,
      history: this.history,
    });
    return result;
  }

  clear(): void {
    this.history = [];
  }

  private async requestTurn(opening: boolean, learnerText?: string): Promise<TutorTurn> {
    const candidateHistory = learnerText
      ? [...this.history, { role: 'user' as const, content: learnerText }]
      : this.history;

    const result = await postJson<TutorTurn>('/api/tutor/turn', {
      topicId: this.topic.id,
      level: this.level,
      opening,
      history: candidateHistory,
    });

    this.history = [
      ...candidateHistory,
      { role: 'assistant', content: JSON.stringify(result) },
    ];
    return result;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Não foi possível conectar ao serviço de tutoria. Confira sua conexão e tente novamente.');
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(readApiError(payload, response.status));
  return payload as T;
}

function readApiError(payload: unknown, status: number): string {
  const value = payload as ApiErrorPayload | null;
  const code = value?.error?.code;
  if (code === 'AI_NOT_CONFIGURED') return 'O tutor de IA ainda não está disponível neste ambiente.';
  if (code === 'RATE_LIMITED') return 'Muitas solicitações em pouco tempo. Aguarde alguns minutos e tente novamente.';
  if (code === 'SESSION_LIMIT') return 'Esta conversa chegou ao limite. Encerre a sessão e comece outra prática.';
  if (code === 'INVALID_REQUEST') return value?.error?.message ?? 'Confira os dados e tente novamente.';
  if (status >= 500) return 'O tutor está temporariamente indisponível. Tente novamente em alguns instantes.';
  return value?.error?.message ?? 'Não foi possível concluir a solicitação. Tente novamente.';
}
