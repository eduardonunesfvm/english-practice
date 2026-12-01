import { useEffect, useRef, useState } from 'react';
import { ENGLISH_LEVELS, GRAMMAR_TOPICS, type EnglishLevel } from './domain/grammar';
import { getPasswordRequirements, meetsPasswordRequirements, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './domain/passwordPolicy';
import type { SessionSummary, TutorCorrection, TutorTurn } from './domain/tutor';
import { authenticate, getCurrentUser, logout, type AuthMode, type AuthUser } from './services/authClient';
import type { TutorClient } from './services/tutorClient';

type View = 'setup' | 'session' | 'summary';
type BusyState = 'starting' | 'sending' | 'ending' | null;
type ChatEntry =
  | { id: number; speaker: 'learner'; text: string }
  | { id: number; speaker: 'tutor'; turn: TutorTurn };

const fallbackTopic = GRAMMAR_TOPICS[0]!;

export default function App() {
  const [view, setView] = useState<View>('setup');
  const [topicId, setTopicId] = useState(fallbackTopic.id);
  const [level, setLevel] = useState<EnglishLevel>('B1');
  const [draft, setDraft] = useState('');
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [busy, setBusy] = useState<BusyState>(null);
  const [error, setError] = useState('');
  const [tutor, setTutor] = useState<TutorClient | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authState, setAuthState] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const [authRetry, setAuthRetry] = useState(0);
  const entryId = useRef(0);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const conversationRef = useRef<HTMLElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);

  const topic = GRAMMAR_TOPICS.find((item) => item.id === topicId) ?? fallbackTopic;
  const levelLabel = ENGLISH_LEVELS.find((item) => item.id === level)?.label ?? level;
  const canStart = busy === null;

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

  useEffect(() => {
    if (view !== 'session' || typeof window === 'undefined') return;
    if (!window.matchMedia('(max-width: 720px)').matches) return;

    workspaceRef.current?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [view]);

  useEffect(() => {
    if (view !== 'session') return;
    const conversation = conversationRef.current;
    if (!conversation) return;
    const behavior = typeof window !== 'undefined'
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'smooth'
      : 'auto';
    conversation.scrollTo({ top: conversation.scrollHeight, behavior });
  }, [busy, entries, view]);

  async function startSession() {
    setError('');
    setBusy('starting');
    let nextTutor: TutorClient | null = null;

    try {
      const { TutorClient: ApiTutorClient } = await import('./services/tutorClient');
      nextTutor = new ApiTutorClient({ topic, level });
      const firstTurn = await nextTutor.start();
      setTutor(nextTutor);
      setEntries([{ id: entryId.current++, speaker: 'tutor', turn: firstTurn }]);
      setDraft('');
      setView('session');
    } catch (caught) {
      nextTutor?.clear();
      setError(toMessage(caught, 'Não foi possível iniciar a conversa. Recarregue a página e tente novamente.'));
    } finally {
      setBusy(null);
    }
  }

  async function sendReply() {
    const text = draft.trim();
    if (!text || !tutor || busy !== null) return;

    setError('');
    setBusy('sending');
    const learnerEntryId = entryId.current++;
    setEntries((current) => [...current, { id: learnerEntryId, speaker: 'learner', text }]);
    setDraft('');
    try {
      const turn = await tutor.reply(text);
      setEntries((current) => [...current, { id: entryId.current++, speaker: 'tutor', turn }]);
    } catch (caught) {
      setEntries((current) => current.filter((entry) => entry.id !== learnerEntryId));
      setDraft(text);
      setError(toMessage(caught, 'Não foi possível enviar sua resposta. Tente novamente.'));
    } finally {
      setBusy(null);
      requestAnimationFrame(() => composerRef.current?.focus());
    }
  }

  async function endSession() {
    if (!tutor || busy !== null) return;

    setError('');
    setBusy('ending');
    try {
      const result = await tutor.summarize();
      tutor.clear();
      setTutor(null);
      setEntries([]);
      setDraft('');
      setSummary(result);
      setView('summary');
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível criar a síntese. Você pode tentar de novo ou encerrar sem ela.'));
    } finally {
      setBusy(null);
    }
  }

  function endWithoutSummary() {
    tutor?.clear();
    setTutor(null);
    setEntries([]);
    setDraft('');
    setSummary(null);
    setError('');
    setView('summary');
  }

  function startAnotherSession() {
    setSummary(null);
    setEntries([]);
    setDraft('');
    setError('');
    setView('setup');
  }

  async function endAccountSession() {
    setError('');
    try {
      await logout();
      tutor?.clear();
      setTutor(null);
      setEntries([]);
      setDraft('');
      setSummary(null);
      setView('setup');
      setUser(null);
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível sair da conta agora. Tente novamente.'));
    }
  }

  function onAuthenticated(authenticatedUser: AuthUser) {
    setUser(authenticatedUser);
    setAuthState('ready');
    setError('');
  }

  function onComposerKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendReply();
    }
  }

  if (authState === 'checking') {
    return <AuthStatusScreen title="Preparando sua área de prática…" />;
  }

  if (authState === 'unavailable') {
    return (
      <AuthStatusScreen
        title="Não foi possível conectar ao serviço de contas."
        action={<button className="primary-button" type="button" onClick={() => { setAuthState('checking'); setAuthRetry((current) => current + 1); }}>Tentar novamente</button>}
      />
    );
  }

  if (!user) return <AuthPanel onAuthenticated={onAuthenticated} />;

  return (
    <div className={`app app--${view}`}>
      <aside className="rail" aria-label="Navegação principal">
        <span className="rail-mark" aria-hidden="true"><span /></span>
        <span className="rail-label">Prática</span>
      </aside>

      <header className="topbar">
        <div className="wordmark">English practice</div>
        <div className="topbar-meta">
          {view === 'session' ? <span>{topic.name} <span aria-hidden="true">·</span> {level}</span> : 'Conversa guiada · texto'}
        </div>
        {view === 'session' && (
          <button className="quiet-button end-button" type="button" onClick={() => void endSession()} disabled={busy !== null}>
            {busy === 'ending' ? 'Preparando síntese…' : 'Encerrar e ver síntese'}
          </button>
        )}
        <div className="account-actions">
          <span className="account-email">{user.email}</span>
          <button className="quiet-button logout-button" type="button" onClick={() => void endAccountSession()} disabled={busy !== null}>Sair</button>
        </div>
      </header>

      <section className="setup-panel" aria-label="Configuração da prática">
        {view === 'setup' ? (
          <>
            <h1>Prepare sua prática</h1>
            <p className="panel-intro">Escolha um foco para sua próxima conversa em inglês.</p>

            <div className="field-group">
              <label htmlFor="grammar-topic">Conceito gramatical</label>
              <select id="grammar-topic" value={topicId} onChange={(event) => setTopicId(event.target.value)}>
                {GRAMMAR_TOPICS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="english-level">Nível de inglês</label>
              <select id="english-level" value={level} onChange={(event) => setLevel(event.target.value as EnglishLevel)}>
                {ENGLISH_LEVELS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </div>

            <p className="privacy-note">
              Guardamos seu e-mail para manter a conta; a senha é armazenada como hash. As mensagens passam pelo servidor do projeto e pela OpenAI, mas o projeto não salva o histórico. Pela política padrão, a OpenAI pode reter conteúdo nos registros de monitoramento por até 30 dias. <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noreferrer">Ver detalhes</a>.
            </p>
            <button
              className="primary-button mobile-start-button"
              type="button"
              onClick={() => void startSession()}
              disabled={!canStart}
            >
              {busy === 'starting' ? 'Preparando conversa…' : 'Começar prática'}
            </button>
          </>
        ) : view === 'session' ? (
          <>
            <h1>Sessão em andamento</h1>
            <p className="panel-intro">Uma pergunta por vez, com espaço para pensar antes de responder.</p>
            <div className="locked-setting">
              <span className="setting-label">Conceito gramatical</span>
              <strong>{topic.name}</strong>
            </div>
            <div className="locked-setting">
              <span className="setting-label">Nível de inglês</span>
              <strong>{levelLabel}</strong>
            </div>
            <p className="privacy-note session-privacy">O histórico fica nesta sessão e é descartado quando você encerrar ou fechar a aba. As mensagens são processadas pela OpenAI.</p>
          </>
        ) : (
          <>
            <h1>Prática encerrada</h1>
            <p className="panel-intro">O resumo fica visível enquanto esta aba estiver aberta.</p>
            <div className="locked-setting">
              <span className="setting-label">Conceito gramatical</span>
              <strong>{topic.name}</strong>
            </div>
            <div className="locked-setting">
              <span className="setting-label">Nível de inglês</span>
              <strong>{levelLabel}</strong>
            </div>
            <p className="privacy-note session-privacy">A conversa não foi salva. Uma nova prática começa sem reutilizar o histórico anterior.</p>
          </>
        )}
      </section>

      <main ref={workspaceRef} className="workspace" aria-label={view === 'session' ? 'Conversa da sessão' : 'Área de prática'}>
        <div className="workspace-heading">
          <h2>{view === 'summary' ? 'Síntese da sessão' : 'Conversa'}</h2>
          <span className={`session-status ${view === 'session' ? 'session-status--active' : ''}`} role="status" aria-live="polite">
            {view === 'session'
              ? busy === 'sending' ? 'Tutor pensando' : busy === 'ending' ? 'Preparando síntese' : 'Em andamento'
              : view === 'summary' ? 'Sessão encerrada' : 'Pronta para começar'}
          </span>
        </div>

        {error && (
          <div className="error-banner" role="alert">
            <p>{error}</p>
            {view === 'session' && busy === null && (
              <button type="button" className="error-action" onClick={endWithoutSummary}>Encerrar sem síntese</button>
            )}
          </div>
        )}

        {view === 'setup' && (
          <div className="empty-state">
            <div className="turn-emblem" aria-hidden="true"><span /></div>
            <h3>Sua conversa começa aqui</h3>
            <p>Quando a sessão iniciar, o tutor fará uma pergunta em inglês para praticar o {topic.name}.</p>
            <button className="primary-button start-button" type="button" onClick={() => void startSession()} disabled={!canStart}>
              {busy === 'starting' ? 'Preparando conversa…' : 'Começar prática'}
            </button>
          </div>
        )}

        {view === 'session' && (
          <>
            <section ref={conversationRef} className="conversation" aria-label="Mensagens da conversa" aria-live="polite" aria-relevant="additions text">
              {entries.map((entry) => entry.speaker === 'learner' ? (
                <article className="message message--learner" key={entry.id}>
                  <div className="message-speaker"><span className="speaker-dot speaker-dot--learner" aria-hidden="true" />Você</div>
                  <p>{entry.text}</p>
                </article>
              ) : (
                <article className="message message--tutor" key={entry.id}>
                  <div className="message-speaker">
                    <span className="speaker-dot" aria-hidden="true" />
                    Tutor de inglês
                  </div>
                  {entry.turn.feedback && <p className="tutor-feedback">{entry.turn.feedback}</p>}
                  {entry.turn.correction && <CorrectionNote correction={entry.turn.correction} />}
                  <p className="tutor-question">{entry.turn.nextQuestion}</p>
                </article>
              ))}
              {busy === 'sending' && (
                <div className="thinking-line" role="status"><span className="speaker-dot speaker-dot--active" aria-hidden="true" />O tutor está preparando a próxima pergunta…</div>
              )}
            </section>

            <form className="composer" onSubmit={(event) => { event.preventDefault(); void sendReply(); }}>
              <span className={`composer-turn ${busy === 'sending' ? 'composer-turn--waiting' : 'composer-turn--active'}`} aria-hidden="true" />
              <label className="visually-hidden" htmlFor="learner-reply">Sua resposta em inglês</label>
              <textarea
                id="learner-reply"
                ref={composerRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={onComposerKeyDown}
                placeholder="Digite sua resposta em inglês"
                rows={2}
                disabled={busy !== null}
              />
              <button className="primary-button send-button" type="submit" disabled={!draft.trim() || busy !== null}>
                {busy === 'sending' ? 'Enviando…' : 'Enviar'}
              </button>
            </form>
            <p className="composer-help">Enter envia · Shift + Enter cria outra linha</p>
          </>
        )}

        {view === 'summary' && (
          <div className="summary-state">
            <div className="summary-ring" aria-hidden="true"><span /></div>
            {summary ? (
              <>
                <h3>O que você praticou</h3>
                {summary.practiced.length > 0 ? (
                  <ul>{summary.practiced.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
                ) : <p className="summary-copy">A conversa foi curta e não trouxe pontos suficientes para uma lista de tópicos.</p>}
                <div className="summary-section"><h4>Um ponto forte</h4><p>{summary.strength}</p></div>
                <div className="summary-section"><h4>Para a próxima prática</h4><p>{summary.nextFocus}</p></div>
              </>
            ) : (
              <>
                <h3>Sessão encerrada sem síntese</h3>
                <p className="summary-copy">Não foi possível gerar um resumo. A conversa desta aba foi descartada.</p>
              </>
            )}
            <button className="primary-button summary-button" type="button" onClick={startAnotherSession}>Nova prática</button>
          </div>
        )}
      </main>

      <aside className="focus-panel" aria-label="Objetivo da sessão">
        <h2>Seu objetivo</h2>
        <h3>{topic.name}</h3>
        <p className="focus-description">{topic.description}</p>
        <div className="grammar-pattern">{topic.pattern}</div>
        <p className="grammar-example">{topic.example}</p>
        <div className="focus-divider" />
        <p className="focus-level"><span>Nível</span><strong>{levelLabel}</strong></p>
        {view === 'session' && <p className="focus-reminder">Use o conceito quando surgir uma oportunidade. O tutor ajuda sem interromper a conversa.</p>}
      </aside>
    </div>
  );
}

function CorrectionNote({ correction }: { correction: TutorCorrection }) {
  const isGrammarError = correction.kind === 'grammar_error';
  return (
    <section className="correction-note" aria-label={isGrammarError ? 'Correção gramatical' : 'Sugestão de forma mais natural'}>
      <h4>{isGrammarError ? 'Ajuste gramatical' : 'Uma forma mais natural'}</h4>
      <div className="correction-lines">
        <p><span>Você escreveu</span><q>{correction.original}</q></p>
        <p><span>Sugestão</span><q>{correction.corrected}</q></p>
      </div>
      <p className="correction-explanation">{correction.explanationPtBr}</p>
    </section>
  );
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
                <input id="auth-password" type="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} aria-describedby={isRegistering ? 'auth-password-rules' : undefined} minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required value={password} onChange={(event) => { setPassword(event.target.value); setError(''); }} />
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
                  <input id="auth-confirmation" type="password" autoComplete="new-password" aria-describedby={confirmation ? 'auth-confirmation-status' : undefined} minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} required value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError(''); }} />
                  {confirmation && (
                    <p id="auth-confirmation-status" className={password === confirmation ? 'auth-password-match auth-password-match--met' : 'auth-password-match'} role="status">
                      {password === confirmation ? 'As senhas correspondem.' : 'As senhas ainda não correspondem.'}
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

function toMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const message = error.message.trim();
  return message || fallback;
}
