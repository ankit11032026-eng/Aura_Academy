import { useEffect, useState } from 'react';
import { studentExamAPI } from '../../utils/results';
import { fmt } from '../../utils/classroom';
import { Alert, Badge, useLoad } from '../classroom/ui';
import ResultBadge from '../classroom/ResultBadge';
import TakeExam from './TakeExam';

export default function StudentExams() {
  const { data: exams, loading, error, reload } = useLoad(studentExamAPI.list);
  const [active, setActive] = useState(null);

  // Refresh now and then so an exam that just opened shows up
  useEffect(() => {
    if (active) return undefined;
    const t = setInterval(reload, 30000);
    return () => clearInterval(t);
  }, [reload, active]);

  if (active) {
    return (
      <TakeExam
        examId={active}
        onExit={() => {
          setActive(null);
          reload();
        }}
      />
    );
  }

  const begin = (e) => {
    if (e.state === 'open' && !window.confirm(`Start "${e.title}" now?\n\nYou get ${e.duration} minutes. The timer starts immediately and cannot be paused.`)) return;
    setActive(e._id);
  };

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>

      {loading ? (
        <p className='text-dark-text/70'>Loading exams...</p>
      ) : exams.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No exams have been published for your class yet.</div>
      ) : (
        exams.map((e) => (
          <div key={e._id} className='glass-card p-5'>
            <div className='flex flex-wrap items-start justify-between gap-3'>
              <div>
                <h3 className='text-lg font-semibold text-white'>{e.title}</h3>
                <p className='text-sm text-dark-text/70 mt-1'>
                  {e.subject} · {e.questionCount} questions · {e.totalMarks} marks · {e.duration} min
                </p>
                <p className='text-xs text-dark-text/50 mt-1'>
                  Open {fmt(e.scheduledStartTime)} to {fmt(e.scheduledEndTime)}
                </p>
              </div>

              {e.state === 'upcoming' && <Badge tone='orange'>Upcoming</Badge>}
              {e.state === 'open' && <Badge tone='cyan'>Open now</Badge>}
              {e.state === 'in_progress' && <Badge tone='cyan'>In progress</Badge>}
              {e.state === 'missed' && <Badge tone='gray'>Closed</Badge>}
              {e.state === 'completed' && <ResultBadge status={e.mySubmission?.status} result={e.mySubmission?.result} />}
            </div>

            <div className='flex flex-wrap items-center gap-3 mt-4'>
              {(e.state === 'open' || e.state === 'in_progress') && (
                <button className='btn-primary' style={{ padding: '6px 16px' }} onClick={() => begin(e)}>
                  {e.state === 'open' ? 'Start exam' : 'Resume exam'}
                </button>
              )}
              {e.state === 'completed' && e.mySubmission && (
                <span className='text-sm text-dark-text/70'>
                  Score: {e.mySubmission.marksObtained} / {e.mySubmission.totalMarks}
                  {e.mySubmission.status === 'graded' && ` · ${e.mySubmission.percentage}% · Grade ${e.mySubmission.grade}`}
                  {' '}(details in the Results tab)
                </span>
              )}
              {e.state === 'upcoming' && <span className='text-sm text-dark-text/60'>You can start it from {fmt(e.scheduledStartTime)}.</span>}
              {e.state === 'missed' && <span className='text-sm text-dark-text/60'>You did not attempt this exam.</span>}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
