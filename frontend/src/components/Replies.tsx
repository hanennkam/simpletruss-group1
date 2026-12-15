import { type FormEvent, useState } from 'react';
import type { Ticket, User } from '@app/shared';
import { Avatar } from './Avatar.tsx';
import { ErrorBox } from './Feedback.tsx';
import { timeAgo } from '../utils/labels.ts';
import { canWorkOn } from '../utils/ticket.ts';

interface Props {
  ticket: Ticket;
  user: User;
  /** Sends a reply; rejects with the backend's message if it is not allowed. */
  onSend: (message: string) => Promise<void>;
}

const MAX = 2000;

/** Messages from IT support. Only the assigned person gets the reply box. */
export function Replies({ ticket, user, onSend }: Props) {
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canReply = canWorkOn(user, ticket) && ticket.status !== 'COMPLETED';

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
        <h2>Replies</h2>
        <span className="count">{ticket.replies.length}</span>
      </div>

      {ticket.replies.length === 0 ? (
        <p className="muted">{user.role === 'STAFF' ? 'No reply from IT support yet.' : 'No replies yet.'}</p>
      ) : (
        <ul className="thread">
          {ticket.replies.map((r) => (
            <li key={r.id}>
              <Avatar user={r.author} large />
              <div>
                <p className="thread-head">
                  <strong>{r.author.name}</strong> <span className="muted">IT Support · {timeAgo(r.createdAt)}</span>
                </p>
                <p className="desc">{r.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {canReply && (
        <form className="reply-form" onSubmit={submit} noValidate>
          <label className="sr-only" htmlFor="reply">Reply to {ticket.reporter.name}</label>
          <textarea
            id="reply"
            rows={3}
            maxLength={MAX}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={`Reply to ${ticket.reporter.name}…`}
          />
          {error && <ErrorBox message={error} />}
          <div className="reply-actions">
            <button type="submit" className="btn" disabled={sending}>
              {sending ? 'Sending…' : 'Send reply'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
