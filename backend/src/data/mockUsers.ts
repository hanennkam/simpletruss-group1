import type { User } from '@app/shared';

// Demo accounts (in-memory, recreated on every restart). All share DEMO_PASSWORD.
// The password is hashed at startup; it is never stored or returned in plain text.
export const DEMO_PASSWORD = 'smartdesk123';

export const mockUsers: User[] = [
  // IT support team (can be assigned tickets)
  { id: 'u1', name: 'Aisyah', email: 'aisyah@smartdesk.test', role: 'AGENT' },
  { id: 'u2', name: 'Daniel', email: 'daniel@smartdesk.test', role: 'AGENT' },
  { id: 'u3', name: 'Mei Ling', email: 'meiling@smartdesk.test', role: 'AGENT' },
  { id: 'u4', name: 'Ravi', email: 'ravi@smartdesk.test', role: 'AGENT' },
  // IT manager
  { id: 'a1', name: 'Maya', email: 'maya@smartdesk.test', role: 'ADMIN' },
  // Staff who report issues
  { id: 's1', name: 'Liam', email: 'liam@smartdesk.test', role: 'STAFF' },
  { id: 's2', name: 'Priya', email: 'priya@smartdesk.test', role: 'STAFF' },
];
