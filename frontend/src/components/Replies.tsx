import { type FormEvent, useState } from 'react';
import type { Ticket } from '@app/shared';
import { ErrorBox } from './Feedback.tsx';
import { ROLE_LABEL } from '../auth/AuthContext.tsx';
import { formatDateTime } from '../utils/labels.ts';

const MAX = 2000;

/** The conversation between the reporter and IT Support, shown under the timeline. */
export function ReplyList({ ticket }: { ticket: Ticket }) {
  return (
    <div className="updates">
      <h3>Conversation</h3>
      {ticket.replies.length === 0 ? (
        <p className="muted">No messages yet.</p>
      ) : (
        <ul>
          {ticket.replies.map((r) => (
            <li key={r.id}>
              <p className="update-head">
                <strong>{r.author.name} · {ROLE_LABEL[r.author.role]}</strong>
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

interface FormProps {
  title: string;
  /** Small text next to the title, e.g. who will read it. */
  hint: string;
  placeholder: string;
  /** Sends the message; rejects with the backend's message if it is not allowed. */
  onSend: (message: string) => Promise<void>;
}

/** Reply box for the reporter or the assigned IT Support member. */
export function ReplyForm({ title, hint, placeholder, onSend }: FormProps) {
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
        <h2>{title}</h2>
        <span className="muted small">{hint}</span>
      </div>
      <form onSubmit={submit} noValidate>
        <label className="sr-only" htmlFor="reply">{title}</label>
        <textarea
          id="reply"
          rows={3}
          maxLength={MAX}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={placeholder}
        />
        {error && <ErrorBox message={error} />}
        <button type="submit" className="btn btn-ghost btn-lg reply-send" disabled={sending}>
          {sending ? 'Sending…' : 'Send reply'}
        </button>
      </form>
    </section>
  );
}
