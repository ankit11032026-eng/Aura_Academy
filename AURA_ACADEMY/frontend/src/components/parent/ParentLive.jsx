import { useCallback } from 'react';
import { parentAPI, useParentData, fmtDateTime, relativeDay } from '../../utils/parent';
import { Alert, Badge } from '../classroom/ui';
import { Loading, Empty } from './parentUi';

const isLive = (c) => ['started', 'ongoing'].includes(c.status);

export default function ParentLive({ childId }) {
  const load = useCallback(() => parentAPI.live(childId), [childId]);
  const { data, loading, error } = useParentData(load);

  if (loading) return <Loading>Loading class schedule...</Loading>;

  const classes = data || [];
  const now = Date.now();
  const live = classes.filter(isLive);
  const upcoming = classes.filter((c) => !isLive(c) && c.status !== 'ended' && new Date(c.scheduledStartTime).getTime() >= now);
  const past = classes
    .filter((c) => !isLive(c) && !upcoming.includes(c))
    .sort((a, b) => new Date(b.scheduledStartTime) - new Date(a.scheduledStartTime));

  const card = (c) => (
    <div key={c._id} className='glass-card p-5'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='min-w-0'>
          <h3 className='text-lg font-semibold text-white'>{c.title}</h3>
          <p className='text-sm text-dark-text/70 mt-1'>
            {c.subject} · {c.teacherName || 'Teacher'} · {c.duration} min
          </p>
          <p className='text-xs text-dark-text/50 mt-1'>{fmtDateTime(c.scheduledStartTime)}</p>
        </div>
        <Badge tone={isLive(c) ? 'cyan' : upcoming.includes(c) ? 'orange' : 'gray'}>
          {isLive(c) ? 'Live now' : upcoming.includes(c) ? relativeDay(c.scheduledStartTime) : 'Finished'}
        </Badge>
      </div>
      {c.description && <p className='text-sm text-dark-text/70 mt-3'>{c.description}</p>}
    </div>
  );

  const group = (title, list) =>
    list.length > 0 && (
      <div className='space-y-3'>
        <h2 className='text-sm uppercase tracking-wide text-dark-text/60'>{title}</h2>
        {list.map(card)}
      </div>
    );

  return (
    <div className='space-y-6'>
      <Alert>{error}</Alert>
      {!error && classes.length === 0 && <Empty>No live classes are scheduled for this student’s class.</Empty>}
      {!error && (
        <>
          {group('Live now', live)}
          {group('Upcoming', upcoming)}
          {group('Recent', past)}
        </>
      )}
    </div>
  );
}
