import { useRef, useState } from 'react';
import { handleApiError } from '../../utils/api';
import { assignmentsAPI, fileHref, fmt } from '../../utils/classroom';
import { Alert, Badge, useLoad } from '../classroom/ui';

function AssignmentCard({ assignment, onSubmitted }) {
  const sub = assignment.mySubmission;
  const graded = !!sub?.gradedAt;
  const overdue = new Date() > new Date(assignment.dueDate);

  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const file = fileRef.current?.files?.[0];
    if (!file) return setError('Please choose your file first.');

    const fd = new FormData();
    fd.append('file', file);
    fd.append('comment', comment);

    setSaving(true);
    try {
      await assignmentsAPI.submit(assignment._id, fd);
      setComment('');
      fileRef.current.value = '';
      await onSubmitted();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  let status = <Badge tone='orange'>{overdue ? 'Overdue' : 'Pending'}</Badge>;
  if (graded) status = <Badge tone='cyan'>{sub.marks} / {assignment.totalMarks}</Badge>;
  else if (sub) status = <Badge tone='cyan'>{sub.isLate ? 'Submitted late' : 'Submitted'}</Badge>;

  return (
    <div className='glass-card p-5'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <h3 className='text-lg font-semibold text-white'>{assignment.title}</h3>
          <p className='text-sm text-dark-text/70 mt-1'>
            {assignment.subject} · {assignment.totalMarks} marks · due {fmt(assignment.dueDate)}
          </p>
          {assignment.description && <p className='text-sm text-dark-text/60 mt-2'>{assignment.description}</p>}
          {assignment.attachment?.fileUrl && (
            <a href={fileHref(assignment.attachment.fileUrl)} target='_blank' rel='noreferrer' className='text-neon-cyan text-sm hover:underline'>
              {assignment.attachment.fileName}
            </a>
          )}
        </div>
        {status}
      </div>

      {sub && (
        <div className='mt-3 text-sm text-dark-text/70'>
          Your file:{' '}
          <a href={fileHref(sub.fileUrl)} target='_blank' rel='noreferrer' className='text-neon-cyan hover:underline'>{sub.fileName}</a>{' '}
          · {fmt(sub.submittedAt)}
          {graded && sub.feedback && <p className='mt-1'>Feedback: {sub.feedback}</p>}
        </div>
      )}

      {!graded && (
        <form onSubmit={submit} className='mt-4 space-y-3'>
          <input type='file' ref={fileRef} className='w-full' />
          <input className='w-full' placeholder='Comment for your teacher (optional)' value={comment} onChange={(e) => setComment(e.target.value)} />
          <Alert>{error}</Alert>
          <button type='submit' className='btn-primary' style={{ padding: '8px 18px' }} disabled={saving}>
            {saving ? 'Uploading...' : sub ? 'Replace submission' : 'Submit assignment'}
          </button>
          {overdue && <p className='text-xs text-neon-orange'>The due date has passed. Your submission will be marked late.</p>}
        </form>
      )}
    </div>
  );
}

export default function StudentAssignments() {
  const { data: assignments, loading, error, reload } = useLoad(assignmentsAPI.list);

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>

      {loading ? (
        <p className='text-dark-text/70'>Loading assignments...</p>
      ) : assignments.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No assignments for your class yet.</div>
      ) : (
        assignments.map((a) => <AssignmentCard key={a._id} assignment={a} onSubmitted={reload} />)
      )}
    </div>
  );
}
