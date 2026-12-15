import { useRef } from 'react';
import type { User } from '@app/shared';
import { ROLE_LABEL } from '../auth/AuthContext.tsx';
import { Avatar } from './Avatar.tsx';
import { Icon } from './Icon.tsx';

/** Signed-in user chip; opening it offers Log out. */
export function UserMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details className="user-menu" ref={ref} onBlur={(e) => {
      if (!ref.current?.contains(e.relatedTarget)) ref.current?.removeAttribute('open');
    }}>
      <summary>
        <Avatar user={user} />
        <span className="user-name">{user.name}</span>
        <span className="role">{ROLE_LABEL[user.role]}</span>
        <Icon name="chevron" size={14} />
      </summary>
      <div className="user-pop">
        <button type="button" onClick={onLogout}>
          <Icon name="logOut" size={15} /> Log out
        </button>
      </div>
    </details>
  );
}
