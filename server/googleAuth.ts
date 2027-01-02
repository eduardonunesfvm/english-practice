import { randomUUID } from 'node:crypto';
import { Router, type Request, type RequestHandler } from 'express';
import * as oidc from 'openid-client';
import { createSession, parseCredentials, verifyAccountPassword } from './auth.js';
import { pool } from './database.js';

const GOOGLE_FLOW_LIFETIME_MS = 10 * 60 * 1000;
const GOOGLE_ISSUER = new URL('https://accounts.google.com');
const GOOGLE_CALLBACK_PATH = '/api/auth/google/callback';

let googleConfigurationPromise: Promise<oidc.Configuration> | null = null;

export function createGoogleAuthRouter(startLimiter: RequestHandler, linkLimiter: RequestHandler) {
  const router = Router();
  router.post('/start', startLimiter, startGoogleAuthentication);
  router.get('/callback', completeGoogleAuthentication);
  router.post('/link', linkLimiter, linkGoogleAccount);
  router.post('/cancel', cancelGoogleLink);
  return router;
}

const startGoogleAuthentication: RequestHandler = async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.session.userId) {
    response.status(409).json({ error: { code: 'AUTH_ALREADY_ESTABLISHED' } });
    return;
  }

  try {
    const configuration = await getGoogleConfiguration();
    if (!configuration) {
      response.status(503).json({ error: { code: 'GOOGLE_UNAVAILABLE' } });
      return;
    }

    const state = oidc.randomState();
    const nonce = oidc.randomNonce();
    const codeVerifier = oidc.randomPKCECodeVerifier();
    const codeChallenge = await oidc.calculatePKCECodeChallenge(codeVerifier);
    request.session.googleOAuthPending = {
      state,
      nonce,
      codeVerifier,
      expiresAt: Date.now() + GOOGLE_FLOW_LIFETIME_MS,
    };
    delete request.session.googleLinkPending;
    await saveSession(request);

    const authorizationUrl = oidc.buildAuthorizationUrl(configuration, {
      client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
      redirect_uri: getGoogleCallbackUrl(),
      response_type: 'code',
      scope: 'openid email',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      state,
      nonce,
    });
    response.json({ authorizationUrl: authorizationUrl.href });
  } catch {
    response.status(503).json({ error: { code: 'GOOGLE_UNAVAILABLE' } });
  }
};

const completeGoogleAuthentication: RequestHandler = async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const pending = request.session.googleOAuthPending;
  const callbackUrl = new URL(request.originalUrl, getGoogleCallbackUrl());
  const returnedState = callbackUrl.searchParams.get('state');
  if (!pending || pending.expiresAt <= Date.now() || returnedState !== pending.state) {
    response.redirect(303, getAppReturnUrl('expired'));
    return;
  }

  delete request.session.googleOAuthPending;
  try {
    await saveSession(request);
    if (callbackUrl.searchParams.has('error')) {
      response.redirect(303, getAppReturnUrl('cancelled'));
      return;
    }

    const configuration = await getGoogleConfiguration();
    if (!configuration) {
      response.redirect(303, getAppReturnUrl('unavailable'));
      return;
    }

    const tokens = await oidc.authorizationCodeGrant(configuration, callbackUrl, {
      expectedState: pending.state,
      expectedNonce: pending.nonce,
      pkceCodeVerifier: pending.codeVerifier,
      idTokenExpected: true,
    });
    const identity = parseGoogleIdentity(tokens.claims());
    if (!identity) {
      response.redirect(303, getAppReturnUrl('failed'));
      return;
    }

    const outcome = await signInGoogleIdentity(request, identity);
    if (outcome === 'authenticated') {
      response.redirect(303, getAppReturnUrl());
      return;
    }
    if (outcome === 'link-pending') {
      response.redirect(303, getAppReturnUrl('link-required'));
      return;
    }
    response.redirect(303, getAppReturnUrl('conflict'));
  } catch {
    response.redirect(303, getAppReturnUrl('failed'));
  }
};

const linkGoogleAccount: RequestHandler = async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const pending = request.session.googleLinkPending;
  if (!pending || pending.expiresAt <= Date.now()) {
    delete request.session.googleLinkPending;
    response.status(401).json({ error: { code: 'GOOGLE_LINK_EXPIRED' } });
    return;
  }
  if (request.session.userId) {
    response.status(409).json({ error: { code: 'GOOGLE_ACCOUNT_CONFLICT' } });
    return;
  }
  const credentials = parseCredentials({
    email: pending.email,
    password: isRecord(request.body) ? request.body.password : undefined,
  });
  if (!credentials) {
    response.status(401).json({ error: { code: 'INVALID_LOGIN' } });
    return;
  }

  try {
    const user = await verifyAccountPassword(credentials.email, credentials.password);
    if (!user) {
      response.status(401).json({ error: { code: 'INVALID_LOGIN' } });
      return;
    }

    try {
      const linked = await pool.query<{ id: string; email: string }>(
        'UPDATE users SET google_sub = $2 WHERE id = $1 AND google_sub IS NULL RETURNING id, email',
        [user.id, pending.googleSub],
      );
      const existingLink = linked.rows[0] ? null : await pool.query<{ id: string; email: string }>(
        'SELECT id, email FROM users WHERE google_sub = $1',
        [pending.googleSub],
      );
      const authenticatedUser = linked.rows[0] ?? existingLink?.rows[0];
      if (!authenticatedUser || authenticatedUser.id !== user.id) {
        response.status(409).json({ error: { code: 'GOOGLE_ACCOUNT_CONFLICT' } });
        return;
      }

      await createSession(request, authenticatedUser.id, authenticatedUser.email);
      response.json({ user: authenticatedUser });
    } catch (error) {
      if (isRecord(error) && error.code === '23505') {
        response.status(409).json({ error: { code: 'GOOGLE_ACCOUNT_CONFLICT' } });
        return;
      }
      throw error;
    }
  } catch {
    response.status(503).json({ error: { code: 'AUTH_UNAVAILABLE' } });
  }
};

const cancelGoogleLink: RequestHandler = async (request, response) => {
  delete request.session.googleLinkPending;
  delete request.session.googleOAuthPending;
  try {
    await saveSession(request);
    response.status(204).end();
  } catch {
    response.status(503).json({ error: { code: 'AUTH_UNAVAILABLE' } });
  }
};

async function signInGoogleIdentity(
  request: Request,
  identity: { googleSub: string; email: string },
): Promise<'authenticated' | 'link-pending' | 'conflict'> {
  const linkedAccount = await pool.query<{ id: string; email: string }>(
    'SELECT id, email FROM users WHERE google_sub = $1',
    [identity.googleSub],
  );
  if (linkedAccount.rows[0]) {
    await createSession(request, linkedAccount.rows[0].id, linkedAccount.rows[0].email);
    return 'authenticated';
  }

  try {
    const createdAccount = await pool.query<{ id: string; email: string }>(
      `INSERT INTO users (id, email, password_hash, google_sub)
       VALUES ($1, $2, NULL, $3)
       ON CONFLICT (google_sub) DO NOTHING
       RETURNING id, email`,
      [randomUUID(), identity.email, identity.googleSub],
    );
    if (createdAccount.rows[0]) {
      await createSession(request, createdAccount.rows[0].id, createdAccount.rows[0].email);
      return 'authenticated';
    }
  } catch (error) {
    if (!isRecord(error) || error.code !== '23505') throw error;
  }

  const racedGoogleAccount = await pool.query<{ id: string; email: string }>(
    'SELECT id, email FROM users WHERE google_sub = $1',
    [identity.googleSub],
  );
  if (racedGoogleAccount.rows[0]) {
    await createSession(request, racedGoogleAccount.rows[0].id, racedGoogleAccount.rows[0].email);
    return 'authenticated';
  }

  const emailAccount = await pool.query<{ id: string; email: string; password_hash: string | null; google_sub: string | null }>(
    'SELECT id, email, password_hash, google_sub FROM users WHERE email = $1',
    [identity.email],
  );
  if (!emailAccount.rows[0]?.password_hash || emailAccount.rows[0].google_sub) return 'conflict';

  request.session.googleLinkPending = {
    googleSub: identity.googleSub,
    email: identity.email,
    expiresAt: Date.now() + GOOGLE_FLOW_LIFETIME_MS,
  };
  await saveSession(request);
  return 'link-pending';
}

async function getGoogleConfiguration(): Promise<oidc.Configuration | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;

  if (!googleConfigurationPromise) {
    googleConfigurationPromise = oidc.discovery(GOOGLE_ISSUER, clientId, clientSecret)
      .then((configuration) => {
        oidc.enableNonRepudiationChecks(configuration);
        return configuration;
      })
      .catch((error: unknown) => {
        googleConfigurationPromise = null;
        throw error;
      });
  }
  return googleConfigurationPromise;
}

function parseGoogleIdentity(claims: unknown) {
  if (!isRecord(claims) || typeof claims.sub !== 'string' || !claims.sub || claims.email_verified !== true || typeof claims.email !== 'string') {
    return null;
  }
  const email = claims.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return { googleSub: claims.sub, email };
}

function getGoogleCallbackUrl(): string {
  const appOrigin = process.env.APP_ORIGIN?.trim();
  return appOrigin
    ? new URL(GOOGLE_CALLBACK_PATH, appOrigin).href
    : `http://localhost:${process.env.PORT ?? '8787'}${GOOGLE_CALLBACK_PATH}`;
}

function getAppReturnUrl(feedback?: string): string {
  const appOrigin = process.env.APP_ORIGIN?.trim() || 'http://localhost:5173';
  const returnUrl = new URL('/', appOrigin);
  if (feedback) returnUrl.searchParams.set('google', feedback);
  return returnUrl.href;
}

function saveSession(request: Request): Promise<void> {
  return new Promise((resolve, reject) => {
    request.session.save((error) => error ? reject(error) : resolve());
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
