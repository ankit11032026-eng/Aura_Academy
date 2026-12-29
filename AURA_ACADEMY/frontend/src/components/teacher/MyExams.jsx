import { useCallback, useEffect, useState } from 'react';
import { examAPI, handleApiError } from '../../utils/api';

export default function MyExams() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await examAPI.getExams({ limit: 50 });
      setExams(res.data.data || []);
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (id, action) => {
    setBusyId(id);
    setError('');
    try {
      await action();
      await load();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const publish = (exam) => run(exam._id, () => examAPI.publishExam(exam._id));

  const remove = (exam) => {
    if (!window.confirm(`Delete "${exam.title}"? This cannot be undone.`)) return;
    run(exam._id, () => examAPI.deleteExam(exam._id));
  };

  if (loading) return <p className='text-dark-text/70'>Loading exams...</p>;

  return (
    <div className='space-y-4'>
      {error && <div className='toast-error rounded-lg px-4 py-3 text-sm'>{error}</div>}

      {exams.length === 0 && !error && (
        <div className='glass-card p-6 text-dark-text/70'>
          No exams yet. Open the "Create exam with AI" tab to make your first one.
        </div>
      )}

      {exams.map((exam) => (
        <div key={exam._id} className='glass-card p-5'>
          <div className='flex flex-wrap items-start justify-between gap-3'>
            <div>
              <h2 className='text-lg font-semibold text-white'>{exam.title}</h2>
              <p className='text-sm text-dark-text/70 mt-1'>
                {exam.subject} · {exam.class?.className || 'Class'} · {exam.questions?.length || 0} questions ·{' '}
                {exam.totalMarks} marks · {exam.duration} min
              </p>
              <p className='text-xs text-dark-text/50 mt-1'>
                {exam.scheduledStartTime && new Date(exam.scheduledStartTime).toLocaleString()} to{' '}
                {exam.scheduledEndTime && new Date(exam.scheduledEndTime).toLocaleString()}
              </p>
            </div>
            <span
              className={`text-xs rounded px-2 py-0.5 border whitespace-nowrap ${
                exam.isPublished
                  ? 'text-neon-cyan border-neon-cyan/40'
                  : 'text-neon-orange border-neon-orange/40'
              }`}
            >
              {exam.isPublished ? 'Published' : 'Draft'}
            </span>
          </div>

          <div className='flex gap-2 mt-4'>
            {!exam.isPublished && (
              <button
                className='btn-primary'
                style={{ padding: '6px 14px' }}
                disabled={busyId === exam._id}
                onClick={() => publish(exam)}
              >
                Publish
              </button>
            )}
            <button
              className='btn-secondary'
              style={{ padding: '6px 14px' }}
              disabled={busyId === exam._id}
              onClick={() => remove(exam)}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
