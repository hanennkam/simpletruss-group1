import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { Role } from '@app/shared';
import { TicketListPage } from './pages/TicketListPage.tsx';
import { SummaryPage } from './pages/SummaryPage.tsx';
import { CreateTicketPage } from './pages/CreateTicketPage.tsx';
import { TicketDetailPage } from './pages/TicketDetailPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { BackendStatus } from './components/BackendStatus.tsx';
import { ThemeToggle } from './components/ThemeToggle.tsx';
import { Icon, type IconName } from './components/Icon.tsx';
import { Avatar } from './components/Avatar.tsx';
import { UserMenu } from './components/UserMenu.tsx';
import { RequireAuth } from './auth/RequireAuth.tsx';
import { ROLE_LABEL, useAuth } from './auth/AuthContext.tsx';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

const NAV: Record<Role, NavItem[]> = {
  STAFF: [
    { to: '/', label: 'My tickets', icon: 'inbox' },
    { to: '/tickets/new', label: 'Submit ticket', icon: 'plusCircle' },
  ],
  MANAGER: [
    { to: '/', label: 'All tickets', icon: 'list' },
    { to: '/summary', label: 'AI summary', icon: 'chart' },
  ],
  AGENT: [
    { to: '/', label: 'My assigned tickets', icon: 'userCheck' },
    { to: '/all', label: 'All tickets', icon: 'list' },
  ],
};

const SEARCH_HINT: Record<Role, string> = {
  STAFF: 'Search my tickets…',
  MANAGER: 'Search tickets, reporters, or IDs…',
  AGENT: 'Search tickets, reporters, or IDs…',
};

export function App() {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const onList = pathname === '/' || pathname === '/all';

  // The main button in the header jumps to the other screen the role uses.
  const action: NavItem | null =
    user?.role === 'STAFF'
      ? pathname === '/tickets/new'
        ? { to: '/', label: 'My tickets', icon: 'inbox' }
        : { to: '/tickets/new', label: 'Submit ticket', icon: 'plus' }
      : user?.role === 'MANAGER'
        ? pathname === '/summary'
          ? { to: '/', label: 'All tickets', icon: 'list' }
          : { to: '/summary', label: 'AI Summary', icon: 'chart' }
        : null;

  function search(q: string) {
    const to = onList ? pathname : '/';
    navigate(q ? `${to}?q=${encodeURIComponent(q)}` : to, { replace: onList });
  }

  return (
    <div className={user ? 'shell' : 'shell-out'}>
      {user && (
        <nav className="rail" aria-label="Main">
          <Link to="/" className="logo" aria-label="SmartDesk home">
            <Icon name="sparkle" />
          </Link>
          {NAV[user.role].map((item) => (
            <NavLink key={item.to} to={item.to} end className="rail-link" title={item.label} aria-label={item.label}>
              <Icon name={item.icon} />
            </NavLink>
          ))}
          <span className="rail-spacer" />
          <span title={`${user.name} · ${ROLE_LABEL[user.role]}`}>
            <Avatar user={user} large />
          </span>
        </nav>
      )}

      <div className="column-main">
        {user ? (
          <header className="topbar">
            <Link to="/" className="brand">
              SmartDesk <span className="pill">AI Helpdesk</span>
            </Link>
            <span className="topbar-rule" />
            <label className="search">
              <Icon name="search" size={15} />
              <span className="sr-only">Search tickets</span>
              <input
                type="search"
                value={onList ? (params.get('q') ?? '') : ''}
                placeholder={SEARCH_HINT[user.role]}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <span className="topbar-spacer" />
            <BackendStatus />
            <UserMenu key={user.id} user={user} onLogout={() => void logout()} />
            <ThemeToggle />
            {action && (
              <Link to={action.to} className="btn">
                <Icon name={action.icon} size={15} /> {action.label}
              </Link>
            )}
          </header>
        ) : (
          <div className="auth-bar">
            <BackendStatus />
            <ThemeToggle />
          </div>
        )}

        <main className="content">
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/" element={<RequireAuth><TicketListPage key="home" scope="home" /></RequireAuth>} />
            <Route
              path="/all"
              element={<RequireAuth>{user?.role === 'AGENT' ? <TicketListPage key="all" scope="all" /> : <Navigate to="/" replace />}</RequireAuth>}
            />
            <Route
              path="/summary"
              element={<RequireAuth>{user?.role === 'MANAGER' ? <SummaryPage /> : <Navigate to="/" replace />}</RequireAuth>}
            />
            <Route
              path="/tickets/new"
              element={<RequireAuth>{user?.role === 'STAFF' ? <CreateTicketPage /> : <Navigate to="/" replace />}</RequireAuth>}
            />
            <Route path="/tickets/:id" element={<RequireAuth><TicketDetailPage /></RequireAuth>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
