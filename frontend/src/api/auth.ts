import type { AuthResponse, LoginRequest, RegisterRequest, User } from '@app/shared';
import { apiRequest } from './client.ts';

export const authApi = {
  login: (body: LoginRequest) => apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body: RegisterRequest) => apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  me: () => apiRequest<User>('/auth/me'),
  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
};
