import { useParams } from 'react-router-dom';

// TODO (Frontend): load ticketsApi.get(id), change status and assignee via ticketsApi.update().
// Show the backend's error message when a status change is rejected (400).
export function TicketDetailPage() {
  const { id } = useParams();
  return <p>Ticket detail page for {id} (TODO)</p>;
}
