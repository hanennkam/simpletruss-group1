import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Ticket, UpdateTicketRequest, User } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { usersApi } from '../api/users.ts';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { StatusPill } from '../components/StatusDot.tsx';
import { TypeBadge } from '../components/TypeBadge.tsx';
import { Avatar } from '../components/Avatar.tsx';
import { Icon } from '../components/Icon.tsx';
import { ReplyForm, ReplyList } from '../components/Replies.tsx';
import { Timeline } from '../components/Timeline.tsx';
import { STATUS_LABEL, TYPE_LABEL, timeAgo } from '../utils/labels.ts';
import { canReply, canTriage, canWorkOn, categoryMark } from '../utils/ticket.ts';
import { useAuth } from '../auth/AuthContext.tsx';

const CATEGORIES = ['BUG', 'FEATURE', 'QUESTION'] as const;

const BACK = { STAFF: 'My tickets', MANAGER: 'All tickets', AGENT: 'My assigned tickets' };

// Detail. Manager: confirm the category and assign. Assigned IT Support: reply and move the
// status. Everyone else reads. The backend enforces the same rules (403).
export function TicketDetailPage() {
  const { id = '' } = useParams();
  const user = useAuth().user!; // the route is behind RequireAuth
  const triage = canTriage(user);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [team, setTeam] = useState<User[]>([]);
  const [others, setOthers] = useState<Ticket[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [t, u, all] = await Promise.all([
        ticketsApi.get(id),
        triage ? usersApi.list() : Promise.resolve([]),
        triage ? ticketsApi.list() : Promise.resolve([]),
      ]);
      setTicket(t);
      setTeam(u);
      setOthers(all.filter((o) => o.id !== t.id));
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
    setMessage({ kind: 'ok', text: 'Reply sent' });
  }

  if (loadError) return <ErrorBox message={loadError} onRetry={load} />;
  if (!ticket) return <Loading text="Loading ticket…" />;

  const closed = ticket.status === 'COMPLETED';
  const working = canWorkOn(user, ticket);
  const replying = canReply(user, ticket) && !closed;
  const aiFailed = ticket.aiResult.source !== 'ai';

  return (
    <>
      <div className="crumbs">
        <Link to="/" className="back">
          <Icon name="arrowLeft" size={14} /> Back to {BACK[user.role]}
        </Link>
        <span className="mono muted">{ticket.id}</span>
        <span className="topbar-spacer" />
        {!triage && !canReply(user, ticket) && <span className="tag">Read-only view</span>}
      </div>

      <div className="detail-layout">
        <div className="stack">
          <section className="card card-pad">
            <div className="ticket-meta">
              <span className="tag mono">{ticket.id}</span>
              <StatusPill status={ticket.status} />
              <span className="topbar-spacer" />
              <span className="muted small">Reported {timeAgo(ticket.createdAt)}</span>
            </div>
            <h1 className="ticket-title">{ticket.title}</h1>
            <p className="ticket-sub">Reported by {ticket.reporter.name} · Updated {timeAgo(ticket.updatedAt)}</p>
            <div className="divider" />
            <h3>Description</h3>
            <p className="desc muted">{ticket.description}</p>
          </section>

          <section className="card card-pad">
            <div className="card-title">
              <h2>Progress timeline</h2>
            </div>
            <Timeline ticket={ticket} />
            <ReplyList ticket={ticket} />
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
                <Icon name="sparkle" /> {ticket.categoryConfirmedBy ? 'Category' : 'Classified by AI'}
              </h2>
              <TypeBadge type={ticket.category} mark={categoryMark(ticket)} />
            </div>
            <p className="flow-hint">
              {aiFailed ? 'AI was unavailable, so nothing was suggested.' : `AI suggested ${TYPE_LABEL[ticket.aiResult.type]}.`}{' '}
              {ticket.categoryConfirmedBy
                ? `Confirmed by ${ticket.categoryConfirmedBy.name}.`
                : 'Not confirmed by the manager yet.'}
            </p>
            {triage && ticket.status !== 'OPEN' && (
              <p className="muted small">
                <Icon name="lock" size={14} /> The category is locked once work has started.
              </p>
            )}
            {triage && ticket.status === 'OPEN' && (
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

          {triage && !closed ? (
            <AssignCard key={ticket.id} ticket={ticket} team={team} others={others} saving={saving} onAssign={update} />
          ) : (
            <section className="card card-pad">
              <div className="card-title">
                <h2>Assigned specialist</h2>
              </div>
              {ticket.assignee ? <Specialist user={ticket.assignee} /> : <p className="muted">Not assigned yet.</p>}
            </section>
          )}

          {user.role === 'AGENT' && (
            <section className="card card-pad">
              <div className="card-title">
                <h2>Status control</h2>
                {working && ticket.status === 'OPEN' && <span className="muted small">Open → In Progress</span>}
                {working && ticket.status === 'IN_PROGRESS' && <span className="muted small">In Progress → Completed</span>}
              </div>
              {closed ? (
                <div className="locked">
                  <Icon name="lock" size={15} /> {STATUS_LABEL.COMPLETED} · locked
                </div>
              ) : !working ? (
                <p className="flow-hint">
                  {ticket.assignee
                    ? `Only ${ticket.assignee.name} can change the status of this ticket.`
                    : 'Waiting for the manager to assign IT Support.'}
                </p>
              ) : ticket.status === 'OPEN' ? (
                <div className="stack-sm">
                  <StatusButton icon="play" disabled={saving} onClick={() => void update({ status: 'IN_PROGRESS' }, 'Moved to In Progress')}>
                    Start work
                  </StatusButton>
                  <StatusButton icon="checkCircle" ghost disabled title="Start work first">
                    Mark completed
                  </StatusButton>
                </div>
              ) : (
                <div className="stack-sm">
                  <StatusButton icon="checkCircle" disabled={saving} onClick={() => void update({ status: 'COMPLETED' }, 'Ticket completed')}>
                    Mark completed
                  </StatusButton>
                  <StatusButton icon="rotate" ghost disabled={saving} onClick={() => void update({ status: 'OPEN' }, 'Moved back to Open')}>
                    Move back to Open
                  </StatusButton>
                </div>
              )}
            </section>
          )}

          {replying && (
            <ReplyForm
              key={ticket.id}
              title={user.role === 'STAFF' ? 'Reply to IT Support' : 'Progress update'}
              hint={user.role === 'STAFF' ? (ticket.assignee ? `Seen by ${ticket.assignee.name}` : 'Seen by IT Support') : `Seen by ${ticket.reporter.name}`}
              placeholder={user.role === 'STAFF' ? 'Add details or answer IT Support…' : 'Add troubleshooting notes or final resolution details…'}
              onSend={sendReply}
            />
          )}
        </div>
      </div>
    </>
  );
}

function StatusButton(props: {
  icon: 'play' | 'checkCircle' | 'rotate';
  ghost?: boolean;
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`btn btn-lg${props.ghost ? ' btn-ghost' : ''}`} disabled={props.disabled} title={props.title} onClick={props.onClick}>
      <Icon name={props.icon} size={15} /> {props.children}
    </button>
  );
}

function Specialist({ user }: { user: User }) {
  return (
    <div className="specialist">
      <Avatar user={user} large />
      <div>
        <strong>{user.name}</strong>
        <span className="muted small">IT Support</span>
      </div>
    </div>
  );
}

/** Manager: pick someone (with their active ticket count) and press Assign. */
function AssignCard({ ticket, team, others, saving, onAssign }: {
  ticket: Ticket;
  team: User[];
  others: Ticket[];
  saving: boolean;
  onAssign: (body: UpdateTicketRequest, okText: string) => Promise<void>;
}) {
  const [picking, setPicking] = useState(false);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState(false);
  const active = (userId: string) => others.filter((t) => t.status !== 'COMPLETED' && t.assignee?.id === userId).length;

  async function assign() {
    if (!selected) return setError(true);
    await onAssign({ assigneeId: selected }, `Assigned to ${team.find((u) => u.id === selected)?.name}`);
    setPicking(false);
  }

  return (
    <section className="card card-pad">
      <div className="card-title">
        <h2>Assign to IT Support</h2>
        {!ticket.assignee && <span className="tag-unassigned">Unassigned</span>}
      </div>
      {ticket.assignee && !picking ? (
        <>
          <Specialist user={ticket.assignee} />
          <button type="button" className="link-btn" onClick={() => { setSelected(ticket.assignee!.id); setPicking(true); }}>
            Reassign
          </button>
        </>
      ) : (
        <div className="stack-sm">
          <label className="sr-only" htmlFor="assignee">IT Support member</label>
          <select id="assignee" value={selected} className={error ? 'invalid' : ''} onChange={(e) => { setSelected(e.target.value); setError(false); }}>
            <option value="">Select IT Support member…</option>
            {team.map((u) => (
              <option key={u.id} value={u.id}>{u.name} · {active(u.id)} active</option>
            ))}
          </select>
          {error && (
            <span className="field-error" role="alert">
              <Icon name="alert" size={13} /> Choose someone to assign.
            </span>
          )}
          <button type="button" className="btn btn-lg" disabled={saving} onClick={() => void assign()}>Assign</button>
        </div>
      )}
    </section>
  );
}
