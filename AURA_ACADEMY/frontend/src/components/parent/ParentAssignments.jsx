import { useCallback, useState } from 'react';
import { parentAPI, useParentData, fmtDate, fmtDateTime, relativeDay } from '../../utils/parent';
import { Alert, Badge } from '../classroom/ui';
import { Loading, Empty, Pills } from './parentUi';

const FILTERS = [
  ['all', 'All'],
  ['todo', 'To do'],
  ['done', 'Submitted'],
];

const LABEL = {
  pending: ['cyan', 'Not submitted'],
  overdue: ['orange', 'Overdue'],
  submitted: ['gray', 'Submitted'],
  graded: ['cyan', 'Marked'],
};

const matches = (filter, a) => {
  if (filter === 'all') return true;
  if (filter === 'todo') return ['pending', 'overdue'].includes(a.state);
  return ['submitted', 'graded'].includes(a.state);
};

export default function ParentAssignments({ childId }) {
  const load = useCallback(() => parentAPI.assignments(childId), [childId]);
  const { data, loading, error } = useParentData(load);
  const [filter, setFilter] = useState('all');

  if (loading) return <Loading>Loading assignments...</Loading>;

  const list = (data || []).filter((a) => matches(filter, a));

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>
      {!error && (
        <>
          <Pills options={FILTERS} value={filter} onChange={setFilter} />

          {list.length === 0 ? (
            <Empty>{filter === 'all' ? 'No assignments have been given yet.' : 'No assignments in this list.'}</Empty>
          ) : (
            list.map((a) => {
              const [tone, text] = LABEL[a.state] || ['gray', a.state];
              const s = a.submission;
              return (
                <div key={a._id} className='glass-card p-5'>
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <h3 className='text-lg font-semibold text-white'>{a.title}</h3>
                      <p className='text-sm text-dark-text/70 mt-1'>
                        {a.subject} · {a.totalMarks} marks
                      </p>
                      <p className='text-xs text-dark-text/50 mt-1'>
                        Due {fmtDate(a.dueDate)}
                        {['pending', 'overdue'].includes(a.state) && ` (${relativeDay(a.dueDate)})`}
                      </p>
                    </div>
                    <Badge tone={tone}>{text}</Badge>
                  </div>

                  {a.description && <p className='text-sm text-dark-text/70 mt-3 whitespace-pre-line'>{a.description}</p>}

                  {s && (
                    <div className='mt-3 text-sm space-y-1'>
                      <p className='text-dark-text/70'>
                        Submitted {fmtDateTime(s.submittedAt)}
                        {s.isLate && <span className='text-neon-orange'> · late</span>}
                      </p>
                      {a.state === 'graded' && (
                        <p className='text-white'>
                          Marks: <span className='font-semibold'>{s.marks}</span> / {a.totalMarks}
                        </p>
                      )}
                      {s.feedback && <p className='text-dark-text/70'>Teacher’s feedback: {s.feedback}</p>}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </>
      )}
    </div>
  );
}
