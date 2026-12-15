import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Ticket, UpdateTicketRequest, User } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { usersApi } from '../api/users.ts';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { StatusPill } from '../components/StatusDot.tsx';
import { TypeBadge } from '../components/TypeBadge.tsx';
import { Avatar, Person } from '../components/Avatar.tsx';
import { Icon } from '../components/Icon.tsx';
import { Replies } from '../components/Replies.tsx';
import { Timeline } from '../components/Timeline.tsx';
import { STATUS_ACTIONS, TYPE_LABEL, timeAgo } from '../utils/labels.ts';
import { canTriage, canWorkOn, categoryMark } from '../utils/ticket.ts';
import { useAuth } from '../auth/AuthContext.tsx';

const CATEGORIES = ['BUG', 'FEATURE', 'QUESTION'] as const;

// Detail. Manager: confirm the category and assign. Assigned IT support: reply and move the
// status. Everyone else reads. The backend enforces the same rules (403).
export function TicketDetailPage() {
  const { id = '' } = useParams();
  const user = useAuth().user!; // the route is behind RequireAuth
  const triage = canTriage(user);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [team, setTeam] = useState<User[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [t, u] = await Promise.all([ticketsApi.get(id), triage ? usersApi.list() : Promise.resolve([])]);
      setTicket(t);
      setTeam(u);
    } catch (err) {
      setLoadError((err as Error).message);
    }
  }, [id, triage]);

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

  async function sendReply(text: string) {
    setMessage(null);
    setTicket(await ticketsApi.reply(id, { message: text }));
  }

  if (loadError) return <ErrorBox message={loadError} onRetry={load} />;
  if (!ticket) return <Loading text="Loading ticket…" />;

  const closed = ticket.status === 'COMPLETED';
  const working = canWorkOn(user, ticket);
  const aiFailed = ticket.aiResult.source !== 'ai';
  const actions = STATUS_ACTIONS[ticket.status];

  return (
    <>
      <div className="crumbs">
        <Link to="/" className="back">
          <Icon name="arrowLeft" size={14} /> {user.role === 'STAFF' ? 'My tickets' : 'Back to board'}
        </Link>
      </div>

      <div className="detail-layout">
        <div className="stack">
          <section className="card card-pad">
            <div className="ticket-meta">
              <span className="mono muted">{ticket.id}</span>
              <StatusPill status={ticket.status} />
              <TypeBadge type={ticket.category} mark={categoryMark(ticket)} />
            </div>
            <h1>{ticket.title}</h1>
            <p className="ticket-sub">
              Reported by {ticket.reporter.name} {timeAgo(ticket.createdAt)} · Updated {timeAgo(ticket.updatedAt)}
            </p>
            <div className="divider" />
            <span className="label">Description</span>
            <p className="desc">{ticket.description}</p>
          </section>

          <Replies key={ticket.id} ticket={ticket} user={user} onSend={sendReply} />

          <section className="card card-pad">
            <div className="card-title">
              <h2>Status timeline</h2>
            </div>
            <Timeline ticket={ticket} />
          </section>
        </div>

        <div className="stack">
          <div className="feedback-top" aria-live="polite">
            {saving && <p className="muted">Saving…</p>}
            {message?.kind === 'ok' && (
              <p className="success">
                <Icon name="checkCircle" size={15} /> {message.text}
              </p>
            )}
            {message?.kind === 'error' && <ErrorBox message={message.text} />}
          </div>

          <section className="card card-pad ai-card">
            <div className="card-title">
              <h2 className="ai-title">
                <Icon name="sparkle" /> Category
              </h2>
              <TypeBadge type={ticket.category} mark={categoryMark(ticket)} />
            </div>
            <p className="flow-hint">
              {aiFailed ? 'AI was unavailable, so nothing was suggested.' : `AI suggested ${TYPE_LABEL[ticket.aiResult.type]}.`}{' '}
              {ticket.categoryConfirmedBy
                ? `Confirmed by ${ticket.categoryConfirmedBy.name}.`
                : 'Not confirmed by a manager yet.'}
            </p>
            {triage && !closed && (
              <>
                <div className="seg seg-full" role="group" aria-label="Change category">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={ticket.category === c ? 'active' : ''}
                      aria-pressed={ticket.category === c}
                      disabled={saving}
                      onClick={() => void update({ category: c }, `Category set to ${TYPE_LABEL[c]}`)}
                    >
                      {TYPE_LABEL[c]}
                    </button>
                  ))}
                </div>
                {!ticket.categoryConfirmedBy && ticket.category !== 'UNCATEGORIZED' && (
                  <button
                    type="button"
                    className="btn btn-lg confirm"
                    disabled={saving}
                    onClick={() => void update({ category: ticket.category as (typeof CATEGORIES)[number] }, 'Category confirmed')}
                  >
                    <Icon name="check" size={15} /> Confirm {TYPE_LABEL[ticket.category]}
                  </button>
                )}
              </>
            )}
          </section>

          <section className="card card-pad">
            <div className="card-title">
              <h2>{triage && !closed ? 'Assign to' : 'Assigned to'}</h2>
              {triage && !closed && ticket.assignee && <Avatar user={ticket.assignee} large />}
            </div>
            {triage && !closed ? (
              <>
                <label className="sr-only" htmlFor="assignee">Assignee</label>
                <select
                  id="assignee"
                  value={ticket.assignee?.id ?? ''}
                  disabled={saving}
                  onChange={(e) => {
                    const value = e.target.value || null;
                    const name = team.find((u) => u.id === value)?.name;
                    void update({ assigneeId: value }, name ? `Assigned to ${name}` : 'Unassigned');
                  }}
                >
                  <option value="">Unassigned</option>
                  {team.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </>
            ) : ticket.assignee ? (
              <Person user={ticket.assignee} />
            ) : (
              <p className="muted">Not assigned yet</p>
            )}
          </section>

          <section className="card card-pad">
            <div className="card-title">
              <h2>Workflow</h2>
              <StatusPill status={ticket.status} />
            </div>
            {closed ? (
              <div className="locked">
                <Icon name="lock" size={15} /> Completed · locked
              </div>
            ) : working ? (
              <div className={actions.length > 1 ? 'btn-row' : ''}>
                {actions.map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    className={`btn btn-lg ${a.to === 'COMPLETED' ? 'btn-success' : a.to === 'OPEN' ? 'btn-ghost' : ''}`}
                    disabled={saving}
                    onClick={() => void update({ status: a.to }, a.done)}
                  >
                    <Icon name={a.to === 'COMPLETED' ? 'check' : a.to === 'OPEN' ? 'rotate' : 'play'} size={15} /> {a.label}
                  </button>
                ))}
              </div>
            ) : (
              <p className="flow-hint">
                {ticket.assignee
                  ? `Only ${ticket.assignee.name} can change the status of this ticket.`
                  : 'Waiting for the manager to assign IT support.'}
              </p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
