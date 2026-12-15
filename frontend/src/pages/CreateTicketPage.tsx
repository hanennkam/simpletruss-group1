import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AiResult, Ticket } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { ErrorBox } from '../components/Feedback.tsx';
import { TypeBadge } from '../components/TypeBadge.tsx';
import { Icon } from '../components/Icon.tsx';
import { TYPE_LABEL } from '../utils/labels.ts';

const TITLE_MAX = 100;

/** What the AI says about the draft, asked shortly after the user stops typing. */
function useSuggestion(title: string, description: string) {
  const [suggestion, setSuggestion] = useState<AiResult | null>(null);
  useEffect(() => {
    if (title.trim().length < 4) return setSuggestion(null);
    let stale = false;
    const timer = setTimeout(() => {
      ticketsApi
        .classify({ title, description })
        .then((ai) => !stale && setSuggestion(ai))
        .catch(() => !stale && setSuggestion(null));
    }, 500);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [title, description]);
  return suggestion;
}

// Submit ticket: title + description, with the AI suggestion alongside.
export function CreateTicketPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Ticket | null>(null);
  const suggestion = useSuggestion(title, description);

  const titleError = touched && !title.trim() ? 'Please enter a title before submitting.' : null;
  const descError = touched && !description.trim() ? 'Please describe the problem.' : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (!title.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      setCreated(await ticketsApi.create({ title, description }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setCreated(null);
    setTitle('');
    setDescription('');
    setTouched(false);
  }

  if (created) {
    const fallback = created.aiResult.source !== 'ai';
    return (
      <div className="result">
        <p className="success">
          <Icon name="checkCircle" size={16} /> Ticket {created.id} created
        </p>
        <h1>{created.title}</h1>
        <div className="card card-pad ai-card">
          <div className="card-title">
            <h2 className="ai-title">
              <Icon name="sparkle" />
              {fallback ? 'AI unavailable' : `AI suggests ${TYPE_LABEL[created.category]}`}
            </h2>
            <TypeBadge type={created.category} mark={fallback ? undefined : 'ai'} />
          </div>
          <p className="muted">
            {fallback
              ? 'The AI could not classify this ticket, so it was saved as Uncategorized. The manager will pick the category.'
              : 'The manager will check the category and assign it to IT Support.'}
          </p>
        </div>
        <div className="actions start">
          <Link className="btn" to={`/tickets/${created.id}`}>View ticket</Link>
          <button type="button" className="btn btn-ghost" onClick={reset}>Submit another</button>
          <Link className="btn btn-ghost" to="/">My tickets</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="form-wrap">
      <div className="crumbs">
        <Link to="/" className="back">
          <Icon name="arrowLeft" size={14} /> My tickets
        </Link>
        <h1>Submit ticket</h1>
      </div>
      <div className="form-layout">
        <form className="card card-pad" onSubmit={onSubmit} noValidate>
          <h2>What do you need help with?</h2>
          <p className="muted form-intro">Describe your issue. SmartDesk AI suggests the type automatically.</p>

          <div className="field">
            <label className="field-head" htmlFor="title">
              Title <span className="req">Required</span>
            </label>
            <input
              id="title"
              value={title}
              maxLength={TITLE_MAX}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. VPN drops every 15 mins on macOS"
              className={titleError ? 'invalid' : ''}
              aria-invalid={!!titleError}
              aria-describedby={titleError ? 'title-error' : undefined}
            />
            {titleError && (
              <span id="title-error" className="field-error">
                <Icon name="alert" size={13} /> {titleError}
              </span>
            )}
          </div>

          <div className="field">
            <label className="field-head" htmlFor="description">
              Description <span className="req">Required</span>
            </label>
            <textarea
              id="description"
              rows={6}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happened, since when, and on which device?"
              className={descError ? 'invalid' : ''}
              aria-invalid={!!descError}
              aria-describedby={descError ? 'desc-error' : 'desc-hint'}
            />
            {descError ? (
              <span id="desc-error" className="field-error">
                <Icon name="alert" size={13} /> {descError}
              </span>
            ) : (
              <span id="desc-hint" className="field-hint">
                Tip: software names, room numbers or error codes help IT fix it faster.
              </span>
            )}
          </div>

          {error && <ErrorBox message={error} />}

          <div className="actions">
            <Link className="btn btn-ghost" to="/">Cancel</Link>
            <button className="btn" type="submit" disabled={submitting}>
              <Icon name="send" size={14} /> {submitting ? 'Classifying…' : 'Submit ticket'}
            </button>
          </div>
        </form>

        <aside className="card card-pad ai-card" aria-live="polite">
          <div className="card-title">
            <h2 className="ai-title">
              <Icon name="sparkle" /> AI suggestion
            </h2>
            <span className="tag">Live</span>
          </div>
          <div className="suggestion">
            {!suggestion ? (
              <p className="muted">Start typing a title to see the suggested type.</p>
            ) : suggestion.source !== 'ai' ? (
              <p className="muted">The AI is unavailable right now. You can still submit.</p>
            ) : (
              <>
                <span className="muted small">Suggested type</span>
                <TypeBadge type={suggestion.type} mark="ai" />
                <p className="muted small">The manager confirms or changes it.</p>
              </>
            )}
          </div>
          <p className="note">
            <Icon name="info" size={14} />
            <span>If the AI fails, the ticket is saved as <strong>Uncategorized</strong>.</span>
          </p>
        </aside>
      </div>
    </div>
  );
}
