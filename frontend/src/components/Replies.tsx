import { type FormEvent, useState } from 'react';
import type { Ticket } from '@app/shared';
import { ErrorBox } from './Feedback.tsx';
import { formatDateTime } from '../utils/labels.ts';

const MAX = 2000;

/** Messages from IT Support, shown under the timeline. */
export function ReplyList({ ticket }: { ticket: Ticket }) {
  return (
    <div className="updates">
      <h3>IT Support updates</h3>
      {ticket.replies.length === 0 ? (
        <p className="muted">No reply from IT Support yet.</p>
      ) : (
        <ul>
          {ticket.replies.map((r) => (
            <li key={r.id}>
              <p className="update-head">
                <strong>{r.author.name} · IT Support</strong>
                <span className="mono muted">{formatDateTime(r.createdAt)}</span>
              </p>
              <p className="desc">{r.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Reply box for the assigned person. onSend rejects with the backend's message if not allowed. */
export function ReplyForm({ reporter, onSend }: { reporter: string; onSend: (message: string) => Promise<void> }) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!message.trim()) return setError('Write a message first.');
    setSending(true);
    setError(null);
    try {
      await onSend(message);
      setMessage('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="card card-pad">
      <div className="card-title">
        <h2>Progress update</h2>
        <span className="muted small">Seen by {reporter}</span>
      </div>
      <form onSubmit={submit} noValidate>
        <label className="sr-only" htmlFor="reply">Reply to {reporter}</label>
        <textarea
          id="reply"
          rows={3}
          maxLength={MAX}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Add troubleshooting notes or final resolution details…"
        />
        {error && <ErrorBox message={error} />}
        <button type="submit" className="btn btn-ghost btn-lg reply-send" disabled={sending}>
          {sending ? 'Sending…' : 'Send reply'}
        </button>
      </form>
    </section>
  );
}
