import { Link, Route, Routes } from 'react-router-dom';
import { TicketListPage } from './pages/TicketListPage.tsx';
import { CreateTicketPage } from './pages/CreateTicketPage.tsx';
import { TicketDetailPage } from './pages/TicketDetailPage.tsx';
import { BackendStatus } from './components/BackendStatus.tsx';

export function App() {
  return (
    <div className="container">
      <header className="header">
        <h1>Service Desk</h1>
        <nav>
          <Link to="/">Tickets</Link> · <Link to="/tickets/new">New ticket</Link>
        </nav>
        <BackendStatus />
      </header>
      <main>
        <Routes>
          <Route path="/" element={<TicketListPage />} />
          <Route path="/tickets/new" element={<CreateTicketPage />} />
          <Route path="/tickets/:id" element={<TicketDetailPage />} />
        </Routes>
      </main>
    </div>
  );
}
