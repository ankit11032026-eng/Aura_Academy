import { useCallback } from 'react';
import { parentAPI, useParentData, fmtDate, fmtDateTime, relativeDay, scoreTone } from '../../utils/parent';
import { Alert, Badge } from '../classroom/ui';
import ResultBadge from '../classroom/ResultBadge';
import { Loading, Empty, StatCard, Section, ScoreBar, scoreText } from './parentUi';

const isLive = (c) => ['started', 'ongoing'].includes(c.status);

export default function ParentOverview({ childId, goTo }) {
  const load = useCallback(() => parentAPI.summary(childId), [childId]);
  const { data, loading, error } = useParentData(load);

  if (loading) return <Loading>Loading overview...</Loading>;
  if (error) return <Alert>{error}</Alert>;
  if (!data) return null;

  const { stats, assignmentStats: as, subjects, trend, recentResults, upcomingExams, dueAssignments, nextClasses } = data;
  const link = (tab, label) => (
    <button type='button' className='text-sm text-neon-cyan hover:underline' onClick={() => goTo(tab)}>
      {label}
    </button>
  );

  return (
    <div className='space-y-4'>
      <div className='grid grid-cols-2 lg:grid-cols-4 gap-3'>
        <StatCard
          label='Average score'
          value={stats.average === null ? '-' : `${stats.average}%`}
          tone={stats.average === null ? 'gray' : scoreTone(stats.average)}
          hint={stats.awaitingMarks ? `${stats.awaitingMarks} exam(s) awaiting marks` : 'Across marked exams'}
        />
        <StatCard label='Exams taken' value={stats.examsTaken} hint={`${stats.passed} passed · ${stats.failed} failed`} />
        <StatCard
          label='Assignments to do'
          value={as.pending + as.overdue}
          tone={as.overdue ? 'orange' : 'gray'}
          hint={as.overdue ? `${as.overdue} overdue` : 'Nothing overdue'}
        />
        <StatCard label='Assignments done' value={as.submitted + as.graded} hint={`${as.total} given in total`} />
      </div>

      <div className='grid gap-4 lg:grid-cols-2'>
        <Section title='Performance by subject'>
          {subjects.length === 0 ? (
            <p className='text-sm text-dark-text/70'>Marked exams will show up here.</p>
          ) : (
            <ul className='space-y-3'>
              {subjects.map((s) => (
                <li key={s.subject}>
                  <div className='flex justify-between text-sm mb-1'>
                    <span className='text-white'>{s.subject}</span>
                    <span className={scoreText(s.average)}>
                      {s.average}% <span className='text-dark-text/50'>· {s.exams} exam{s.exams > 1 ? 's' : ''}</span>
                    </span>
                  </div>
                  <ScoreBar value={s.average} />
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title='Recent exam scores'>
          {trend.length === 0 ? (
            <p className='text-sm text-dark-text/70'>No marked exams yet.</p>
          ) : (
            <div className='flex items-end gap-2 h-36' role='img' aria-label='Recent exam scores, oldest to newest'>
              {trend.map((t, i) => (
                <div key={i} className='flex-1 flex flex-col items-center justify-end h-full min-w-0' title={`${t.title}: ${t.percentage}%`}>
                  <span className={`text-xs mb-1 ${scoreText(t.percentage)}`}>{Math.round(t.percentage)}</span>
                  <div
                    className={`w-full rounded-t ${t.percentage >= 75 ? 'bg-neon-green' : t.percentage >= 40 ? 'bg-neon-cyan' : 'bg-neon-orange'}`}
                    style={{ height: `${Math.max(4, t.percentage)}%`, opacity: 0.85 }}
                  />
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      <div className='grid gap-4 lg:grid-cols-2'>
        <Section title='Latest results' action={link('results', 'See all')}>
          {recentResults.length === 0 ? (
            <p className='text-sm text-dark-text/70'>No exam has been completed yet.</p>
          ) : (
            <ul className='divide-y divide-dark-border'>
              {recentResults.map((r) => (
                <li key={r.submissionId} className='py-2.5 flex items-center justify-between gap-3'>
                  <div className='min-w-0'>
                    <div className='text-white truncate'>{r.examTitle}</div>
                    <div className='text-xs text-dark-text/60'>
                      {r.subject} · {fmtDate(r.submittedAt)}
                    </div>
                  </div>
                  <div className='flex items-center gap-2 shrink-0'>
                    {r.status === 'graded' && r.result !== 'pending' && (
                      <span className={`text-sm font-semibold ${scoreText(r.percentage)}`}>{r.percentage}%</span>
                    )}
                    <ResultBadge status={r.status} result={r.result} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title='Upcoming exams' action={link('exams', 'See all')}>
          {upcomingExams.length === 0 ? (
            <p className='text-sm text-dark-text/70'>No exams are coming up.</p>
          ) : (
            <ul className='divide-y divide-dark-border'>
              {upcomingExams.map((e) => (
                <li key={e._id} className='py-2.5 flex items-center justify-between gap-3'>
                  <div className='min-w-0'>
                    <div className='text-white truncate'>{e.title}</div>
                    <div className='text-xs text-dark-text/60'>
                      {e.subject} · {e.duration} min · {e.totalMarks} marks
                    </div>
                    <div className='text-xs text-dark-text/50'>{fmtDateTime(e.scheduledStartTime)}</div>
                  </div>
                  <Badge tone={e.state === 'upcoming' ? 'orange' : 'cyan'}>
                    {e.state === 'upcoming' ? relativeDay(e.scheduledStartTime) : 'Open now'}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title='Assignments to submit' action={link('assignments', 'See all')}>
          {dueAssignments.length === 0 ? (
            <p className='text-sm text-dark-text/70'>All caught up. Nothing is waiting.</p>
          ) : (
            <ul className='divide-y divide-dark-border'>
              {dueAssignments.map((a) => (
                <li key={a._id} className='py-2.5 flex items-center justify-between gap-3'>
                  <div className='min-w-0'>
                    <div className='text-white truncate'>{a.title}</div>
                    <div className='text-xs text-dark-text/60'>
                      {a.subject} · due {fmtDate(a.dueDate)}
                    </div>
                  </div>
                  <Badge tone={a.state === 'overdue' ? 'orange' : 'cyan'}>
                    {a.state === 'overdue' ? 'Overdue' : relativeDay(a.dueDate)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title='Next live classes' action={link('live', 'See schedule')}>
          {nextClasses.length === 0 ? (
            <p className='text-sm text-dark-text/70'>No live classes scheduled.</p>
          ) : (
            <ul className='divide-y divide-dark-border'>
              {nextClasses.map((c) => (
                <li key={c._id} className='py-2.5 flex items-center justify-between gap-3'>
                  <div className='min-w-0'>
                    <div className='text-white truncate'>{c.title}</div>
                    <div className='text-xs text-dark-text/60'>
                      {c.subject} · {c.teacherName || 'Teacher'}
                    </div>
                    <div className='text-xs text-dark-text/50'>{fmtDateTime(c.scheduledStartTime)}</div>
                  </div>
                  <Badge tone={isLive(c) ? 'cyan' : 'orange'}>{isLive(c) ? 'Live now' : relativeDay(c.scheduledStartTime)}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      {stats.examsTaken === 0 && as.total === 0 && upcomingExams.length === 0 && nextClasses.length === 0 && (
        <Empty>Nothing has been recorded for this student yet. Results and schedules will appear here as the school adds them.</Empty>
      )}
    </div>
  );
}
