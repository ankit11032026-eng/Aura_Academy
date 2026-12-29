import { useState } from 'react';
import DashboardShell from '../components/DashboardShell';
import StudentExams from '../components/student/StudentExams';
import StudentResults from '../components/student/StudentResults';
import StudentLive from '../components/student/StudentLive';
import StudentNotes from '../components/student/StudentNotes';
import StudentAssignments from '../components/student/StudentAssignments';

const NAV = [
  ['exams', 'Exams', 'exams'],
  ['results', 'Results', 'results'],
  ['live', 'Live classes', 'live'],
  ['assignments', 'Assignments', 'assignments'],
  ['notes', 'Notes', 'notes'],
];

export default function StudentDashboard() {
  const [tab, setTab] = useState('exams');

  return (
    <DashboardShell
      title='Student dashboard'
      subtitle='Take exams, see your results, join live classes and submit assignments.'
      nav={{ items: NAV, active: tab, onChange: setTab }}
    >
      {tab === 'exams' && <StudentExams />}
      {tab === 'results' && <StudentResults />}
      {tab === 'live' && <StudentLive />}
      {tab === 'assignments' && <StudentAssignments />}
      {tab === 'notes' && <StudentNotes />}
    </DashboardShell>
  );
}
