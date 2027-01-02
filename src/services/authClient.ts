export type AuthUser = { id: string; email: string };
export type AuthMode = 'login' | 'register';
export type GoogleAuthState = { enabled: boolean; linkPending: boolean; linkEmail: string | null };
export type CurrentAuthState = { user: AuthUser | null; google: GoogleAuthState };

type AuthResponse = {
  user?: AuthUser | null;
  google?: GoogleAuthState;
  authorizationUrl?: string;
  error?: { code?: string; message?: string };
};

export async function getCurrentUser(): Promise<CurrentAuthState> {
  const response = await fetch('/api/auth/me');
  const payload = await readResponse(response);
  if (!response.ok) throw new Error('Não foi possível conferir a sessão. Tente novamente.');
  return {
    user: payload.user ?? null,
    google: payload.google ?? { enabled: false, linkPending: false, linkEmail: null },
  };
}

export async function authenticate(mode: AuthMode, email: string, password: string): Promise<AuthUser> {
  const response = await fetch(`/api/auth/${mode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const payload = await readResponse(response);
  if (!response.ok) throw new Error(toAuthError(payload, mode));
  if (!payload.user) throw new Error('Não foi possível abrir sua conta. Tente novamente.');
  return payload.user;
}

export async function startGoogleAuthentication(): Promise<void> {
  const response = await fetch('/api/auth/google/start', { method: 'POST' });
  const payload = await readResponse(response);
  if (!response.ok) throw new Error(toGoogleError(payload));
  if (!payload.authorizationUrl) throw new Error('Não foi possível iniciar a entrada com Google. Tente novamente.');
  window.location.assign(payload.authorizationUrl);
}

export async function linkGoogleAccount(password: string): Promise<AuthUser> {
  const response = await fetch('/api/auth/google/link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const payload = await readResponse(response);
  if (!response.ok) throw new Error(toGoogleError(payload));
  if (!payload.user) throw new Error('Não foi possível vincular a conta. Tente novamente.');
  return payload.user;
}

export async function cancelGoogleAccountLink(): Promise<void> {
  const response = await fetch('/api/auth/google/cancel', { method: 'POST' });
  if (!response.ok) {
    const payload = await readResponse(response);
    throw new Error(toGoogleError(payload));
  }
}

export async function logout(): Promise<void> {
  const response = await fetch('/api/auth/logout', { method: 'POST' });
  if (!response.ok) {
    const payload = await readResponse(response);
    throw new Error(toAuthError(payload, 'login'));
  }
}

async function readResponse(response: Response): Promise<AuthResponse> {
  try {
    return await response.json() as AuthResponse;
  } catch {
    return {};
  }
}

function toAuthError(payload: AuthResponse, mode: AuthMode): string {
  switch (payload.error?.code) {
    case 'INVALID_LOGIN': return 'E-mail ou senha incorretos.';
    case 'INVALID_CREDENTIALS': return payload.error.message ?? 'Confira o e-mail e use uma senha de 8 a 128 caracteres, com ao menos uma letra maiúscula.';
    case 'ACCOUNT_NOT_CREATED': return 'Não foi possível criar a conta. Tente entrar ou confira os dados.';
    case 'RATE_LIMITED': return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
    case 'AUTH_UNAVAILABLE': return payload.error.message ?? 'O serviço de contas está temporariamente indisponível.';
    default: return mode === 'register'
      ? 'Não foi possível criar a conta agora. Tente novamente.'
      : 'Não foi possível entrar agora. Tente novamente.';
  }
}

function toGoogleError(payload: AuthResponse): string {
  switch (payload.error?.code) {
    case 'INVALID_LOGIN': return 'E-mail ou senha incorretos.';
    case 'GOOGLE_LINK_EXPIRED': return 'A confirmação expirou. Volte e tente continuar com Google novamente.';
    case 'GOOGLE_ACCOUNT_CONFLICT': return 'Esta conta Google já está vinculada a outra conta.';
    case 'AUTH_ALREADY_ESTABLISHED': return 'Sua sessão já está conectada. Atualize a página para continuar.';
    case 'RATE_LIMITED': return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
    default: return 'Não foi possível concluir a entrada com Google. Tente novamente ou entre com e-mail e senha.';
  }
}
