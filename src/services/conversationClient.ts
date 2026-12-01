import type { EnglishLevel } from '../domain/grammar';
import type {
  ConversationDetail,
  ConversationRecord,
  SessionSummary,
  StoredTranslation,
  TutorTurn,
} from '../domain/tutor';

type ApiErrorPayload = { error?: { code?: string; message?: string } };
type TranslationSelection = { start: number; end: number; text: string };

export async function listConversations(): Promise<ConversationRecord[]> {
  const payload = await request<{ conversations: ConversationRecord[] }>('/api/conversations');
  return payload.conversations;
}

export async function getConversation(id: string): Promise<ConversationDetail> {
  const payload = await request<{ conversation: ConversationDetail }>(`/api/conversations/${encodeURIComponent(id)}`);
  return payload.conversation;
}

export async function createConversation(topicId: string, level: EnglishLevel): Promise<ConversationDetail> {
  const payload = await request<{ conversation: ConversationDetail }>('/api/conversations', {
    method: 'POST',
    body: JSON.stringify({ topicId, level }),
  });
  return payload.conversation;
}

export async function sendConversationTurn(id: string, text: string, requestId: string = crypto.randomUUID()): Promise<{ conversation: ConversationDetail; turn: TutorTurn }> {
  const payload = await request<{ conversation: ConversationDetail; turn: TutorTurn }>(`/api/conversations/${encodeURIComponent(id)}/turn`, {
    method: 'POST',
    body: JSON.stringify({ text, requestId }),
  });
  return payload;
}

export async function summarizeConversation(id: string): Promise<SessionSummary> {
  const payload = await request<{ summary: SessionSummary }>(`/api/conversations/${encodeURIComponent(id)}/summary`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return payload.summary;
}

export async function renameConversation(id: string, title: string): Promise<ConversationDetail> {
  const payload = await request<{ conversation: ConversationDetail }>(`/api/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  });
  return payload.conversation;
}

export async function deleteConversation(id: string): Promise<void> {
  await request<void>(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function translateConversationText(
  conversationId: string,
  messageId: string,
  field: string,
  selection?: TranslationSelection,
): Promise<StoredTranslation> {
  const payload = await request<{ translation: StoredTranslation }>(`/api/conversations/${encodeURIComponent(conversationId)}/translations`, {
    method: 'POST',
    body: JSON.stringify({ messageId, field, ...(selection ? { selection } : {}) }),
  });
  return payload.translation;
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
    });
  } catch {
    throw new Error('Não foi possível conectar ao serviço. Confira sua conexão e tente novamente.');
  }

  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(readApiError(payload, response.status));
  return payload as T;
}

function readApiError(payload: unknown, status: number): string {
  const value = payload as ApiErrorPayload | null;
  const code = value?.error?.code;
  if (code === 'AI_NOT_CONFIGURED') return 'O tutor de IA ainda não está disponível neste ambiente.';
  if (code === 'RATE_LIMITED') return 'Muitas solicitações em pouco tempo. Aguarde alguns minutos e tente novamente.';
  if (code === 'SESSION_LIMIT') return 'Esta conversa chegou ao limite. Comece uma nova prática para continuar.';
  if (code === 'CONVERSATION_PAUSED') return value?.error?.message ?? 'Esta conversa foi pausada. Comece uma nova prática para continuar.';
  if (code === 'INVALID_TITLE' || code === 'INVALID_TRANSLATION' || code === 'INVALID_REQUEST' || code === 'TURN_CONFLICT') {
    return value?.error?.message ?? 'Confira os dados e tente novamente.';
  }
  if (status >= 500) return 'O tutor está temporariamente indisponível. Tente novamente em alguns instantes.';
  return value?.error?.message ?? 'Não foi possível concluir a solicitação. Tente novamente.';
}
