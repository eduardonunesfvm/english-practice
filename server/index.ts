import 'dotenv/config';
import { RedisStore as SessionRedisStore } from 'connect-redis';
import express, { type ErrorRequestHandler, type Request, type RequestHandler, type Response } from 'express';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import session from 'express-session';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { RedisStore as RateLimitRedisStore, type RedisReply } from 'rate-limit-redis';
import { createClient } from 'redis';
import { ENGLISH_LEVELS, GRAMMAR_TOPICS, type EnglishLevel } from '../src/domain/grammar.js';
import type { TutorMessage } from '../src/domain/tutor.js';
import {
  cookieOptions,
  currentUser,
  initializeAuthentication,
  loginAccount,
  logoutAccount,
  registerAccount,
  requireAuthentication,
} from './auth.js';
import { migrateDatabase, pool } from './database.js';
import { OpenAITutorProvider, type TutorContext, type TutorProvider } from './provider.js';

const app = express();
const port = Number(process.env.PORT ?? 8787);
const maxMessages = 31;
const maxMessageLength = 2_000;
const requestedRateLimit = Number(process.env.TUTOR_RATE_LIMIT ?? 25);
const tutorRateLimit = Number.isSafeInteger(requestedRateLimit) && requestedRateLimit > 0
  ? requestedRateLimit
  : 25;
const redisClient = createClient({ url: process.env.REDIS_URL });
const distPath = resolve(process.cwd(), 'dist');

app.disable('x-powered-by');
app.set('trust proxy', parseTrustProxySetting(process.env.TRUST_PROXY));
app.use(express.json({ limit: '256kb' }));

redisClient.on('error', () => {
  console.error('A Redis connection failed.');
});

async function startServer(): Promise<void> {
  validateConfiguration();
  await pool.query('SELECT 1');
  await migrateDatabase();
  await redisClient.connect();
  await initializeAuthentication();

  app.use(session({
    name: 'practice.sid',
    store: new SessionRedisStore({
      client: redisClient,
      prefix: 'english-practice:sess:',
      ttl: 7 * 24 * 60 * 60,
    }),
    secret: process.env.SESSION_SECRET!,
    resave: false,
    saveUninitialized: false,
    cookie: {
      ...cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }));
  app.use('/api', requireTrustedOrigin);
  app.use('/api/auth', (_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });

  const registerLimiter = redisRateLimit('register', 5, 60 * 60 * 1000);
  const loginLimiter = redisRateLimit('login', 10, 15 * 60 * 1000);
  const tutorIpLimiter = redisRateLimit('tutor-ip', tutorRateLimit, 15 * 60 * 1000);
  const tutorUserLimiter = redisRateLimit('tutor-user', tutorRateLimit, 15 * 60 * 1000, (request) =>
    request.session.userId ? `user:${request.session.userId}` : `ip:${clientIp(request)}`,
  );

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok', aiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()) });
  });
  app.get('/api/auth/me', currentUser);
  app.post('/api/auth/register', registerLimiter, registerAccount);
  app.post('/api/auth/login', loginLimiter, loginAccount);
  app.post('/api/auth/logout', logoutAccount);

  app.post('/api/tutor/turn', requireAuthentication, tutorIpLimiter, tutorUserLimiter, async (request, response) => {
    const input = parseTutorRequest(request.body, 'turn');
    if (input === 'session_limit') {
      response.status(409).json({ error: { code: 'SESSION_LIMIT', message: 'Esta conversa chegou ao limite.' } });
      return;
    }
    if (!input) {
      response.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'Confira as opções da sessão e tente novamente.' } });
      return;
    }
    const provider = getProvider(response);
    if (!provider) return;

    try {
      const turn = await provider.createTurn(input.context, input.history, input.opening);
      response.json(turn);
    } catch {
      response.status(502).json({ error: { code: 'TUTOR_UNAVAILABLE', message: 'O tutor está temporariamente indisponível.' } });
    }
  });

  app.post('/api/tutor/summary', requireAuthentication, tutorIpLimiter, tutorUserLimiter, async (request, response) => {
    const input = parseTutorRequest(request.body, 'summary');
    if (!input || input === 'session_limit') {
      response.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'Não foi possível ler o histórico da sessão.' } });
      return;
    }
    const provider = getProvider(response);
    if (!provider) return;

    try {
      const summary = await provider.createSummary(input.context, input.history);
      response.json(summary);
    } catch {
      response.status(502).json({ error: { code: 'TUTOR_UNAVAILABLE', message: 'Não foi possível preparar a síntese agora.' } });
    }
  });

  if (existsSync(distPath)) {
    app.use(express.static(distPath, { index: false }));
    app.get(/.*/, (_request, response) => response.sendFile(resolve(distPath, 'index.html')));
  }

  const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
    if (isRecord(error) && error.type === 'entity.too.large') {
      response.status(413).json({ error: { code: 'INVALID_REQUEST', message: 'A solicitação excede o limite permitido.' } });
      return;
    }
    response.status(400).json({ error: { code: 'INVALID_REQUEST', message: 'A solicitação não pôde ser processada.' } });
  };
  app.use(errorHandler);

  app.listen(port, '0.0.0.0', () => {
    console.log(`API server listening on ${port}`);
  });
}

let providerInstance: TutorProvider | null = null;
let providerKey: string | null = null;

void startServer().catch(() => {
  console.error('Server startup failed. Check DATABASE_URL, REDIS_URL, SESSION_SECRET, and database connectivity.');
  void pool.end();
  if (redisClient.isOpen) void redisClient.quit();
  process.exitCode = 1;
});

function redisRateLimit(
  prefix: string,
  limit: number,
  windowMs: number,
  keyGenerator: (request: Request) => string = (request) => ipKeyGenerator(clientIp(request)),
): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator,
    store: new RateLimitRedisStore({
      prefix: `english-practice:rl:${prefix}:`,
      sendCommand: (...args: string[]) => redisClient.sendCommand(args) as Promise<RedisReply>,
    }),
    handler: (_request, response) => {
      response.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Muitas tentativas em pouco tempo. Aguarde e tente novamente.' } });
    },
  });
}

function requireTrustedOrigin(request: Request, response: Response, next: (error?: unknown) => void): void {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = request.get('origin');
  if (!origin || request.get('sec-fetch-site') === 'cross-site') {
    response.status(403).json({ error: { code: 'ORIGIN_REJECTED', message: 'A origem desta solicitação não foi aceita.' } });
    return;
  }

  const allowedOrigins = new Set([
    process.env.APP_ORIGIN ? new URL(process.env.APP_ORIGIN).origin : undefined,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ].filter((value): value is string => Boolean(value)));

  if (!allowedOrigins.has(origin)) {
    response.status(403).json({ error: { code: 'ORIGIN_REJECTED', message: 'A origem desta solicitação não foi aceita.' } });
    return;
  }
  next();
}

function validateConfiguration(): void {
  if (!process.env.DATABASE_URL?.trim()) throw new Error('DATABASE_URL missing');
  if (!process.env.REDIS_URL?.trim()) throw new Error('REDIS_URL missing');
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) throw new Error('SESSION_SECRET missing or too short');
  if (process.env.NODE_ENV === 'production' && !process.env.APP_ORIGIN?.trim()) throw new Error('APP_ORIGIN missing in production');
  if (process.env.APP_ORIGIN) {
    const appOrigin = new URL(process.env.APP_ORIGIN);
    if (appOrigin.protocol !== 'http:' && appOrigin.protocol !== 'https:') throw new Error('APP_ORIGIN must use HTTP or HTTPS');
    if (appOrigin.pathname !== '/' || appOrigin.search || appOrigin.hash) throw new Error('APP_ORIGIN must contain only the origin');
    if (process.env.NODE_ENV === 'production' && appOrigin.protocol !== 'https:') throw new Error('APP_ORIGIN must use HTTPS in production');
  }
}

function clientIp(request: Request): string {
  return request.ip ?? request.socket.remoteAddress ?? 'unknown';
}

function parseTrustProxySetting(value: string | undefined): boolean | number | string {
  const setting = value?.trim();
  if (!setting || setting === 'false') return false;
  if (setting === 'true') return true;

  if (/^\d+$/.test(setting)) {
    const hops = Number(setting);
    if (Number.isSafeInteger(hops)) return hops;
  }

  return setting;
}

function getProvider(response: Response): TutorProvider | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    response.status(503).json({ error: { code: 'AI_NOT_CONFIGURED', message: 'O tutor de IA ainda não está disponível neste ambiente.' } });
    return null;
  }
  if (key !== providerKey) {
    providerInstance = new OpenAITutorProvider(key);
    providerKey = key;
  }
  return providerInstance;
}

function parseTutorRequest(value: unknown, operation: 'turn' | 'summary'): { context: TutorContext; history: TutorMessage[]; opening: boolean } | 'session_limit' | null {
  if (!isRecord(value)) return null;
  const topic = GRAMMAR_TOPICS.find((item) => item.id === value.topicId);
  const level = ENGLISH_LEVELS.find((item) => item.id === value.level)?.id;
  const opening = operation === 'turn' && value.opening === true;
  if (!topic || !level || !Array.isArray(value.history)) return null;
  if (operation === 'turn' && value.history.length > maxMessages) return 'session_limit';
  if (value.history.length > maxMessages) return null;
  if (operation === 'turn' && typeof value.opening !== 'boolean') return null;

  const history: TutorMessage[] = [];
  for (const message of value.history) {
    if (!isRecord(message) || (message.role !== 'user' && message.role !== 'assistant')
      || typeof message.content !== 'string' || message.content.length > maxMessageLength) return null;
    history.push({ role: message.role, content: message.content });
  }

  if (operation === 'turn') {
    if (opening && history.length !== 0) return null;
    if (!opening && (history.length === 0 || history.length % 2 !== 0 || history[history.length - 1]?.role !== 'user')) return null;
    if (history.length >= maxMessages) return 'session_limit';
    for (let index = 0; index < history.length; index += 1) {
      if (history[index]?.role !== (index % 2 === 0 ? 'assistant' : 'user')) return null;
    }
  } else {
    if (history.length === 0 || history.length % 2 === 0) return null;
    for (let index = 0; index < history.length; index += 1) {
      if (history[index]?.role !== (index % 2 === 0 ? 'assistant' : 'user')) return null;
    }
  }

  return {
    context: { topic, level: level as EnglishLevel },
    history,
    opening,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
