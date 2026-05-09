import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPostJson } from '../api';

export default function Mood() {
  const [text, setText] = useState('');
  const [recs, setRecs] = useState({ mood: 'neutral', tags: [], books: [] });
  const [status, setStatus] = useState({ error: '', message: '', loading: false });

  async function loadExistingMood() {
    try {
      const data = await apiGet('/api/mood/me');
      const mood = data.lastMood || 'neutral';
      const recData = await apiGet(`/api/recommendations?mood=${encodeURIComponent(mood)}`);
      setRecs(recData);
    } catch {
      // ignore (likely not logged in yet)
    }
  }

  useEffect(() => {
    loadExistingMood();
  }, []);

  async function analyze() {
    setStatus({ error: '', message: '', loading: true });
    try {
      const data = await apiPostJson('/api/mood/analyze', { text });
      const recData = await apiGet(`/api/recommendations?mood=${encodeURIComponent(data.mood)}`);
      setRecs(recData);
      setStatus({ error: '', message: '', loading: false });
    } catch (err) {
      setStatus({ error: err.message || 'Failed', message: '', loading: false });
    }
  }

  return (
    <div className="stack">
      <h1>Mood & Recommendations</h1>

      <section className="panel stack">
        <p className="muted">
          Type a few lines about how you feel right now. We will recommend books by matching keywords (no analysis).
        </p>
        <label className="field">
          <span>Text</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-h)' }}
          />
        </label>
        <button type="button" onClick={analyze} disabled={status.loading || !text.trim()}>
          {status.loading ? 'Loading…' : 'Recommend books'}
        </button>
        {status.error ? <p className="error">{status.error}</p> : null}
      </section>

      <section className="stack">
        <div className="row spread">
          <h2>Recommended books</h2>
          <Link to="/">Browse all</Link>
        </div>
        {recs.books?.length ? (
          <div className="grid">
            {recs.books.map((b) => (
              <Link key={b._id} to={`/books/${b._id}`} className="card">
                <h2>{b.title}</h2>
                <p className="muted">{b.author}</p>
                {b.description ? <p className="clamp">{b.description}</p> : null}
                <p className="linkHint">Open →</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted">No recommendations yet.</p>
        )}
      </section>
    </div>
  );
}
