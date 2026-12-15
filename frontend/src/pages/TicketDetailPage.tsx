import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Ticket, TicketStatus, UpdateTicketRequest, User } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { usersApi } from '../api/users.ts';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { StatusDot } from '../components/StatusDot.tsx';
import { TypeBadge } from '../components/TypeBadge.tsx';
import { STATUSES, STATUS_LABEL, timeAgo } from '../utils/labels.ts';

// Detail: assign a team member and change status. All three statuses are offered on purpose:
// the backend owns the transition rule, and its error message is shown when a move is rejected.
export function TicketDetailPage() {
  const { id = '' } = useParams();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [t, u] = await Promise.all([ticketsApi.get(id), usersApi.list()]);
      setTicket(t);
      setUsers(u);
    } catch (err) {
      setLoadError((err as Error).message);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function update(body: UpdateTicketRequest, okText: string) {
    setSaving(true);
    setMessage(null);
    try {
      setTicket(await ticketsApi.update(id, body));
      setMessage({ kind: 'ok', text: okText });
    } catch (err) {
      setMessage({ kind: 'error', text: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <ErrorBox message={loadError} onRetry={load} />;
  if (!ticket) return <Loading text="Loading ticket…" />;

  return (
    <div className="panel">
      <Link to="/" className="back">← Back to board</Link>
      <div className="card-top">
        <span className="mono">{ticket.id}</span>
        <span>Reported {timeAgo(ticket.createdAt)}</span>
      </div>
      <h1>{ticket.title}</h1>
      <div className="meta">
        <StatusDot status={ticket.status} />
        <TypeBadge ai={ticket.aiResult} />
      </div>
      <p className="desc">{ticket.description}</p>

      <div className="controls">
        <div>
          <label htmlFor="assignee">Assignee</label>
          <select
            id="assignee"
            value={ticket.assignee?.id ?? ''}
            disabled={saving}
            onChange={(e) => {
              const value = e.target.value || null;
              const name = users.find((u) => u.id === value)?.name;
              void update({ assigneeId: value }, name ? `Assigned to ${name}` : 'Unassigned');
            }}
          >
            <option value="">Unassigned</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>
        <div>
          <span className="label">Status</span>
          <div className="seg">
            {STATUSES.map((s: TicketStatus) => (
              <button
                key={s}
                type="button"
                className={s === ticket.status ? 'on' : ''}
                disabled={saving || s === ticket.status}
                onClick={() => void update({ status: s }, `Moved to ${STATUS_LABEL[s]}`)}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {saving && <p className="muted">Saving…</p>}
      {message?.kind === 'ok' && <p className="success">{message.text}</p>}
      {message?.kind === 'error' && <ErrorBox message={message.text} />}
    </div>
  );
}
