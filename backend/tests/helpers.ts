import request from 'supertest';
import type { Express } from 'express';
import { DEMO_PASSWORD } from '../src/data/mockUsers.ts';

export const EMAIL = {
  agent: 'aisyah@smartdesk.test', // u1, AGENT
  admin: 'maya@smartdesk.test', // a1, ADMIN
  staff: 'liam@smartdesk.test', // s1, STAFF
  staff2: 'priya@smartdesk.test', // s2, STAFF
} as const;

/** Logs in a demo account and returns its bearer token. */
export async function login(app: Express, email: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ email, password: DEMO_PASSWORD });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status}`);
  return res.body.token;
}

/** supertest calls with the Authorization header already set. */
export function as(app: Express, token: string) {
  const auth = { Authorization: `Bearer ${token}` };
  return {
    get: (url: string) => request(app).get(url).set(auth),
    post: (url: string, body?: object) => request(app).post(url).set(auth).send(body),
    patch: (url: string, body: object) => request(app).patch(url).set(auth).send(body),
  };
}
