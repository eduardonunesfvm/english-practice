import { createHash, randomUUID } from 'node:crypto';
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { ENGLISH_LEVELS, GRAMMAR_TOPICS, type EnglishLevel } from '../src/domain/grammar.js';
import type {
  ConversationDetail,
  ConversationRecord,
  SessionSummary,
  StoredConversationMessage,
  StoredTranslation,
  TutorCorrection,
  TutorMessage,
  TutorTurn,
} from '../src/domain/tutor.js';
import { requireAuthentication } from './auth.js';
import { pool } from './database.js';
import type { TutorContext, TutorProvider } from './provider.js';

const maxMessages = 31;
const maxMessageLength = 2_000;
const maxSelectionLength = 500;
const notFoundMessage = 'Esta conversa não está disponível.';

type ConversationRow = {
  id: string;
  user_id: string;
  topic_id: string;
  level: string;
  title: string;
  title_custom: boolean;
  status: 'active' | 'paused';
  summary: SessionSummary | null;
  consecutive_off_topic: number;
  version: number;
  next_sequence: number;
  created_at: Date;
  updated_at: Date;
};

type MessageRow = {
  id: string;
  sequence: number;
  role: 'learner' | 'tutor';
  content: unknown;
  is_in_scope: boolean | null;
  created_at: Date;
};

type RouteDependencies = {
  getProvider: () => TutorProvider | null;
  tutorIpLimiter: RequestHandler;
  tutorUserLimiter: RequestHandler;
};

export function createConversationRouter({ getProvider, tutorIpLimiter, tutorUserLimiter }: RouteDependencies) {
  const router = Router();
  router.use(requireAuthentication);

  router.get('/', async (request, response) => {
    try {
      const result = await pool.query<ConversationRow & { message_count: number }>(`
        SELECT c.*, COUNT(m.id)::INTEGER AS message_count
        FROM conversations c
        LEFT JOIN conversation_messages m ON m.conversation_id = c.id
        WHERE c.user_id = $1
        GROUP BY c.id
        ORDER BY c.updated_at DESC, c.created_at DESC
        LIMIT 100
      `, [request.session.userId]);
      response.setHeader('Cache-Control', 'no-store');
      response.json({ conversations: result.rows.map((row) => toRecord(row, row.message_count)) });
    } catch {
      sendUnavailable(response);
    }
  });

  router.post('/', tutorIpLimiter, tutorUserLimiter, async (request, response) => {
    const input = parseStartInput(request.body);
    if (!input) {
      response.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'Escolha um tema e um nível válidos.' } });
      return;
    }
    const provider = getProvider();
    if (!provider) {
      sendAiUnavailable(response);
      return;
    }

    try {
      const modelTurn = await provider.createTurn(input.context, [], true);
      const turn: TutorTurn = {
        feedback: modelTurn.feedback,
        nextQuestion: modelTurn.nextQuestion,
        correction: modelTurn.correction,
        scope: 'in_scope',
        paused: false,
      };
      const conversationId = randomUUID();
      const messageId = randomUUID();
      const title = input.context.topic.name.slice(0, 60);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`
          INSERT INTO conversations (id, user_id, topic_id, level, title, version, next_sequence)
          VALUES ($1, $2, $3, $4, $5, 1, 2)
        `, [conversationId, request.session.userId, input.topicId, input.level, title]);
        await client.query(`
          INSERT INTO conversation_messages (id, conversation_id, sequence, role, content, is_in_scope)
          VALUES ($1, $2, 1, 'tutor', $3::jsonb, TRUE)
        `, [messageId, conversationId, JSON.stringify(turn)]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      const detail = await getOwnedDetail(request.session.userId!, conversationId);
      response.status(201).setHeader('Cache-Control', 'no-store').json({ conversation: detail });
    } catch {
      sendTutorUnavailable(response);
    }
  });

  router.get('/:conversationId', async (request, response) => {
    try {
      const detail = await getOwnedDetail(request.session.userId!, conversationIdParam(request));
      if (!detail) {
        sendNotFound(response);
        return;
      }
      response.setHeader('Cache-Control', 'no-store');
      response.json({ conversation: detail });
    } catch {
      sendUnavailable(response);
    }
  });

  router.patch('/:conversationId', async (request, response) => {
    if (!isRecord(request.body) || typeof request.body.title !== 'string') {
      response.status(400).json({ error: { code: 'INVALID_TITLE', message: 'O título precisa ter entre 1 e 60 caracteres.' } });
      return;
    }
    const title = request.body.title.trim();
    if (title.length < 1 || title.length > 60) {
      response.status(400).json({ error: { code: 'INVALID_TITLE', message: 'O título precisa ter entre 1 e 60 caracteres.' } });
      return;
    }
    try {
      const result = await pool.query(
        'UPDATE conversations SET title = $3, title_custom = TRUE, updated_at = NOW() WHERE id = $1 AND user_id = $2 RETURNING id',
        [conversationIdParam(request), request.session.userId, title],
      );
      if (result.rowCount === 0) {
        sendNotFound(response);
        return;
      }
      const detail = await getOwnedDetail(request.session.userId!, conversationIdParam(request));
      response.setHeader('Cache-Control', 'no-store').json({ conversation: detail });
    } catch {
      sendUnavailable(response);
    }
  });

  router.delete('/:conversationId', async (request, response) => {
    try {
      const result = await pool.query(
        'DELETE FROM conversations WHERE id = $1 AND user_id = $2 RETURNING id',
        [conversationIdParam(request), request.session.userId],
      );
      if (result.rowCount === 0) {
        sendNotFound(response);
        return;
      }
      response.status(204).end();
    } catch {
      sendUnavailable(response);
    }
  });

  router.post('/:conversationId/turn', tutorIpLimiter, tutorUserLimiter, async (request, response) => {
    if (!isRecord(request.body)
      || typeof request.body.text !== 'string'
      || !request.body.text.trim()
      || request.body.text.trim().length > maxMessageLength
      || typeof request.body.requestId !== 'string'
      || !isUuid(request.body.requestId)) {
      response.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'Confira a resposta e tente novamente.' } });
      return;
    }
    const text = request.body.text.trim();
    const requestId = request.body.requestId;
    const userId = request.session.userId!;

    try {
      const conversationId = conversationIdParam(request);
      const existing = await getIdempotentTurn(userId, conversationId, requestId);
      if (existing) {
        response.setHeader('Cache-Control', 'no-store').json(existing);
        return;
      }
      const conversation = await getOwnedConversation(userId, conversationId);
      if (!conversation) {
        sendNotFound(response);
        return;
      }
      if (conversation.status === 'paused') {
        response.status(409).json({ error: { code: 'CONVERSATION_PAUSED', message: 'Esta conversa foi pausada após desvios repetidos. Comece uma nova prática para continuar.' } });
        return;
      }

      const messages = await getMessages(conversation.id);
      if (messages.length < 1 || messages.at(-1)?.role !== 'tutor') {
        response.status(409).json({ error: { code: 'TURN_CONFLICT', message: 'Atualize a conversa antes de enviar outra resposta.' } });
        return;
      }
      if (messages.length + 2 > maxMessages) {
        response.status(409).json({ error: { code: 'SESSION_LIMIT', message: 'Esta conversa chegou ao limite. Comece uma nova prática para continuar.' } });
        return;
      }

      const provider = getProvider();
      if (!provider) {
        sendAiUnavailable(response);
        return;
      }
      const context = getTutorContext(conversation.topic_id, conversation.level);
      if (!context) {
        sendNotFound(response);
        return;
      }
      const history = toTutorHistory(messages);
      const firstLearnerTurn = messages.length === 1;
      const modelTurn = await provider.createTurn(
        context,
        [...history, { role: 'user', content: text }],
        false,
        firstLearnerTurn,
      );
      const outOfScope = modelTurn.scope === 'out_of_scope';
      const consecutiveOffTopic = outOfScope ? Math.min(2, conversation.consecutive_off_topic + 1) : 0;
      const paused = outOfScope && consecutiveOffTopic >= 2;
      const turn: TutorTurn = outOfScope
        ? {
            feedback: `Vamos manter a prática em inglês e no tema ${context.topic.name}.`,
            nextQuestion: `Can you continue practicing ${context.topic.name}?`,
            correction: null,
            scope: 'out_of_scope',
            paused,
          }
        : {
            feedback: modelTurn.feedback,
            nextQuestion: modelTurn.nextQuestion,
            correction: modelTurn.correction,
            scope: 'in_scope',
            paused: false,
          };
      const title = firstLearnerTurn && !outOfScope && !conversation.title_custom
        ? validAutoTitle(modelTurn.suggestedTitle, context.topic.name)
        : null;
      const tutorMessageId = randomUUID();

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const updated = await client.query(`
          UPDATE conversations
          SET version = version + 1,
              next_sequence = next_sequence + 2,
              consecutive_off_topic = $4,
              status = CASE WHEN $4::smallint >= 2 THEN 'paused' ELSE 'active' END,
              title = COALESCE($5, title),
              summary = NULL,
              updated_at = NOW()
          WHERE id = $1 AND user_id = $2 AND version = $3 AND status = 'active'
          RETURNING next_sequence
        `, [conversation.id, userId, conversation.version, consecutiveOffTopic, title]);
        if (updated.rowCount === 0) {
          await client.query('ROLLBACK');
          const retryResult = await getIdempotentTurn(userId, conversation.id, requestId);
          if (retryResult) {
            response.setHeader('Cache-Control', 'no-store').json(retryResult);
          } else {
            response.status(409).json({ error: { code: 'TURN_CONFLICT', message: 'A conversa mudou. Atualize as mensagens e tente novamente.' } });
          }
          return;
        }
        const nextSequence = Number(updated.rows[0]?.next_sequence) - 2;
        await client.query(`
          INSERT INTO conversation_messages (id, conversation_id, sequence, role, content, is_in_scope, request_id)
          VALUES ($1, $2, $3, 'learner', $4::jsonb, $5, $6)
        `, [randomUUID(), conversation.id, nextSequence, JSON.stringify({ text }), !outOfScope, requestId]);
        await client.query(`
          INSERT INTO conversation_messages (id, conversation_id, sequence, role, content, is_in_scope)
          VALUES ($1, $2, $3, 'tutor', $4::jsonb, $5)
        `, [tutorMessageId, conversation.id, nextSequence + 1, JSON.stringify(turn), !outOfScope]);
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      const detail = await getOwnedDetail(userId, conversation.id);
      response.setHeader('Cache-Control', 'no-store').json({ conversation: detail, turn, paused });
    } catch {
      sendTutorUnavailable(response);
    }
  });

  router.post('/:conversationId/summary', tutorIpLimiter, tutorUserLimiter, async (request, response) => {
    const userId = request.session.userId!;
    try {
      const conversation = await getOwnedConversation(userId, conversationIdParam(request));
      if (!conversation) {
        sendNotFound(response);
        return;
      }
      if (conversation.summary) {
        response.setHeader('Cache-Control', 'no-store').json({ summary: conversation.summary });
        return;
      }
      const messages = await getMessages(conversation.id);
      const history = toTutorHistory(messages);
      let summary: SessionSummary;
      if (messages.length < 4) {
        summary = {
          practiced: [],
          strength: 'Você iniciou uma prática de inglês.',
          nextFocus: 'Continue a conversa para receber uma síntese mais útil.',
        };
      } else {
        const provider = getProvider();
        if (!provider) {
          sendAiUnavailable(response);
          return;
        }
        const context = getTutorContext(conversation.topic_id, conversation.level);
        if (!context) {
          sendNotFound(response);
          return;
        }
        summary = await provider.createSummary(context, history);
      }
      const saved = await pool.query(
        'UPDATE conversations SET summary = $3::jsonb WHERE id = $1 AND user_id = $2 AND version = $4 AND summary IS NULL RETURNING summary',
        [conversation.id, userId, JSON.stringify(summary), conversation.version],
      );
      if (saved.rowCount === 0) {
        const latest = await getOwnedConversation(userId, conversation.id);
        if (latest?.summary) {
          response.setHeader('Cache-Control', 'no-store').json({ summary: latest.summary });
          return;
        }
        response.status(409).json({ error: { code: 'TURN_CONFLICT', message: 'A conversa mudou. Tente abrir a síntese novamente.' } });
        return;
      }
      response.setHeader('Cache-Control', 'no-store').json({ summary });
    } catch {
      sendTutorUnavailable(response);
    }
  });

  router.post('/:conversationId/translations', tutorIpLimiter, tutorUserLimiter, async (request, response) => {
    const input = parseTranslationInput(request.body);
    if (!input) {
      response.status(400).json({ error: { code: 'INVALID_TRANSLATION', message: 'Selecione um trecho de até 500 caracteres ou escolha uma mensagem válida.' } });
      return;
    }
    const userId = request.session.userId!;
    try {
      const conversation = await getOwnedConversation(userId, conversationIdParam(request));
      if (!conversation) {
        sendNotFound(response);
        return;
      }
      const sourceResult = await pool.query<{ role: 'learner' | 'tutor'; content: unknown; is_in_scope: boolean | null }>(`
        SELECT m.role, m.content, m.is_in_scope
        FROM conversation_messages m
        JOIN conversations c ON c.id = m.conversation_id
        WHERE m.id = $1 AND m.conversation_id = $2 AND c.user_id = $3
      `, [input.messageId, conversation.id, userId]);
      const message = sourceResult.rows[0];
      if (!message || message.is_in_scope !== true) {
        sendNotFound(response);
        return;
      }
      const source = eligibleSourceText(message.role, message.content, input.field);
      if (source === null) {
        sendNotFound(response);
        return;
      }
      if (source.length > maxMessageLength) {
        response.status(400).json({ error: { code: 'INVALID_TRANSLATION', message: 'Esta mensagem é longa demais para traduzir inteira. Selecione um trecho menor.' } });
        return;
      }
      let sourceText: string;
      if (input.selection === undefined) {
        sourceText = source;
      } else {
        const { start, end, text } = input.selection;
        if (end - start !== text.length || end - start < 1 || end - start > maxSelectionLength
          || source.slice(start, end) !== text) {
          response.status(400).json({ error: { code: 'INVALID_TRANSLATION', message: 'O trecho selecionado não corresponde à mensagem ou excede 500 caracteres.' } });
          return;
        }
        sourceText = text;
      }
      const sourceHash = createHash('sha256').update(sourceText).digest('hex');
      const cached = await pool.query<{ id: string; translation: string }>(
        'SELECT id, translation FROM conversation_translations WHERE message_id = $1 AND source_field = $2 AND source_hash = $3 AND source_text = $4',
        [input.messageId, input.field, sourceHash, sourceText],
      );
      if (cached.rows[0]) {
        response.setHeader('Cache-Control', 'no-store').json({ translation: toTranslation(cached.rows[0], input.field, sourceText) });
        return;
      }

      const provider = getProvider();
      if (!provider) {
        sendAiUnavailable(response);
        return;
      }
      const context = getTutorContext(conversation.topic_id, conversation.level);
      if (!context) {
        sendNotFound(response);
        return;
      }
      const translatedText = await provider.translate(context, sourceText);
      const inserted = await pool.query<{ id: string; translation: string }>(`
        INSERT INTO conversation_translations (id, message_id, source_field, source_hash, source_text, translation)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (message_id, source_field, source_hash) DO NOTHING
        RETURNING id, translation
      `, [randomUUID(), input.messageId, input.field, sourceHash, sourceText, translatedText]);
      const saved = inserted.rows[0] ?? (await pool.query<{ id: string; translation: string }>(
        'SELECT id, translation FROM conversation_translations WHERE message_id = $1 AND source_field = $2 AND source_hash = $3 AND source_text = $4',
        [input.messageId, input.field, sourceHash, sourceText],
      )).rows[0];
      if (!saved) {
        sendUnavailable(response);
        return;
      }
      response.setHeader('Cache-Control', 'no-store').json({ translation: toTranslation(saved, input.field, sourceText) });
    } catch {
      sendTutorUnavailable(response);
    }
  });

  return router;
}

async function getOwnedConversation(userId: string, conversationId: string): Promise<ConversationRow | null> {
  if (!isUuid(conversationId)) return null;
  const result = await pool.query<ConversationRow>(
    'SELECT * FROM conversations WHERE id = $1 AND user_id = $2',
    [conversationId, userId],
  );
  return result.rows[0] ?? null;
}

async function getOwnedDetail(userId: string, conversationId: string): Promise<ConversationDetail | null> {
  const conversation = await getOwnedConversation(userId, conversationId);
  if (!conversation) return null;
  const messages = await getMessages(conversation.id);
  const translationResult = await pool.query<{ id: string; message_id: string; source_field: string; source_text: string; translation: string }>(`
    SELECT t.id, t.message_id, t.source_field, t.source_text, t.translation
    FROM conversation_translations t
    JOIN conversation_messages m ON m.id = t.message_id
    WHERE m.conversation_id = $1
    ORDER BY t.created_at, t.id
  `, [conversation.id]);
  const translations = new Map<string, StoredTranslation[]>();
  for (const row of translationResult.rows) {
    const list = translations.get(row.message_id) ?? [];
    list.push({ id: row.id, sourceField: row.source_field, sourceText: row.source_text, translation: row.translation });
    translations.set(row.message_id, list);
  }
  const mappedMessages: StoredConversationMessage[] = messages.map((message) => ({
    id: message.id,
    sequence: message.sequence,
    role: message.role,
    content: message.role === 'learner' ? learnerText(message.content) : parseStoredTurn(message.content),
    isInScope: message.is_in_scope,
    translations: translations.get(message.id) ?? [],
  }));
  return { ...toRecord(conversation, mappedMessages.length), messages: mappedMessages };
}

async function getMessages(conversationId: string): Promise<MessageRow[]> {
  const result = await pool.query<MessageRow>(
    'SELECT id, sequence, role, content, is_in_scope, created_at FROM conversation_messages WHERE conversation_id = $1 ORDER BY sequence ASC',
    [conversationId],
  );
  return result.rows;
}

function toRecord(row: ConversationRow & { message_count?: number }, count = row.message_count ?? 0): ConversationRecord {
  return {
    id: row.id,
    topicId: row.topic_id,
    level: row.level as EnglishLevel,
    title: row.title,
    status: row.status,
    summary: row.summary,
    messageCount: count,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function toTutorHistory(messages: MessageRow[]): TutorMessage[] {
  return messages.map((message) => message.role === 'learner'
    ? { role: 'user', content: learnerText(message.content) }
    : { role: 'assistant', content: JSON.stringify(parseStoredTurn(message.content)) });
}

function learnerText(value: unknown): string {
  return isRecord(value) && typeof value.text === 'string' ? value.text : '';
}

function parseStoredTurn(value: unknown): TutorTurn {
  if (!isRecord(value)
    || typeof value.feedback !== 'string'
    || typeof value.nextQuestion !== 'string'
    || !(value.correction === null || isValidCorrection(value.correction))) {
    throw new Error('invalid_stored_turn');
  }
  return {
    feedback: value.feedback,
    nextQuestion: value.nextQuestion,
    correction: value.correction as TutorCorrection | null,
    scope: value.scope === 'out_of_scope' ? 'out_of_scope' : 'in_scope',
    paused: value.paused === true,
  };
}

function isValidCorrection(value: unknown): boolean {
  return isRecord(value)
    && typeof value.original === 'string'
    && typeof value.corrected === 'string'
    && typeof value.explanationPtBr === 'string'
    && (value.kind === 'grammar_error' || value.kind === 'more_natural');
}

async function getIdempotentTurn(userId: string, conversationId: string, requestId: string): Promise<{ conversation: ConversationDetail; turn: TutorTurn; paused: boolean } | null> {
  if (!isUuid(conversationId)) return null;
  const result = await pool.query<{ tutor_sequence: number }>(`
    SELECT tutor.sequence AS tutor_sequence
    FROM conversation_messages learner
    JOIN conversations c ON c.id = learner.conversation_id
    JOIN conversation_messages tutor ON tutor.conversation_id = learner.conversation_id AND tutor.sequence = learner.sequence + 1
    WHERE c.id = $1 AND c.user_id = $2 AND learner.role = 'learner' AND learner.request_id = $3
  `, [conversationId, userId, requestId]);
  if (!result.rows[0]) return null;
  const detail = await getOwnedDetail(userId, conversationId);
  const message = detail?.messages.find((entry) => entry.sequence === result.rows[0]?.tutor_sequence);
  if (!detail || !message || message.role !== 'tutor' || typeof message.content === 'string') return null;
  return { conversation: detail, turn: message.content, paused: message.content.paused === true };
}

function parseStartInput(value: unknown): { topicId: string; level: EnglishLevel; context: TutorContext } | null {
  if (!isRecord(value) || typeof value.topicId !== 'string' || typeof value.level !== 'string') return null;
  const topic = GRAMMAR_TOPICS.find((item) => item.id === value.topicId);
  const level = ENGLISH_LEVELS.find((item) => item.id === value.level)?.id;
  if (!topic || !level) return null;
  return { topicId: topic.id, level: level as EnglishLevel, context: { topic, level: level as EnglishLevel } };
}

function getTutorContext(topicId: string, levelValue: string): TutorContext | null {
  const topic = GRAMMAR_TOPICS.find((item) => item.id === topicId);
  const level = ENGLISH_LEVELS.find((item) => item.id === levelValue)?.id;
  return topic && level ? { topic, level: level as EnglishLevel } : null;
}

function validAutoTitle(value: string | null, topicName: string): string {
  const title = value?.trim();
  return title && title.length <= 60 ? title : topicName.slice(0, 60);
}

type TranslationInput = {
  messageId: string;
  field: string;
  selection?: { start: number; end: number; text: string };
};

function parseTranslationInput(value: unknown): TranslationInput | null {
  if (!isRecord(value) || typeof value.messageId !== 'string' || !isUuid(value.messageId)
    || typeof value.field !== 'string' || value.field.length > 40) return null;
  if (value.selection === undefined || value.selection === null) return { messageId: value.messageId, field: value.field };
  if (!isRecord(value.selection)
    || !Number.isSafeInteger(value.selection.start)
    || !Number.isSafeInteger(value.selection.end)
    || typeof value.selection.text !== 'string') return null;
  const start = value.selection.start as number;
  const end = value.selection.end as number;
  return { messageId: value.messageId, field: value.field, selection: { start, end, text: value.selection.text } };
}

function eligibleSourceText(role: 'learner' | 'tutor', value: unknown, field: string): string | null {
  if (!isRecord(value)) return null;
  if (role === 'learner') return field === 'text' && typeof value.text === 'string' ? value.text : null;
  if (field === 'message') {
    const segments = [
      value.feedback,
      isRecord(value.correction) ? value.correction.original : null,
      isRecord(value.correction) ? value.correction.corrected : null,
      value.nextQuestion,
    ].filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    return segments.length > 0 ? segments.join('\n') : null;
  }
  if (field === 'feedback' || field === 'nextQuestion') return typeof value[field] === 'string' ? value[field] : null;
  if (field === 'correction.original' || field === 'correction.corrected') {
    const key = field.slice('correction.'.length);
    return isRecord(value.correction) && typeof value.correction[key] === 'string' ? value.correction[key] : null;
  }
  return null;
}

function toTranslation(row: { id: string; translation: string }, sourceField: string, sourceText: string): StoredTranslation {
  return { id: row.id, sourceField, sourceText, translation: row.translation };
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function conversationIdParam(request: Request): string {
  const value = request.params.conversationId;
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sendNotFound(response: Response): void {
  response.status(404).json({ error: { code: 'NOT_FOUND', message: notFoundMessage } });
}

function sendAiUnavailable(response: Response): void {
  response.status(503).json({ error: { code: 'AI_NOT_CONFIGURED', message: 'O tutor de IA ainda não está disponível neste ambiente.' } });
}

function sendTutorUnavailable(response: Response): void {
  response.status(502).json({ error: { code: 'TUTOR_UNAVAILABLE', message: 'O tutor está temporariamente indisponível. Tente novamente em alguns instantes.' } });
}

function sendUnavailable(response: Response): void {
  response.status(503).json({ error: { code: 'SERVICE_UNAVAILABLE', message: 'Não foi possível carregar os dados agora. Tente novamente.' } });
}
