// Shared loading / error feedback so every page shows the same states.
export function Loading({ text = 'Loading…' }: { text?: string }) {
  return <p className="muted">{text}</p>;
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="error" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button type="button" className="btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
