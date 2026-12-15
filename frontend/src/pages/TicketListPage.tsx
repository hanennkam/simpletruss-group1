import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Ticket, TicketStatus, User } from '@app/shared';
import { ticketsApi } from '../api/tickets.ts';
import { usersApi } from '../api/users.ts';
import { TicketCards, TicketTable, type Column } from '../components/TicketTable.tsx';
import { ErrorBox, Loading } from '../components/Feedback.tsx';
import { STATUSES, STATUS_LABEL } from '../utils/labels.ts';
import { needsTriage } from '../utils/ticket.ts';
import { Icon } from '../components/Icon.tsx';
import { useAuth } from '../auth/AuthContext.tsx';

type Layout = 'table' | 'cards';
const LAYOUT_KEY = 'smartdesk-layout';
type Filter = 'ALL' | 'TRIAGE' | TicketStatus;

function view(user: User, scope: 'home' | 'all') {
  if (user.role === 'STAFF') {
    return {
      title: 'My tickets',
      subtitle: `${user.name} · Only tickets submitted by you are shown here.`,
      columns: ['category', 'statusPill', 'assignee', 'time'] as Column[],
      includes: (_: Ticket) => true,
    };
  }
  if (user.role === 'MANAGER') {
    return {
      title: 'All tickets',
      subtitle: 'Incoming requests from all staff. Confirm the category and assign IT Support.',
      columns: ['reporter', 'category', 'assignee', 'status'] as Column[],
      includes: (_: Ticket) => true,
    };
  }
  if (scope === 'all') {
    return {
      title: 'All tickets',
      subtitle: 'Every ticket. You can reply and change status on the ones assigned to you.',
      columns: ['reporter', 'category', 'assignee', 'status'] as Column[],
      includes: (_: Ticket) => true,
    };
  }
  return {
    title: 'My assigned tickets',
    subtitle: `${user.name} · Only tickets assigned to you are shown here.`,
    columns: ['reporter', 'category', 'status'] as Column[],
    includes: (t: Ticket) => t.assignee?.id === user.id,
  };
}

// One list screen for every role; the columns and which tickets it holds depend on the role.
export function TicketListPage({ scope }: { scope: 'home' | 'all' }) {
  const user = useAuth().user!; // the route is behind RequireAuth
  const manager = user.role === 'MANAGER';
  const { title, subtitle, columns, includes } = view(user, scope);
  const query = (useSearchParams()[0].get('q') ?? '').trim().toLowerCase();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [layout, setLayout] = useState<Layout>(() => (localStorage.getItem(LAYOUT_KEY) === 'cards' ? 'cards' : 'table'));
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [team, setTeam] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, users] = await Promise.all([ticketsApi.list(), manager ? usersApi.list() : Promise.resolve([])]);
      setTickets(list);
      setTeam(users);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [manager]);

  useEffect(() => {
    void load();
  }, [load]);

  function chooseLayout(next: Layout) {
    setLayout(next);
    localStorage.setItem(LAYOUT_KEY, next);
  }

  async function assign(ticket: Ticket, assigneeId: string) {
    setAssignError(null);
    try {
      const updated = await ticketsApi.update(ticket.id, { assigneeId });
      setTickets((list) => list.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      setAssignError((err as Error).message);
    }
  }

  if (loading) return <Loading text="Loading tickets…" />;
  if (error) return <ErrorBox message={error} onRetry={load} />;

  const mine = tickets.filter(includes);
  const matches = (t: Ticket, f: Filter) => f === 'ALL' || (f === 'TRIAGE' ? needsTriage(t) : t.status === f);
  // The search narrows the list first, so the tab counts always agree with what the tabs show.
  const found = mine.filter((t) => !query || `${t.id} ${t.title} ${t.reporter.name}`.toLowerCase().includes(query));
  const shown = found.filter((t) => matches(t, filter));
  const filters: { key: Filter; label: string }[] = [
    { key: 'ALL', label: 'All' },
    ...(manager ? [{ key: 'TRIAGE' as const, label: 'Needs triage' }] : []),
    ...STATUSES.map((s) => ({ key: s as Filter, label: STATUS_LABEL[s] })),
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
        </div>
        <div className="head-tools">
        <div className="seg" role="group" aria-label="Filter tickets">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              className={filter === f.key ? 'active' : ''}
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
            >
              {f.label} ({found.filter((t) => matches(t, f.key)).length})
            </button>
          ))}
        </div>
        <div className="seg seg-icons" role="group" aria-label="View">
          {(['table', 'cards'] as const).map((l) => (
            <button
              key={l}
              type="button"
              className={layout === l ? 'active' : ''}
              aria-pressed={layout === l}
              aria-label={l === 'table' ? 'Table view' : 'Card view'}
              title={l === 'table' ? 'Table view' : 'Card view'}
              onClick={() => chooseLayout(l)}
            >
              <Icon name={l === 'table' ? 'rows' : 'grid'} size={16} />
            </button>
          ))}
        </div>
        </div>
      </div>

      {assignError && <ErrorBox message={assignError} />}

      {shown.length === 0 ? (
        <p className="empty">{query ? 'No tickets match your search.' : 'No tickets here.'}</p>
      ) : (
        layout === 'cards' ? (
          <TicketCards tickets={shown} columns={columns} team={team} onAssign={manager ? assign : undefined} />
        ) : (
          <TicketTable tickets={shown} columns={columns} team={team} onAssign={manager ? assign : undefined} />
        )
      )}
    </>
  );
}
