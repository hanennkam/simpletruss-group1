import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.tsx';
import { Loading } from '../components/Feedback.tsx';

/** Shows the page only when logged in; otherwise sends the user to /login and back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, checking, loggedOut } = useAuth();
  const location = useLocation();
  if (checking) return <Loading text="Checking your session…" />;
  if (!user) return <Navigate to="/login" replace // After Log out the next person starts on their own board; an expired session returns here.
      state={loggedOut ? undefined : { from: location.pathname }} />;
  return <>{children}</>;
}
