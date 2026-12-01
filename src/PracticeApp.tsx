import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ENGLISH_LEVELS, GRAMMAR_TOPICS, type EnglishLevel } from './domain/grammar';
import type {
  ConversationDetail,
  ConversationRecord,
  SessionSummary,
  StoredTranslation,
  TutorCorrection,
} from './domain/tutor';
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  renameConversation,
  sendConversationTurn,
  summarizeConversation,
  translateConversationText,
} from './services/conversationClient';
import type { AuthUser } from './services/authClient';

type View = 'setup' | 'session' | 'summary';
type BusyState = 'starting' | 'loading' | 'sending' | 'ending' | null;
type TextSelection = { start: number; end: number; text: string };

const fallbackTopic = GRAMMAR_TOPICS[0]!;

export function PracticeApp({ user, onLogout }: { user: AuthUser; onLogout: () => Promise<void> }) {
  const [view, setView] = useState<View>('setup');
  const [topicId, setTopicId] = useState(fallbackTopic.id);
  const [level, setLevel] = useState<EnglishLevel>('B1');
  const [draft, setDraft] = useState('');
  const [pendingText, setPendingText] = useState('');
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [activeConversation, setActiveConversation] = useState<ConversationDetail | null>(null);
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [busy, setBusy] = useState<BusyState>(null);
  const [error, setError] = useState('');
  const retryRequest = useRef<{ text: string; id: string } | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const conversationRef = useRef<HTMLElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const historyToggleRef = useRef<HTMLButtonElement>(null);
  const historyCloseRef = useRef<HTMLButtonElement>(null);

  const topic = GRAMMAR_TOPICS.find((item) => item.id === topicId) ?? fallbackTopic;
  const levelLabel = ENGLISH_LEVELS.find((item) => item.id === level)?.label ?? level;
  const isPaused = activeConversation?.status === 'paused';
  const isAtLimit = (activeConversation?.messageCount ?? 0) >= 31;
  const canStart = busy === null;
  const canSend = Boolean(activeConversation) && !isPaused && busy === null;

  useEffect(() => {
    let cancelled = false;
    setHistoryLoading(true);
    listConversations()
      .then((records) => { if (!cancelled) setConversations(records); })
      .catch((caught) => { if (!cancelled) setError(toMessage(caught, 'Não foi possível carregar seu histórico.')); })
      .finally(() => { if (!cancelled) setHistoryLoading(false); });
    return () => { cancelled = true; };
  }, [user.id]);

  useEffect(() => {
    if (!historyOpen) return;
    if (window.matchMedia('(max-width: 720px)').matches) {
      requestAnimationFrame(() => historyCloseRef.current?.focus());
    }
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setHistoryOpen(false);
        requestAnimationFrame(() => historyToggleRef.current?.focus());
      }
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [historyOpen]);

  useEffect(() => {
    if (view !== 'session' || !window.matchMedia('(max-width: 720px)').matches) return;
    workspaceRef.current?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [view]);

  useEffect(() => {
    if (view !== 'session') return;
    const conversation = conversationRef.current;
    if (!conversation) return;
    const behavior = !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto';
    conversation.scrollTo({ top: conversation.scrollHeight, behavior });
  }, [activeConversation?.messages.length, busy, pendingText, view]);

  function updateConversation(detail: ConversationDetail) {
    setActiveConversation(detail);
    setTopicId(detail.topicId);
    setLevel(detail.level);
    setSummary(detail.summary);
    setConversations((current) => [detail, ...current.filter((item) => item.id !== detail.id)]
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)));
  }

  async function startSession() {
    setError('');
    setBusy('starting');
    try {
      const detail = await createConversation(topic.id, level);
      updateConversation(detail);
      setDraft('');
      setPendingText('');
      setView('session');
      setHistoryOpen(false);
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível iniciar a conversa. Tente novamente.'));
    } finally {
      setBusy(null);
    }
  }

  async function openConversation(id: string) {
    setError('');
    setBusy('loading');
    try {
      const detail = await getConversation(id);
      updateConversation(detail);
      setDraft('');
      setPendingText('');
      setView('session');
      setHistoryOpen(false);
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível abrir esta conversa.'));
    } finally {
      setBusy(null);
    }
  }

  async function sendReply() {
    const text = draft.trim();
    if (!text || !activeConversation || busy !== null || isPaused) return;

    setError('');
    setBusy('sending');
    setPendingText(text);
    const requestId = retryRequest.current?.text === text ? retryRequest.current.id : crypto.randomUUID();
    retryRequest.current = { text, id: requestId };
    setDraft('');
    try {
      const result = await sendConversationTurn(activeConversation.id, text, requestId);
      retryRequest.current = null;
      updateConversation(result.conversation);
      setPendingText('');
    } catch (caught) {
      setDraft(text);
      setPendingText('');
      setError(toMessage(caught, 'Não foi possível enviar sua resposta. Tente novamente.'));
    } finally {
      setBusy(null);
      requestAnimationFrame(() => composerRef.current?.focus());
    }
  }

  async function endSession() {
    if (!activeConversation || busy !== null) return;
    setError('');
    setBusy('ending');
    try {
      const result = await summarizeConversation(activeConversation.id);
      const detail = { ...activeConversation, summary: result };
      setSummary(result);
      updateConversation(detail);
      setView('summary');
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível criar a síntese. Tente novamente.'));
    } finally {
      setBusy(null);
    }
  }

  async function removeConversation(item: ConversationRecord) {
    const confirmed = window.confirm(`Excluir “${item.title}”? As mensagens, a síntese e as traduções desta conversa também serão removidas.`);
    if (!confirmed) return;
    try {
      await deleteConversation(item.id);
      setConversations((current) => current.filter((conversation) => conversation.id !== item.id));
      if (activeConversation?.id === item.id) startAnotherSession();
      setError('');
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível excluir esta conversa.'));
    }
  }

  async function saveTitle(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    try {
      const detail = await renameConversation(id, renameDraft);
      updateConversation(detail);
      setRenameId(null);
      setRenameDraft('');
      setError('');
    } catch (caught) {
      setError(toMessage(caught, 'O título precisa ter entre 1 e 60 caracteres.'));
    }
  }

  async function translateText(messageId: string, field: string, selection?: TextSelection) {
    if (!activeConversation) return;
    const translation = await translateConversationText(activeConversation.id, messageId, field, selection);
    setActiveConversation((current) => current ? {
      ...current,
      messages: current.messages.map((message) => message.id === messageId
        ? { ...message, translations: message.translations.some((item) => item.id === translation.id)
          ? message.translations
          : [...message.translations, translation] }
        : message),
    } : current);
  }

  function startAnotherSession() {
    setActiveConversation(null);
    setSummary(null);
    setDraft('');
    setPendingText('');
    setError('');
    retryRequest.current = null;
    setView('setup');
    setHistoryOpen(false);
  }

  async function signOut() {
    setError('');
    try {
      await onLogout();
      setActiveConversation(null);
      setConversations([]);
      setDraft('');
      setSummary(null);
      setView('setup');
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível sair da conta agora. Tente novamente.'));
    }
  }

  function onComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendReply();
    }
  }

  return (
    <div className={`app app--${view} ${historyOpen ? 'app--history-open' : ''}`}>
      <aside className="rail" aria-label="Navegação principal">
        <span className="rail-mark" aria-hidden="true"><span /></span>
        <span className="rail-label">Prática</span>
      </aside>

      <header className="topbar">
        <div className="wordmark">English practice</div>
        <button ref={historyToggleRef} className="quiet-button history-toggle" type="button" aria-expanded={historyOpen} aria-controls="conversation-history" onClick={() => setHistoryOpen((open) => !open)}>Histórico</button>
        <div className="topbar-meta">{activeConversation?.title ?? 'Conversa guiada · texto'}</div>
        {activeConversation && view === 'session' && (
          <button className="quiet-button end-button" type="button" onClick={() => void endSession()} disabled={busy !== null || Boolean(activeConversation.summary)}>
            {busy === 'ending' ? 'Preparando síntese…' : activeConversation.summary ? 'Síntese salva' : 'Encerrar e ver síntese'}
          </button>
        )}
        {activeConversation && view === 'summary' && <button className="quiet-button end-button" type="button" onClick={() => setView('session')}>Voltar à conversa</button>}
        <div className="account-actions">
          <span className="account-email">{user.email}</span>
          <button className="quiet-button logout-button" type="button" onClick={() => void signOut()} disabled={busy !== null}>Sair</button>
        </div>
      </header>

      {historyOpen && <button className="history-backdrop" type="button" aria-label="Fechar histórico" onClick={() => setHistoryOpen(false)} />}
      <aside id="conversation-history" className={`history-panel ${historyOpen ? 'history-panel--open' : ''}`} aria-label="Histórico de conversas">
        <div className="history-panel-heading">
          <h2>Conversas</h2>
          <button ref={historyCloseRef} className="history-close" type="button" onClick={() => { setHistoryOpen(false); requestAnimationFrame(() => historyToggleRef.current?.focus()); }}>Fechar</button>
        </div>
        <button className="primary-button new-conversation-button" type="button" onClick={startAnotherSession} disabled={busy === 'sending' || busy === 'starting'}>Nova prática</button>
        <p className="history-disclosure">As conversas ficam salvas na sua conta até você excluí-las. O texto enviado é processado pela OpenAI. <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noreferrer">Sobre os dados</a>.</p>
        <div className="history-list-wrap">
          {historyLoading ? <p className="history-state" role="status">Carregando conversas…</p> : conversations.length === 0 ? (
            <p className="history-state">Suas práticas aparecerão aqui depois que você iniciar uma conversa.</p>
          ) : (
            <ul className="history-list">
              {conversations.map((item) => {
                const itemTopic = GRAMMAR_TOPICS.find((candidate) => candidate.id === item.topicId);
                const editing = renameId === item.id;
                return (
                  <li className={`history-item ${activeConversation?.id === item.id ? 'history-item--active' : ''}`} key={item.id}>
                    {editing ? (
                      <form className="history-rename-form" onSubmit={(event) => void saveTitle(event, item.id)}>
                        <label className="visually-hidden" htmlFor={`rename-${item.id}`}>Título da conversa</label>
                        <input id={`rename-${item.id}`} autoFocus minLength={1} maxLength={60} value={renameDraft} onChange={(event) => setRenameDraft(event.target.value)} />
                        <div className="history-actions">
                          <button type="submit" disabled={!renameDraft.trim()}>Salvar</button>
                          <button type="button" onClick={() => { setRenameId(null); setRenameDraft(''); }}>Cancelar</button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <button className="history-entry" type="button" onClick={() => void openConversation(item.id)} aria-current={activeConversation?.id === item.id ? 'page' : undefined}>
                          <strong>{item.title}</strong>
                          <span>{itemTopic?.name ?? item.topicId} · {item.level}</span>
                          <small>{formatActivity(item.updatedAt)}</small>
                          {item.status === 'paused' && <em>Prática pausada</em>}
                        </button>
                        <div className="history-actions">
                          <button type="button" onClick={() => { setRenameId(item.id); setRenameDraft(item.title); }}>Renomear</button>
                          <button type="button" onClick={() => void removeConversation(item)}>Excluir</button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      <main ref={workspaceRef} className="workspace" aria-label={view === 'session' ? 'Conversa da prática' : 'Área de prática'}>
        <div className="workspace-heading">
          <h2>{view === 'summary' ? 'Síntese da conversa' : activeConversation?.title ?? 'Conversa'}</h2>
          <span className={`session-status ${activeConversation && view === 'session' ? 'session-status--active' : ''}`} role="status" aria-live="polite">
            {busy === 'loading' ? 'Abrindo conversa' : busy === 'sending' ? 'Tutor pensando' : busy === 'ending' ? 'Preparando síntese' : isPaused ? 'Prática pausada' : isAtLimit ? 'Prática concluída' : activeConversation ? 'Salva na sua conta' : 'Pronta para começar'}
          </span>
        </div>

        {error && <div className="error-banner" role="alert"><p>{error}</p></div>}

        {view === 'setup' && (
          <div className="empty-state">
            <div className="turn-emblem" aria-hidden="true"><span /></div>
            <h3>Sua conversa começa aqui</h3>
            <p>Escolha um tema e um nível ao lado. O tutor fará uma pergunta em inglês para iniciar sua prática de {topic.name}.</p>
          </div>
        )}

        {view === 'session' && activeConversation && (
          <>
            <section ref={conversationRef} className="conversation" aria-label="Mensagens da conversa" aria-live="polite" aria-relevant="additions text">
              {activeConversation.messages.map((message) => typeof message.content === 'string' ? (
                <article className="message message--learner" key={message.id}>
                  <div className="message-speaker"><span className="speaker-dot speaker-dot--learner" aria-hidden="true" />Você</div>
                  <TranslatableLine enabled={message.isInScope !== false} messageId={message.id} field="text" text={message.content} translations={message.translations} onTranslate={translateText} />
                  {message.isInScope === false && <p className="scope-note">Esta resposta foi marcada como fora do tema.</p>}
                </article>
              ) : (
                <article className="message message--tutor" key={message.id}>
                  <div className="message-speaker"><span className="speaker-dot" aria-hidden="true" />Tutor de inglês{message.content.scope === 'out_of_scope' && <span className="scope-label">Redirecionamento</span>}</div>
                  {message.content.feedback && <TranslatableLine enabled={message.isInScope !== false} allowWhole={false} className="tutor-feedback" messageId={message.id} field="feedback" text={message.content.feedback} translations={message.translations} onTranslate={translateText} />}
                  {message.content.correction && <CorrectionNote correction={message.content.correction} messageId={message.id} translations={message.translations} onTranslate={translateText} />}
                  {message.content.nextQuestion.trim() && <TranslatableLine enabled={message.isInScope !== false} allowWhole={false} className="tutor-question" messageId={message.id} field="nextQuestion" text={message.content.nextQuestion} translations={message.translations} onTranslate={translateText} />}
                  {message.isInScope !== false && <WholeMessageTranslation messageId={message.id} translations={message.translations} onTranslate={translateText} />}
                </article>
              ))}
              {pendingText && <article className="message message--learner message--pending"><div className="message-speaker"><span className="speaker-dot speaker-dot--learner" aria-hidden="true" />Você</div><p>{pendingText}</p></article>}
              {busy === 'sending' && <div className="thinking-line" role="status"><span className="speaker-dot speaker-dot--active" aria-hidden="true" />O tutor está respondendo…</div>}
            </section>

            {isPaused || isAtLimit ? (
              <div className="paused-notice" role="status">
                <p>{isPaused ? 'Esta prática foi pausada após dois desvios do tema. Você pode rever as mensagens ou iniciar outra prática.' : 'Esta prática chegou ao limite de mensagens. Você pode rever o histórico ou iniciar outra prática.'}</p>
                <div className="paused-actions">
                  {activeConversation.summary ? <button className="quiet-button" type="button" onClick={() => setView('summary')}>Ver síntese</button> : <button className="quiet-button" type="button" onClick={() => void endSession()} disabled={busy !== null}>Preparar síntese</button>}
                  <button className="primary-button" type="button" onClick={startAnotherSession}>Nova prática</button>
                </div>
              </div>
            ) : (
              <>
                <form className="composer" onSubmit={(event) => { event.preventDefault(); void sendReply(); }}>
                  <span className={`composer-turn ${busy === 'sending' ? 'composer-turn--waiting' : 'composer-turn--active'}`} aria-hidden="true" />
                  <label className="visually-hidden" htmlFor="learner-reply">Sua resposta em inglês</label>
                  <textarea id="learner-reply" ref={composerRef} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onComposerKeyDown} placeholder="Digite sua resposta em inglês" rows={2} maxLength={2_000} disabled={!canSend} />
                  <button className="primary-button send-button" type="submit" disabled={!draft.trim() || !canSend}>{busy === 'sending' ? 'Enviando…' : 'Enviar'}</button>
                </form>
                <p className="composer-help">Enter envia · Shift + Enter cria outra linha</p>
              </>
            )}
          </>
        )}

        {view === 'summary' && (
          <div className="summary-state">
            <div className="summary-ring" aria-hidden="true"><span /></div>
            {summary ? (
              <>
                <h3>O que você praticou</h3>
                {summary.practiced.length > 0 ? <ul>{summary.practiced.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : <p className="summary-copy">A conversa foi curta e não trouxe pontos suficientes para uma lista de tópicos.</p>}
                <div className="summary-section"><h4>Um ponto forte</h4><p>{summary.strength}</p></div>
                <div className="summary-section"><h4>Para a próxima prática</h4><p>{summary.nextFocus}</p></div>
              </>
            ) : <><h3>Síntese indisponível</h3><p className="summary-copy">Não foi possível recuperar a síntese desta conversa.</p></>}
            <button className="primary-button summary-button" type="button" onClick={() => setView('session')}>Voltar à conversa</button>
          </div>
        )}
      </main>

      <aside className={`focus-panel ${view === 'setup' ? 'focus-panel--setup' : ''}`} aria-label={view === 'setup' ? 'Configuração da prática' : 'Objetivo da conversa'}>
        {view === 'setup' ? (
          <>
            <h2>Configure sua prática</h2>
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
            <div className="setup-objective">
              <h3>{topic.name}</h3>
              <p className="focus-description">{topic.description}</p>
              <div className="grammar-pattern">{topic.pattern}</div>
              <p className="grammar-example">{topic.example}</p>
            </div>
            <button className="primary-button setup-start-button" type="button" onClick={() => void startSession()} disabled={!canStart}>{busy === 'starting' ? 'Preparando conversa…' : 'Começar prática'}</button>
          </>
        ) : (
          <>
            <h2>Seu objetivo</h2>
            <h3>{topic.name}</h3>
            <p className="focus-description">{topic.description}</p>
            <div className="grammar-pattern">{topic.pattern}</div>
            <p className="grammar-example">{topic.example}</p>
            <div className="focus-divider" />
            <p className="focus-level"><span>Nível</span><strong>{levelLabel}</strong></p>
            <p className="focus-reminder">Use o conceito quando surgir uma oportunidade. O tutor ajuda sem interromper a conversa.</p>
            {activeConversation?.summary && view === 'session' && <button className="quiet-button summary-link" type="button" onClick={() => setView('summary')}>Ver síntese salva</button>}
            <p className="privacy-note session-privacy">As mensagens ficam salvas na sua conta até você excluir esta conversa e são enviadas à OpenAI para gerar respostas e traduções. <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noreferrer">Sobre os dados</a>.</p>
          </>
        )}
      </aside>
    </div>
  );
}

function TranslatableLine({
  messageId,
  field,
  text,
  translations,
  onTranslate,
  className,
  allowWhole = true,
  enabled = true,
}: {
  messageId: string;
  field: string;
  text: string;
  translations: StoredTranslation[];
  onTranslate: (messageId: string, field: string, selection?: TextSelection) => Promise<void>;
  className?: string;
  allowWhole?: boolean;
  enabled?: boolean;
}) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [selection, setSelection] = useState<TextSelection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function readSelection() {
    const selected = window.getSelection();
    const element = textRef.current;
    if (!selected || selected.isCollapsed || !element || !element.contains(selected.anchorNode) || !element.contains(selected.focusNode)) {
      setSelection(null);
      return;
    }
    const range = selected.getRangeAt(0);
    const node = element.firstChild;
    const value = selected.toString();
    if (node && range.startContainer === node && range.endContainer === node && value.trim()) {
      setSelection({ start: range.startOffset, end: range.endOffset, text: value });
    } else {
      setSelection(null);
    }
  }

  async function requestTranslation(selected?: TextSelection) {
    setBusy(true);
    setError('');
    try {
      await onTranslate(messageId, field, selected);
      setSelection(null);
      window.getSelection()?.removeAllRanges();
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível traduzir este trecho.'));
    } finally {
      setBusy(false);
    }
  }

  const matchingTranslations = translations.filter((item) => item.sourceField === field);

  return (
    <div className={`translatable-line ${className ?? ''}`}>
      <span ref={textRef} className="translatable-copy" tabIndex={0} onMouseUp={readSelection} onKeyUp={readSelection} onTouchEnd={readSelection}>{text}</span>
      {enabled && (allowWhole || selection) && <div className="translation-actions">
        {allowWhole && <button type="button" onClick={() => void requestTranslation()} disabled={busy} aria-label={`Traduzir mensagem: ${text.slice(0, 64)}`}>{busy && !selection ? 'Traduzindo…' : 'Traduzir mensagem'}</button>}
        {selection && <button type="button" onClick={() => void requestTranslation(selection)} disabled={busy} aria-label={`Traduzir trecho selecionado: ${selection.text.slice(0, 64)}`}>{busy ? 'Traduzindo…' : 'Traduzir trecho'}</button>}
      </div>}
      {matchingTranslations.map((item) => <p className="translation-result" key={item.id}><span>Em português</span>{item.translation}</p>)}
      {error && <p className="translation-error" role="alert">{error}</p>}
    </div>
  );
}

function CorrectionNote({
  correction,
  messageId,
  translations,
  onTranslate,
}: {
  correction: TutorCorrection;
  messageId: string;
  translations: StoredTranslation[];
  onTranslate: (messageId: string, field: string, selection?: TextSelection) => Promise<void>;
}) {
  const isGrammarError = correction.kind === 'grammar_error';
  return (
    <section className="correction-note" aria-label={isGrammarError ? 'Correção gramatical' : 'Sugestão de forma mais natural'}>
      <h4>{isGrammarError ? 'Ajuste gramatical' : 'Uma forma mais natural'}</h4>
      <div className="correction-lines">
        <div><span>Você escreveu</span><TranslatableLine allowWhole={false} messageId={messageId} field="correction.original" text={correction.original} translations={translations} onTranslate={onTranslate} /></div>
        <div><span>Sugestão</span><TranslatableLine allowWhole={false} messageId={messageId} field="correction.corrected" text={correction.corrected} translations={translations} onTranslate={onTranslate} /></div>
      </div>
      <p className="correction-explanation">{correction.explanationPtBr}</p>
    </section>
  );
}

function WholeMessageTranslation({
  messageId,
  translations,
  onTranslate,
}: {
  messageId: string;
  translations: StoredTranslation[];
  onTranslate: (messageId: string, field: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const results = translations.filter((item) => item.sourceField === 'message');

  async function request() {
    setBusy(true);
    setError('');
    try {
      await onTranslate(messageId, 'message');
    } catch (caught) {
      setError(toMessage(caught, 'Não foi possível traduzir esta mensagem.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="whole-message-translation">
      <button type="button" onClick={() => void request()} disabled={busy} aria-label="Traduzir mensagem inteira">
        {busy ? 'Traduzindo…' : 'Traduzir mensagem inteira'}
      </button>
      {results.map((item) => <p className="translation-result" key={item.id}><span>Em português</span>{item.translation}</p>)}
      {error && <p className="translation-error" role="alert">{error}</p>}
    </div>
  );
}

function formatActivity(value: string): string {
  const date = new Date(value);
  const today = new Date();
  const sameDay = date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate();
  return sameDay
    ? `Hoje, ${new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(date)}`
    : new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date);
}

function toMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const message = error.message.trim();
  return message || fallback;
}
