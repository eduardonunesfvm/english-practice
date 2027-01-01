import argon2, { argon2id } from 'argon2';
import { randomBytes, randomUUID } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { meetsPasswordRequirements, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PASSWORD_POLICY_ERROR } from '../src/domain/passwordPolicy.js';
import { pool } from './database.js';

const argonOptions = {
  type: argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

let timingHash = '';

export async function initializeAuthentication(): Promise<void> {
  timingHash = await argon2.hash(randomBytes(32).toString('hex'), argonOptions);
}

export const currentUser: RequestHandler = (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const googleLinkPending = request.session.googleLinkPending;
  const pendingGoogleLink = googleLinkPending && googleLinkPending.expiresAt > Date.now()
    ? { email: googleLinkPending.email }
    : null;
  if (!request.session.userId || !request.session.userEmail) {
    response.json({
      user: null,
      google: {
        enabled: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()),
        linkPending: Boolean(pendingGoogleLink),
        linkEmail: pendingGoogleLink?.email ?? null,
      },
    });
    return;
  }
  response.json({
    user: { id: request.session.userId, email: request.session.userEmail },
    google: {
      enabled: Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim()),
      linkPending: false,
      linkEmail: null,
    },
  });
};

export const registerAccount: RequestHandler = async (request, response) => {
  const credentials = parseCredentials(request.body);
  if (!credentials || !meetsPasswordRequirements(credentials.password)) {
    response.status(400).json({ error: { code: 'INVALID_CREDENTIALS', message: PASSWORD_POLICY_ERROR } });
    return;
  }

  try {
    const passwordHash = await argon2.hash(credentials.password, argonOptions);
    const id = randomUUID();
    await pool.query(
      'INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)',
      [id, credentials.email, passwordHash],
    );
    await createSession(request, id, credentials.email);
    response.status(201).setHeader('Cache-Control', 'no-store').json({ user: { id, email: credentials.email } });
  } catch (error) {
    if (isRecord(error) && error.code === '23505') {
      response.status(409).json({ error: { code: 'ACCOUNT_NOT_CREATED', message: 'Não foi possível criar a conta com estes dados. Tente entrar ou confira o e-mail.' } });
      return;
    }
    response.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Não foi possível criar sua conta agora. Tente novamente.' } });
  }
};

export const loginAccount: RequestHandler = async (request, response) => {
  const credentials = parseCredentials(request.body);
  if (!credentials) {
    response.status(401).json({ error: { code: 'INVALID_LOGIN', message: 'E-mail ou senha incorretos.' } });
    return;
  }

  try {
    const user = await verifyAccountPassword(credentials.email, credentials.password);
    if (!user) {
      response.status(401).json({ error: { code: 'INVALID_LOGIN', message: 'E-mail ou senha incorretos.' } });
      return;
    }

    await createSession(request, user.id, user.email);
    response.setHeader('Cache-Control', 'no-store').json({ user });
  } catch {
    response.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Não foi possível entrar agora. Tente novamente.' } });
  }
};

export async function verifyAccountPassword(email: string, password: string): Promise<{ id: string; email: string } | null> {
  const result = await pool.query<{ id: string; email: string; password_hash: string | null }>(
    'SELECT id, email, password_hash FROM users WHERE email = $1',
    [email],
  );
  const user = result.rows[0];
  const passwordMatches = await argon2.verify(user?.password_hash ?? timingHash, password);
  return user?.password_hash && passwordMatches ? { id: user.id, email: user.email } : null;
}

export const logoutAccount: RequestHandler = (request, response) => {
  request.session.destroy((error) => {
    if (error) {
      response.status(503).json({ error: { code: 'AUTH_UNAVAILABLE', message: 'Não foi possível encerrar a sessão agora.' } });
      return;
    }
    response.clearCookie('practice.sid', cookieOptions());
    response.status(204).end();
  });
};

export const requireAuthentication: RequestHandler = (request, response, next) => {
  if (!request.session.userId) {
    response.status(401).json({ error: { code: 'AUTH_REQUIRED', message: 'Entre na sua conta para continuar.' } });
    return;
  }
  next();
};

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

export async function createSession(request: Request, userId: string, email: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    request.session.regenerate((error) => error ? reject(error) : resolve());
  });
  request.session.userId = userId;
  request.session.userEmail = email;
  await new Promise<void>((resolve, reject) => {
    request.session.save((error) => error ? reject(error) : resolve());
  });
}

export function parseCredentials(value: unknown): { email: string; password: string } | null {
  if (!isRecord(value) || typeof value.email !== 'string' || typeof value.password !== 'string') return null;
  const email = value.email.trim().toLowerCase();
  const password = value.password;
  if (email.length < 3 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) return null;
  return { email, password };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
