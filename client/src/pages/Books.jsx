import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet } from '../api';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'happy', label: 'Happy' },
  { key: 'motivation', label: 'Motivation' },
  { key: 'inspiration', label: 'Inspiration' },
];

const CATEGORY_KEYS = ['happy', 'motivation', 'inspiration'];

export default function Books() {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState({ loading: true, error: '' });
  const [filter, setFilter] = useState('all');

  const filteredBooks = useMemo(() => {
    const byCategory = (books || []).filter((b) => {
      const tags = b.tags || [];
      return CATEGORY_KEYS.some((k) => tags.includes(k));
    });

    if (filter === 'all') return byCategory;
    return byCategory.filter((b) => (b.tags || []).includes(filter));
  }, [books, filter]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiGet('/api/books');
        if (!cancelled) {
          setBooks(data.books || []);
          setStatus({ loading: false, error: '' });
        }
      } catch (err) {
        if (!cancelled) {
          setStatus({ loading: false, error: err.message || 'Failed to load books' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (status.loading) return <p>Loading books…</p>;
  if (status.error) return <p className="error">{status.error}</p>;

  return (
    <div className="stack">
      <h1>Books</h1>

      <div className="row">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={filter === f.key ? 'filterButton active' : 'filterButton'}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {books.length === 0 ? (
        <p>No books yet. Run the server seed script to add samples.</p>
      ) : filteredBooks.length === 0 ? (
        <p className="muted">No books match this filter.</p>
      ) : (
        <div className="grid">
          {filteredBooks.map((b) => (
            <Link key={b._id} to={`/books/${b._id}`} className="card">
              <h2>{b.title}</h2>
              {String(b.author || '').trim().toLowerCase() === 'iomp' ? null : (
                <p className="muted">{b.author}</p>
              )}
              {b.description ? <p className="clamp">{b.description}</p> : null}
              <p className="linkHint">Open →</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
