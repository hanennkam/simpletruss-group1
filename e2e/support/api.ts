import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { EMAIL, PASSWORD, type Who } from './env.ts';

export type Status = 'OPEN' | 'IN_PROGRESS' | 'COMPLETED';
export type Category = 'BUG' | 'FEATURE' | 'QUESTION' | 'UNCATEGORIZED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'STAFF' | 'MANAGER' | 'AGENT';
}
export interface Reply {
  id: string;
  author: User;
  message: string;
  createdAt: string;
}
export interface Ticket {
  id: string;
  title: string;
  description: string;
  status: Status;
  category: Category;
  categoryConfirmedBy: User | null;
  reporter: User;
  assignee: User | null;
  aiResult: { type: Category; source: string };
  replies: Reply[];
  createdAt: string;
  statusChangedAt: string;
  updatedAt: string;
}

/** Unique per call, so tests never collide with each other or with an earlier run. */
// Each Playwright worker is its own process, so the process id keeps parallel workers from ever producing
// the same value in the same millisecond.
let counter = 0;
const RUN = `${Date.now()}-${process.pid}`;
export function unique(label: string): string {
  return `${label} ${RUN}-${++counter}`;
}

/** The category the manager can switch to that differs from `current`. */
export function otherCategory(current: Category): Exclude<Category, 'UNCATEGORIZED'> {
  return (['BUG', 'FEATURE', 'QUESTION'] as const).find((c) => c !== current)!;
}

/** Asserts the status code and, when it fails, shows the response body in the message. */
export async function expectStatus(res: APIResponse, status: number): Promise<void> {
  expect(res.status(), `${res.url()} -> ${await res.text()}`).toBe(status);
}

/** Asserts the error format: { error: { code, message } }. */
export async function expectError(res: APIResponse, status: number, code?: string): Promise<void> {
  await expectStatus(res, status);
  const body = (await res.json()) as { error: { code: string; message: string } };
  expect(body.error.message).toBeTruthy();
  if (code) expect(body.error.code).toBe(code);
}

/** A logged-in user: sends the Bearer token on every request. */
export class Session {
  constructor(
    private readonly ctx: APIRequestContext,
    readonly token: string,
    readonly user: User,
  ) {}

  private options(data?: unknown) {
    return { headers: { Authorization: `Bearer ${this.token}` }, ...(data === undefined ? {} : { data }) };
  }
  get(path: string) {
    return this.ctx.get(`/api${path}`, this.options());
  }
  post(path: string, data?: unknown) {
    return this.ctx.post(`/api${path}`, this.options(data));
  }
  patch(path: string, data: unknown) {
    return this.ctx.patch(`/api${path}`, this.options(data));
  }

  /** GET /tickets/:id, expecting 200. */
  async ticket(id: string): Promise<Ticket> {
    const res = await this.get(`/tickets/${id}`);
    await expectStatus(res, 200);
    return (await res.json()) as Ticket;
  }
  async tickets(): Promise<Ticket[]> {
    const res = await this.get('/tickets');
    await expectStatus(res, 200);
    return (await res.json()) as Ticket[];
  }
}

/** Entry point for API tests: log in, and set up tickets in a given state through the real endpoints. */
export class Api {
  constructor(private readonly ctx: APIRequestContext) {}

  /** Plain requests with no token. */
  anonymous = {
    get: (path: string) => this.ctx.get(`/api${path}`),
    post: (path: string, data?: unknown) => this.ctx.post(`/api${path}`, data === undefined ? {} : { data }),
  };

  async loginAs(email: string, password: string): Promise<APIResponse> {
    return this.ctx.post('/api/auth/login', { data: { email, password } });
  }

  async login(who: Who): Promise<Session> {
    const res = await this.loginAs(EMAIL[who], PASSWORD);
    await expectStatus(res, 200);
    const { token, user } = (await res.json()) as { token: string; user: User };
    return new Session(this.ctx, token, user);
  }

  /** A brand-new Staff account (POST /auth/register), so a test can count its own tickets exactly. */
  async registerStaff(label = 'Fresh staff'): Promise<Session> {
    const name = unique(label);
    const res = await this.ctx.post('/api/auth/register', {
      data: { name, email: `${name.replace(/\s+/g, '-').toLowerCase()}@smartdesk.test`, password: PASSWORD },
    });
    await expectStatus(res, 201);
    const { token, user } = (await res.json()) as { token: string; user: User };
    return new Session(this.ctx, token, user);
  }

  /** Staff creates a ticket (201). Returns the ticket as the API sent it, id included. */
  async createTicket(staff: Session, label = 'Ticket'): Promise<Ticket> {
    const res = await staff.post('/tickets', {
      title: unique(label),
      description: 'The laptop is broken and shows an error. Created by an automated test.',
    });
    await expectStatus(res, 201);
    return (await res.json()) as Ticket;
  }

  /** Manager assigns (200). */
  async assign(manager: Session, ticketId: string, agent: Session): Promise<Ticket> {
    const res = await manager.patch(`/tickets/${ticketId}`, { assigneeId: agent.user.id });
    await expectStatus(res, 200);
    return (await res.json()) as Ticket;
  }

  /** Assigned IT Support moves the status (200). */
  async setStatus(agent: Session, ticketId: string, status: Status): Promise<Ticket> {
    const res = await agent.patch(`/tickets/${ticketId}`, { status });
    await expectStatus(res, 200);
    return (await res.json()) as Ticket;
  }

  /** A ticket that is created, assigned, and then moved to `status`. */
  async ticketIn(status: Status, staff: Session, manager: Session, agent: Session, label = 'Ticket'): Promise<Ticket> {
    const created = await this.createTicket(staff, label);
    if (status === 'OPEN') return created;
    await this.assign(manager, created.id, agent);
    await this.setStatus(agent, created.id, 'IN_PROGRESS');
    if (status === 'IN_PROGRESS') return agent.ticket(created.id);
    await this.setStatus(agent, created.id, 'COMPLETED');
    return agent.ticket(created.id);
  }
}
