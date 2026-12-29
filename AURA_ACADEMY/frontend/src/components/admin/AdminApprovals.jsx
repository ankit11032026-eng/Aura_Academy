import { useCallback, useState } from 'react';
import { handleApiError } from '../../utils/api';
import { adminAPI } from '../../utils/admin';
import { fmt } from '../../utils/classroom';
import { Alert, Badge, useLoad } from '../classroom/ui';

const FILTERS = [
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
];

export default function AdminApprovals() {
  const [status, setStatus] = useState('pending');
  const [busyId, setBusyId] = useState(null);
  const fetcher = useCallback(() => adminAPI.students(status), [status]);
  const { data: students, loading, error, setError, reload } = useLoad(fetcher);

  const act = async (student, action) => {
    setBusyId(student._id);
    setError('');
    try {
      await action(student._id);
      await reload();
    } catch (err) {
      setError(handleApiError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className='space-y-4'>
      <div className='flex gap-2'>
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setStatus(id)}
            className={status === id ? 'btn-primary' : 'btn-secondary'}
            style={{ padding: '6px 14px' }}
          >
            {label}
          </button>
        ))}
      </div>

      <Alert>{error}</Alert>

      {loading ? (
        <p className='text-dark-text/70'>Loading students...</p>
      ) : students.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>No {status} students.</div>
      ) : (
        students.map((s) => (
          <div key={s._id} className='glass-card p-5 flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-white font-semibold'>{s.firstName} {s.lastName}</h3>
              <p className='text-sm text-dark-text/70 mt-1'>
                {s.email} · Roll {s.rollNumber || '-'} · {s.className || 'No class'} {s.academicYear && `(${s.academicYear})`}
              </p>
              <p className='text-xs text-dark-text/50 mt-1'>Registered {fmt(s.createdAt)}</p>
            </div>
            <div className='flex items-center gap-2'>
              {status !== 'pending' && <Badge tone={status === 'approved' ? 'cyan' : 'orange'}>{status}</Badge>}
              {status !== 'approved' && (
                <button className='btn-primary' style={{ padding: '6px 14px' }} disabled={busyId === s._id} onClick={() => act(s, adminAPI.approve)}>
                  Approve
                </button>
              )}
              {status !== 'rejected' && (
                <button className='btn-secondary' style={{ padding: '6px 14px' }} disabled={busyId === s._id} onClick={() => act(s, adminAPI.reject)}>
                  {status === 'approved' ? 'Revoke' : 'Reject'}
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
