import { useEffect, useRef, useState } from 'react';
import { handleApiError } from '../../utils/api';
import { assignmentsAPI, fileHref, fmt, getSavedClassId, saveClassId } from '../../utils/classroom';
import { Alert, Badge, ClassSelect, Field, useLoad } from '../classroom/ui';

function SubmissionRow({ submission, totalMarks, onGraded }) {
  const [marks, setMarks] = useState(submission.marks ?? '');
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setError('');
    setSaving(true);
    try {
      await assignmentsAPI.grade(submission._id, { marks, feedback });
      onGraded();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const s = submission.student;
  return (
    <div className='border border-dark-border rounded-lg p-4 space-y-3'>
      <div className='flex flex-wrap items-start justify-between gap-2'>
        <div>
          <p className='text-white'>{s ? `${s.firstName} ${s.lastName}` : 'Student'}</p>
          <p className='text-xs text-dark-text/50'>{s?.email} · submitted {fmt(submission.submittedAt)}</p>
          {submission.comment && <p className='text-sm text-dark-text/70 mt-1'>"{submission.comment}"</p>}
        </div>
        <div className='flex items-center gap-2'>
          {submission.isLate && <Badge tone='orange'>Late</Badge>}
          {submission.gradedAt && <Badge tone='cyan'>Graded</Badge>}
          <a href={fileHref(submission.fileUrl)} target='_blank' rel='noreferrer' className='btn-secondary inline-block' style={{ padding: '4px 12px' }}>
            Open file
          </a>
        </div>
      </div>

      <div className='grid gap-3 sm:grid-cols-[120px_1fr_auto] items-end'>
        <Field id={`m-${submission._id}`} label={`Marks / ${totalMarks}`} type='number' min={0} max={totalMarks} value={marks} onChange={(e) => setMarks(e.target.value)} />
        <Field id={`f-${submission._id}`} label='Feedback' value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        <button className='btn-primary' style={{ padding: '10px 16px' }} onClick={save} disabled={saving}>
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
      <Alert>{error}</Alert>
    </div>
  );
}

function Submissions({ assignment }) {
  const [subs, setSubs] = useState(null);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const res = await assignmentsAPI.submissions(assignment._id);
      setSubs(res.data.data || []);
    } catch (err) {
      setError(handleApiError(err).message);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment._id]);

  if (error) return <Alert>{error}</Alert>;
  if (!subs) return <p className='text-dark-text/70 text-sm'>Loading submissions...</p>;
  if (subs.length === 0) return <p className='text-dark-text/70 text-sm'>No submissions yet.</p>;

  return (
    <div className='space-y-3'>
      {subs.map((s) => (
        <SubmissionRow key={s._id} submission={s} totalMarks={assignment.totalMarks} onGraded={load} />
      ))}
    </div>
  );
}

export default function TeacherAssignments() {
  const { data: assignments, loading, error, setError, reload } = useLoad(assignmentsAPI.list);
  const [form, setForm] = useState({
    title: '', description: '', subject: '', classId: getSavedClassId(), dueDate: '', totalMarks: 10,
  });
  const [saving, setSaving] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [ok, setOk] = useState('');
  const fileRef = useRef(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = async (e) => {
    e.preventDefault();
    setError('');
    setOk('');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, k === 'dueDate' ? new Date(v).toISOString() : String(v).trim()));
    const file = fileRef.current?.files?.[0];
    if (file) fd.append('file', file);

    setSaving(true);
    try {
      await assignmentsAPI.create(fd);
      saveClassId(form.classId.trim());
      setOk('Assignment created. Students can submit now.');
      setForm((f) => ({ ...f, title: '', description: '' }));
      if (fileRef.current) fileRef.current.value = '';
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.title}" and all its submissions?`)) return;
    try {
      await assignmentsAPI.remove(a._id);
      if (openId === a._id) setOpenId(null);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    }
  };

  return (
    <div className='space-y-6'>
      <Alert>{error}</Alert>
      <Alert kind='success'>{ok}</Alert>

      <form onSubmit={create} className='glass-card p-6 space-y-4'>
        <h2 className='text-lg font-semibold text-white'>Create assignment</h2>
        <div className='grid gap-4 sm:grid-cols-2'>
          <Field id='a-title' label='Title' required value={form.title} onChange={set('title')} />
          <Field id='a-subject' label='Subject' required value={form.subject} onChange={set('subject')} />
          <ClassSelect id='a-class' value={form.classId} onChange={set('classId')} />
          <Field id='a-due' label='Due date' type='datetime-local' required value={form.dueDate} onChange={set('dueDate')} style={{ colorScheme: 'dark' }} />
          <Field id='a-marks' label='Total marks' type='number' min={1} value={form.totalMarks} onChange={set('totalMarks')} />
          <div>
            <label htmlFor='a-file' className='block text-sm mb-1'>Attachment (optional)</label>
            <input id='a-file' type='file' ref={fileRef} className='w-full' />
          </div>
        </div>
        <div>
          <label htmlFor='a-desc' className='block text-sm mb-1'>Instructions</label>
          <textarea id='a-desc' rows={3} className='w-full' value={form.description} onChange={set('description')} />
        </div>
        <button type='submit' className='btn-primary' disabled={saving}>{saving ? 'Creating...' : 'Create assignment'}</button>
      </form>

      {loading ? (
        <p className='text-dark-text/70'>Loading assignments...</p>
      ) : assignments.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No assignments yet.</div>
      ) : (
        assignments.map((a) => (
          <div key={a._id} className='glass-card p-5'>
            <div className='flex flex-wrap items-start justify-between gap-3'>
              <div>
                <h3 className='text-lg font-semibold text-white'>{a.title}</h3>
                <p className='text-sm text-dark-text/70 mt-1'>
                  {a.subject} · {a.class?.className || 'Class'} · {a.totalMarks} marks · due {fmt(a.dueDate)}
                </p>
                {a.description && <p className='text-sm text-dark-text/60 mt-2'>{a.description}</p>}
                {a.attachment?.fileUrl && (
                  <a href={fileHref(a.attachment.fileUrl)} target='_blank' rel='noreferrer' className='text-neon-cyan text-sm hover:underline'>
                    {a.attachment.fileName}
                  </a>
                )}
              </div>
              <Badge tone='cyan'>{a.submissionCount} submitted</Badge>
            </div>

            <div className='flex gap-2 mt-4'>
              <button className='btn-primary' style={{ padding: '6px 14px' }} onClick={() => setOpenId(openId === a._id ? null : a._id)}>
                {openId === a._id ? 'Hide submissions' : 'View submissions'}
              </button>
              <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => remove(a)}>Delete</button>
            </div>

            {openId === a._id && (
              <div className='mt-4'>
                <Submissions assignment={a} />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
