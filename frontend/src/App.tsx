import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { TicketListPage } from './pages/TicketListPage.tsx';
import { CreateTicketPage } from './pages/CreateTicketPage.tsx';
import { TicketDetailPage } from './pages/TicketDetailPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { BackendStatus } from './components/BackendStatus.tsx';
import { ThemeToggle } from './components/ThemeToggle.tsx';
import { Icon } from './components/Icon.tsx';
import { Avatar } from './components/Avatar.tsx';
import { RequireAuth } from './auth/RequireAuth.tsx';
import { ROLE_LABEL, useAuth } from './auth/AuthContext.tsx';

export function App() {
  const { user, logout } = useAuth();
  const isStaff = user?.role === 'STAFF';
  const boardLabel = isStaff ? 'My tickets' : 'Board';

  return (
    <div className={user ? 'shell' : undefined}>
      {user && (
        <nav className="rail" aria-label="Main">
          <Link to="/" className="rail-logo" aria-label="SmartDesk home">
            <Icon name="sparkle" />
          </Link>
          <NavLink to="/" end className="rail-link" title={boardLabel} aria-label={boardLabel}>
            <Icon name="board" />
          </NavLink>
          {isStaff && (
            <NavLink to="/tickets/new" className="rail-link" title="Report issue" aria-label="Report issue">
              <Icon name="plusCircle" />
            </NavLink>
          )}
          <span className="rail-spacer" />
          <span title={`${user.name} · ${ROLE_LABEL[user.role]}`}>
            <Avatar user={user} large />
          </span>
        </nav>
      )}

      <div>
        <header className="topbar">
          <Link to="/" className="brand">
            SmartDesk <span className="pill">AI Helpdesk</span>
          </Link>
          <span className="topbar-spacer" />
          <BackendStatus />
          <ThemeToggle />
          {user && (
            <>
              <span className="who">
                {user.name}
                <span className={`role role-${user.role.toLowerCase()}`}>{ROLE_LABEL[user.role]}</span>
              </span>
              <button type="button" className="btn btn-ghost" onClick={() => void logout()}>
                Log out
              </button>
              {isStaff && (
                <Link to="/tickets/new" className="btn">
                  <Icon name="plus" size={16} /> Report issue
                </Link>
              )}
            </>
          )}
        </header>
        <main className="content">
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/" element={<RequireAuth><TicketListPage /></RequireAuth>} />
            <Route
              path="/tickets/new"
              element={<RequireAuth>{isStaff ? <CreateTicketPage /> : <Navigate to="/" replace />}</RequireAuth>}
            />
            <Route path="/tickets/:id" element={<RequireAuth><TicketDetailPage /></RequireAuth>} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
