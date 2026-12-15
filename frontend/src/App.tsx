import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { TicketListPage } from './pages/TicketListPage.tsx';
import { CreateTicketPage } from './pages/CreateTicketPage.tsx';
import { TicketDetailPage } from './pages/TicketDetailPage.tsx';
import { BackendStatus } from './components/BackendStatus.tsx';

export function App() {
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          SmartDesk <span className="pill">AI Helpdesk</span>
        </Link>
        <nav>
          <NavLink to="/" end>Board</NavLink>
        </nav>
        <BackendStatus />
        <Link to="/tickets/new" className="btn">+ Report issue</Link>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<TicketListPage />} />
          <Route path="/tickets/new" element={<CreateTicketPage />} />
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
        </Routes>
      </main>
    </>
  );
}
