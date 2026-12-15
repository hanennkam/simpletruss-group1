import type { User } from '@app/shared';

const COLORS = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#db2777', '#7c3aed'];

// Initials avatar: the user list has names only, no photos.
export function Avatar({ user, large = false }: { user: User; large?: boolean }) {
  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const color = COLORS[[...user.id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length];
  return (
    <span className={`avatar${large ? ' avatar-lg' : ''}`} style={{ background: color }} aria-hidden="true">
      {initials}
    </span>
  );
}

export function Person({ user }: { user: User }) {
  return (
    <span className="person">
      <Avatar user={user} />
      {user.name}
    </span>
  );
}
