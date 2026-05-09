import { useEffect, useState } from 'react';
import { apiGet, apiUrl, resolveMediaUrl } from '../api';
import { getToken } from '../api';

export default function Recordings() {
  const token = getToken();
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState({ loading: true, error: '' });
  const [downloadingId, setDownloadingId] = useState('');

  async function downloadRecording(r) {
    if (!token) {
      setStatus({ loading: false, error: 'Please login to download recordings.' });
      return;
    }
    setDownloadingId(r._id);
    try {
      const downloadPath =
        r.source === 'examAttempt'
          ? `/api/exam/attempts/${r._id}/download`
          : `/api/recordings/${r._id}/download`;

      const res = await fetch(apiUrl(downloadPath), {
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
      const ext = (r.fileUrl || '').split('?')[0].split('#')[0].split('.').pop();
      const safeTitle = String(r.title || 'recording')
        .trim()
        .replace(/[^a-zA-Z0-9 _-]+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60);
      const name = safeTitle || 'recording';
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

  async function load() {
    if (!token) {
      setStatus({ loading: false, error: 'Please login to view your recordings.' });
      return;
    }
    setStatus({ loading: true, error: '' });
    try {
      const [recordingsRes, attemptsRes] = await Promise.all([
        apiGet('/api/recordings'),
        apiGet('/api/exam/attempts'),
      ]);

      const recordings = (recordingsRes.recordings || []).map((r) => ({
        ...r,
        source: 'recording',
      }));

      const attempts = (attemptsRes.attempts || []).map((a) => {
        const fileLabel = a.examFileId?.title || a.examFileId?.originalName;
        const qLabel = a.questionId?.text || a.questionId?.question;
        const baseTitle = fileLabel || qLabel || 'Exam answer';
        return {
          _id: a._id,
          title: `Exam: ${baseTitle}`,
          fileUrl: a.fileUrl,
          createdAt: a.createdAt,
          size: a.size,
          source: 'examAttempt',
        };
      });

      const merged = [...recordings, ...attempts].sort(
        (x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()
      );

      setItems(merged);
      setStatus({ loading: false, error: '' });
    } catch (err) {
      setStatus({ loading: false, error: err.message || 'Failed to load recordings' });
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (status.loading) return <p>Loading recordings…</p>;
  if (status.error) return <p className="error">{status.error}</p>;

  return (
    <div className="stack">
      <div className="row spread">
        <h1>My Recordings</h1>
        <button type="button" onClick={load}>Refresh</button>
      </div>

      {items.length === 0 ? (
        <p className="muted">No recordings uploaded yet. Go to “Exam” to create one.</p>
      ) : (
        <div className="stack">
          {items.map((r) => (
            <div key={r._id} className="card">
              <div className="row spread">
                <div>
                  <h2 style={{ margin: 0 }}>{r.title}</h2>
                  <p className="muted small" style={{ margin: 0 }}>
                    {new Date(r.createdAt).toLocaleString()} • {(r.size / 1024).toFixed(0)} KB
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadRecording(r)}
                  disabled={downloadingId === r._id}
                >
                  {downloadingId === r._id ? 'Downloading…' : 'Download'}
                </button>
              </div>
              <audio controls src={resolveMediaUrl(r.fileUrl)} style={{ width: '100%' }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
