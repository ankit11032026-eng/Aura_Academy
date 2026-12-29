import { useState } from 'react';
import { handleApiError } from '../../utils/api';
import {
  liveAPI, fmt, toLocalInput, getSavedClassId, saveClassId, jitsiUrl,
} from '../../utils/classroom';
import { useAuth } from '../../context/AuthContext';
import { Alert, Badge, ClassSelect, Field, useLoad } from '../classroom/ui';
import Whiteboard from '../classroom/Whiteboard';

const TONE = { scheduled: 'orange', started: 'cyan', ongoing: 'cyan', ended: 'gray', cancelled: 'gray' };

export default function LiveClasses() {
  const { user } = useAuth();
  const { data: classes, loading, error, setError, reload } = useLoad(liveAPI.list);
  const [form, setForm] = useState({
    title: '', subject: '', classId: getSavedClassId(),
    scheduledStartTime: toLocalInput(new Date()), duration: 45,
  });
  const [saving, setSaving] = useState(false);
  const [boardId, setBoardId] = useState(null);
  const [notice, setNotice] = useState('');

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const isLive = (c) => ['started', 'ongoing'].includes(c.status);

  const schedule = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await liveAPI.create({
        title: form.title.trim(),
        subject: form.subject.trim(),
        classId: form.classId.trim(),
        scheduledStartTime: new Date(form.scheduledStartTime).toISOString(),
        duration: Number(form.duration),
      });
      saveClassId(form.classId.trim());
      setForm((f) => ({ ...f, title: '' }));
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const start = async (c) => {
    setError('');
    setNotice('');
    // Open the tab first so the browser does not block it as a pop-up
    const win = window.open('', '_blank');
    try {
      await liveAPI.start(c._id);
      if (win) win.location.href = jitsiUrl(c, name);
      else setNotice('Pop-up was blocked. Use the "Open video" button.');
      setBoardId(c._id);
      await reload();
    } catch (err) {
      win?.close();
      setError(handleApiError(err).message);
    }
  };

  const end = async (c) => {
    if (!window.confirm(`End "${c.title}"?`)) return;
    try {
      await liveAPI.end(c._id);
      if (boardId === c._id) setBoardId(null);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Remove "${c.title}" from the list?`)) return;
    try {
      await liveAPI.remove(c._id);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    }
  };

  return (
    <div className='space-y-6'>
      <Alert>{error}</Alert>
      <Alert kind='success'>{notice}</Alert>

      <form onSubmit={schedule} className='glass-card p-6 space-y-4'>
        <h2 className='text-lg font-semibold text-white'>Schedule a live class</h2>
        <div className='grid gap-4 sm:grid-cols-2'>
          <Field id='lc-title' label='Title' required value={form.title} onChange={set('title')} placeholder='Light: Reflection' />
          <Field id='lc-subject' label='Subject' required value={form.subject} onChange={set('subject')} />
          <ClassSelect id='lc-class' value={form.classId} onChange={set('classId')} />
          <Field id='lc-duration' label='Duration (minutes)' type='number' min={5} max={480} value={form.duration} onChange={set('duration')} />
          <Field id='lc-start' label='Starts at' type='datetime-local' required value={form.scheduledStartTime} onChange={set('scheduledStartTime')} style={{ colorScheme: 'dark' }} />
        </div>
        <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Scheduling...' : 'Schedule class'}</button>
      </form>

      {loading ? (
        <p className='text-dark-text/70'>Loading classes...</p>
      ) : classes.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No live classes yet.</div>
      ) : (
        classes.map((c) => (
          <div key={c._id} className='glass-card p-5'>
            <div className='flex flex-wrap items-start justify-between gap-3'>
              <div>
                <h3 className='text-lg font-semibold text-white'>{c.title}</h3>
                <p className='text-sm text-dark-text/70 mt-1'>
                  {c.subject} · {c.class?.className || 'Class'} · {c.duration} min
                </p>
                <p className='text-xs text-dark-text/50 mt-1'>{fmt(c.scheduledStartTime)}</p>
              </div>
              <Badge tone={TONE[c.status]}>{isLive(c) ? 'Live now' : c.status}</Badge>
            </div>

            <div className='flex flex-wrap gap-2 mt-4'>
              {c.status === 'scheduled' && (
                <button className='btn-primary' style={{ padding: '6px 14px' }} onClick={() => start(c)}>Start class</button>
              )}
              {isLive(c) && (
                <>
                  <button className='btn-primary' style={{ padding: '6px 14px' }} onClick={() => window.open(jitsiUrl(c, name), '_blank')}>Open video</button>
                  <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => setBoardId(boardId === c._id ? null : c._id)}>
                    {boardId === c._id ? 'Hide whiteboard' : 'Open whiteboard'}
                  </button>
                  <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => end(c)}>End class</button>
                </>
              )}
              {!isLive(c) && (
                <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => remove(c)}>Remove</button>
              )}
            </div>

            {boardId === c._id && isLive(c) && (
              <div className='mt-4'>
                <Whiteboard roomId={c._id} canDraw />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
