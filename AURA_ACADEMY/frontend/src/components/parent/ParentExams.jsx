import { useCallback, useState } from 'react';
import { parentAPI, useParentData, fmtDateTime, relativeDay } from '../../utils/parent';
import { Alert, Badge } from '../classroom/ui';
import ResultBadge from '../classroom/ResultBadge';
import { Loading, Empty, Pills, scoreText } from './parentUi';

const FILTERS = [
  ['all', 'All'],
  ['upcoming', 'Upcoming'],
  ['completed', 'Completed'],
  ['missed', 'Missed'],
];

const LABEL = {
  upcoming: ['orange', 'Upcoming'],
  open: ['cyan', 'Open now'],
  in_progress: ['cyan', 'In progress'],
  completed: ['gray', 'Completed'],
  missed: ['orange', 'Missed'],
};

const matches = (filter, e) => {
  if (filter === 'all') return true;
  if (filter === 'upcoming') return ['upcoming', 'open', 'in_progress'].includes(e.state);
  return e.state === filter;
};

export default function ParentExams({ childId }) {
  const load = useCallback(() => parentAPI.exams(childId), [childId]);
  const { data, loading, error } = useParentData(load);
  const [filter, setFilter] = useState('all');

  if (loading) return <Loading>Loading exams...</Loading>;

  const exams = (data || []).filter((e) => matches(filter, e));

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>
      {!error && (
        <>
          <Pills options={FILTERS} value={filter} onChange={setFilter} />

          {exams.length === 0 ? (
            <Empty>{filter === 'all' ? 'No exams have been published for this class yet.' : 'No exams in this list.'}</Empty>
          ) : (
            exams.map((e) => {
              const [tone, text] = LABEL[e.state] || ['gray', e.state];
              const r = e.result;
              const marked = r && r.status === 'graded' && r.result !== 'pending';
              return (
                <div key={e._id} className='glass-card p-5'>
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <h3 className='text-lg font-semibold text-white'>{e.title}</h3>
                      <p className='text-sm text-dark-text/70 mt-1'>
                        {e.subject}
                        {e.examType && ` · ${e.examType}`} · {e.duration} min · {e.totalMarks} marks
                      </p>
                      <p className='text-xs text-dark-text/50 mt-1'>
                        {fmtDateTime(e.scheduledStartTime)}
                        {e.state === 'upcoming' && ` (${relativeDay(e.scheduledStartTime)})`}
                      </p>
                    </div>
                    <Badge tone={tone}>{text}</Badge>
                  </div>

                  {r && (
                    <div className='flex flex-wrap items-center gap-3 mt-3 text-sm'>
                      <span className='text-dark-text/70'>
                        {r.marksObtained} / {r.totalMarks} marks
                      </span>
                      {marked && <span className={`font-semibold ${scoreText(r.percentage)}`}>{r.percentage}%</span>}
                      {marked && <Badge tone='gray'>Grade {r.grade}</Badge>}
                      <ResultBadge status={r.status} result={r.result} />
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
