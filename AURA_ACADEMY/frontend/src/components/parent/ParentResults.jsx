import { useCallback, useMemo, useState } from 'react';
import { parentAPI, useParentData, fmtDateTime } from '../../utils/parent';
import { Alert, Badge } from '../classroom/ui';
import ResultBadge from '../classroom/ResultBadge';
import { Loading, Empty, ScoreBar, scoreText } from './parentUi';

export default function ParentResults({ childId }) {
  const load = useCallback(() => parentAPI.results(childId), [childId]);
  const { data, loading, error } = useParentData(load);
  const [subject, setSubject] = useState('all');

  const results = data || [];
  const subjects = useMemo(() => [...new Set(results.map((r) => r.subject).filter(Boolean))].sort(), [results]);
  const shown = subject === 'all' ? results : results.filter((r) => r.subject === subject);

  if (loading) return <Loading>Loading results...</Loading>;

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>

      {!error && results.length === 0 ? (
        <Empty>This student has not completed any exams yet.</Empty>
      ) : (
        !error && (
          <>
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <p className='text-sm text-dark-text/70'>
                {shown.length} result{shown.length === 1 ? '' : 's'}
              </p>
              {subjects.length > 1 && (
                <select aria-label='Filter by subject' value={subject} onChange={(e) => setSubject(e.target.value)} style={{ padding: '6px 12px', fontSize: 14 }}>
                  <option value='all'>All subjects</option>
                  {subjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              )}
            </div>

            {shown.map((r) => {
              const marked = r.status === 'graded' && r.result !== 'pending';
              return (
                <div key={r.submissionId} className='glass-card p-5'>
                  <div className='flex flex-wrap items-start justify-between gap-3'>
                    <div className='min-w-0'>
                      <h3 className='text-lg font-semibold text-white'>{r.examTitle}</h3>
                      <p className='text-sm text-dark-text/70 mt-1'>
                        {r.subject}
                        {r.examType && ` · ${r.examType}`} · {r.marksObtained} / {r.totalMarks} marks
                      </p>
                      <p className='text-xs text-dark-text/50 mt-1'>Submitted {fmtDateTime(r.submittedAt)}</p>
                    </div>
                    <div className='flex items-center gap-2'>
                      {marked && <Badge tone='gray'>Grade {r.grade}</Badge>}
                      <ResultBadge status={r.status} result={r.result} />
                    </div>
                  </div>

                  {marked ? (
                    <div className='mt-4'>
                      <div className='flex justify-between text-sm mb-1'>
                        <span className='text-dark-text/60'>Score</span>
                        <span className={`font-semibold ${scoreText(r.percentage)}`}>{r.percentage}%</span>
                      </div>
                      <ScoreBar value={r.percentage} />
                    </div>
                  ) : (
                    <p className='text-xs text-dark-text/60 mt-3'>The teacher is still marking the written answers.</p>
                  )}
                </div>
              );
            })}
          </>
        )
      )}
    </div>
  );
}
