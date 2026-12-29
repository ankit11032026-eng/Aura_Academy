import { useEffect, useState } from 'react';
import { liveAPI, fmt, jitsiUrl } from '../../utils/classroom';
import { useAuth } from '../../context/AuthContext';
import { Alert, Badge, useLoad } from '../classroom/ui';
import Whiteboard from '../classroom/Whiteboard';

const isLive = (c) => ['started', 'ongoing'].includes(c.status);

export default function StudentLive() {
  const { user } = useAuth();
  const { data: classes, loading, error, reload } = useLoad(liveAPI.list);
  const [boardId, setBoardId] = useState(null);
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');

  // Check every 20 seconds so a class that just started shows up
  useEffect(() => {
    const t = setInterval(reload, 20000);
    return () => clearInterval(t);
  }, [reload]);

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>

      {loading ? (
        <p className='text-dark-text/70'>Loading classes...</p>
      ) : classes.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No live classes scheduled for your class.</div>
      ) : (
        classes.map((c) => (
          <div key={c._id} className='glass-card p-5'>
            <div className='flex flex-wrap items-start justify-between gap-3'>
              <div>
                <h3 className='text-lg font-semibold text-white'>{c.title}</h3>
                <p className='text-sm text-dark-text/70 mt-1'>
                  {c.subject} · {c.teacherName || 'Teacher'} · {c.duration} min
                </p>
                <p className='text-xs text-dark-text/50 mt-1'>{fmt(c.scheduledStartTime)}</p>
              </div>
              <Badge tone={isLive(c) ? 'cyan' : c.status === 'scheduled' ? 'orange' : 'gray'}>
                {isLive(c) ? 'Live now' : c.status}
              </Badge>
            </div>

            {isLive(c) && (
              <div className='flex gap-2 mt-4'>
                <button className='btn-primary' style={{ padding: '6px 14px' }} onClick={() => window.open(jitsiUrl(c, name), '_blank')}>
                  Join video
                </button>
                <button className='btn-secondary' style={{ padding: '6px 14px' }} onClick={() => setBoardId(boardId === c._id ? null : c._id)}>
                  {boardId === c._id ? 'Hide whiteboard' : 'Show whiteboard'}
                </button>
              </div>
            )}

            {boardId === c._id && isLive(c) && (
              <div className='mt-4'>
                <Whiteboard roomId={c._id} canDraw={false} />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
