import { useEffect, useState } from 'react';
import DashboardShell from '../components/DashboardShell';
import PdfButton from '../components/classroom/PdfButton';
import { Alert } from '../components/classroom/ui';
import ParentOverview from '../components/parent/ParentOverview';
import ParentResults from '../components/parent/ParentResults';
import ParentExams from '../components/parent/ParentExams';
import ParentAssignments from '../components/parent/ParentAssignments';
import ParentLive from '../components/parent/ParentLive';
import { Loading, Empty } from '../components/parent/parentUi';
import { parentAPI, reportCardPath, useParentData } from '../utils/parent';
import { fileSafe } from '../utils/results';

const NAV = [
  ['overview', 'Overview', 'classes'],
  ['results', 'Results', 'results'],
  ['exams', 'Exams', 'exams'],
  ['assignments', 'Assignments', 'assignments'],
  ['live', 'Class schedule', 'live'],
];

const LAST_CHILD_KEY = 'parentLastChildId';

const readSaved = () => {
  try {
    return localStorage.getItem(LAST_CHILD_KEY) || '';
  } catch {
    return '';
  }
};

export default function ParentDashboard() {
  const [tab, setTab] = useState('overview');
  const [childId, setChildId] = useState(readSaved);
  const { data, loading, error } = useParentData(parentAPI.children);
  const children = data || [];

  // Pick the saved child, or the first one
  useEffect(() => {
    if (children.length && !children.some((c) => c._id === childId)) setChildId(children[0]._id);
  }, [children, childId]);

  useEffect(() => {
    if (!childId) return;
    try {
      localStorage.setItem(LAST_CHILD_KEY, childId);
    } catch {
      /* ignore */
    }
  }, [childId]);

  const child = children.find((c) => c._id === childId);

  let body;
  if (loading) body = <Loading>Loading...</Loading>;
  else if (error) body = <Alert>{error}</Alert>;
  else if (children.length === 0) {
    body = (
      <Empty>
        No student is linked to your account yet. Please ask the school office to link your child to this parent login.
      </Empty>
    );
  } else if (child) {
    body = (
      <div className='space-y-5'>
        <div className='glass-card p-4 flex flex-wrap items-center justify-between gap-4'>
          <div className='flex items-center gap-3 min-w-0'>
            <div
              className='h-11 w-11 shrink-0 rounded-full flex items-center justify-center font-bold text-white'
              style={{ background: 'linear-gradient(135deg, rgb(var(--grad-a)), rgb(var(--grad-b)))' }}
              aria-hidden='true'
            >
              {child.name.charAt(0).toUpperCase()}
            </div>
            <div className='min-w-0'>
              <div className='text-lg font-semibold text-white truncate'>{child.name}</div>
              <div className='text-sm text-dark-text/70'>
                {child.className || 'Class not set'}
                {child.rollNumber && ` · Roll no. ${child.rollNumber}`}
              </div>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-3'>
            {children.length > 1 && (
              <select aria-label='Choose child' value={childId} onChange={(e) => setChildId(e.target.value)} style={{ padding: '6px 12px', fontSize: 14 }}>
                {children.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            )}
            <PdfButton path={reportCardPath(child._id)} filename={`report_card_${fileSafe(child.name)}.pdf`}>
              Download report card
            </PdfButton>
          </div>
        </div>

        {tab === 'overview' && <ParentOverview key={childId} childId={childId} goTo={setTab} />}
        {tab === 'results' && <ParentResults key={childId} childId={childId} />}
        {tab === 'exams' && <ParentExams key={childId} childId={childId} />}
        {tab === 'assignments' && <ParentAssignments key={childId} childId={childId} />}
        {tab === 'live' && <ParentLive key={childId} childId={childId} />}
      </div>
    );
  }

  return (
    <DashboardShell
      title='Parent dashboard'
      subtitle="Follow your child's progress at school."
      nav={{ items: NAV, active: tab, onChange: setTab }}
    >
      {body}
    </DashboardShell>
  );
}
