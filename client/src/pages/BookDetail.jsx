import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiGet, resolveMediaUrl } from '../api';

export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [status, setStatus] = useState({ loading: true, error: '' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await apiGet(`/api/books/${id}`);
        if (!cancelled) {
          setBook(data.book);
          setStatus({ loading: false, error: '' });
        }
      } catch (err) {
        if (!cancelled) {
          setStatus({ loading: false, error: err.message || 'Failed to load book' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (status.loading) return <p>Loading…</p>;
  if (status.error) return <p className="error">{status.error}</p>;
  if (!book) return <p className="error">Book not found.</p>;

  const mediaUrl = resolveMediaUrl(book.audioUrl);
  const ext = (book.audioUrl || '').split('?')[0].split('#')[0].toLowerCase();
  const isAudio = ['.mp3', '.wav', '.m4a', '.aac', '.ogg'].some((e) => ext.endsWith(e));

  return (
    <div className="stack">
      <div className="row">
        <Link to="/">← Back</Link>
      </div>

      <h1>{book.title}</h1>
      {String(book.author || '').trim().toLowerCase() === 'iomp' ? null : (
        <p className="muted">{book.author}</p>
      )}
      {book.description ? <p>{book.description}</p> : null}

      <section className="panel">
        <h2>Attachment</h2>
        {mediaUrl ? (
          isAudio ? (
            <audio controls src={mediaUrl} style={{ width: '100%' }} />
          ) : (
            <p>
              <a href={mediaUrl} target="_blank" rel="noreferrer">
                Open / Download file
              </a>
            </p>
          )
        ) : (
          <p className="muted">No attachment for this book.</p>
        )}
      </section>
    </div>
  );
}
