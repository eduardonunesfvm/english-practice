export type AuthUser = { id: string; email: string };
export type AuthMode = 'login' | 'register';

type AuthResponse = { user?: AuthUser | null; error?: { code?: string; message?: string } };

export async function getCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch('/api/auth/me');
  const payload = await readResponse(response);
  if (!response.ok) throw new Error('Não foi possível conferir a sessão. Tente novamente.');
  return payload.user ?? null;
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
    case 'INVALID_CREDENTIALS': return payload.error.message ?? 'Confira o e-mail e use uma senha de 12 a 128 caracteres, com uma letra maiúscula e um caractere especial.';
    case 'ACCOUNT_NOT_CREATED': return 'Não foi possível criar a conta. Tente entrar ou confira os dados.';
    case 'RATE_LIMITED': return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.';
    case 'AUTH_UNAVAILABLE': return payload.error.message ?? 'O serviço de contas está temporariamente indisponível.';
    default: return mode === 'register'
      ? 'Não foi possível criar a conta agora. Tente novamente.'
      : 'Não foi possível entrar agora. Tente novamente.';
  }
}
