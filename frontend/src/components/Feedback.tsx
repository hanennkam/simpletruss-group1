import { Icon } from './Icon.tsx';

// Shared loading / error feedback so every page shows the same states.
export function Loading({ text = 'Loading…' }: { text?: string }) {
  return <p className="loading">{text}</p>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error" role="alert">
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
        <Icon name="alert" size={16} />
        {message}
      </span>
      {onRetry && (
        <button type="button" className="btn btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
