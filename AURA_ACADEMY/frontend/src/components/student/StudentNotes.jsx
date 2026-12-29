import { notesAPI, fileHref, fmt, fmtSize } from '../../utils/classroom';
import { Alert, Badge, useLoad } from '../classroom/ui';

export default function StudentNotes() {
  const { data: notes, loading, error } = useLoad(notesAPI.list);

  return (
    <div className='space-y-4'>
      <Alert>{error}</Alert>

      {loading ? (
        <p className='text-dark-text/70'>Loading notes...</p>
      ) : notes.length === 0 ? (
        <div className='glass-card p-6 text-dark-text/70'>Your teachers have not shared any notes yet.</div>
      ) : (
        notes.map((n) => (
          <div key={n._id} className='glass-card p-5 flex flex-wrap items-center justify-between gap-3'>
            <div>
              <h3 className='text-white font-semibold'>{n.title}</h3>
              <p className='text-sm text-dark-text/70 mt-1'>
                {n.subject}{n.chapter && ` · ${n.chapter}`} · {fmtSize(n.fileSize)}
              </p>
              <p className='text-xs text-dark-text/50 mt-1'>{fmt(n.createdAt)}</p>
            </div>
            <div className='flex items-center gap-2'>
              <Badge tone='cyan'>{n.fileType}</Badge>
              <a href={fileHref(n.fileUrl)} target='_blank' rel='noreferrer' className='btn-primary inline-block' style={{ padding: '6px 14px' }}>
                Open
              </a>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
