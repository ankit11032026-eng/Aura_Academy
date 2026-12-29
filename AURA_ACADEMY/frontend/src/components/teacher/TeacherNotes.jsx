import { useRef, useState } from 'react';
import { handleApiError } from '../../utils/api';
import { notesAPI, fileHref, fmt, fmtSize, getSavedClassId, saveClassId } from '../../utils/classroom';
import { Alert, Badge, ClassSelect, Field, useLoad } from '../classroom/ui';

export default function TeacherNotes() {
  const { data: notes, loading, error, setError, reload } = useLoad(notesAPI.list);
  const [form, setForm] = useState({ title: '', subject: '', chapter: '', classId: getSavedClassId() });
  const [saving, setSaving] = useState(false);
  const [ok, setOk] = useState('');
  const fileRef = useRef(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const upload = async (e) => {
    e.preventDefault();
    setError('');
    setOk('');
    const file = fileRef.current?.files?.[0];
    if (!file) return setError('Please choose a file.');

    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v.trim()));
    fd.append('file', file);

    setSaving(true);
    try {
      await notesAPI.upload(fd);
      saveClassId(form.classId.trim());
      setOk('Note uploaded. Students in the class can see it now.');
      setForm((f) => ({ ...f, title: '', chapter: '' }));
      fileRef.current.value = '';
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (n) => {
    if (!window.confirm(`Delete "${n.title}"?`)) return;
    try {
      await notesAPI.remove(n._id);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    }
  };

  return (
    <div className='space-y-6'>
      <Alert>{error}</Alert>
      <Alert kind='success'>{ok}</Alert>

      <form onSubmit={upload} className='glass-card p-6 space-y-4'>
        <h2 className='text-lg font-semibold text-white'>Upload notes</h2>
        <div className='grid gap-4 sm:grid-cols-2'>
          <Field id='n-title' label='Title' required value={form.title} onChange={set('title')} />
          <Field id='n-subject' label='Subject' required value={form.subject} onChange={set('subject')} />
          <Field id='n-chapter' label='Chapter (optional)' value={form.chapter} onChange={set('chapter')} />
          <ClassSelect id='n-class' value={form.classId} onChange={set('classId')} />
        </div>
        <div>
          <label htmlFor='n-file' className='block text-sm mb-1'>File (PDF, Word, PowerPoint, image; max 20 MB)</label>
          <input id='n-file' type='file' ref={fileRef} className='w-full' accept='.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.jpg,.jpeg,.png,.zip' />
        </div>
        <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Uploading...' : 'Upload'}</button>
      </form>

      {loading ? (
        <p className='text-dark-text/70'>Loading notes...</p>
      ) : notes.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No notes uploaded yet.</div>
      ) : (
        notes.map((n) => (
          <div key={n._id} className='glass-card p-5 flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-white font-semibold'>{n.title}</h3>
              <p className='text-sm text-dark-text/70 mt-1'>
                {n.subject}{n.chapter && ` · ${n.chapter}`} · {n.class?.className || 'Class'} · {fmtSize(n.fileSize)}
              </p>
              <p className='text-xs text-dark-text/50 mt-1'>{n.fileName} · {fmt(n.createdAt)}</p>
            </div>
            <div className='flex items-center gap-2'>
              <Badge tone='cyan'>{n.fileType}</Badge>
              <a href={fileHref(n.fileUrl)} target='_blank' rel='noreferrer' className='btn-secondary inline-block' style={{ padding: '6px 14px' }}>Open</a>
              <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => remove(n)}>Delete</button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
