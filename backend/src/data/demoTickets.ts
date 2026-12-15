import type { TicketStatus } from '@app/shared';
import type { TicketService } from '../services/ticket.service.ts';

// Sample tickets for demos only (start with `npm run demo`). Created through the
// real service, so the AI classifies them and the status rule is respected.
const DEMO: { title: string; description: string; assigneeId?: string; status: TicketStatus }[] = [
  { title: 'Laptop setup for new hire', description: 'Please set up a new MacBook for the new hire starting Monday.', assigneeId: 'u1', status: 'COMPLETED' },
  { title: 'How to pair YubiKey with SSO?', description: 'What are the steps to set up my YubiKey for single sign-on?', assigneeId: 'u2', status: 'COMPLETED' },
  { title: 'IntelliJ licence renewal', description: 'Please renew the IntelliJ Ultimate licence, it expires next week.', assigneeId: 'u3', status: 'IN_PROGRESS' },
  { title: 'Meeting room camera not detected', description: 'The camera in Room 4B is not detected by Zoom. Broken since Monday.', assigneeId: 'u1', status: 'IN_PROGRESS' },
  { title: 'Guest Wi-Fi access code', description: 'How do I get a guest Wi-Fi code for visitors in the boardroom?', assigneeId: 'u4', status: 'OPEN' },
  { title: 'New Figma licences for Product team', description: 'We need 3 new Figma licences for the product designers. Please provide access.', status: 'OPEN' },
  { title: '4th floor printer jam', description: 'The Canon printer on the 4th floor is stuck with a paper jam and fuser error.', assigneeId: 'u2', status: 'OPEN' },
  { title: 'VPN drops every 15 mins on macOS', description: 'Since this morning the VPN keeps disconnecting every 15 minutes. Not working for video calls.', status: 'OPEN' },
];

const PATH: Record<TicketStatus, TicketStatus[]> = {
  OPEN: [],
  IN_PROGRESS: ['IN_PROGRESS'],
  COMPLETED: ['IN_PROGRESS', 'COMPLETED'],
};

export async function seedDemoTickets(service: TicketService) {
  for (const t of DEMO) {
    const ticket = await service.createTicket({ title: t.title, description: t.description, assigneeId: t.assigneeId });
    for (const status of PATH[t.status]) service.updateTicket(ticket.id, { status });
  }
  console.log(`[demo] seeded ${DEMO.length} sample tickets`);
}
