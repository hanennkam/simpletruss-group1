import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Ticket, TicketStatus, UpdateTicketRequest, User } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { usersApi } from '../api/users.ts';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { StatusPill } from '../components/StatusDot.tsx';
import { TypeBadge } from '../components/TypeBadge.tsx';
import { Avatar, Person } from '../components/Avatar.tsx';
import { Icon } from '../components/Icon.tsx';
import { STATUS_ACTIONS, TYPE_LABEL, formatDateTime, timeAgo } from '../utils/labels.ts';
import { canManageTickets, useAuth } from '../auth/AuthContext.tsx';

const STEP_ORDER: TicketStatus[] = ['OPEN', 'IN_PROGRESS', 'COMPLETED'];

// Timeline built from the current status: we only store createdAt/updatedAt, not a full history.
function Timeline({ ticket }: { ticket: Ticket }) {
  const reachedIndex = STEP_ORDER.indexOf(ticket.status);
  const steps = [
    { key: 'CREATED', title: 'Created', text: 'Reported through SmartDesk', reached: true, current: false, time: ticket.createdAt },
    ...STEP_ORDER.map((s, i) => ({
      key: s,
      title: { OPEN: 'Open', IN_PROGRESS: 'In Progress', COMPLETED: 'Completed' }[s],
      text: {
        OPEN: ticket.aiResult?.source === 'ai' ? `Classified by AI as ${TYPE_LABEL[ticket.aiResult.type]}` : 'Saved as Uncategorized',
        IN_PROGRESS: ticket.assignee ? `${ticket.assignee.name} is working on it` : 'IT support working on it',
        COMPLETED: 'Issue resolved',
      }[s],
      reached: i <= reachedIndex,
      current: i === reachedIndex,
      time: i === reachedIndex ? ticket.updatedAt : null,
    })),
  ];

  return (
    <ol className="timeline">
      {steps.map((s) => (
        <li key={s.key} className={`${s.reached ? 'reached' : ''} ${s.current ? 'current' : ''}`}>
          <span className="tl-dot" />
          <div className={s.reached ? '' : 'pending'}>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
          <span className="tl-time">{s.time ? formatDateTime(s.time) : s.reached ? '' : 'Pending'}</span>
        </li>
      ))}
    </ol>
  );
}

// Detail: IT support/admin assign a team member and move the ticket through its workflow.
// Staff get a read-only view; the backend rejects their edits anyway (403).
export function TicketDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const canManage = canManageTickets(user);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [t, u] = await Promise.all([ticketsApi.get(id), canManage ? usersApi.list() : Promise.resolve([])]);
      setTicket(t);
      setUsers(u);
    } catch (err) {
      setLoadError((err as Error).message);
    }
  }, [id, canManage]);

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

  const fallback = ticket.aiResult?.source !== 'ai';
  const actions = STATUS_ACTIONS[ticket.status];

  return (
    <>
      <div className="crumbs">
        <Link to="/" className="back">
          <Icon name="arrowLeft" size={14} /> Back to board
        </Link>
      </div>

      <div className="detail-layout">
        <div className="stack">
          <section className="card card-pad">
            <div className="ticket-meta">
              <span className="mono muted">{ticket.id}</span>
              <StatusPill status={ticket.status} />
              <TypeBadge ai={ticket.aiResult} />
            </div>
            <h1>{ticket.title}</h1>
            <p className="ticket-sub">
              Reported by {ticket.reporter.name} {timeAgo(ticket.createdAt)} · Updated {timeAgo(ticket.updatedAt)}
            </p>
            <div className="divider" />
            <span className="label">Description</span>
            <p className="desc">{ticket.description}</p>
          </section>

          <section className="card card-pad">
            <div className="card-title">
              <h2>Status timeline</h2>
            </div>
            <Timeline ticket={ticket} />
          </section>
        </div>

        <div className="stack">
          <section className="card card-pad ai-card">
            <div className="card-title">
              <h2 className="ai-title">
                <Icon name="sparkle" />
                {fallback ? 'AI unavailable' : `Classified by AI as ${TYPE_LABEL[ticket.aiResult!.type]}`}
              </h2>
              <TypeBadge ai={ticket.aiResult} />
            </div>
            <p className="muted" style={{ fontSize: 13 }}>
              {fallback
                ? 'The classifier did not respond, so this ticket was saved as Uncategorized.'
                : 'Tagged automatically from the title and description when the ticket was reported.'}
            </p>
          </section>

          <section className="card card-pad">
            <div className="card-title">
              <h2>{canManage ? 'Assign to' : 'Assigned to'}</h2>
              {canManage && ticket.assignee && <Avatar user={ticket.assignee} large />}
            </div>
            {!canManage ? (
              ticket.assignee ? <Person user={ticket.assignee} /> : <p className="muted">Not assigned yet</p>
            ) : (
            <>
            <label className="sr-only" htmlFor="assignee">Assignee</label>
            <select
              id="assignee"
              value={ticket.assignee?.id ?? ''}
              disabled={saving || ticket.status === 'COMPLETED'}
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
            </>
            )}
          </section>

          <section className="card card-pad">
            <div className="card-title">
              <h2>Workflow</h2>
              <StatusPill status={ticket.status} />
            </div>
            {canManage && ticket.status === 'OPEN' && <p className="flow-hint">Ready for IT support to start.</p>}
            {canManage && ticket.status === 'IN_PROGRESS' && <p className="flow-hint">Resolve when fixed, or reopen to send it back.</p>}

            {!canManage ? (
              <p className="flow-hint">Only IT support can change the status. You will see updates here.</p>
            ) : actions.length === 0 ? (
              <div className="locked">
                <Icon name="lock" size={15} /> Completed · locked
              </div>
            ) : actions.length === 1 ? (
              <button
                type="button"
                className="btn btn-lg"
                disabled={saving}
                onClick={() => void update({ status: actions[0].to }, actions[0].done)}
              >
                <Icon name="play" size={15} /> {actions[0].label}
              </button>
            ) : (
              <div className="btn-row">
                {actions.map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    className={`btn btn-lg ${a.to === 'COMPLETED' ? 'btn-success' : 'btn-ghost'}`}
                    disabled={saving}
                    onClick={() => void update({ status: a.to }, a.done)}
                  >
                    <Icon name={a.to === 'COMPLETED' ? 'check' : 'rotate'} size={15} /> {a.label}
                  </button>
                ))}
              </div>
            )}

            <div className="feedback" aria-live="polite">
              {saving && <p className="muted">Saving…</p>}
              {message?.kind === 'ok' && (
                <p className="success">
                  <Icon name="checkCircle" size={15} /> {message.text}
                </p>
              )}
              {message?.kind === 'error' && <ErrorBox message={message.text} />}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
