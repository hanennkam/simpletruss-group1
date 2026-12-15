import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Ticket } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { ErrorBox } from '../components/Feedback.tsx';
import { TypeBadge } from '../components/TypeBadge.tsx';
import { TYPE_LABEL } from '../utils/labels.ts';

// Report issue: title + description. After submit, show what the AI decided.
export function CreateTicketPage() {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Ticket | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !description.trim()) {
      setError('Please fill in both title and description.');
      return;
    }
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
  }

  if (created) {
    const fallback = created.aiResult?.source === 'fallback';
    return (
      <div className="panel narrow">
        <p className="success">Ticket {created.id} created</p>
        <h2>{created.title}</h2>
        <p>
          <TypeBadge ai={created.aiResult} />
        </p>
        <p className="muted">
          {fallback
            ? 'The AI was unavailable, so the ticket was saved as Uncategorized. IT support can still pick it up.'
            : `The AI classified this ticket as ${TYPE_LABEL[created.aiResult?.type ?? 'UNCATEGORIZED']}.`}
        </p>
        <div className="actions">
          <Link className="btn" to={`/tickets/${created.id}`}>View ticket</Link>
          <button type="button" className="btn-ghost" onClick={reset}>Report another</button>
          <Link className="btn-ghost" to="/">Back to board</Link>
        </div>
      </div>
    );
  }

  return (
    <form className="panel narrow" onSubmit={onSubmit} noValidate>
      <h1>Report an IT issue</h1>
      <p className="muted">Describe the problem. The AI will tag it as Bug, Feature or Question.</p>
      <label htmlFor="title">Title</label>
      <input id="title" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Cannot connect to office Wi-Fi" />
      <label htmlFor="description">Description</label>
      <textarea id="description" rows={6} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What happened, since when, and on which device?" />
      {error && <ErrorBox message={error} />}
      <div className="actions">
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit ticket'}
        </button>
        <Link className="btn-ghost" to="/">Cancel</Link>
      </div>
    </form>
  );
}
