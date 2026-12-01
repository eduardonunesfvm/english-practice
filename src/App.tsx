import { useEffect, useState } from 'react';
import { getPasswordRequirements, meetsPasswordRequirements, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './domain/passwordPolicy';
import { authenticate, getCurrentUser, logout, type AuthMode, type AuthUser } from './services/authClient';
import { PracticeApp } from './PracticeApp';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authState, setAuthState] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [authRetry, setAuthRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then((currentUser) => {
        if (cancelled) return;
        setUser(currentUser);
        setAuthState('ready');
      })
      .catch(() => {
        if (!cancelled) setAuthState('unavailable');
      });
    return () => { cancelled = true; };
  }, [authRetry]);

  async function signOut() {
    await logout();
    setUser(null);
  }

  if (authState === 'checking') return <AuthStatusScreen title="Preparando sua área de prática…" />;
  if (authState === 'unavailable') {
    return (
      <AuthStatusScreen
        title="Não foi possível conectar ao serviço de contas."
        action={<button className="primary-button" type="button" onClick={() => { setAuthState('checking'); setAuthRetry((current) => current + 1); }}>Tentar novamente</button>}
      />
    );
  }
  if (!user) return <AuthPanel onAuthenticated={(authenticatedUser) => { setUser(authenticatedUser); setAuthState('ready'); }} />;
  return <PracticeApp user={user} onLogout={signOut} />;
}
function AuthStatusScreen({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="auth-shell">
      <aside className="auth-rail" aria-hidden="true"><span className="rail-mark"><span /></span></aside>
      <main className="auth-status">
        <div className="auth-status-mark" aria-hidden="true"><span /></div>
        <p role="status">{title}</p>
        {action}
      </main>
    </div>
  );
}

function AuthPanel({ onAuthenticated }: { onAuthenticated: (user: AuthUser) => void }) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isRegistering = mode === 'register';
  const passwordRequirements = isRegistering ? getPasswordRequirements(password) : [];

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isRegistering && !meetsPasswordRequirements(password)) {
      setError('Atenda aos requisitos indicados para a senha.');
      return;
    }
    if (isRegistering && password !== confirmation) {
      setError('As senhas não correspondem.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const user = await authenticate(mode, email, password);
      setPassword('');
      setConfirmation('');
      onAuthenticated(user);
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível entrar agora. Tente novamente.'));
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setPassword('');
    setConfirmation('');
    setPasswordVisible(false);
    setConfirmationVisible(false);
    setError('');
  }

  return (
    <div className="auth-shell">
      <aside className="auth-rail" aria-label="English practice">
        <span className="rail-mark" aria-hidden="true"><span /></span>
        <span className="rail-label">Prática</span>
      </aside>
      <main className="auth-main">
        <div className="auth-layout">
          <section className="auth-story">
            <p className="auth-kicker">CLUBE DE CONVERSAÇÃO</p>
            <h1>Pratique o inglês em conversa.</h1>
            <p className="auth-story-copy">Escolha um conceito gramatical, converse com um tutor e receba explicações em português.</p>
            <div className="auth-preview">
              <span className="auth-preview-dot" aria-hidden="true" />
              <span>Past Perfect</span>
              <p>Uma pergunta por vez. Espaço para pensar antes de responder.</p>
            </div>
          </section>

          <section className="auth-card" aria-labelledby="auth-title">
            <div className="auth-tabs" role="group" aria-label="Acesso à conta">
              <button className={mode === 'login' ? 'auth-tab auth-tab--active' : 'auth-tab'} type="button" aria-pressed={mode === 'login'} onClick={() => changeMode('login')}>Entrar</button>
              <button className={mode === 'register' ? 'auth-tab auth-tab--active' : 'auth-tab'} type="button" aria-pressed={mode === 'register'} onClick={() => changeMode('register')}>Criar conta</button>
            </div>
            <h2 id="auth-title">{isRegistering ? 'Comece sua prática' : 'Bom ter você de volta'}</h2>
            <p className="auth-card-intro">{isRegistering ? 'Crie uma conta para acessar o tutor.' : 'Entre para continuar para a sua prática.'}</p>

            <form className="auth-form" onSubmit={(event) => void submit(event)}>
              <div className="auth-field">
                <label htmlFor="auth-email">E-mail</label>
                <input id="auth-email" type="email" autoComplete="email" autoCapitalize="off" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} />
              </div>
              <div className="auth-field">
                <label htmlFor="auth-password">Senha</label>
                <div className="auth-password-input-wrap">
                  <input id="auth-password" type={isRegistering && passwordVisible ? 'text' : 'password'} autoComplete={isRegistering ? 'new-password' : 'current-password'} aria-describedby={isRegistering ? 'auth-password-rules' : undefined} minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required value={password} onChange={(event) => { setPassword(event.target.value); setError(''); }} />
                  {isRegistering && (
                    <button className="auth-password-toggle" type="button" aria-label={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={passwordVisible} onClick={() => setPasswordVisible((visible) => !visible)}>
                      <PasswordVisibilityIcon visible={passwordVisible} />
                    </button>
                  )}
                </div>
                {isRegistering && (
                  <ul id="auth-password-rules" className="auth-password-rules" aria-label="Requisitos da senha" aria-live="polite">
                    {passwordRequirements.map((requirement) => (
                      <li className={requirement.met ? 'auth-password-rule auth-password-rule--met' : 'auth-password-rule'} key={requirement.id}>
                        <span className="auth-password-rule-marker" aria-hidden="true" />
                        <span>{requirement.label}</span>
                        <span className="auth-password-rule-status">{requirement.met ? 'Atendido' : 'Pendente'}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {isRegistering && (
                <div className="auth-field">
                  <label htmlFor="auth-confirmation">Confirme sua senha</label>
                  <div className="auth-password-input-wrap">
                    <input id="auth-confirmation" type={confirmationVisible ? 'text' : 'password'} autoComplete="new-password" aria-describedby={confirmation ? 'auth-confirmation-status' : undefined} minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError(''); }} />
                    <button className="auth-password-toggle" type="button" aria-label={confirmationVisible ? 'Ocultar senha de confirmação' : 'Mostrar senha de confirmação'} aria-pressed={confirmationVisible} onClick={() => setConfirmationVisible((visible) => !visible)}>
                      <PasswordVisibilityIcon visible={confirmationVisible} />
                    </button>
                  </div>
                  {confirmation && (
                    <p id="auth-confirmation-status" className={password === confirmation ? 'auth-password-match auth-password-match--met' : 'auth-password-match'} role="status">
                      {password === confirmation ? 'As senhas coincidem.' : 'As senhas ainda não coincidem.'}
                    </p>
                  )}
                </div>
              )}

              {error && <p className="auth-error" role="alert">{error}</p>}
              <button className="primary-button auth-submit" type="submit" disabled={busy}>
                {busy ? 'Aguarde…' : isRegistering ? 'Criar conta' : 'Entrar'}
              </button>
            </form>

            {isRegistering && <p className="auth-account-note">Ainda não há confirmação de e-mail nem recuperação de senha. Guarde sua senha em um lugar seguro.</p>}
          </section>
        </div>
      </main>
    </div>
  );
}

function PasswordVisibilityIcon({ visible }: { visible: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {visible ? (
        <>
          <path d="M3 3l18 18" />
          <path d="M10.6 10.6a2 2 0 002.8 2.8" />
          <path d="M9.9 5.2A10.8 10.8 0 0112 5c5 0 8.5 4 9.5 7-.4 1.1-1.2 2.2-2.2 3.2" />
          <path d="M6.2 6.2C4.2 7.4 3 9.2 2.5 12c.6 1.8 2.5 4.4 5.8 5.7A10 10 0 0012 19c1 0 2-.2 2.9-.5" />
        </>
      ) : (
        <>
          <path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
          <circle cx="12" cy="12" r="2.6" />
        </>
      )}
    </svg>
  );
}

function toMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const message = error.message.trim();
  return message || fallback;
}
