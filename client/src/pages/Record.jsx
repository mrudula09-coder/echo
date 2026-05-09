import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiUrl, resolveMediaUrl, getToken } from '../api';

export default function Record() {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState({ loading: true, error: '' });
  const [downloadingId, setDownloadingId] = useState('');
  const token = getToken();

  const audioBooks = useMemo(() => {
    const exts = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.webm'];
    return (books || []).filter((b) => {
      const url = String(b.audioUrl || '').trim().toLowerCase();
      if (!url) return false;
      return exts.some((e) => url.split('?')[0].split('#')[0].endsWith(e));
    });
  }, [books]);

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

  async function refresh() {
    setStatus({ loading: true, error: '' });
    try {
      const data = await apiGet('/api/books');
      setBooks(data.books || []);
      setStatus({ loading: false, error: '' });
    } catch (err) {
      setStatus({ loading: false, error: err.message || 'Failed to load books' });
    }
  }

  async function downloadAudioBook(book) {
    if (!token) {
      setStatus({ loading: false, error: 'Please login to download audio books.' });
      return;
    }

    setDownloadingId(book._id);
    try {
      const res = await fetch(apiUrl(`/api/books/${book._id}/audio/download`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Download failed');
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const ext = (book.audioUrl || '').split('?')[0].split('#')[0].split('.').pop();
      const safeTitle = String(book.title || 'audiobook')
        .trim()
        .replace(/[^a-zA-Z0-9 _-]+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60);
      const name = safeTitle || 'audiobook';
      a.download = ext ? `${name}.${ext}` : name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setStatus({ loading: false, error: err.message || 'Download failed' });
    } finally {
      setDownloadingId('');
    }
  }

  if (status.loading) return <p>Loading audio books…</p>;
  if (status.error) return <p className="error">{status.error}</p>;

  return (
    <div className="stack">
      <div className="row spread">
        <h1>Audio Books</h1>
        <button type="button" onClick={refresh}>Refresh</button>
      </div>

      {audioBooks.length === 0 ? (
        <section className="panel stack">
          <p className="muted" style={{ margin: 0 }}>
            No audio books found yet.
          </p>
          <p className="muted small" style={{ margin: 0 }}>
            Tip: add an audio file URL to a book using the <code>audioUrl</code> field (mp3/wav/m4a/ogg/webm).
          </p>
        </section>
      ) : (
        <div className="stack">
          {audioBooks.map((b) => (
            <div key={b._id} className="card">
              <div className="row spread">
                <div>
                  <h2 style={{ margin: 0 }}>{b.title}</h2>
                  <p className="muted" style={{ margin: 0 }}>{b.author}</p>
                </div>
                <div className="row">
                  <button
                    type="button"
                    onClick={() => downloadAudioBook(b)}
                    disabled={downloadingId === b._id}
                  >
                    {downloadingId === b._id ? 'Downloading…' : 'Download'}
                  </button>
                  <Link to={`/books/${b._id}`}>Open</Link>
                </div>
              </div>
              <audio controls src={resolveMediaUrl(b.audioUrl)} style={{ width: '100%' }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
