import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Ticket } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { ErrorBox } from '../components/Feedback.tsx';
import { TypeBadge } from '../components/TypeBadge.tsx';
import { Icon } from '../components/Icon.tsx';
import { TYPE_LABEL } from '../utils/labels.ts';

const TITLE_MAX = 100;

const TYPE_GUIDE = [
  { type: 'BUG', text: 'Something is broken or not working.' },
  { type: 'FEATURE', text: 'A request for something new: software, access or equipment.' },
  { type: 'QUESTION', text: 'How-to or information you need.' },
] as const;

// Report issue: title + description. After submit, show what the AI decided.
export function CreateTicketPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Ticket | null>(null);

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
              : 'The manager will check the category and assign it to IT support.'}
          </p>
        </div>
        <div className="actions" style={{ justifyContent: 'flex-start' }}>
          <Link className="btn" to={`/tickets/${created.id}`}>View ticket</Link>
          <button type="button" className="btn btn-ghost" onClick={reset}>Report another</button>
          <Link className="btn btn-ghost" to="/">My tickets</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="crumbs">
        <Link to="/" className="back">
          <Icon name="arrowLeft" size={14} /> My tickets
        </Link>
      </div>
      <div className="form-layout">
        <form className="card card-pad" onSubmit={onSubmit} noValidate>
          <h1>Report an issue</h1>
          <p className="muted" style={{ marginTop: 4 }}>
            Describe the problem in plain words. SmartDesk AI classifies it automatically.
          </p>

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
              {submitting ? 'Classifying…' : 'Submit issue'}
            </button>
          </div>
        </form>

        <aside className="card card-pad ai-card" aria-label="How AI classifies your issue">
          <div className="card-title">
            <h2 className="ai-title">
              <Icon name="sparkle" /> AI triage
            </h2>
          </div>
          <p className="muted" style={{ marginBottom: 14, fontSize: 13 }}>
            When you submit, the AI reads your issue and tags it as one of:
          </p>
          <div className="type-guide">
            {TYPE_GUIDE.map((g) => (
              <div key={g.type} className="type-guide-row">
                <TypeBadge type={g.type} mark="ai" />
                {g.text}
              </div>
            ))}
          </div>
          <p className="note" style={{ display: 'flex', gap: 8 }}>
            <Icon name="info" size={14} />
            <span>If the AI is unavailable, the ticket is still saved as Uncategorized.</span>
          </p>
        </aside>
      </div>
    </>
  );
}
