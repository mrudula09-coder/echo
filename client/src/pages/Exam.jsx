import { useEffect, useMemo, useRef, useState } from 'react';
import { apiGet, apiPostForm, apiUrl, resolveMediaUrl } from '../api';
import { getToken } from '../api';

function pickMimeType() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const c of candidates) {
    if (window.MediaRecorder?.isTypeSupported?.(c)) return c;
  }
  return '';
}

export default function Exam() {
  const token = getToken();
  const [questions, setQuestions] = useState([]);
  const [fileQuestions, setFileQuestions] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [files, setFiles] = useState([]);
  const [examFile, setExamFile] = useState(null);
  const [examFileTitle, setExamFileTitle] = useState('');
  const [fileUploading, setFileUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState('');
  const [selectedExamFileId, setSelectedExamFileId] = useState('');

  const [selectedId, setSelectedId] = useState('');
  const [textAnswer, setTextAnswer] = useState('');
  const [status, setStatus] = useState({ loading: true, error: '', message: '' });

  const [isRecording, setIsRecording] = useState(false);
  const [blob, setBlob] = useState(null);
  const [uploading, setUploading] = useState(false);

  const chunksRef = useRef([]);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const mimeType = useMemo(() => pickMimeType(), []);

  async function load() {
    setStatus({ loading: true, error: '', message: '' });
    try {
      const q = await apiGet('/api/exam/questions');
      const a = await apiGet('/api/exam/attempts');
      const f = await apiGet('/api/exam/files');
      setQuestions(q.questions || []);
      setAttempts(a.attempts || []);
      setFiles(f.files || []);
      setSelectedId((prev) => prev || (q.questions?.[0]?._id ?? ''));
      setStatus({ loading: false, error: '', message: '' });
    } catch (err) {
      setStatus({ loading: false, error: err.message || 'Failed to load exam data', message: '' });
    }
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadFileQuestions() {
      if (!selectedExamFileId) {
        setFileQuestions([]);
        return;
      }
      try {
        const data = await apiGet(`/api/exam/files/${selectedExamFileId}/questions`);
        if (cancelled) return;
        const qs = data.questions || [];
        setFileQuestions(qs);
        setSelectedId((prev) => {
          if (!qs.length) return prev;
          if (prev && qs.some((q) => q._id === prev)) return prev;
          return qs[0]._id;
        });

        // If an older file has no questions yet, seed once.
        if (!qs.length) {
          const seeded = await apiPostForm(`/api/exam/files/${selectedExamFileId}/questions/seed`, new FormData());
          if (cancelled) return;
          const seededQs = seeded.questions || [];
          setFileQuestions(seededQs);
          setSelectedId((prev) => {
            if (!seededQs.length) return prev;
            if (prev && seededQs.some((q) => q._id === prev)) return prev;
            return seededQs[0]._id;
          });
        }
      } catch {
        if (cancelled) return;
        setFileQuestions([]);
      }
    }
    loadFileQuestions();
    return () => {
      cancelled = true;
    };
  }, [selectedExamFileId]);

  function cleanupStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function startRecording() {
    setBlob(null);
    setStatus((s) => ({ ...s, error: '', message: '' }));

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const recordedBlob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        setBlob(recordedBlob);
        cleanupStream();
      };

      mr.start();
      setIsRecording(true);
      setStatus((s) => ({ ...s, message: 'Recording…' }));
    } catch (err) {
      setStatus((s) => ({ ...s, error: err.message || 'Microphone permission denied.' }));
      cleanupStream();
    }
  }

  function stopRecording() {
    try {
      recorderRef.current?.stop();
    } catch {
      // ignore
    }
    setIsRecording(false);
    setStatus((s) => ({ ...s, message: '' }));
  }

  async function uploadAttempt() {
    setStatus((s) => ({ ...s, error: '', message: '' }));
    if (!selectedId && !selectedExamFileId) {
      setStatus((s) => ({ ...s, error: 'Pick a question or select an uploaded file.' }));
      return;
    }
    if (!blob) {
      setStatus((s) => ({ ...s, error: 'Record your spoken answer first.' }));
      return;
    }

    setUploading(true);
    try {
      const ext = blob.type.includes('ogg') ? 'ogg' : 'webm';
      const fd = new FormData();
      if (selectedId) fd.append('questionId', selectedId);
      if (selectedExamFileId) fd.append('examFileId', selectedExamFileId);
      fd.append('textAnswer', textAnswer.trim());
      fd.append('audio', blob, `answer.${ext}`);

      await apiPostForm('/api/exam/attempts', fd);
      setStatus((s) => ({ ...s, message: 'Attempt uploaded.' }));
      setBlob(null);
      setTextAnswer('');
      await load();
    } catch (err) {
      setStatus((s) => ({ ...s, error: err.message || 'Upload failed.' }));
    } finally {
      setUploading(false);
    }
  }

  async function uploadExamFileToServer() {
    setStatus((s) => ({ ...s, error: '', message: '' }));
    if (!token) {
      setStatus((s) => ({ ...s, error: 'Please login to upload.' }));
      return;
    }
    if (!examFile) {
      setStatus((s) => ({ ...s, error: 'Choose a PDF or Word file first.' }));
      return;
    }

    setFileUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', examFileTitle.trim());
      fd.append('file', examFile, examFile.name);
      const created = await apiPostForm('/api/exam/files', fd);
      setStatus((s) => ({ ...s, message: 'File uploaded.' }));
      setExamFile(null);
      setExamFileTitle('');
      if (created?.file?._id) setSelectedExamFileId(created.file._id);
      await load();
    } catch (err) {
      setStatus((s) => ({ ...s, error: err.message || 'Upload failed.' }));
    } finally {
      setFileUploading(false);
    }
  }

  async function downloadExamFile(file) {
    if (!token) {
      setStatus((s) => ({ ...s, error: 'Please login to download.' }));
      return;
    }
    setDownloadingId(file._id);
    try {
      const res = await fetch(apiUrl(`/api/exam/files/${file._id}/download`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Download failed');
      }
      const blobData = await res.blob();
      const url = URL.createObjectURL(blobData);
      const a = document.createElement('a');
      a.href = url;
      const ext = (file.originalName || '').split('.').pop();
      const base = String(file.title || file.originalName || 'exam-file')
        .trim()
        .replace(/[^a-zA-Z0-9 _-]+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80);
      a.download = ext ? `${base}.${ext}` : base;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setStatus((s) => ({ ...s, error: err.message || 'Download failed.' }));
    } finally {
      setDownloadingId('');
    }
  }

  if (status.loading) return <p>Loading exam…</p>;
  if (status.error) return <p className="error">{status.error}</p>;

  const activeQuestions = selectedExamFileId ? fileQuestions : questions;
  const selected = activeQuestions.find((q) => q._id === selectedId);
  const previewUrl = blob ? URL.createObjectURL(blob) : '';

  return (
    <div className="stack">
      <div className="row spread">
        <h1>Exam Practice</h1>
        <button type="button" onClick={load}>Refresh</button>
      </div>

      <section className="panel stack">
        <h2>Upload file + record answer</h2>

        <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <div className="panel stack">
            <h2>Upload your file (PDF / Word)</h2>
            <label className="field">
              <span>Title (optional)</span>
              <input value={examFileTitle} onChange={(e) => setExamFileTitle(e.target.value)} />
            </label>
            <label className="field">
              <span>Choose file</span>
              <input
                type="file"
                accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,.doc,.docx"
                onChange={(e) => setExamFile(e.target.files?.[0] || null)}
              />
            </label>
            <div className="row">
              <button type="button" onClick={uploadExamFileToServer} disabled={!examFile || fileUploading}>
                {fileUploading ? 'Uploading…' : 'Upload file'}
              </button>
            </div>
          </div>

          <div className="panel stack">
            <label className="field">
              <span>Attach uploaded file (optional)</span>
              <select
                value={selectedExamFileId}
                onChange={(e) => setSelectedExamFileId(e.target.value)}
                style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-h)' }}
              >
                <option value="">— None —</option>
                {files.map((f) => (
                  <option key={f._id} value={f._id}>
                    {f.title || f.originalName || 'File'}
                  </option>
                ))}
              </select>
            </label>

            {files?.length ? (
              <div className="stack">
                <h2>My exam files</h2>
                {files.slice(0, 5).map((f) => (
                  <div key={f._id} className="card">
                    <div className="row spread">
                      <div>
                        <h2 style={{ margin: 0 }}>{f.title || f.originalName || 'File'}</h2>
                        <p className="muted small" style={{ margin: 0 }}>
                          {new Date(f.createdAt).toLocaleString()} • {(f.size / 1024).toFixed(0)} KB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadExamFile(f)}
                        disabled={downloadingId === f._id}
                      >
                        {downloadingId === f._id ? 'Downloading…' : 'Download'}
                      </button>
                    </div>
                  </div>
                ))}
                {files.length > 5 ? <p className="muted small">Showing latest 5 files.</p> : null}
              </div>
            ) : (
              <p className="muted">No files uploaded yet.</p>
            )}
          </div>
        </div>

        <label className="field">
          <span>Choose a question</span>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            style={{ padding: 10, borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-h)' }}
          >
            <option value="">— None —</option>
            {activeQuestions.map((q) => (
              <option key={q._id} value={q._id}>
                {q.title}
              </option>
            ))}
          </select>
        </label>

        {selected ? (
          <div className="panel stack">
            <h2>{selected.title}</h2>
            <p>{selected.prompt}</p>
            {selected.type === 'mcq' && selected.options?.length ? (
              <ul>
                {selected.options.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        <label className="field">
          <span>Optional: type notes/answer</span>
          <textarea
            value={textAnswer}
            onChange={(e) => setTextAnswer(e.target.value)}
            rows={3}
            style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: 'var(--text-h)' }}
          />
        </label>

        <div className="row">
          {!isRecording ? (
            <button type="button" onClick={startRecording}>Start recording</button>
          ) : (
            <button type="button" onClick={stopRecording} className="danger">Stop</button>
          )}
          <button type="button" onClick={uploadAttempt} disabled={!blob || uploading}>
            {uploading ? 'Uploading…' : 'Upload attempt'}
          </button>
        </div>

        {previewUrl ? (
          <div className="stack">
            <h2>Preview</h2>
            <audio controls src={previewUrl} />
          </div>
        ) : (
          <p className="muted">Preview appears after you stop recording.</p>
        )}

        {status.message ? <p className="ok">{status.message}</p> : null}
        {status.error ? <p className="error">{status.error}</p> : null}
      </section>

      <section className="stack">
        <h2>Attempt history</h2>
        {attempts.length === 0 ? (
          <p className="muted">No attempts yet.</p>
        ) : (
          <div className="stack">
            {attempts.map((a) => (
              <div key={a._id} className="card">
                <div className="row spread">
                  <div>
                    <h2 style={{ margin: 0 }}>
                      {a.examFileId
                        ? a.examFileId.title || a.examFileId.originalName || 'Exam file'
                        : a.questionId?.title || 'Question'}
                    </h2>
                    <p className="muted small" style={{ margin: 0 }}>
                      {new Date(a.createdAt).toLocaleString()} • {(a.size / 1024).toFixed(0)} KB
                    </p>
                  </div>
                </div>
                {a.textAnswer ? <p className="muted small">Notes: {a.textAnswer}</p> : null}
                <audio controls src={resolveMediaUrl(a.fileUrl)} style={{ width: '100%' }} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
