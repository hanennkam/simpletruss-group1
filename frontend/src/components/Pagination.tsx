export const PAGE_SIZES = [6, 12, 24];

interface Props {
  total: number;
  page: number; // 1-based
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}

/** 1 … 4 5 [6] 7 8 … 20: the first, the last and a window around the current page. */
function pageList(page: number, pages: number): (number | '…')[] {
  const wanted = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

export function Pagination({ total, page, pageSize, onPage, onPageSize }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);

  return (
    <nav className="pager" aria-label="Pagination">
      <span className="muted small" aria-live="polite">
        Showing {first}–{last} of {total}
      </span>
      <div className="pager-pages">
        <button type="button" className="pager-btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        {pageList(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={`gap${i}`} className="pager-gap" aria-hidden="true">…</span>
          ) : (
            <button
              key={p}
              type="button"
              className={`pager-btn pager-num${p === page ? ' active' : ''}`}
              aria-label={`Page ${p}`}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onPage(p)}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className="pager-btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
      <label className="pager-size muted small">
        Per page
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </label>
    </nav>
  );
}
