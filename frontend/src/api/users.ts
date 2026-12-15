import type { User } from '@app/shared';
import { apiRequest } from './client.ts';

export const usersApi = {
  list: () => apiRequest<User[]>('/users'),
};
